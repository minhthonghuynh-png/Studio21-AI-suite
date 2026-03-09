
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { ProControls } from '../components/ProControls';
import { GeneratePanel } from '../components/GeneratePanel';
import { useToast } from '../components/Toast';
import { generateMap3D } from '../services/geminiService';
import { SparklesIcon } from '../components/icons';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';

type MapViewType = 'top-down' | 'axonometric' | 'perspective';
type RenderingStyle = 'photorealistic' | 'clay-model' | 'blueprint' | 'conceptual';

export const MapTo3DPage: React.FC = () => {
  const [mapImage, setMapImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [viewType, setViewType] = useState<MapViewType>('axonometric');
  const [style, setStyle] = useState<RenderingStyle>('photorealistic');
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setResultImage(null);
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setMapImage(imageFile);
      } catch (err) {
        setError('Could not process the map image.');
        setMapImage(null);
        setPreviewUrl(null);
      }
    }
  };

  const handleGenerate = useCallback(async () => {
    if (!mapImage) {
      setError('Please upload a Google Maps screenshot.');
      return;
    }
    
    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const customInstruction = userPrompt.trim() ? ` Additional Instruction: ${userPrompt.trim()}. ` : "";
      const prompt = `Act as an expert architectural 3D visualizer. Transform this 2D Google Maps screenshot into a stunning 3D architectural visualization.
      Style: ${style === 'clay-model' ? 'Monochrome clay model' : style === 'blueprint' ? 'Technical 3D blueprint' : style === 'conceptual' ? 'High-end conceptual art' : 'Photorealistic architectural render'}.
      View Angle: ${viewType === 'axonometric' ? 'Axonometric projection (45-degree angle)' : viewType === 'perspective' ? 'Cinematic low-angle perspective' : 'Top-down extruded 3D map'}.
      Instruction: Identify all building footprints, roads, and green spaces. Extrude buildings with realistic heights and architectural details. Add realistic lighting, soft shadows, and high-quality textures. Ensure terrain features like hills or water are represented in 3D.${customInstruction} Output a high-resolution professional rendering.`;

      const result = await generateMap3D(mapImage, prompt, isPro, resolution, aspectRatio);
      setResultImage(result);
      showToast('3D map generated successfully.', 'success');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'An error occurred during 3D generation.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [mapImage, viewType, style, userPrompt, isPro, resolution, aspectRatio]);

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PhotoUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={false}
          markers={[]}
          onAddMarker={() => {}}
          onClearMarkers={() => {}}
          title="Map Screenshot"
          placeholderTitle="Upload Map View"
          placeholderSubtitle="Google Maps Satellite or Map View"
        />
        <ResultDisplay 
          image={resultImage} 
          isLoading={isLoading} 
          error={error} 
        />
      </div>

      <div className="w-full max-w-5xl mx-auto space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Angle Selection */}
          <div className="bg-black/10 p-5 rounded-2xl border border-white/5 space-y-3">
            <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
              3D View Angle
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['top-down', 'axonometric', 'perspective'] as MapViewType[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setViewType(v)}
                  className={`px-3 py-2 rounded-lg text-xs font-bold capitalize transition-all border ${
                    viewType === v 
                      ? 'bg-brand-primary border-brand-primary text-white' 
                      : 'bg-black/20 border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  {v.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Style Selection */}
          <div className="bg-black/10 p-5 rounded-2xl border border-white/5 space-y-3">
            <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span>
              Rendering Style
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['photorealistic', 'clay-model', 'blueprint', 'conceptual'] as RenderingStyle[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setStyle(s)}
                  className={`px-3 py-2 rounded-lg text-xs font-bold capitalize transition-all border ${
                    style === s 
                      ? 'bg-brand-secondary border-brand-secondary text-white' 
                      : 'bg-black/20 border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  {s.replace('-', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-black/10 p-6 rounded-2xl border border-white/5 shadow-xl">
           <GeneratePanel 
             prompt={userPrompt}
             setPrompt={setUserPrompt}
             onGenerate={handleGenerate}
             isLoading={isLoading}
             isReady={!!mapImage}
             placeholder="Additional context: e.g. 'Add extra trees', 'Show as sunset', 'Make the water deep blue'..."
             buttonText="Generate 3D Map"
             loadingButtonText="Modeling 3D..."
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
