
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { DebouncedInput, DebouncedTextarea } from '../components/DebouncedInput';
import { useToast } from '../components/Toast';
import { editImage, extractFurnitureDescription } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithLines } from '../utils/imageUtils';
import { PhotoIcon, CloseIcon, UploadIcon } from '../components/icons';

const interiorStyles = [
  { name: 'Minimalism', description: 'Focuses on essential elements, clean lines, a monochromatic palette, and functional simplicity.' },
  { name: 'Palm Springs', description: 'Vibrant mid-century modern desert chic, featuring retro patterns, pops of color, and airy layouts.' },
  { name: 'French Provincial', description: 'Rustic elegance with ornate woodwork, soft warm tones, and refined country charm.' },
  { name: 'Classic Hamptons', description: 'Timeless coastal luxury, navy and white color schemes, natural textures, and traditional detailing.' },
  { name: 'Japandi', description: 'A blend of Japanese minimalism and Scandinavian functionality focusing on natural materials and calm spaces.' },
  { name: 'Transitional', description: 'A balanced mix of traditional elegance and modern lines.' },
  { name: 'Organic Modern', description: 'Clean, contemporary layouts softened by raw textures and earthy tones.' },
  { name: 'Mid-Century Modern', description: 'Iconic 1950s-inspired design featuring tapered legs and geometric shapes.' },
  { name: 'Modern Farmhouse', description: 'Rustic yet refined style using exposed beams and black metal accents.' },
  { name: 'Industrial', description: 'Raw, edgy look featuring exposed brick, concrete, and metal piping.' },
  { name: 'Scandinavian', description: 'Bright, functional style centered on "Hygge" and airy layouts.' },
  { name: 'Bohemian (Boho)', description: 'Eclectic, free-spirited style defined by global patterns.' },
  { name: 'Maximalist', description: 'A "more is more" approach using bold colors and rich patterns.' },
  { name: 'Modern Coastal', description: 'Breezy style using linen fabrics and light-washed woods.' },
  { name: 'Other', description: 'Custom style defined by user.' },
];

const aspectRatios = [
  { label: '16:9', value: '16:9' },
  { label: '3:2', value: '3:2' },
  { label: '4:3', value: '4:3' },
  { label: '1:1', value: '1:1' },
  { label: '3:4', value: '3:4' },
  { label: '9:16', value: '9:16' },
  { label: '2:1', value: '2:1' },
];

const viewOptions = [1, 2, 3, 4];

interface ReferenceItemDef {
  text: string;
  image: ImageFile | null;
  previewUrl: string | null;
  markerIndex?: number; // Link to a placement marker
}

interface SourceAsset {
  id: string;
  image: ImageFile;
  previewUrl: string;
  description: string;
}

interface MaterialsState {
  floors: ReferenceItemDef;
  ceiling: ReferenceItemDef;
  walls: ReferenceItemDef;
  lighting: ReferenceItemDef;
}

interface FurnitureState {
  item1: ReferenceItemDef;
  item2: ReferenceItemDef;
  item3: ReferenceItemDef;
  item4: ReferenceItemDef;
  item5: ReferenceItemDef;
}

const initialItemDef: ReferenceItemDef = { text: '', image: null, previewUrl: null, markerIndex: -1 };

const ReferenceItemInput: React.FC<{ 
  label: string, 
  field: string, 
  stateType: 'materials' | 'furniture', 
  data: ReferenceItemDef,
  markers: { x: number, y: number }[][],
  updateItem: (stateType: 'materials' | 'furniture', field: string, updates: Partial<ReferenceItemDef>) => void,
  handleItemImageUpload: (stateType: 'materials' | 'furniture', field: string, file: File) => void,
  clearItemImage: (stateType: 'materials' | 'furniture', field: string) => void
}> = ({ label, field, stateType, data, markers, updateItem, handleItemImageUpload, clearItemImage }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isFurniture = stateType === 'furniture';
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center px-1">
        <label className="text-[9px] text-white/40 uppercase font-bold">{label}</label>
        {isFurniture && (
          <div className="flex items-center gap-1">
            <span className="text-[8px] text-white/30 uppercase font-bold">Pos:</span>
            <select 
              value={data.markerIndex} 
              onChange={(e) => updateItem(stateType, field, { markerIndex: parseInt(e.target.value) })} 
              className="bg-black/30 text-[9px] text-brand-primary font-bold border-none outline-none py-0 px-1 rounded cursor-pointer max-w-[80px] truncate"
            >
              <option value={-1}>Auto</option>
              {markers.map((_, idx) => (
                <option key={idx} value={idx}>Point {idx + 1}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <DebouncedInput 
            type="text" 
            placeholder={`Describe ${label.toLowerCase()}...`} 
            className="w-full bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs text-white focus:border-brand-primary outline-none pr-10" 
            value={data.text} 
            onChange={(val) => updateItem(stateType, field, { text: val })} 
          />
          <button onClick={() => fileInputRef.current?.click()} className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded transition-colors ${data.image ? 'text-brand-primary' : 'text-white/20 hover:text-white/40'}`}><PhotoIcon className="w-4 h-4" /></button>
          <input type="file" className="hidden" ref={fileInputRef} accept="image/*" onChange={(e) => e.target.files?.[0] && handleItemImageUpload(stateType, field, e.target.files[0])} />
        </div>
        {data.previewUrl && (
          <div className="relative group shrink-0">
            <img src={data.previewUrl} className="w-8 h-8 rounded object-cover border border-white/10" alt="Ref" />
            <button onClick={() => clearItemImage(stateType, field)} className="absolute -top-1 -right-1 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"><CloseIcon className="w-2 h-2 text-white" /></button>
          </div>
        )}
      </div>
    </div>
  );
};

export const InteriorFitOutPage: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImages, setResultImages] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Markers for placement: each click creates a 1-point "zone" to get a number
  const [markers, setMarkers] = useState<{ x: number, y: number }[][]>([]);

  const [sourceAssets, setSourceAssets] = useState<SourceAsset[]>([]);
  const [activeSourceIndex, setActiveSourceIndex] = useState<number>(0);
  const [isAnalyzingFurniture, setIsAnalyzingFurniture] = useState<boolean>(false);

  const [userPrompt, setUserPrompt] = useState<string>('');
  const [selectedStyle, setSelectedStyle] = useState<string>(interiorStyles[0].name);
  const [customStyle, setCustomStyle] = useState<string>('');
  const [selectedAspectRatio, setSelectedAspectRatio] = useState<string>('1:1');
  const [numViews, setNumViews] = useState<number>(1);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();

  const [materials, setMaterials] = useState<MaterialsState>({
    floors: { ...initialItemDef }, 
    ceiling: { ...initialItemDef },
    walls: { ...initialItemDef },
    lighting: { ...initialItemDef },
  });

  const [furniture, setFurniture] = useState<FurnitureState>({
    item1: { ...initialItemDef }, item2: { ...initialItemDef },
    item3: { ...initialItemDef }, item4: { ...initialItemDef }, item5: { ...initialItemDef },
  });

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      sourceAssets.forEach(asset => URL.revokeObjectURL(asset.previewUrl));
      ([...Object.values(materials), ...Object.values(furniture)] as ReferenceItemDef[]).forEach(m => {
        if (m.previewUrl) URL.revokeObjectURL(m.previewUrl);
      });
    };
  }, [previewUrl, sourceAssets, materials, furniture]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setResultImages([]);
      setError(null);
      setMarkers([]);
      try {
        const imageFile = await fileToImageFile(file);
        setOriginalImage(imageFile);
      } catch (err) {
        setError('Could not process the image file.');
      }
    }
  };

  const handleAddMarker = useCallback((pos: { x: number, y: number }) => {
    // Treat each click as a new 1-point marker group to get a unique number
    setMarkers(prev => [...prev, [pos]]);
  }, []);

  const handleAnalyzeFurniture = async (index: number) => {
    const asset = sourceAssets[index];
    if (!asset) return;
    
    setIsAnalyzingFurniture(true);
    try {
      const desc = await extractFurnitureDescription(asset.image);
      setSourceAssets(prev => prev.map((a, i) => i === index ? { ...a, description: desc } : a));
    } catch (err) {
      console.error("Failed to analyze furniture", err);
    } finally {
      setIsAnalyzingFurniture(false);
    }
  };

  const handleRefViewChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      try {
        const imageFile = await fileToImageFile(file);
        const newAsset: SourceAsset = {
          id: Math.random().toString(36).substr(2, 9),
          image: imageFile,
          previewUrl: URL.createObjectURL(file),
          description: ''
        };
        
        setSourceAssets(prev => {
          const next = [...prev, newAsset].slice(0, 3);
          setActiveSourceIndex(next.length - 1);
          return next;
        });
        
        setTimeout(() => handleAnalyzeFurniture(sourceAssets.length), 100);
      } catch (err) {
        console.error("Failed to process source image", err);
      }
    }
  };

  const removeSourceAsset = (index: number) => {
    setSourceAssets(prev => {
      const next = [...prev];
      URL.revokeObjectURL(next[index].previewUrl);
      next.splice(index, 1);
      return next;
    });
    if (activeSourceIndex >= index && activeSourceIndex > 0) {
      setActiveSourceIndex(activeSourceIndex - 1);
    }
  };

  const updateItem = useCallback((stateType: 'materials' | 'furniture', field: string, updates: Partial<ReferenceItemDef>) => {
    const setFn = stateType === 'materials' ? setMaterials : setFurniture;
    setFn((prev: any) => ({ ...prev, [field]: { ...prev[field], ...updates } }));
  }, []);

  const handleItemImageUpload = async (stateType: 'materials' | 'furniture', field: string, file: File) => {
    try {
      const imageFile = await fileToImageFile(file);
      const url = URL.createObjectURL(file);
      updateItem(stateType, field, { image: imageFile, previewUrl: url });
    } catch (err) { console.error(err); }
  };

  const clearItemImage = useCallback((stateType: 'materials' | 'furniture', field: string) => {
    const currentItems = stateType === 'materials' ? materials : furniture;
    const item = (currentItems as any)[field];
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    updateItem(stateType, field, { image: null, previewUrl: null });
  }, [materials, furniture, updateItem]);

  const handleGenerate = useCallback(async () => {
    if (!originalImage) {
      setError('Please upload a target room image.');
      return;
    }
    
    setIsLoading(true);
    setResultImages([]);
    setError(null);

    const generatedResults: string[] = [];

    try {
      const styleToUse = selectedStyle === 'Other' ? customStyle : selectedStyle;
      const styleInfo = interiorStyles.find(s => s.name === selectedStyle);
      const styleDescription = selectedStyle === 'Other' ? `Custom style: ${customStyle}` : (styleInfo?.description || '');
      
      const matParts: string[] = [];
      const furnitureParts: string[] = [];
      const additionalImages: { label: string, image: ImageFile }[] = [];

      const masterRole = "ACT AS A 3D SPATIAL ENGINE. ";
      const geometryConstraint = "MANDATORY ARCHITECTURAL LOCK: Image 1 is the MASTER TEMPLATE. You MUST preserve all walls, window locations, floor height, and ceiling details with 100% consistency. DO NOT morph the room structure. ";
      const assetLock = "ASSET PERSISTENCE: Every furniture piece injected must maintain scale and perspective across all views. ";

      for (let i = 0; i < sourceAssets.length; i++) {
        const asset = sourceAssets[i];
        additionalImages.push({ 
          label: `FURNITURE SOURCE ${i + 1}`, 
          image: asset.image 
        });
      }

      Object.entries(materials).forEach(([key, def]: [string, any]) => {
        if (def.text || def.image) {
          let desc = `${key}: ${def.text}`;
          if (def.image) {
            desc += ` (Extract texture from reference)`;
            additionalImages.push({ label: `${key} reference asset`, image: def.image });
          }
          matParts.push(desc);
        }
      });

      Object.entries(furniture).forEach(([key, def]: [string, any]) => {
        if (def.text || def.image) {
          let desc = `${key}: ${def.text}`;
          if (def.markerIndex && def.markerIndex >= 0) {
            desc += ` (MANDATORY: Place this item EXACTLY at the coordinate marked by Point ${def.markerIndex + 1} in Image 1)`;
          }
          if (def.image) {
            desc += ` (Inject this exact asset model)`;
            additionalImages.push({ label: `${key} reference asset`, image: def.image });
          }
          furnitureParts.push(desc);
        }
      });
      
      const spatialLogic = "AUTOMATIC DEPTH MAPPING: Infer the floor plane and room boundaries from the scene. ";

      const matTxt = matParts.length > 0 ? `. Apply Materials: ${matParts.join('; ')}` : '';
      const furnTxt = furnitureParts.length > 0 ? `. Inject Furniture: ${furnitureParts.join('; ')}` : '';
      const refinement = userPrompt.trim() ? `. Instruction: ${userPrompt.trim()}` : '';
      
      const apiRatio = aspectRatios.find(r => r.label === selectedAspectRatio)?.value as any || '1:1';

      const cameraOffsets = [
        "Master View: Standard eye-level lens.",
        "Rotation 1: Move the camera 30 degrees to the left.",
        "Rotation 2: High-angle view from corner.",
        "Rotation 3: Low-angle close-up."
      ];

      // Draw markers on image for AI reference
      const targetWithMarkers = markers.length > 0 
        ? await drawImageWithLines(originalImage, markers, true) 
        : originalImage;

      for (let i = 0; i < numViews; i++) {
        const cameraInstruction = numViews > 1 ? `. ${cameraOffsets[i]}` : '';
        const prompt = `${masterRole}${geometryConstraint}${assetLock}${spatialLogic} Apply ${styleToUse} design. ${styleDescription}${matTxt}${furnTxt}${refinement}${cameraInstruction}. Render photorealistic results. MANDATORY: The final output must NOT show the cyan numbered markers from Image 1.`;
        
        const result = await editImage(targetWithMarkers, prompt, isPro, resolution, apiRatio, additionalImages);
        generatedResults.push(result);
        setResultImages([...generatedResults]); 
      }
      showToast(`Successfully generated ${numViews} interior view${numViews > 1 ? 's' : ''}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An error occurred.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, userPrompt, selectedStyle, selectedAspectRatio, numViews, isPro, resolution, sourceAssets, materials, furniture, markers]);

  const activeAsset = sourceAssets[activeSourceIndex];

  return (
    <div className="space-y-8 pb-12">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
        <div className="space-y-4">
          <PhotoUploader 
            previewUrl={previewUrl} 
            onFileChange={handleFileChange} 
            isLoading={isLoading} 
            markersEnabled={true}
            markers={markers}
            onAddMarker={handleAddMarker}
            onClearMarkers={() => setMarkers([])}
            onUndo={() => setMarkers(prev => prev.slice(0, -1))}
            previewMode="lines"
            showNumbers={true}
            title="Target Room"
          />
          <p className="text-[10px] text-white/30 text-center uppercase tracking-widest italic">
            Click on the room image to drop placement markers for furniture items.
          </p>
        </div>
        <ResultDisplay image={resultImages} isLoading={isLoading} error={error} />
      </div>

      <div className="w-full max-w-6xl mx-auto space-y-6">
        <div className="bg-black/20 border border-white/10 p-5 rounded-2xl">
          <div className="flex flex-col md:flex-row gap-6 items-start">
            <div className="w-full md:w-64 shrink-0 space-y-4">
              <h2 className="text-xl font-semibold text-white truncate">Furniture Sources</h2>
              <div className="grid grid-cols-3 gap-2">
                {sourceAssets.map((asset, i) => (
                  <div key={asset.id} className="relative group">
                    <button 
                      onClick={() => setActiveSourceIndex(i)}
                      className={`w-full aspect-square rounded-lg border-2 transition-all overflow-hidden bg-black/40 ${activeSourceIndex === i ? 'border-brand-primary shadow-lg shadow-brand-primary/20' : 'border-white/10 hover:border-white/30'}`}
                    >
                      <img src={asset.previewUrl} className="w-full h-full object-cover" alt={`Source ${i+1}`} />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); removeSourceAsset(i); }} 
                      className="absolute -top-1 -right-1 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <CloseIcon className="w-3 h-3 text-white" />
                    </button>
                  </div>
                ))}
                {sourceAssets.length < 3 && (
                  <button 
                    onClick={() => document.getElementById('ref-upload-input')?.click()}
                    className="w-full aspect-square rounded-lg border-2 border-dashed border-white/10 flex items-center justify-center text-white/20 hover:text-white/40 hover:border-white/20 transition-all bg-black/20"
                  >
                    <UploadIcon className="w-6 h-6" />
                  </button>
                )}
                <input id="ref-upload-input" type="file" className="hidden" accept="image/*" onChange={handleRefViewChange} />
              </div>

              {activeAsset && (
                <div className="mt-4">
                   <PhotoUploader 
                    title={`Asset Reference`} 
                    previewUrl={activeAsset.previewUrl} 
                    onFileChange={() => {}} 
                    isLoading={isLoading} 
                    markersEnabled={false}
                    markers={[]} 
                    onAddMarker={() => {}}
                    onClearMarkers={() => {}} 
                  />
                </div>
              )}
            </div>

            <div className="flex-1 w-full space-y-4 pt-10">
              <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                    Furniture Analysis
                  </h3>
                  {activeAsset && (
                    <button 
                      onClick={() => handleAnalyzeFurniture(activeSourceIndex)}
                      disabled={isAnalyzingFurniture}
                      className="text-[9px] bg-brand-primary/20 hover:bg-brand-primary text-white font-bold px-2 py-1 rounded transition-colors uppercase tracking-widest disabled:opacity-30"
                    >
                      {isAnalyzingFurniture ? 'Updating...' : 'Auto-Describe Asset'}
                    </button>
                  )}
                </div>
                <p className="text-xs text-white/50 leading-relaxed mb-3">
                  Upload furniture references above. Match catalog items to numbered markers on the target room image for precise placement.
                </p>
              </div>

              {activeAsset && (
                <div className="bg-black/40 border border-white/5 p-4 rounded-xl">
                  <label className="block text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-2 flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${isAnalyzingFurniture ? 'bg-yellow-500 animate-pulse' : 'bg-brand-primary'}`}></span>
                    Asset Specification
                  </label>
                  <DebouncedTextarea
                    value={activeAsset.description}
                    onChange={(desc) => {
                      setSourceAssets(prev => prev.map((a, i) => i === activeSourceIndex ? { ...a, description: desc } : a));
                    }}
                    placeholder={isAnalyzingFurniture ? "Analyzing architecture of furniture..." : "Refine asset description..."}
                    className="w-full bg-black/20 border border-white/10 rounded-lg p-3 text-[14px] text-white/80 focus:border-brand-primary outline-none min-h-[100px] transition-all"
                    disabled={isLoading || isAnalyzingFurniture}
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-black/20 border border-white/10 p-5 rounded-2xl h-fit">
              <label className="block text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span> Style Archetype
              </label>
              <select value={selectedStyle} onChange={(e) => setSelectedStyle(e.target.value)} disabled={isLoading} className={`w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none ${selectedStyle === 'Other' ? 'mb-4' : 'mb-6'}`}>
                {/* Fixed: Access the name property for objects in interiorStyles mapping */}
                {interiorStyles.map((style) => ( <option key={style.name} value={style.name}>{style.name}</option> ))}
              </select>

              {selectedStyle === 'Other' && (
                <DebouncedInput 
                  type="text"
                  value={customStyle}
                  onChange={(val) => setCustomStyle(val)}
                  placeholder="Type your custom style..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none mb-6 animate-in fade-in slide-in-from-top-2"
                  disabled={isLoading}
                />
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-3">
                  <label className="block text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span> Ratio
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {aspectRatios.map((ratio) => (
                      <button
                        key={ratio.label}
                        onClick={() => setSelectedAspectRatio(ratio.label)}
                        className={`px-1 py-1 text-[9px] font-bold rounded border transition-all ${
                          selectedAspectRatio === ratio.label 
                          ? 'bg-brand-primary border-brand-primary text-white' 
                          : 'bg-black/40 border-white/10 text-white/40 hover:text-white/60'
                        }`}
                      >
                        {ratio.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="block text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span> Views
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {viewOptions.map((v) => (
                      <button
                        key={v}
                        onClick={() => setNumViews(v)}
                        className={`px-1 py-1 text-[9px] font-bold rounded border transition-all ${
                          numViews === v 
                          ? 'bg-brand-primary border-brand-primary text-white' 
                          : 'bg-black/40 border-white/10 text-white/40 hover:text-white/60'
                        }`}
                      >
                        {v} View{v > 1 ? 's' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-black/20 border border-white/10 p-5 rounded-2xl h-fit">
              <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-500"></span> Furniture Catalog
              </h3>
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map(i => ( 
                  <ReferenceItemInput 
                    key={`f-${i}`} 
                    label={`Item ${i}`} 
                    field={`item${i}`} 
                    stateType="furniture" 
                    data={(furniture as any)[`item${i}`]} 
                    markers={markers}
                    updateItem={updateItem}
                    handleItemImageUpload={handleItemImageUpload}
                    clearItemImage={clearItemImage}
                  /> 
                ))}
              </div>
            </div>
          </div>
          <div className="lg:col-span-8">
            <div className="bg-black/20 border border-white/10 p-5 rounded-2xl">
              <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-4 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span> Finish Mapping
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <ReferenceItemInput label="Floors" field="floors" stateType="materials" data={materials.floors} markers={markers} updateItem={updateItem} handleItemImageUpload={handleItemImageUpload} clearItemImage={clearItemImage} />
                <ReferenceItemInput label="Ceiling" field="ceiling" stateType="materials" data={materials.ceiling} markers={markers} updateItem={updateItem} handleItemImageUpload={handleItemImageUpload} clearItemImage={clearItemImage} />
                <ReferenceItemInput label="Walls" field="walls" stateType="materials" data={materials.walls} markers={markers} updateItem={updateItem} handleItemImageUpload={handleItemImageUpload} clearItemImage={clearItemImage} />
                <ReferenceItemInput label="Lighting" field="lighting" stateType="materials" data={materials.lighting} markers={markers} updateItem={updateItem} handleItemImageUpload={handleItemImageUpload} clearItemImage={clearItemImage} />
              </div>
            </div>
          </div>
        </div>

        <GeneratePanel 
          prompt={userPrompt} setPrompt={setUserPrompt} onGenerate={handleGenerate} isLoading={isLoading} 
          isReady={!!originalImage} placeholder="Any specific placement or rotation details..."
          buttonText={numViews > 1 ? `Render ${numViews} Views` : "Render Interior Design"} 
          loadingButtonText={numViews > 1 ? `View ${resultImages.length + 1}/${numViews}: Projecting Assets...` : "Projecting Assets..."}
          isPro={isPro} onProChange={setIsPro} resolution={resolution} onResolutionChange={setResolution}
        />
      </div>
    </div>
  );
};
