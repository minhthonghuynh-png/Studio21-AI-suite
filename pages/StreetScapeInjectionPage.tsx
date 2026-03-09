
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { useToast } from '../components/Toast';
import { editImage } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithLines } from '../utils/imageUtils';
import { SparklesIcon } from '../components/icons';

type ToolMode = 'vector' | 'area';

export const StreetScapeInjectionPage: React.FC = () => {
  const [streetImage, setStreetImage] = useState<ImageFile | null>(null);
  const [streetPreviewUrl, setStreetPreviewUrl] = useState<string | null>(null);
  const [houseImage, setHouseImage] = useState<ImageFile | null>(null);
  const [housePreviewUrl, setHousePreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTool, setActiveTool] = useState<ToolMode>('area');
  const [placementZones, setPlacementZones] = useState<{ x: number, y: number }[][]>([]);
  const [perspectiveMarkersA, setPerspectiveMarkersA] = useState<{ x: number, y: number }[]>([]);
  const [perspectiveMarkersB, setPerspectiveMarkersB] = useState<{ x: number, y: number }[]>([]);
  
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");

  useEffect(() => {
    return () => {
      if (streetPreviewUrl) URL.revokeObjectURL(streetPreviewUrl);
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
    };
  }, [streetPreviewUrl, housePreviewUrl]);

  const handleStreetFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (streetPreviewUrl) URL.revokeObjectURL(streetPreviewUrl);
      setStreetPreviewUrl(URL.createObjectURL(file));
      setPlacementZones([]);
      setPerspectiveMarkersA([]);
      try {
        const imageFile = await fileToImageFile(file);
        setStreetImage(imageFile);
      } catch (err) {
        setError('Could not process street photo.');
      }
    }
  };

  const handleHouseFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (housePreviewUrl) URL.revokeObjectURL(housePreviewUrl);
      setHousePreviewUrl(URL.createObjectURL(file));
      setPerspectiveMarkersB([]);
      try {
        const imageFile = await fileToImageFile(file);
        setHouseImage(imageFile);
      } catch (err) {
        setError('Could not process house design photo.');
      }
    }
  };

  const handleAddStreetMarker = (pos: { x: number, y: number }) => {
    if (activeTool === 'vector') {
      if (perspectiveMarkersA.length < 2) {
        setPerspectiveMarkersA(prev => [...prev, pos]);
      } else {
        setActiveTool('area');
        handleNewArea(pos);
      }
    } else {
      setPlacementZones(prev => {
        const next = [...prev];
        if (next.length === 0) return [[pos]];
        const lastIdx = next.length - 1;
        next[lastIdx] = [...next[lastIdx], pos];
        return next;
      });
    }
  };

  const handleNewArea = (initialPos?: { x: number, y: number }) => {
    setPlacementZones(prev => {
      if (prev.length > 0 && prev[prev.length - 1].length < 2 && !initialPos) return prev;
      return [...prev, initialPos ? [initialPos] : []];
    });
  };

  const handleGenerate = useCallback(async () => {
    if (!streetImage || !houseImage) {
      setError('Please upload both target and design images.');
      return;
    }
    
    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const validZones = placementZones.filter(z => z.length > 1);
      const allMarkers = [...validZones];
      if (perspectiveMarkersA.length > 0) allMarkers.push(perspectiveMarkersA);
      
      const targetWithLines = await drawImageWithLines(streetImage, allMarkers, true);
      
      let houseWithLines = houseImage;
      if (perspectiveMarkersB.length > 0) {
        houseWithLines = await drawImageWithLines(houseImage, [perspectiveMarkersB], true);
      }

      // Updated prompt to strictly remove red markers
      const prompt = `ARCHITECTURAL VIRTUAL STAGING PROTOCOL:
      TARGET: Image 1 (Street Scene). 
      ASSET: Reference Image (House Design).
      
      INSTRUCTIONS:
      1. EXTRACT the house model from the Reference Image.
      2. ANALYZE the red orientation line (A-B) in both images to match camera angle and rotation.
      3. INJECT the extracted house model into the red-shaded polygon AREA(S) in Image 1. 
      4. Treat the red polygon boundary as the exact footprint where the house sits on the ground.
      5. Correct for 3D perspective so the building looks physically present in that specific lot.
      6. Match lighting, shadows, and environment details for photorealism.
      7. MANDATORY: The final image must NOT show any of the red marks, red lines, or polygon overlays. It must be a clean final photograph.
      
      Details: ${userPrompt.trim() || 'Photorealistic high-end visualization.'}`;

      const result = await editImage(
        targetWithLines, 
        prompt, 
        isPro, 
        resolution, 
        aspectRatio, 
        [{ label: "New Building Asset", image: houseWithLines }]
      );
      setResultImage(result);
      showToast('Streetscape injection completed.', 'success');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Visual projection failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [streetImage, houseImage, placementZones, perspectiveMarkersA, perspectiveMarkersB, userPrompt, isPro, resolution]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
        <div className="space-y-4">
          <div className="flex gap-2 p-1 bg-black/20 rounded-lg w-fit border border-white/5">
             <button 
                onClick={() => setActiveTool('area')}
                className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${activeTool === 'area' ? 'bg-brand-primary text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
             >
                1. Mark Placement Area
             </button>
             <button 
                onClick={() => setActiveTool('vector')}
                className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${activeTool === 'vector' ? 'bg-brand-primary text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
             >
                2. Set Orientation Line
             </button>
          </div>

          <PhotoUploader 
            title="Street View (Target)"
            previewUrl={streetPreviewUrl} 
            onFileChange={handleStreetFileChange} 
            isLoading={isLoading} 
            markersEnabled={true}
            markers={[...placementZones, perspectiveMarkersA]}
            onAddMarker={handleAddStreetMarker}
            onClearMarkers={() => {
              setPlacementZones([]);
              setPerspectiveMarkersA([]);
            }}
            onNewZone={activeTool === 'area' ? () => handleNewArea() : undefined}
            previewMode="lines" 
            showNumbers={true}
          />
          
          <div className="bg-black/20 p-4 rounded-xl border border-white/5 flex gap-4 items-center">
            <div className="flex-1">
              <h4 className="text-[10px] font-bold text-brand-primary uppercase tracking-widest mb-1">Instruction</h4>
              <p className="text-[10px] text-white/50">
                {activeTool === 'area' 
                  ? "Click to draw the building footprint. Markers will be hidden in the final result."
                  : "Draw a single A-B line to set the building's front-facing perspective."}
              </p>
            </div>
            {activeTool === 'area' && (
              <button 
                onClick={() => handleNewArea()}
                className="bg-brand-primary/20 hover:bg-brand-primary/40 text-brand-primary text-[10px] font-bold px-3 py-1.5 rounded border border-brand-primary/30 transition-all uppercase"
              >
                + New Area
              </button>
            )}
          </div>
        </div>
        <ResultDisplay image={resultImage} isLoading={isLoading} error={error} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <PhotoUploader 
            title="Design Model (Asset)"
            previewUrl={housePreviewUrl} 
            onFileChange={handleHouseFileChange} 
            isLoading={isLoading} 
            markersEnabled={true}
            markers={[perspectiveMarkersB]}
            onAddMarker={(pos) => {
              if (perspectiveMarkersB.length < 2) setPerspectiveMarkersB(p => [...p, pos]);
            }}
            onClearMarkers={() => setPerspectiveMarkersB([])}
            previewMode="lines" 
            showNumbers={true}
          />
        </div>

        <div className="lg:col-span-8">
          <GeneratePanel 
            prompt={userPrompt} 
            setPrompt={setUserPrompt} 
            onGenerate={handleGenerate} 
            isLoading={isLoading} 
            isReady={!!streetImage && !!houseImage} 
            placeholder="Add context details. Markers will be removed automatically."
            buttonText="Visualize Project" 
            loadingButtonText="Projecting 3D Model..."
            isPro={isPro} 
            onProChange={setIsPro} 
            resolution={resolution} 
            onResolutionChange={setResolution}
            aspectRatio={aspectRatio}
            onAspectRatioChange={setAspectRatio}
          />
        </div>
      </div>
    </div>
  );
};
