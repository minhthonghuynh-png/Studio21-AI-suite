
import React, { useState, useEffect, useCallback } from 'react';
import { ResultDisplay } from '../components/ResultDisplay';
import { generate3DFloorPlan } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';
import { UploadIcon, SparklesIcon } from '../components/icons';

// Simple uploader component for the floor plan
const PlanUploader: React.FC<{
  previewUrl: string | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isLoading: boolean;
}> = ({ previewUrl, onFileChange, isLoading }) => {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex justify-between items-center mb-4 h-9">
        <h2 className="text-2xl font-semibold text-white">2D Floor Plan</h2>
      </div>
      <div
        className="relative w-full aspect-square bg-black/20 border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center text-white/80 cursor-pointer hover:border-brand-primary transition-all duration-300 overflow-hidden"
        onClick={() => !isLoading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Click to upload a floor plan image"
      >
        <input
          type="file"
          ref={inputRef}
          onChange={onFileChange}
          className="hidden"
          accept="image/*" // Accept images for now
          disabled={isLoading}
        />
        {previewUrl ? (
          <img src={previewUrl} alt="Floor plan preview" className="w-full h-full object-contain p-2" />
        ) : (
          <div className="text-center">
            <UploadIcon className="w-12 h-12 mx-auto" />
            <p className="mt-2">Click to upload an image</p>
            <p className="text-sm text-white/70">PNG, JPG, etc.</p>
          </div>
        )}
      </div>
    </div>
  );
};


export const NewFeaturePage: React.FC = () => {
  const [planFile, setPlanFile] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(URL.createObjectURL(file));
      setResultImage(null);
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setPlanFile(imageFile);
      } catch (err) {
        setError('Could not process the image file. Please try another one.');
        setPlanFile(null);
        setPreviewUrl(null);
      }
    }
  };

  const handleGenerate = useCallback(async () => {
    if (!planFile) {
      setError('Please upload a floor plan image.');
      return;
    }
    
    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      // FIX: Added a default prompt as the second argument to `generate3DFloorPlan` to match its definition.
      const prompt = 'Convert this 2D floor plan into a photorealistic 3D rendering.';
      const resultDataUrl = await generate3DFloorPlan(planFile, prompt);
      setResultImage(resultDataUrl);
    } catch (err) {
      console.error(err);
      setError('An error occurred while generating the 3D plan. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [planFile]);

  return (
    <div className="pb-24">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PlanUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
        />
        <ResultDisplay 
          image={resultImage} 
          isLoading={isLoading} 
          error={error} 
        />
      </div>
      
      {/* Floating Action Button Container */}
      <div className={`transition-all duration-500 ${planFile ? 'fixed bottom-6 right-6 sm:bottom-10 sm:right-10 z-[100]' : 'w-full flex justify-center mt-10'}`}>
        <button
          onClick={handleGenerate}
          disabled={!planFile || isLoading}
          className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 transform active:scale-95 ${planFile ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'px-6 py-3'}`}
        >
          <SparklesIcon className={`w-5 h-5 group-hover:scale-125 transition-transform ${isLoading ? 'animate-spin' : ''}`} />
          <span className="uppercase tracking-widest text-xs whitespace-nowrap">
            {isLoading ? 'Generating...' : 'Generate 3D Plan'}
          </span>
        </button>
      </div>
    </div>
  );
};
