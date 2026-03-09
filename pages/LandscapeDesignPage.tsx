import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { DebouncedInput } from '../components/DebouncedInput';
import { useToast } from '../components/Toast';
import { editImage, extractLandscapeDescription } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';
import { SparklesIcon } from '../components/icons';

const predefinedStyles = [
  'Modern Minimalist',
  'English Cottage Garden',
  'Japanese Zen Garden',
  'Tropical Paradise',
  'Mediterranean Villa',
  'Desert Xeriscape',
  'Rustic Woodland',
  'Formal French Garden',
  'Coastal Beach Style',
  'Wildflower Meadow',
];

const atmospheres = ['Dawn', 'Sunset', 'Night'];

export const LandscapeDesignPage: React.FC = () => {
  // Main Design States
  const [originalImage, setOriginalImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");

  // Site Analysis States
  const [siteImage, setSiteImage] = useState<ImageFile | null>(null);
  const [sitePreviewUrl, setSitePreviewUrl] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);

  // Atmosphere and Lighting States
  const [selectedAtmosphere, setSelectedAtmosphere] = useState<string | null>(null);
  const [lightTemp, setLightTemp] = useState<string>('');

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
      setUserPrompt(description);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract site description.');
    } finally {
      setIsExtracting(false);
    }
  };
  
  const handleGenerate = useCallback(async (styleOverride?: string) => {
    if (!originalImage) {
      setError('Please upload an image of a yard or garden.');
      return;
    }
    
    const stylePrefix = styleOverride ? `Style: ${styleOverride}. ` : '';
    const description = userPrompt.trim() ? `Landscape details: ${userPrompt.trim()}. ` : '';
    const atmosphereInstruction = selectedAtmosphere ? `Atmosphere/Time: ${selectedAtmosphere}. ` : '';
    const lightingInstruction = lightTemp.trim() ? `Lighting Temperature: ${lightTemp.trim()}. ` : '';

    const finalPrompt = `Professional landscape redesign. ${stylePrefix}${description}${atmosphereInstruction}${lightingInstruction}Transform the outdoor area into a lush, high-end environment. Maintain existing house architecture but replace terrain, vegetation, and ground cover realistically. 8k photorealistic rendering.`;

    setIsLoading(true);
    setResultImage(null);
    setError(null);

    try {
      const resultDataUrl = await editImage(originalImage, finalPrompt, isPro, resolution, aspectRatio);
      setResultImage(resultDataUrl);
      showToast('Landscape design generated successfully.', 'success');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'An error occurred while generating the landscape design.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, userPrompt, isPro, resolution, selectedAtmosphere, lightTemp, aspectRatio]);

  const toggleAtmosphere = (atm: string) => {
    setSelectedAtmosphere(prev => prev === atm ? null : atm);
  };

  return (
    <div className="space-y-8">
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
        <ResultDisplay 
          image={resultImage} 
          isLoading={isLoading} 
          error={error} 
        />
      </div>

      <div className="w-full max-w-5xl mx-auto space-y-6">
        {/* Row: Reference Site Photo Helper */}
        <div className="bg-black/10 p-5 rounded-2xl border border-white/5">
          <div className="flex flex-col md:flex-row gap-6 items-center">
            <div className="w-full md:w-48">
              <PhotoUploader 
                title="Ref Site Photo"
                placeholderTitle="Site photo"
                placeholderSubtitle="Terrain reference"
                previewUrl={sitePreviewUrl} 
                onFileChange={handleSiteFileChange} 
                isLoading={isExtracting} 
                markersEnabled={false}
                markers={[]}
                onAddMarker={() => {}}
                onClearMarkers={() => {}}
              />
            </div>
            <div className="flex-1">
              <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-2 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                  Site Analysis Tool
                </h3>
                <p className="text-xs text-white/50 leading-relaxed mb-3">
                  Upload a photo of the actual site. Our AI will analyze the terrain and existing vegetation to guide the design.
                </p>
                <button
                  onClick={handleExtractDescription}
                  disabled={!siteImage || isExtracting}
                  className="flex items-center gap-2 px-4 py-2 bg-brand-secondary/20 hover:bg-brand-secondary/40 text-brand-dark font-bold rounded-lg transition-all disabled:opacity-30 disabled:cursor-not-allowed text-[10px] uppercase tracking-wider"
                >
                  {isExtracting ? (
                    <span className="animate-spin">◌</span>
                  ) : (
                    <SparklesIcon className="w-3 h-3" />
                  )}
                  <span>{isExtracting ? 'Analyzing...' : 'Describe from Image'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Style Selection */}
        <div className="bg-black/10 p-5 rounded-2xl border border-white/5">
          <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-4 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
            Design Styles
          </h3>
          <div className="flex flex-wrap gap-2">
            {predefinedStyles.map((style) => (
              <button
                key={style}
                onClick={() => handleGenerate(style)}
                disabled={isLoading || !originalImage}
                className="px-3 py-1.5 bg-black/20 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-tight text-white/60 hover:text-white hover:border-brand-primary hover:bg-brand-primary/10 transition-all disabled:opacity-30"
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        {/* Atmosphere & Lighting Control Box */}
        <div className="bg-black/10 p-5 rounded-2xl border border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end">
            <div className="space-y-3">
              <label className="text-[9px] text-white/40 uppercase font-bold px-1 flex items-center gap-2">
                <span className="w-1 h-1 rounded-full bg-yellow-400"></span>
                Atmosphere Type
              </label>
              <div className="flex gap-2">
                {atmospheres.map((atm) => (
                  <button
                    key={atm}
                    onClick={() => toggleAtmosphere(atm)}
                    disabled={isLoading}
                    className={`px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
                      selectedAtmosphere === atm 
                        ? 'bg-yellow-500/20 border-yellow-500 text-yellow-500' 
                        : 'bg-black/20 border-white/10 text-white/50 hover:text-white hover:border-white/20'
                    }`}
                  >
                    {atm}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label htmlFor="light-temp" className="text-[9px] text-white/40 uppercase font-bold px-1 flex items-center gap-2">
                <span className="w-1 h-1 rounded-full bg-blue-400"></span>
                Light Temperature
              </label>
              <DebouncedInput
                id="light-temp"
                type="text"
                value={lightTemp}
                onChange={(val) => setLightTemp(val)}
                placeholder="e.g., 3000k, 5000k"
                className="w-full bg-black/40 border border-white/5 rounded-lg px-4 py-2 text-xs text-white focus:border-brand-primary outline-none transition-all placeholder:text-white/10"
                disabled={isLoading}
              />
            </div>
          </div>
        </div>
      </div>
      
      <GeneratePanel
        prompt={userPrompt}
        setPrompt={setUserPrompt}
        onGenerate={() => handleGenerate()}
        isLoading={isLoading}
        isReady={!!originalImage}
        placeholder="Describe vegetation, pathways, water features or extra details..."
        buttonText="Generate Landscape"
        loadingButtonText="Generating..."
        isPro={isPro}
        onProChange={setIsPro}
        resolution={resolution}
        onResolutionChange={setResolution}
        aspectRatio={aspectRatio}
        onAspectRatioChange={setAspectRatio}
      />
    </div>
  );
};