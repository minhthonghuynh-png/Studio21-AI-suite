
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { useToast } from '../components/Toast';
import { generateCleanFloorPlan, extractVectorSVG } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile } from '../utils/imageUtils';
import { SparklesIcon, DownloadIcon, PhotoIcon } from '../components/icons';

export const SketchTo2DPage: React.FC = () => {
  const [sketchImage, setSketchImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [resultImageFile, setResultImageFile] = useState<ImageFile | null>(null);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  
  const [wallThickness, setWallThickness] = useState<'100mm' | '200mm'>('100mm');
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExtractingVector, setIsExtractingVector] = useState<boolean>(false);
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
      setResultImageFile(null);
      setSvgContent(null);
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setSketchImage(imageFile);
      } catch (err) {
        setError('Could not process the sketch image.');
      }
    }
  };

  const handleGenerate = useCallback(async () => {
    if (!sketchImage) return;
    setIsLoading(true);
    setResultImage(null);
    setSvgContent(null);
    setError(null);

    try {
      const precisionPrompt = `Convert this hand-drawn floor plan sketch into a high-fidelity architectural 2D drawing. MANDATORY: Draw all structural walls with a clean ${wallThickness} thickness. PRESERVE ALL DETAILS: include window mullions, door swing arcs, plumbing fixtures. Use sharp, clean black lines on a white background. ${userPrompt}`;
      
      const resultDataUrl = await generateCleanFloorPlan(sketchImage, precisionPrompt, isPro, resolution, {}, [], aspectRatio);
      setResultImage(resultDataUrl);
      const base64 = resultDataUrl.split(',')[1];
      setResultImageFile({ base64, mimeType: 'image/png' });
      showToast('2D plan drafted successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [sketchImage, userPrompt, isPro, resolution, wallThickness, aspectRatio]);

  const handleExportVector = async () => {
    if (!resultImageFile) return;
    setIsExtractingVector(true);
    setError(null);
    try {
      const svg = await extractVectorSVG(resultImageFile, wallThickness);
      if (!svg || !svg.includes('<svg')) throw new Error("Vector extraction failed.");
      setSvgContent(svg);
      
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Studio21_${wallThickness}_Plan_${Date.now()}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vector extraction failed.');
    } finally {
      setIsExtractingVector(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
        <PhotoUploader 
          title="Architectural Sketch"
          placeholderTitle="Upload Detailed Sketch"
          previewUrl={previewUrl} 
          onFileChange={handleFileChange} 
          isLoading={isLoading} 
          markersEnabled={false}
          markers={[]}
          onAddMarker={() => {}}
          onClearMarkers={() => {}}
        />
        <div className="flex flex-col gap-4">
          <ResultDisplay image={resultImage} isLoading={isLoading} error={error} />
          
          {resultImage && !isLoading && (
            <div className="bg-black/20 p-5 rounded-xl border border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex-1">
                  <h4 className="text-[10px] font-bold text-brand-primary uppercase tracking-widest mb-1">Vector CAD Tracing</h4>
                  <p className="text-[10px] text-white/50 leading-tight">
                    Tracing geometry at <strong>{wallThickness}</strong> precision.
                  </p>
                </div>
                <button
                  onClick={handleExportVector}
                  disabled={isExtractingVector}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-brand-primary text-white text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all disabled:opacity-50"
                >
                  {isExtractingVector ? <span className="animate-spin text-sm">◌</span> : <DownloadIcon className="w-3.5 h-3.5" />}
                  <span>{isExtractingVector ? 'Tracing...' : 'Export SVG'}</span>
                </button>
              </div>

              {svgContent && (
                <div className="relative aspect-video bg-white rounded-lg overflow-hidden border border-white/20 p-4">
                   <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/10 rounded text-[8px] font-bold uppercase text-black/40">Vector Preview ({wallThickness})</div>
                   <div className="w-full h-full flex items-center justify-center" dangerouslySetInnerHTML={{ __html: svgContent }} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-4">
        <div className="bg-black/20 p-6 rounded-2xl border border-white/10 shadow-xl">
           <div className="flex flex-col sm:flex-row items-center justify-between gap-6 mb-6">
              <div className="flex-1">
                <h3 className="text-xs font-bold text-brand-dark uppercase tracking-widest mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-brand-primary"></span>
                  Architectural Parameters
                </h3>
                <p className="text-[10px] text-white/40">Select the standard wall thickness for technical drafting.</p>
              </div>
              
              <div className="flex gap-2 p-1 bg-black/30 rounded-lg border border-white/5">
                {(['100mm', '200mm'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setWallThickness(t)}
                    className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all ${wallThickness === t ? 'bg-brand-primary text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
           </div>
           
           <GeneratePanel 
             prompt={userPrompt} 
             setPrompt={setUserPrompt} 
             onGenerate={handleGenerate} 
             isLoading={isLoading} 
             isReady={!!sketchImage} 
             placeholder="Additional detail instructions (e.g. 'Standardize door widths to 900mm')..."
             buttonText={`Draft with ${wallThickness} Walls`} 
             loadingButtonText="Drafting technical details..."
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
