
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { editImage } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithLines } from '../utils/imageUtils';
import { SparklesIcon } from '../components/icons';
import { ProControls } from '../components/ProControls';

const lawnTypes = ['St. Augustine', 'Bermuda', 'Zoysia'];

export const GrassReplacementPage: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [markers, setMarkers] = useState<{ x: number, y: number }[][]>([]);
  const [selectedLawnType, setSelectedLawnType] = useState<string>(lawnTypes[0]);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");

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
      setMarkers([]);
      try {
        const imageFile = await fileToImageFile(file);
        setOriginalImage(imageFile);
      } catch (err) {
        setError('Could not process the image file. Please try another one.');
        setOriginalImage(null);
        setPreviewUrl(null);
      }
    }
  };
  
  const handleAddMarker = (position: { x: number; y: number }) => {
    setMarkers(prevMarkers => {
      const newMarkers = prevMarkers.map(zone => [...zone]);
      if (newMarkers.length === 0) {
        return [[position]];
      }
      const lastZoneIndex = newMarkers.length - 1;
      newMarkers[lastZoneIndex] = [...newMarkers[lastZoneIndex], position];
      return newMarkers;
    });
  };

  const handleNewZone = () => {
    setMarkers(prevMarkers => {
      if (prevMarkers.length > 0 && (prevMarkers[prevMarkers.length - 1]?.length ?? 0) < 2) {
        return prevMarkers;
      }
      return [...prevMarkers, []];
    });
  };

  const handleClearMarkers = () => {
    setMarkers([]);
  };

  const handleGenerate = useCallback(async () => {
    if (!originalImage) {
      setError('Please upload an image with grass.');
      return;
    }
    
    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      let imageToSend = originalImage;
      const replacementInstruction = `replace the existing grass with vibrant, lush, and perfectly manicured ${selectedLawnType} grass. Ensure the new grass blends seamlessly with the surrounding environment, maintaining realistic lighting, shadows, and textures.`;
      
      let finalPrompt: string;
      const validZones = markers.filter(zone => zone.length > 1);

      if (validZones.length > 0) {
        imageToSend = await drawImageWithLines(originalImage, validZones);
        const areaText = validZones.length > 1 ? "areas outlined by the red lines" : "area outlined by the red line";
        finalPrompt = `In the ${areaText}, ${replacementInstruction}`;
      } else {
        finalPrompt = `Identify the grassy areas in this image and ${replacementInstruction}`;
      }

      const resultDataUrl = await editImage(imageToSend, finalPrompt, isPro, resolution);
      setResultImage(resultDataUrl);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An error occurred while replacing the grass. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, markers, selectedLawnType, isPro, resolution]);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PhotoUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={true}
          markers={markers}
          onAddMarker={handleAddMarker}
          onClearMarkers={handleClearMarkers}
          onNewZone={handleNewZone}
          previewMode="lines"
        />
        <ResultDisplay 
          image={resultImage} 
          isLoading={isLoading} 
          error={error} 
        />
      </div>
      <div className="w-full max-w-3xl mx-auto mt-10 flex flex-col items-center gap-6 pb-24">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 w-full items-center">
            <div className="bg-black/10 p-4 rounded-xl border border-white/5">
                <h3 className="text-sm font-bold uppercase tracking-wider text-white/60 mb-3 text-center">Select Lawn Type</h3>
                <div className="flex justify-center items-center gap-4" role="radiogroup">
                    {lawnTypes.map((type) => (
                    <label key={type} className="flex items-center text-sm font-medium text-white cursor-pointer">
                        <input
                        type="radio"
                        name="lawnType"
                        value={type}
                        checked={selectedLawnType === type}
                        onChange={(e) => setSelectedLawnType(e.target.value)}
                        disabled={isLoading}
                        className="w-4 h-4 text-brand-primary bg-transparent border-white/30 focus:ring-brand-secondary ring-offset-[#344E41] focus:ring-2"
                        />
                        <span className="ml-2">{type}</span>
                    </label>
                    ))}
                </div>
            </div>

            <ProControls 
                isPro={isPro} 
                onProChange={setIsPro} 
                resolution={resolution} 
                onResolutionChange={setResolution} 
            />
        </div>

        {/* Floating Action Button Container */}
        <div className={`transition-all duration-500 ${originalImage ? 'fixed bottom-6 right-6 sm:bottom-10 sm:right-10 z-[100]' : 'w-full flex justify-center'}`}>
          <button
            onClick={handleGenerate}
            disabled={!originalImage || isLoading}
            className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 transform active:scale-95 ${originalImage ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'px-8 py-3'}`}
          >
            {isLoading ? (
              <span className="animate-spin text-xl">◌</span>
            ) : (
              <SparklesIcon className={`w-5 h-5 group-hover:scale-125 transition-transform ${isLoading ? 'animate-spin' : ''}`} />
            )}
            <span className="uppercase tracking-widest text-xs whitespace-nowrap">
              {isLoading ? 'Generating...' : 'Replace Grass'}
            </span>
          </button>
        </div>
      </div>
    </>
  );
};
