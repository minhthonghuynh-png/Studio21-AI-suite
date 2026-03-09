
import React, { useState, useCallback, useEffect } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { ProControls } from '../components/ProControls';
import { useToast } from '../components/Toast';
import { generateFlambientBlend } from '../services/geminiService';
import { fileToImageFile } from '../utils/imageUtils';
import { saveProjectToCloud } from '../services/storageService';
import type { ImageFile } from '../types';

export const FlambientEditorPage: React.FC = () => {
  const [ambientImage, setAmbientImage] = useState<ImageFile | null>(null);
  const [flashImage, setFlashImage] = useState<ImageFile | null>(null);
  const [ambientPreview, setAmbientPreview] = useState<string | null>(null);
  const [flashPreview, setFlashPreview] = useState<string | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(true);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (ambientPreview) URL.revokeObjectURL(ambientPreview);
      if (flashPreview) URL.revokeObjectURL(flashPreview);
    };
  }, [ambientPreview, flashPreview]);

  const handleAmbientChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const isRaw = file.name.toLowerCase().endsWith('.arw');
      setAmbientPreview(URL.createObjectURL(file));
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setAmbientImage(imageFile);
        if (isRaw) {
          setAmbientPreview(`data:${imageFile.mimeType};base64,${imageFile.base64}`);
        }
      } catch (err: any) {
        setError(err.message || 'Ambient image processing failed.');
      }
    }
  };

  const handleFlashChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const isRaw = file.name.toLowerCase().endsWith('.arw');
      setFlashPreview(URL.createObjectURL(file));
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setFlashImage(imageFile);
        if (isRaw) {
          setFlashPreview(`data:${imageFile.mimeType};base64,${imageFile.base64}`);
        }
      } catch (err: any) {
        setError(err.message || 'Flash image processing failed.');
      }
    }
  };

  const handleBlend = useCallback(async () => {
    if (!ambientImage || !flashImage) return;

    setIsLoading(true);
    setEditedImage(null);
    setError(null);

    try {
      const result = await generateFlambientBlend(ambientImage, flashImage, isPro, resolution, aspectRatio);
      setEditedImage(result);
      showToast('Flambient merge completed successfully.', 'success');
      saveProjectToCloud(result, 'Flambient Blend', 'flambient');
    } catch (err: any) {
      const msg = err.message || 'An error occurred.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [ambientImage, flashImage, isPro, resolution, aspectRatio]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="mb-8 text-center max-w-2xl mx-auto">
        <h2 className="text-3xl font-display font-bold text-brand-dark mb-2 uppercase tracking-tight">Flambient Photo Editor</h2>
        <p className="text-white/60 text-sm">
          Combine Ambient and Flash exposures for the ultimate real estate photo. Accurate colors, natural shadows, and perfect window views.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-brand-primary text-center">1. Ambient Exposure</h3>
          <PhotoUploader 
            previewUrl={ambientPreview} 
            onFileChange={handleAmbientChange} 
            isLoading={isLoading} 
            markersEnabled={false}
            accept=".arw,image/*"
            placeholderSubtitle="Natural light & shadows"
          />
        </div>
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-brand-primary text-center">2. Flash Exposure</h3>
          <PhotoUploader 
            previewUrl={flashPreview} 
            onFileChange={handleFlashChange} 
            isLoading={isLoading} 
            markersEnabled={false}
            accept=".arw,image/*"
            placeholderSubtitle="Crisp details & true colors"
          />
        </div>
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-brand-primary text-center">3. Result</h3>
          <ResultDisplay image={editedImage} isLoading={isLoading} error={error} />
        </div>
      </div>

      <div className="mt-8 bg-black/20 p-6 rounded-2xl border border-white/10 backdrop-blur-sm max-w-4xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex-1">
            <ProControls 
              isPro={isPro} 
              onProChange={setIsPro} 
              resolution={resolution} 
              onResolutionChange={setResolution} 
              aspectRatio={aspectRatio}
              onAspectRatioChange={setAspectRatio}
            />
          </div>
          
          <button
            onClick={handleBlend}
            disabled={isLoading || !ambientImage || !flashImage}
            className={`px-10 py-4 rounded-xl font-bold uppercase tracking-widest transition-all duration-300 shadow-lg ${
              isLoading || !ambientImage || !flashImage
                ? 'bg-white/10 text-white/20 cursor-not-allowed'
                : 'bg-brand-primary text-white hover:bg-brand-primary/80 hover:scale-105 active:scale-95 shadow-brand-primary/20'
            }`}
          >
            {isLoading ? 'Blending...' : 'Blend Flambient'}
          </button>
        </div>
      </div>

      <div className="mt-12 grid grid-cols-1 sm:grid-cols-4 gap-6 opacity-60">
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Color Accuracy</div>
          <p className="text-xs">Flash exposure provides true-to-life colors.</p>
        </div>
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Natural Depth</div>
          <p className="text-xs">Ambient light preserves realistic shadows.</p>
        </div>
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Window Pulls</div>
          <p className="text-xs">Perfectly exposed exterior views through windows.</p>
        </div>
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Straightening</div>
          <p className="text-xs">Automatic vertical and horizontal alignment.</p>
        </div>
      </div>
    </div>
  );
};
