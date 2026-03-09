import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { ProControls } from '../components/ProControls';
import { useToast } from '../components/Toast';
import { generatePanoramicView, extractLandscapeDescription } from '../services/geminiService';
import { SparklesIcon, UploadIcon } from '../components/icons';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';

export const PanoramicViewPage: React.FC = () => {
  // Main Panorama States
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  
  // Site Analysis States
  const [siteImage, setSiteImage] = useState<ImageFile | null>(null);
  const [sitePreviewUrl, setSitePreviewUrl] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);

  // Prompt & Config States
  const [landscapePrompt, setLandscapePrompt] = useState<string>('');
  const [lightingPrompt, setLightingPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("16:9");
  const [isAerialView, setIsAerialView] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (sitePreviewUrl) URL.revokeObjectURL(sitePreviewUrl);
    };
  }, [previewUrl, sitePreviewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setResultImage(null);
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setOriginalImage(imageFile);
      } catch (err) {
        setError('Could not process the image file.');
        setOriginalImage(null);
        setPreviewUrl(null);
      }
    }
  };

  const handleSiteFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (sitePreviewUrl) URL.revokeObjectURL(sitePreviewUrl);
      setSitePreviewUrl(URL.createObjectURL(file));
      try {
        const imageFile = await fileToImageFile(file);
        setSiteImage(imageFile);
      } catch (err) {
        console.error("Site image processing failed", err);
        setSiteImage(null);
        setSitePreviewUrl(null);
      }
    }
  };

  const handleExtractDescription = async () => {
    if (!siteImage) return;
    setIsExtracting(true);
    setError(null);
    try {
      const description = await extractLandscapeDescription(siteImage);
      setLandscapePrompt(description);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract site description.');
    } finally {
      setIsExtracting(false);
    }
  };
  
  const handleGenerate = useCallback(async () => {
    if (!originalImage) {
      setError('Please upload an image to expand.');
      return;
    }
    
    const landscape = landscapePrompt.trim() || "seamless natural landscape extension";
    const lighting = lightingPrompt.trim() || "natural cinematic lighting";
    const perspectiveInstruction = isAerialView 
      ? "from a high-altitude aerial drone perspective, looking down at a cinematic wide angle," 
      : "from a wide-angle eye-level perspective,";
      
    const finalPrompt = `Create an ultra-wide photorealistic panoramic ${aspectRatio} view. 
    Perspective: ${perspectiveInstruction}.
    Landscape elements to include or expand: ${landscape}.
    Lighting and atmospheric style: ${lighting}. 
    Instruction: Expand the horizontal context of the provided image seamlessly while maintaining the original style, geometry, and realism. 
    The final output must be a professional panoramic rendering.`;

    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const resultDataUrl = await generatePanoramicView(originalImage, finalPrompt, isPro, resolution, aspectRatio);
      setResultImage(resultDataUrl);
      showToast('Panoramic view generated successfully.', 'success');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'An error occurred while generating the panoramic view.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, landscapePrompt, lightingPrompt, isPro, resolution, isAerialView, aspectRatio]);

  return (
    <div className="space-y-12">
      {/* Main Row: Input and Result */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <PhotoUploader 
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={false}
          markers={[]}
          onAddMarker={() => {}}
          onClearMarkers={() => {}}
          title="Source Scene"
        />
        <div className="flex flex-col">
            <ResultDisplay 
                image={resultImage} 
                isLoading={isLoading} 
                error={error} 
            />
            {resultImage && (
                <p className="mt-2 text-xs text-white/40 text-center italic">
                    Output optimized for {aspectRatio} Cinema Panoramic aspect ratio
                </p>
            )}
        </div>
      </div>

      {/* Row: Site Analysis Helper */}
      <div className="w-full max-w-4xl mx-auto bg-black/10 p-6 rounded-3xl border border-white/5">
        <div className="flex flex-col md:flex-row gap-8 items-center">
            <div className="w-full md:w-1/3">
                <PhotoUploader 
                    title="Reference Site Photo"
                    placeholderTitle="Upload site photo"
                    placeholderSubtitle="Extract landscape info"
                    previewUrl={sitePreviewUrl} 
                    onFileChange={handleSiteFileChange} 
                    isLoading={isExtracting} 
                    markersEnabled={false}
                    markers={[]}
                    onAddMarker={() => {}}
                    onClearMarkers={() => {}}
                />
            </div>
            <div className="flex-1 space-y-4">
                <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
                    <h3 className="text-xs font-bold text-brand-dark uppercase tracking-widest mb-2">Site Analysis Tool</h3>
                    <p className="text-xs text-white/50 leading-relaxed mb-4">
                        Upload an image of the actual site location. Our AI will analyze the surroundings and terrain to generate a description you can use for the panoramic expansion.
                    </p>
                    <button
                        onClick={handleExtractDescription}
                        disabled={!siteImage || isExtracting}
                        className="flex items-center gap-2 px-5 py-2.5 bg-brand-secondary/20 hover:bg-brand-secondary/40 text-brand-dark font-semibold rounded-xl transition-all disabled:opacity-30 disabled:cursor-not-allowed text-sm"
                    >
                        {isExtracting ? (
                             <span className="animate-spin text-lg">◌</span>
                        ) : (
                            <SparklesIcon className="w-4 h-4" />
                        )}
                        <span>{isExtracting ? 'Analyzing Site...' : 'Describe Landscape from Image'}</span>
                    </button>
                </div>
            </div>
        </div>
      </div>

      {/* Controls and Prompts */}
      <div className="w-full max-w-4xl mx-auto space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-brand-dark flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-primary"></span>
              Landscape Description
            </label>
            <textarea
              value={landscapePrompt}
              onChange={(e) => setLandscapePrompt(e.target.value)}
              placeholder="Describe terrain, vegetation, environment..."
              className="w-full bg-black/20 border-2 border-white/10 rounded-xl p-4 text-sm h-32 resize-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-all duration-300"
              disabled={isLoading || isExtracting}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-widest text-brand-dark flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-yellow-400"></span>
              Lighting Style
            </label>
            <textarea
              value={lightingPrompt}
              onChange={(e) => setLightingPrompt(e.target.value)}
              placeholder="Describe time of day, atmosphere, cinematic style..."
              className="w-full bg-black/20 border-2 border-white/10 rounded-xl p-4 text-sm h-32 resize-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-all duration-300"
              disabled={isLoading}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 bg-white/5 p-6 rounded-2xl border border-white/10 shadow-2xl">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="flex items-center gap-3">
              <input
                id="aerial-view-toggle"
                type="checkbox"
                checked={isAerialView}
                onChange={(e) => setIsAerialView(e.target.checked)}
                className="w-5 h-5 rounded border-white/20 text-brand-primary focus:ring-brand-primary bg-black/40 cursor-pointer transition-all"
                disabled={isLoading}
              />
              <label 
                htmlFor="aerial-view-toggle" 
                className={`text-sm font-semibold transition-colors cursor-pointer select-none ${isAerialView ? 'text-brand-dark' : 'text-white/60'}`}
              >
                Aerial drone perspective
              </label>
            </div>
            
            <div className="h-8 w-px bg-white/10 hidden sm:block" />

            <ProControls 
              isPro={isPro} 
              onProChange={setIsPro} 
              resolution={resolution} 
              onResolutionChange={setResolution}
              aspectRatio={aspectRatio}
              onAspectRatioChange={setAspectRatio}
              className="!space-y-0"
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={!originalImage || isLoading}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg hover:bg-brand-secondary transition-all disabled:opacity-50 disabled:cursor-not-allowed group min-w-[200px]"
          >
            {isLoading ? (
              <span className="animate-spin text-xl">◌</span>
            ) : (
              <SparklesIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
            )}
            <span>{isLoading ? 'Processing...' : 'Generate Panorama'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};