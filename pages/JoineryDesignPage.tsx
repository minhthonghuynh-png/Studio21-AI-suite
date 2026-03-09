
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { useToast } from '../components/Toast';
import { generateJoinery3D } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';

const joineryStyles = [
  'Modern Minimalist (Sleek Handleless)',
  'Classic Shaker (White Paint)',
  'Warm Timber (American Oak)',
  'Luxury Dark Walnut',
  'Industrial Steel & Wood',
  'Scandi Birch Plywood',
  'Contemporary Matte Black',
];

export const JoineryDesignPage: React.FC = () => {
  const [sourceImage, setSourceImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string>(joineryStyles[0]);
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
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
        setSourceImage(imageFile);
      } catch (err) {
        setError('Could not process the joinery drawing.');
      }
    }
  };

  const handleGenerate = useCallback(async () => {
    if (!sourceImage) {
      setError('Please upload a joinery drawing.');
      return;
    }
    
    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const prompt = `Convert this technical shop drawing into a photorealistic 3D visualization. 
      Specific requirements: ${userPrompt.trim() || 'Focus on high-quality textures and realistic ambient lighting.'}
      Strictly follow the joinery design, cabinet layouts, and hardware placement shown in the drawing.`;
      
      const result = await generateJoinery3D(sourceImage, prompt, selectedStyle, isPro, resolution, aspectRatio);
      setResultImage(result);
      showToast('Joinery 3D render completed.', 'success');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Joinery rendering failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [sourceImage, selectedStyle, userPrompt, isPro, resolution, aspectRatio]);

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
        <PhotoUploader 
          title="2D Joinery Sketch"
          placeholderTitle="Upload Elevation/Section"
          placeholderSubtitle="Strict design fidelity mapping"
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={false}
          markers={[]}
          onAddMarker={() => {}}
          onClearMarkers={() => {}}
        />
        <ResultDisplay image={resultImage} isLoading={isLoading} error={error} />
      </div>

      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="bg-black/10 p-6 rounded-2xl border border-white/5 shadow-xl space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                Finish & Material
              </label>
              <select 
                value={selectedStyle} 
                onChange={(e) => setSelectedStyle(e.target.value)}
                disabled={isLoading}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-brand-primary transition-all"
              >
                {joineryStyles.map(style => <option key={style} value={style}>{style}</option>)}
              </select>
            </div>
            
            <div className="flex flex-col justify-end">
               <p className="text-[10px] text-white/40 italic leading-tight">
                 The AI will prioritize the dimensions and geometry of your drawing while applying the selected finish.
               </p>
            </div>
          </div>

          <GeneratePanel 
            prompt={userPrompt} 
            setPrompt={setUserPrompt} 
            onGenerate={handleGenerate} 
            isLoading={isLoading} 
            isReady={!!sourceImage} 
            placeholder="Additional Instructions: e.g. 'Add a marble countertop', 'Use brass hardware', 'Internal cabinet lighting'..."
            buttonText="Render Joinery 3D" 
            loadingButtonText="Building 3D Model..."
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
