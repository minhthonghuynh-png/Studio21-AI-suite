
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { EditPanel } from '../components/EditPanel';
import { useToast } from '../components/Toast';
import { editImage } from '../services/geminiService';
import { saveProjectToCloud } from '../services/storageService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithMarkers } from '../utils/imageUtils';

export const PhotoEditorPage: React.FC = () => {
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editedImage, setEditedImage] = useState<string | null>(null);
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [removeFurnitureChecked, setRemoveFurnitureChecked] = useState<boolean>(false);
  const [removeDecorationsChecked, setRemoveDecorationsChecked] = useState<boolean>(false);
  const [atmosphere, setAtmosphere] = useState<string>('original');
  const [lightingTemp, setLightingTemp] = useState<string>('original');
  const [season, setSeason] = useState<string>('original');
  const [aspectRatio, setAspectRatio] = useState<string>('auto');
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [markers, setMarkers] = useState<{ x: number, y: number }[][]>([]);

  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const isRaw = file.name.toLowerCase().endsWith('.arw');
      
      setPreviewUrl(URL.createObjectURL(file));
      setEditedImage(null);
      setError(null);
      setMarkers([]);
      
      try {
        const imageFile = await fileToImageFile(file);
        setOriginalImage(imageFile);
        
        if (isRaw) {
          setPreviewUrl(`data:${imageFile.mimeType};base64,${imageFile.base64}`);
        }
      } catch (err: any) {
        setError(err.message || 'Image processing failed.');
      }
    }
  };
  
  const handleAddMarker = (position: { x: number; y: number }) => {
    setMarkers(prev => {
      const newMarkers = prev.length === 0 ? [[position]] : [[...prev[0], position]];
      return newMarkers;
    });
  };

  const handleEdit = useCallback(async () => {
    if (!originalImage) return;

    const prompts = [];
    if (atmosphere !== 'original') {
        prompts.push(`Change the lighting and atmosphere to ${atmosphere}`);
    }
    if (lightingTemp !== 'original') {
        prompts.push(`Set the interior light temperature in the house to ${lightingTemp}`);
    }
    if (season !== 'original') {
        prompts.push(`Change the exterior season to ${season}`);
    }
    if (removeFurnitureChecked) prompts.push("Remove all furniture");
    if (removeDecorationsChecked) prompts.push("Remove all decorations");
    if (userPrompt.trim()) prompts.push(userPrompt.trim());
    
    if (prompts.length === 0) {
      setError('Please add a prompt or select an option.');
      return;
    }

    setIsLoading(true);
    setEditedImage(null);
    setError(null);

    try {
      let imageToSend = originalImage;
      let promptToSend = prompts.join('. ');

      if (markers.flat().length > 0) {
        imageToSend = await drawImageWithMarkers(originalImage, markers.flat());
        promptToSend = `Targeting the marked regions: ${promptToSend}`;
      }

      // Use the manual aspect ratio if not 'auto'
      const forcedRatio = aspectRatio === 'auto' ? undefined : aspectRatio as any;

      const result = await editImage(imageToSend, promptToSend, isPro, resolution, forcedRatio);
      setEditedImage(result);
      showToast('Image edited successfully.', 'success');
      
      // Sync to Supabase in background
      saveProjectToCloud(result, promptToSend, 'photo-editor');
    } catch (err: any) {
      const msg = err.message || 'An error occurred.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, userPrompt, markers, removeFurnitureChecked, removeDecorationsChecked, atmosphere, lightingTemp, season, aspectRatio, isPro, resolution]);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PhotoUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markers={markers}
          onAddMarker={handleAddMarker}
          onClearMarkers={() => setMarkers([])}
        />
        <ResultDisplay image={editedImage} isLoading={isLoading} error={error} />
      </div>
      <EditPanel
        prompt={userPrompt}
        setPrompt={setUserPrompt}
        onEdit={handleEdit}
        isLoading={isLoading}
        isReady={!!originalImage}
        removeFurnitureChecked={removeFurnitureChecked}
        onRemoveFurnitureChange={setRemoveFurnitureChecked}
        removeDecorationsChecked={removeDecorationsChecked}
        onRemoveDecorationsChange={setRemoveDecorationsChecked}
        atmosphere={atmosphere}
        onAtmosphereChange={setAtmosphere}
        lightingTemp={lightingTemp}
        onLightingTempChange={setLightingTemp}
        season={season}
        onSeasonChange={setSeason}
        aspectRatio={aspectRatio}
        onAspectRatioChange={setAspectRatio}
        isPro={isPro}
        onProChange={setIsPro}
        resolution={resolution}
        onResolutionChange={setResolution}
      />
    </>
  );
};
