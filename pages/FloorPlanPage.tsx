
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { useToast } from '../components/Toast';
import { DebouncedInput, DebouncedTextarea } from '../components/DebouncedInput';
import { generate3DFloorPlan, generateCleanFloorPlan, generate2DSitePlan } from '../services/geminiService';
import { saveMaterialToCloud, subscribeToMaterials, saveProjectToCloud } from '../services/storageService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithLines } from '../utils/imageUtils';
import { SparklesIcon, PhotoIcon, CloseIcon, UploadIcon } from '../components/icons';
import { ProControls } from '../components/ProControls';

type ViewType = 'top-down' | 'axonometric';
type PlanCategory = 'floor-plan' | 'site-plan';
type ColorMode = 'color' | 'bw';

interface ZoneReference {
  image: ImageFile | null;
  previewUrl: string | null;
  markers: { x: number; y: number }[][];
}

interface CustomMaterial {
  name: string;
  image: ImageFile | null;
  previewUrl: string | null;
}

const PRESET_MATERIALS = [
  { name: 'Light Oak Wood', color: '#D4B483', category: 'Wood' },
  { name: 'Dark Walnut', color: '#4A3728', category: 'Wood' },
  { name: 'Grey Concrete', color: '#8E8E8E', category: 'Stone' },
  { name: 'White Marble', color: '#F0F0F0', category: 'Stone' },
  { name: 'Slate Tile', color: '#2F3E46', category: 'Tile' },
  { name: 'Terracotta', color: '#E2725B', category: 'Tile' },
  { name: 'White Plaster', color: '#FFFFFF', category: 'Wall' },
  { name: 'Navy Blue Paint', color: '#001F3F', category: 'Wall' },
];

export const FloorPlanPage: React.FC = () => {
  const [planFile, setPlanFile] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  // Core mode state
  const [planCategory, setPlanCategory] = useState<PlanCategory>('floor-plan');
  const [is3D, setIs3D] = useState<boolean>(true);
  const [viewType, setViewType] = useState<ViewType>('axonometric');
  const [colorMode, setColorMode] = useState<ColorMode>('color');
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [removeText, setRemoveText] = useState<boolean>(true);
  const [addFurniture, setAddFurniture] = useState<boolean>(false);
  const [addCars, setAddCars] = useState<boolean>(false);
  const [add2DFurniture, setAdd2DFurniture] = useState<boolean>(false);
  const [add2DCars, setAdd2DCars] = useState<boolean>(false);
  const [addTrees, setAddTrees] = useState<boolean>(false);
  const [addGrass, setAddGrass] = useState<boolean>(false);
  const [vegetationOpacity, setVegetationOpacity] = useState<number>(100);
  const [applyMaterials, setApplyMaterials] = useState<boolean>(true);
  
  // Pro controls
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");
  
  // 2D Shadow state
  const [add2DShadow, setAdd2DShadow] = useState<boolean>(false);
  const [shadowStrength, setShadowStrength] = useState<number>(50);

  // Zone and Material state
  const [markers, setMarkers] = useState<{ x: number, y: number }[][]>([]);
  const [selectedZoneIdx, setSelectedZoneIdx] = useState<number | null>(null);
  const [zoneMaterials, setZoneMaterials] = useState<Record<number, string>>({});
  const [zoneRefs, setZoneRefs] = useState<Record<number, ZoneReference>>({});
  const [lastFocusedZone, setLastFocusedZone] = useState<number | null>(null);
  const [localMaterials, setLocalMaterials] = useState<any[]>([]);
  const [markingZoneIdx, setMarkingZoneIdx] = useState<number | null>(null);
  
  // Custom Materials state
  const [customMaterials, setCustomMaterials] = useState<CustomMaterial[]>([]);
  const [isAddingMaterial, setIsAddingMaterial] = useState(false);
  const [newMaterialName, setNewMaterialName] = useState('');
  const [newMaterialFile, setNewMaterialFile] = useState<ImageFile | null>(null);
  const [newMaterialPreview, setNewMaterialPreview] = useState<string | null>(null);
  const materialInputRef = useRef<HTMLInputElement>(null);

  // Custom Vehicle Asset
  const [vehicleAsset, setVehicleAsset] = useState<ImageFile | null>(null);
  const [vehiclePreview, setVehiclePreview] = useState<string | null>(null);
  const [vehicleLength, setVehicleLength] = useState<number>(4.5); // meters
  const vehicleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = subscribeToMaterials((mats) => {
      setLocalMaterials(mats);
    });
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (vehiclePreview) URL.revokeObjectURL(vehiclePreview);
      Object.values(zoneRefs).forEach((ref: ZoneReference) => {
        if (ref.previewUrl) URL.revokeObjectURL(ref.previewUrl);
      });
      unsubscribe();
    };
  }, [previewUrl, vehiclePreview, zoneRefs]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setResultImage(null);
      setError(null);
      setMarkers([]);
      setSelectedZoneIdx(null);
      setZoneMaterials({});
      setZoneRefs({});
      try {
        const imageFile = await fileToImageFile(file);
        setPlanFile(imageFile);
      } catch (err) {
        setError('Could not process the image file.');
      }
    }
  };

  const handleZoneRefUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const imageFile = await fileToImageFile(file);
        const url = URL.createObjectURL(file);
        setZoneRefs(prev => ({
          ...prev,
          [idx]: { image: imageFile, previewUrl: url, markers: [] }
        }));
      } catch (err) {
        console.error("Zone ref upload failed");
      }
    }
  };

  const clearZoneRef = (idx: number) => {
    setZoneRefs(prev => {
      const next = { ...prev };
      const refItem = next[idx];
      if (refItem?.previewUrl) {
        URL.revokeObjectURL(refItem.previewUrl);
      }
      delete next[idx];
      return next;
    });
  };

  const handleVehicleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (vehiclePreview) URL.revokeObjectURL(vehiclePreview);
      setVehiclePreview(URL.createObjectURL(file));
      try {
        const imageFile = await fileToImageFile(file);
        setVehicleAsset(imageFile);
      } catch (err) {
        console.error("Vehicle processing failed");
      }
    }
  };

  const handleAddMarker = (position: { x: number; y: number }) => {
    setMarkers(prevMarkers => {
      const newMarkers = prevMarkers.map(zone => [...zone]);
      
      if (selectedZoneIdx !== null && newMarkers[selectedZoneIdx]) {
        newMarkers[selectedZoneIdx].push(position);
        return newMarkers;
      }
      
      if (newMarkers.length === 0) {
        setSelectedZoneIdx(0);
        return [[position]];
      }
      const lastZoneIndex = newMarkers.length - 1;
      newMarkers[lastZoneIndex].push(position);
      setSelectedZoneIdx(lastZoneIndex);
      return newMarkers;
    });
  };

  const handleUndo = () => {
    setMarkers(prev => {
      if (prev.length === 0) return prev;
      
      const newMarkers = prev.map(z => [...z]);
      const targetIdx = selectedZoneIdx !== null ? selectedZoneIdx : newMarkers.length - 1;
      let targetZone = newMarkers[targetIdx];
      
      if (!targetZone) return prev;

      if (targetZone.length > 0) {
        targetZone.pop();
      } else if (newMarkers.length > 1 && selectedZoneIdx === null) {
        newMarkers.pop();
        const nextIdx = newMarkers.length - 1;
        if (newMarkers[nextIdx].length > 0) newMarkers[nextIdx].pop();
      }
      
      return newMarkers.filter((z, i) => z.length > 0 || i === selectedZoneIdx);
    });
  };

  const handleNewZone = () => {
    setMarkers(prevMarkers => {
      if (prevMarkers.length > 0 && (prevMarkers[prevMarkers.length - 1]?.length ?? 0) < 2) return prevMarkers;
      const newMarkers = [...prevMarkers, []];
      setSelectedZoneIdx(newMarkers.length - 1);
      return newMarkers;
    });
  };

  const handleDeleteZone = (idx: number) => {
    setMarkers(prev => {
      const next = prev.filter((_, i) => i !== idx);
      if (selectedZoneIdx === idx) setSelectedZoneIdx(next.length > 0 ? 0 : null);
      else if (selectedZoneIdx !== null && selectedZoneIdx > idx) setSelectedZoneIdx(selectedZoneIdx - 1);
      return next;
    });
    setZoneMaterials(prev => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([key, val]) => {
        const k = parseInt(key);
        if (k < idx) next[k] = val as string;
        else if (k > idx) next[k - 1] = val as string;
      });
      return next;
    });
    setZoneRefs(prev => {
      const next: Record<number, ZoneReference> = {};
      Object.entries(prev).forEach(([key, val]) => {
        const k = parseInt(key);
        if (k < idx) next[k] = val as ZoneReference;
        else if (k > idx) next[k - 1] = val as ZoneReference;
      });
      return next;
    });
  };

  const updateZoneMaterial = useCallback((index: number, material: string) => {
    setZoneMaterials(prev => ({ ...prev, [index]: material }));
  }, []);

  const selectMaterial = async (materialName: string) => {
    const targetIdx = lastFocusedZone !== null ? lastFocusedZone : (selectedZoneIdx !== null ? selectedZoneIdx : (markers.length > 0 ? markers.length - 1 : 0));
    updateZoneMaterial(targetIdx, materialName);
    if (!localMaterials.find(m => m.name === materialName) && !customMaterials.some(m => m.name === materialName)) {
      await saveMaterialToCloud(materialName);
    }
  };

  const handleCustomMaterialUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (newMaterialPreview) URL.revokeObjectURL(newMaterialPreview);
      const url = URL.createObjectURL(file);
      setNewMaterialPreview(url);
      try {
        const imageFile = await fileToImageFile(file);
        setNewMaterialFile(imageFile);
      } catch (err) {
        console.error("Material processing failed");
      }
    }
  };

  const saveCustomMaterial = () => {
    if (!newMaterialName.trim() || !newMaterialFile) return;
    const newItem: CustomMaterial = {
      name: newMaterialName.trim(),
      image: newMaterialFile,
      previewUrl: newMaterialPreview
    };
    setCustomMaterials(prev => [...prev, newItem]);
    
    // Cloud Sync texture too
    saveMaterialToCloud(newItem.name, `data:image/png;base64,${newMaterialFile.base64}`);
    
    setNewMaterialName('');
    setNewMaterialFile(null);
    setNewMaterialPreview(null);
    setIsAddingMaterial(false);
  };

  const handleGenerate = useCallback(async () => {
    if (!planFile) {
      setError('Please upload a plan image.');
      return;
    }
    
    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const validZones = markers.filter(zone => zone.length > 1);
      let imageToSend = planFile;
      let materialContext = "";
      const additionalImages: { label: string, image: ImageFile }[] = [];

      if (vehicleAsset) {
        additionalImages.push({ label: "VEHICLE_ASSET", image: vehicleAsset });
      }

      if (validZones.length > 0) {
        imageToSend = await drawImageWithLines(planFile, validZones, true);
        
        const materialParts = await Promise.all(Object.entries(zoneMaterials)
          .filter(([idx, mat]) => (mat as string).trim() !== "" && parseInt(idx) < validZones.length)
          .map(async ([idx, mat]) => {
            const zoneNum = parseInt(idx) + 1;
            const ref = zoneRefs[parseInt(idx)];
            let refInfo = "";

            if (ref && ref.image) {
              let refImgToSend = ref.image;
              if (ref.markers.length > 0) {
                refImgToSend = await drawImageWithLines(ref.image, ref.markers, true);
              }
              additionalImages.push({ label: `ZONE_${zoneNum}_REFERENCE`, image: refImgToSend });
              refInfo = ` Specifically refer to visual reference image 'ZONE_${zoneNum}_REFERENCE' for design inspiration.`;
            }

            const customMat = customMaterials.find(m => m.name === mat);
            if (customMat && customMat.image) {
               additionalImages.push({ label: `${customMat.name}_texture`, image: customMat.image });
               return `Zone ${zoneNum}: use texture provided in reference '${customMat.name}_texture'.${refInfo}`;
            }
            return `Zone ${zoneNum}: ${mat}.${refInfo}`;
          }));

        if (materialParts.length > 0) {
          materialContext = ` In zones: ${materialParts.join(' ')}`;
        }
      }

      const cleanOutputInstruction = " MANDATORY: The resulting image must NOT contain any red markers or lines. ";
      const customInstruction = userPrompt.trim() ? ` Additional User Instruction: ${userPrompt.trim()}. ` : "";

      let resultDataUrl: string;
      if (is3D) {
        const viewInstruction = viewType === 'axonometric'
          ? 'Generate a full 3D axonometric projection.'
          : 'Generate a high-quality 3D top-down view.';
        
        const prompt = `Convert this ${planCategory.replace('-', ' ')} into a 3D model. ${viewInstruction}. ${materialContext}${customInstruction}${cleanOutputInstruction}`;

        resultDataUrl = await generate3DFloorPlan(imageToSend, prompt, isPro, resolution, {
          removeText, addFurniture, applyMaterials, addCars, vehicleLength, colorMode
        }, additionalImages, aspectRatio);
      } else {
        if (planCategory === 'site-plan') {
          const prompt = `Convert this site sketch into a clean 2D architectural site plan.${materialContext}${customInstruction}${cleanOutputInstruction}`;
          resultDataUrl = await generate2DSitePlan(imageToSend, prompt, isPro, resolution, {
            removeText,
            addTrees,
            addGrass,
            vegetationOpacity,
            addCars: add2DCars,
            vehicleLength,
            colorMode
          }, additionalImages, aspectRatio);
        } else {
          const shadowInstruction = add2DShadow ? ` Apply wall depth shadows (${shadowStrength}%). ` : "";
          const prompt = `Convert this into a professional 2D floor plan.${shadowInstruction}${materialContext}${customInstruction}${cleanOutputInstruction}`;
          resultDataUrl = await generateCleanFloorPlan(imageToSend, prompt, isPro, resolution, {
            removeText,
            add2DFurniture,
            add2DCars,
            addTrees,
            addGrass,
            vegetationOpacity,
            vehicleLength,
            colorMode
          }, additionalImages, aspectRatio);
        }
      }
      
      setResultImage(resultDataUrl);
      showToast('Plan generated successfully.', 'success');
      
      // Save to Supabase
      saveProjectToCloud(resultDataUrl, userPrompt || "3D Plan Generation", planCategory);
      
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An error occurred.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [planFile, planCategory, viewType, userPrompt, removeText, addFurniture, addCars, add2DFurniture, add2DCars, addTrees, addGrass, vegetationOpacity, applyMaterials, is3D, markers, zoneMaterials, zoneRefs, add2DShadow, shadowStrength, customMaterials, vehicleAsset, vehicleLength, isPro, resolution, colorMode]);

  return (
    <div className="flex flex-col gap-12 pb-20">
      <div className="flex flex-col gap-12 mt-8 w-full max-w-6xl mx-auto">
        <div className="w-full">
          <PhotoUploader 
            title="Source Drawing"
            previewUrl={previewUrl} 
            onFileChange={handleFileChange} 
            isLoading={isLoading} 
            markersEnabled={true}
            markers={markers}
            onAddMarker={handleAddMarker}
            onUndo={handleUndo}
            onClearMarkers={() => { setMarkers([]); setSelectedZoneIdx(null); setZoneMaterials({}); setZoneRefs({}); }}
            onNewZone={handleNewZone}
            previewMode="lines"
            showNumbers={true}
            placeholderTitle="Upload Sketch/Plan"
          />
        </div>
        <div className="w-full">
          <ResultDisplay image={resultImage} isLoading={isLoading} error={error} />
        </div>
      </div>
      
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-black/10 p-8 rounded-2xl border border-white/5 shadow-2xl space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
              <div className="space-y-4">
                <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                  Plan Type & Mode
                </h3>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-2">
                    <label className="text-[8px] text-white/30 uppercase font-bold px-1">Plan Category</label>
                    <div className="flex p-1 bg-black/20 rounded-lg border border-white/5">
                      {(['floor-plan', 'site-plan'] as PlanCategory[]).map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setPlanCategory(cat)}
                          className={`flex-1 py-1 text-[9px] font-bold uppercase rounded transition-all ${planCategory === cat ? 'bg-brand-primary text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                        >
                          {cat.split('-')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div className="flex flex-col gap-2 mt-1">
                    <label className="text-[8px] text-white/30 uppercase font-bold px-1">Color Mode</label>
                    <div className="flex p-1 bg-black/20 rounded-lg border border-white/5">
                      {(['color', 'bw'] as ColorMode[]).map((mode) => (
                        <button
                          key={mode}
                          onClick={() => setColorMode(mode)}
                          className={`flex-1 py-1 text-[9px] font-bold uppercase rounded transition-all ${colorMode === mode ? 'bg-brand-primary text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                        >
                          {mode === 'color' ? 'Color' : 'B&W'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group pt-2">
                    <input type="checkbox" checked={is3D} onChange={(e) => setIs3D(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                    <span className="ml-3 group-hover:text-white transition-colors">{is3D ? '3D Render Mode' : '2D Draft Mode'}</span>
                  </label>
                </div>
              </div>

              <div className={`space-y-4`}>
                <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                  {is3D ? 'Perspective View' : '2D Visualization'}
                </h3>
                {is3D ? (
                  <div className="flex flex-col gap-3 transition-opacity duration-300">
                    {(['top-down', 'axonometric'] as ViewType[]).map((v) => (
                      <label key={v} className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                        <input type="radio" name="viewType" value={v} checked={viewType === v} onChange={(e) => setViewType(e.target.value as ViewType)} disabled={isLoading} className="w-4 h-4 text-brand-primary bg-transparent border-white/20" />
                        <span className="ml-3 group-hover:text-white transition-colors capitalize">{v.replace('-', ' ')}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4 transition-opacity duration-300">
                    <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                      <input type="checkbox" checked={add2DShadow} onChange={(e) => setAdd2DShadow(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                      <span className="ml-3 group-hover:text-white transition-colors">Depth Shadows</span>
                    </label>
                    {add2DShadow && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[9px] text-white/40 uppercase font-bold">
                          <span>Strength</span>
                          <span>{shadowStrength}%</span>
                        </div>
                        <input 
                          type="range" 
                          min="0" 
                          max="100" 
                          value={shadowStrength} 
                          onChange={(e) => setShadowStrength(parseInt(e.target.value))}
                          disabled={isLoading}
                          className="w-full accent-brand-primary bg-white/10 rounded-lg h-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span>
                  Refinement
                </h3>
                <div className="flex flex-col gap-3">
                  <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                    <input type="checkbox" checked={removeText} onChange={(e) => setRemoveText(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                    <span className="ml-3 group-hover:text-white transition-colors">Remove Labels</span>
                  </label>
                  {is3D ? (
                    <>
                      <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                        <input type="checkbox" checked={addFurniture} onChange={(e) => setAddFurniture(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                        <span className="ml-3 group-hover:text-white transition-colors">Staged Furniture</span>
                      </label>
                      <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                        <input type="checkbox" checked={addCars} onChange={(e) => setAddCars(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                        <span className="ml-3 group-hover:text-white transition-colors">Add 3D Cars</span>
                      </label>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                          <input type="checkbox" checked={addTrees} onChange={(e) => setAddTrees(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                          <span className="ml-3 group-hover:text-white transition-colors">Add Trees / Shrubs</span>
                        </label>
                        <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                          <input type="checkbox" checked={addGrass} onChange={(e) => setAddGrass(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                          <span className="ml-3 group-hover:text-white transition-colors">Add Lawn / Grass</span>
                        </label>
                        {(addTrees || addGrass) && (
                          <div className="pl-7 space-y-1">
                            <div className="flex justify-between text-[9px] text-white/40 uppercase font-bold">
                              <span>Nature Opacity</span>
                              <span>{vegetationOpacity}%</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="100" 
                              value={vegetationOpacity} 
                              onChange={(e) => setVegetationOpacity(parseInt(e.target.value))}
                              disabled={isLoading}
                              className="w-full accent-brand-primary bg-white/10 rounded-lg h-1.5 cursor-pointer"
                            />
                          </div>
                        )}
                      </div>

                      {planCategory === 'floor-plan' && (
                        <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                          <input type="checkbox" checked={add2DFurniture} onChange={(e) => setAdd2DFurniture(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                          <span className="ml-3 group-hover:text-white transition-colors">2D Furniture</span>
                        </label>
                      )}
                      
                      <label className="flex items-center text-sm font-medium text-white/80 cursor-pointer group">
                        <input type="checkbox" checked={add2DCars} onChange={(e) => setAdd2DCars(e.target.checked)} disabled={isLoading} className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20" />
                        <span className="ml-3 group-hover:text-white transition-colors">Add 2D Cars</span>
                      </label>
                    </>
                  )}
                </div>
              </div>
            </div>

            {markers.length > 0 && (
              <div className="pt-6 border-t border-white/5 space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-500"></span>
                    Zone Editor
                  </h3>
                  <span className="text-[8px] text-white/30 uppercase font-bold">Cloud Synced</span>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  {markers.map((zone, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => setSelectedZoneIdx(idx)}
                      className={`flex flex-col sm:flex-row gap-4 items-start sm:items-center p-3 rounded-xl border transition-all cursor-pointer ${selectedZoneIdx === idx ? 'bg-brand-primary/10 border-brand-primary shadow-[0_0_15px_rgba(88,129,87,0.2)]' : 'bg-black/20 border-white/5 hover:border-white/20'}`}
                    >
                      <div className="shrink-0 flex flex-col items-center">
                        <span className={`text-[10px] font-bold uppercase mb-1 ${selectedZoneIdx === idx ? 'text-brand-primary' : 'text-white/40'}`}>
                          {selectedZoneIdx === idx ? 'Editing Zone' : 'Zone'} {idx + 1}
                        </span>
                        <div 
                          className="w-12 h-12 bg-black/40 rounded-lg border border-dashed border-white/20 flex items-center justify-center cursor-pointer hover:border-brand-primary transition-all overflow-hidden relative group"
                          onClick={(e) => { e.stopPropagation(); document.getElementById(`zone-ref-${idx}`)?.click(); }}
                        >
                          {zoneRefs[idx]?.previewUrl ? (
                            <>
                              <img src={zoneRefs[idx].previewUrl!} className="w-full h-full object-cover" alt="Ref" />
                              <button 
                                onClick={(e) => { e.stopPropagation(); clearZoneRef(idx); }}
                                className="absolute top-0 right-0 p-0.5 bg-red-500 rounded-bl-md opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <CloseIcon className="w-2.5 h-2.5 text-white" />
                              </button>
                            </>
                          ) : (
                            <UploadIcon className="w-5 h-5 text-white/20 group-hover:text-brand-primary" />
                          )}
                          <input 
                            id={`zone-ref-${idx}`} 
                            type="file" 
                            className="hidden" 
                            accept="image/*" 
                            onChange={(e) => handleZoneRefUpload(idx, e)} 
                          />
                        </div>
                        {zoneRefs[idx]?.previewUrl && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); setMarkingZoneIdx(idx); }}
                            className="mt-1 text-[8px] font-bold uppercase text-brand-primary hover:text-white transition-colors"
                          >
                            {zoneRefs[idx].markers.flat().length > 0 ? 'Edit Marks' : 'Add Marks'}
                          </button>
                        )}
                      </div>
                      <div className="flex-1 w-full space-y-2">
                        <div className="flex items-center gap-2">
                          <DebouncedInput 
                            type="text"
                            placeholder="Type material or room details..."
                            value={zoneMaterials[idx] || ''}
                            onFocus={() => { setLastFocusedZone(idx); setSelectedZoneIdx(idx); }}
                            onChange={(val) => updateZoneMaterial(idx, val)}
                            disabled={isLoading}
                            className={`w-full bg-black/40 border rounded-lg px-3 py-2.5 text-xs text-white outline-none transition-all placeholder:text-white/10 ${lastFocusedZone === idx ? 'border-brand-primary' : 'border-white/10'}`}
                          />
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleDeleteZone(idx); }}
                            className="p-2 text-white/20 hover:text-red-500 transition-colors"
                            title="Delete Zone"
                          >
                            <CloseIcon className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                           <span className="text-[8px] text-white/20 uppercase font-bold">{zone.length} markers</span>
                           {selectedZoneIdx === idx && <span className="text-[8px] text-brand-primary uppercase font-bold animate-pulse">● Active</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                  <button 
                    onClick={handleNewZone}
                    className="w-full py-2 border border-dashed border-white/10 rounded-xl text-[10px] font-bold uppercase text-white/30 hover:text-brand-primary hover:border-brand-primary transition-all"
                  >
                    + Create New Zone
                  </button>
                </div>
              </div>
            )}

            <div className="pt-6 border-t border-white/5 space-y-3">
              <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                Additional Details
              </h3>
              <DebouncedTextarea
                value={userPrompt}
                onChange={(val) => setUserPrompt(val)}
                placeholder="Custom details like 'Add a pool', 'Change all flooring to tile'..."
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs text-white focus:border-brand-primary outline-none transition-all placeholder:text-white/10 min-h-[80px] resize-none"
                disabled={isLoading}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-6 border-t border-white/5">
              <ProControls 
                isPro={isPro} 
                onProChange={setIsPro} 
                resolution={resolution} 
                onResolutionChange={setResolution}
                aspectRatio={aspectRatio}
                onAspectRatioChange={setAspectRatio}
                className="!space-y-4 flex-1 w-full sm:w-auto"
              />
              
              {/* Floating Action Button Container */}
              <div className={`transition-all duration-500 ${planFile ? 'fixed bottom-6 right-6 sm:bottom-10 sm:right-10 z-[100]' : 'w-full sm:w-auto'}`}>
                <button 
                  onClick={handleGenerate} 
                  disabled={!planFile || isLoading} 
                  className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 transform active:scale-95 ${planFile ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'w-full py-4 px-10'}`}
                >
                  <SparklesIcon className={`w-5 h-5 group-hover:scale-125 transition-transform ${isLoading ? 'animate-spin' : ''}`} />
                  <span className="uppercase tracking-widest text-xs whitespace-nowrap">
                    {isLoading ? 'Modeling...' : `Generate ${is3D ? '3D' : '2D'} Plan`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-black/20 p-6 rounded-2xl border border-white/10 shadow-xl h-full flex flex-col">
            <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-6 flex items-center gap-2">
                <PhotoIcon className="w-3 h-3 text-brand-primary" />
                Cloud Asset Library
            </h3>

            <div className="space-y-6 flex-1 overflow-y-auto pr-2 custom-scrollbar">
              <div className="space-y-3">
                <p className="text-[9px] text-white/30 uppercase font-bold tracking-tighter">Reference Vehicle</p>
                <div 
                  className="relative aspect-video bg-black/40 border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center cursor-pointer hover:border-brand-primary transition-all overflow-hidden group"
                  onClick={() => vehicleInputRef.current?.click()}
                >
                  {vehiclePreview ? (
                    <>
                      <img src={vehiclePreview} className="w-full h-full object-contain" alt="Custom vehicle" />
                      <button 
                        onClick={(e) => { e.stopPropagation(); setVehicleAsset(null); setVehiclePreview(null); }}
                        className="absolute top-2 right-2 bg-red-500 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <CloseIcon className="w-3 h-3 text-white" />
                      </button>
                    </>
                  ) : (
                    <div className="text-center">
                      <UploadIcon className="w-6 h-6 mx-auto text-white/20 mb-2" />
                      <p className="text-[9px] text-white/40 uppercase font-bold">Upload Custom Car</p>
                    </div>
                  )}
                  <input type="file" ref={vehicleInputRef} onChange={handleVehicleUpload} className="hidden" accept="image/*" />
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-white/5">
                <p className="text-[9px] text-white/30 uppercase font-bold tracking-tighter">Surface Presets</p>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_MATERIALS.map((mat) => (
                    <button
                      key={mat.name}
                      onClick={() => selectMaterial(mat.name)}
                      className="group flex items-center gap-2 p-1.5 bg-black/30 border border-white/5 rounded-lg hover:border-brand-primary hover:bg-brand-primary/10 transition-all text-left"
                    >
                      <div className="w-8 h-8 rounded-md border border-white/10 shadow-inner group-hover:scale-110 transition-transform" style={{ backgroundColor: mat.color }}></div>
                      <p className="text-[10px] text-white font-semibold truncate leading-tight flex-1">{mat.name}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-white/5">
                <div className="flex items-center justify-between">
                  <p className="text-[9px] text-white/30 uppercase font-bold tracking-tighter">Cloud Textures</p>
                  <button onClick={() => setIsAddingMaterial(!isAddingMaterial)} className="text-[9px] text-brand-primary hover:text-white transition-colors font-bold uppercase">
                    {isAddingMaterial ? 'Cancel' : '+ New'}
                  </button>
                </div>

                {isAddingMaterial && (
                  <div className="bg-black/40 p-3 rounded-lg border border-brand-primary/20 space-y-3">
                    <div 
                      className="w-full aspect-square bg-black/40 border border-dashed border-white/10 rounded flex items-center justify-center cursor-pointer hover:border-brand-primary transition-colors overflow-hidden"
                      onClick={() => materialInputRef.current?.click()}
                    >
                      {newMaterialPreview ? (
                        <img src={newMaterialPreview} className="w-full h-full object-cover" alt="texture" />
                      ) : (
                        <p className="text-[8px] text-white/30 uppercase">Upload Texture</p>
                      )}
                      <input type="file" ref={materialInputRef} onChange={handleCustomMaterialUpload} className="hidden" accept="image/*" />
                    </div>
                    <input 
                      type="text" placeholder="Name..." value={newMaterialName}
                      onChange={(e) => setNewMaterialName(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded px-2 py-1 text-[10px] text-white"
                    />
                    <button onClick={saveCustomMaterial} disabled={!newMaterialName.trim() || !newMaterialFile} className="w-full bg-brand-primary text-white text-[9px] font-bold py-1.5 rounded uppercase disabled:opacity-30">Save</button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {localMaterials.map((mat, i) => (
                    <div key={i} className="relative group">
                      <button onClick={() => selectMaterial(mat.name)} className="w-full flex items-center gap-2 p-1.5 bg-black/30 border border-white/5 rounded-lg hover:border-brand-primary transition-all">
                        <div className="w-8 h-8 rounded-md border border-white/10 overflow-hidden shrink-0">
                          {mat.image_url && <img src={mat.image_url} className="w-full h-full object-cover" alt={mat.name} />}
                        </div>
                        <p className="text-[10px] text-white font-semibold truncate leading-tight">{mat.name}</p>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* ... keeping the marker zone modal as is ... */}
    </div>
  );
};
