import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { editImage } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';

export const ProductShotPage: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Clean up preview URL on unmount or when image changes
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
        setOriginalImage(imageFile);
      } catch (err) {
        setError('Could not process the image file. Please try another one.');
        setOriginalImage(null);
        setPreviewUrl(null);
      }
    }
  };
  
  const handleGenerate = useCallback(async () => {
    if (!originalImage) {
      setError('Please upload a product image.');
      return;
    }
    
    if (!userPrompt.trim()) {
      setError('Please describe the desired background or setting.');
      return;
    }

    const finalPrompt = `Create a professional, photorealistic product shot. Place the product from the user-provided image onto a new background. The background should be: "${userPrompt.trim()}". Ensure the product is well-lit, casts a realistic shadow, and is the clear focus of the image. If the product image has a background, please remove it.`;

    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const resultDataUrl = await editImage(originalImage, finalPrompt);
      setResultImage(resultDataUrl);
    } catch (err) {
      console.error(err);
      setError('An error occurred while generating the product shot. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, userPrompt]);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PhotoUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={false}
          markers={[]}
          onAddMarker={() => {}}
          onClearMarkers={() => {}}
        />
        <ResultDisplay 
          image={resultImage} 
          isLoading={isLoading} 
          error={error} 
        />
      </div>
      <GeneratePanel
        prompt={userPrompt}
        setPrompt={setUserPrompt}
        onGenerate={handleGenerate}
        isLoading={isLoading}
        isReady={!!originalImage}
        placeholder="e.g., 'on a wooden table, surrounded by autumn leaves' or 'floating on a calm, blue water surface'"
        buttonText="Generate Shot"
        loadingButtonText="Generating..."
      />
    </>
  );
};