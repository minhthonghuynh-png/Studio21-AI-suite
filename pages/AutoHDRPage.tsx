
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { ProControls } from '../components/ProControls';
import { useToast } from '../components/Toast';
import { generateAutoHDR } from '../services/geminiService';
import { saveProjectToCloud } from '../services/storageService';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';
import { SparklesIcon } from '../components/icons';

export const AutoHDRPage: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(true);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const isRaw = file.name.toLowerCase().endsWith('.arw');
      
      // Initial preview (might not work for RAW)
      setPreviewUrl(URL.createObjectURL(file));
      setEditedImage(null);
      setError(null);
      
      try {
        const imageFile = await fileToImageFile(file);
        setOriginalImage(imageFile);
        
        // If it's a RAW file, update the preview URL to the extracted thumbnail
        if (isRaw) {
          setPreviewUrl(`data:${imageFile.mimeType};base64,${imageFile.base64}`);
        }
      } catch (err: any) {
        setError(err.message || 'Image processing failed.');
      }
    }
  };

  const handleEnhance = useCallback(async () => {
    if (!originalImage) return;

    setIsLoading(true);
    setEditedImage(null);
    setError(null);

    try {
      const result = await generateAutoHDR(originalImage, isPro, resolution, aspectRatio);
      setEditedImage(result);
      showToast('HDR image generated successfully.', 'success');
      
      // Sync to Supabase in background
      saveProjectToCloud(result, 'Auto HDR Enhancement', 'auto-hdr');
    } catch (err: any) {
      const msg = err.message || 'An error occurred.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, isPro, resolution, aspectRatio]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="mb-8 text-center max-w-2xl mx-auto">
        <h2 className="text-3xl font-display font-bold text-brand-dark mb-2 uppercase tracking-tight">Auto HDR Interior</h2>
        <p className="text-white/60 text-sm">
          Instantly transform flat interior photos into professional, high-dynamic-range masterpieces with balanced exposure and natural lighting.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PhotoUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={false}
          accept=".arw,image/*"
          placeholderSubtitle="PNG, JPG, WEBP, ARW (Sony RAW)"
        />
        <ResultDisplay image={editedImage} isLoading={isLoading} error={error} />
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
            onClick={handleEnhance}
            disabled={!originalImage || isLoading}
            className={`flex items-center justify-center gap-3 px-8 py-4 rounded-xl font-bold uppercase tracking-widest transition-all duration-300 shadow-xl ${
              !originalImage || isLoading
                ? 'bg-white/5 text-white/20 cursor-not-allowed'
                : 'bg-brand-primary text-white hover:bg-brand-secondary hover:scale-[1.02] active:scale-[0.98]'
            }`}
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <SparklesIcon className="w-5 h-5" />
                <span>Enhance Photo</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-12 grid grid-cols-1 sm:grid-cols-4 gap-6 opacity-60">
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">RAW Support</div>
          <p className="text-xs">Sony ARW files are processed via embedded high-res previews.</p>
        </div>
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Exposure</div>
          <p className="text-xs">Perfectly balanced window views and shadows.</p>
        </div>
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Color</div>
          <p className="text-xs">Natural, vibrant tones that feel real.</p>
        </div>
        <div className="p-4 rounded-xl border border-white/5 bg-white/5 text-center">
          <div className="text-brand-primary font-bold mb-1 uppercase text-[10px] tracking-widest">Clarity</div>
          <p className="text-xs">Sharp details in textures and materials.</p>
        </div>
      </div>
    </div>
  );
};
