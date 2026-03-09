
import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { GeneratePanel } from '../components/GeneratePanel';
import { ProControls } from '../components/ProControls';
import { editImage } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithArrows } from '../utils/imageUtils';
import { UploadIcon, CloseIcon, SparklesIcon } from '../components/icons';

const interiorStyles = [
  'Modern Minimalist',
  'Classic Hamptons',
  'Japandi',
  'Industrial Loft',
  'Scandinavian',
  'Modern Farmhouse',
  'Luxury Contemporary',
];

const viewOptions = [1, 2, 4];

interface SupplementalData {
  id: string;
  image: ImageFile;
  previewUrl: string;
  label: string;
}

export const ViewFrom2DPage: React.FC = () => {
  const [planImage, setPlanImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImages, setResultImages] = useState<string[]>([]);
  const [viewPrompts, setViewPrompts] = useState<string[]>(['', '', '', '']);
  const [selectedStyle, setSelectedStyle] = useState<string>(interiorStyles[0]);
  const [numViews, setNumViews] = useState<number>(4);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  
  const [viewArrows, setViewArrows] = useState<{ x: number, y: number }[][]>([]);
  const [supplementalData, setSupplementalData] = useState<SupplementalData[]>([]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      supplementalData.forEach(d => URL.revokeObjectURL(d.previewUrl));
    };
  }, [previewUrl, supplementalData]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setResultImages([]);
      setViewArrows([]);
      setError(null);
      try {
        const imageFile = await fileToImageFile(file);
        setPlanImage(imageFile);
      } catch (err) {
        setError('Could not process the plan image.');
      }
    }
  };

  const handleAddArrowPoint = (pos: { x: number, y: number }) => {
    setViewArrows(prev => {
      const next = prev.map(a => [...a]);
      if (next.length === 0 || next[next.length - 1].length >= 2) {
        if (next.length >= 4) return prev;
        return [...next, [pos]];
      } else {
        next[next.length - 1].push(pos);
        return next;
      }
    });
  };

  const handleUndo = () => {
    setViewArrows(prev => {
      if (prev.length === 0) return prev;
      const next = prev.map(a => [...a]);
      const last = next[next.length - 1];
      if (last.length > 0) last.pop();
      else next.pop();
      return next.filter(a => a.length > 0);
    });
  };

  const handleAddSupplemental = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const imageFile = await fileToImageFile(file);
        const newData: SupplementalData = {
          id: Math.random().toString(36).substr(2, 9),
          image: imageFile,
          previewUrl: URL.createObjectURL(file),
          label: `Elevation ${supplementalData.length + 1}`
        };
        setSupplementalData(prev => [...prev, newData].slice(0, 3));
      } catch (err) {
        setError('Failed to process supplemental drawing.');
      }
    }
  };

  const removeSupplemental = (id: string) => {
    setSupplementalData(prev => {
      const item = prev.find(d => d.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter(d => d.id !== id);
    });
  };

  const updateViewPrompt = (index: number, text: string) => {
    setViewPrompts(prev => {
      const next = [...prev];
      next[index] = text;
      return next;
    });
  };

  const handleGenerate = useCallback(async () => {
    if (!planImage) {
      setError('Please upload a 2D floor plan.');
      return;
    }

    const arrows = viewArrows.filter(a => a.length === 2);
    const hasArrows = arrows.length > 0;
    const totalViewsToGenerate = hasArrows ? arrows.length : numViews;

    setIsLoading(true);
    setResultImages([]);
    setError(null);

    const views: string[] = [];
    const sharedSeed = Math.floor(Math.random() * 999999);

    const autoDescriptions = [
      "VIEWPOINT 1: Stand at the main entrance, looking deep into the room.",
      "VIEWPOINT 2: Extreme opposite corner looking diagonally back.",
      "VIEWPOINT 3: Horizontal view from the left window wall.",
      "VIEWPOINT 4: Low-angle shot looking up at the ceiling features."
    ];

    try {
      let firstRenderImage: ImageFile | null = null;

      for (let i = 0; i < totalViewsToGenerate; i++) {
        const additionalImages: { label: string, image: ImageFile }[] = [];
        
        // Isolate ONLY the current arrow marker so the AI isn't confused by other points
        const planWithMarker = hasArrows 
          ? await drawImageWithArrows(planImage, arrows, i) 
          : planImage;

        const perspectiveInstruction = hasArrows 
          ? `CAMERA COORDINATES: Stand at the RED CIRCLE labeled '${i+1}' on the floor plan. Look directly towards the RED ARROW TIP. This is your UNIQUE spatial position.`
          : `CAMERA COORDINATES: ${autoDescriptions[i % autoDescriptions.length]}`;

        const specificPrompt = viewPrompts[i]?.trim() || '';

        let prompt: string;
        if (i === 0) {
          prompt = `ACT AS AN ARCHITECTURAL SPATIAL ENGINE. 
          MAP: Image 1 is your floor plan.
          ${perspectiveInstruction}
          TASK: Render a 3D view of this room.
          STYLE: ${selectedStyle}. 
          VIEW_NOTES: ${specificPrompt || 'High-end furniture, realistic lighting.'}
          CLEANUP: Output must be a clean photo. No red markers allowed in result.`;
        } else {
          // PERSPECTIVE DECOUPLING: Label the first render as STYLE_PALETTE only.
          // We put it in the parts list, but tell the AI the camera angle is WRONG.
          prompt = `ACT AS AN ARCHITECTURAL SPATIAL ENGINE. 
          SPATIAL MAP: Use Image 1 (Floor Plan) to set your NEW CAMERA POSITION.
          ${perspectiveInstruction}
          STYLE_PALETTE: Use 'DESIGN_REFERENCE' ONLY for furniture types, wood textures, and lighting colors.
          STRICT RULE: IGNORE THE CAMERA ANGLE of 'DESIGN_REFERENCE'. You have moved to a completely different part of the room.
          VIEW_NOTES: ${specificPrompt}
          CLEANUP: Output must be a clean photo. No red markers allowed in result.`;
          
          if (firstRenderImage) {
            additionalImages.push({ label: "DESIGN_REFERENCE", image: firstRenderImage });
          }
        }

        // Add supplemental elevations as design context
        supplementalData.forEach(data => {
          additionalImages.push({ label: `REFERENCE_${data.label.toUpperCase()}`, image: data.image });
        });

        // Use a unique seed per view to force variety
        const result = await editImage(planWithMarker, prompt, isPro, resolution, undefined, additionalImages, sharedSeed + (i * 3579));
        views.push(result);
        setResultImages([...views]);

        if (i === 0) {
          const base64 = result.split(',')[1];
          firstRenderImage = { base64, mimeType: 'image/png' };
        }
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsLoading(false);
    }
  }, [planImage, supplementalData, viewPrompts, selectedStyle, isPro, resolution, viewArrows, numViews]);

  const activeArrows = viewArrows.filter(a => a.length === 2);
  const displayViewCount = activeArrows.length > 0 ? activeArrows.length : numViews;

  return (
    <div className="space-y-8 pb-24">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-4">
        <div className="space-y-6">
          <PhotoUploader 
            title="Floor Plan & View Markers"
            placeholderTitle="Upload Floor Plan"
            placeholderSubtitle="Click circle (eye) then tip (target)"
            previewUrl={previewUrl} 
            onFileChange={handleFileChange} 
            isLoading={isLoading} 
            markersEnabled={true}
            markers={viewArrows}
            onAddMarker={handleAddArrowPoint}
            onUndo={handleUndo}
            onClearMarkers={() => setViewArrows([])}
            previewMode="arrows"
          />

          <div className="bg-black/10 p-5 rounded-2xl border border-white/5 shadow-xl">
            <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span>
              Supplemental 2D Data (Elevations)
            </h3>
            <div className="grid grid-cols-4 gap-3">
              {supplementalData.map((data) => (
                <div key={data.id} className="relative aspect-square rounded-lg border border-white/10 bg-black/40 overflow-hidden group">
                  <img src={data.previewUrl} className="w-full h-full object-cover" alt={data.label} />
                  <button onClick={() => removeSupplemental(data.id)} className="absolute top-1 right-1 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <CloseIcon className="w-3 h-3 text-white" />
                  </button>
                  <div className="absolute bottom-0 inset-x-0 bg-black/60 py-1 px-1.5">
                    <p className="text-[8px] text-white/60 font-bold truncate uppercase">{data.label}</p>
                  </div>
                </div>
              ))}
              {supplementalData.length < 3 && (
                <button onClick={() => document.getElementById('supp-upload')?.click()} className="aspect-square rounded-lg border-2 border-dashed border-white/10 flex flex-col items-center justify-center text-white/20 hover:text-white/40 hover:border-white/20 transition-all hover:bg-white/5">
                  <UploadIcon className="w-6 h-6 mb-1" />
                  <span className="text-[8px] font-bold uppercase">Add Data</span>
                </button>
              )}
              <input id="supp-upload" type="file" className="hidden" accept="image/*" onChange={handleAddSupplemental} />
            </div>
          </div>
        </div>

        <ResultDisplay image={resultImages} isLoading={isLoading} error={error} />
      </div>

      <div className="w-full max-w-5xl mx-auto space-y-6">
        <div className="bg-black/10 p-6 rounded-2xl border border-white/5 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="space-y-3">
              <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                Interior Style
              </label>
              <select 
                value={selectedStyle} 
                onChange={(e) => setSelectedStyle(e.target.value)}
                disabled={isLoading}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-brand-primary transition-all"
              >
                {interiorStyles.map(style => <option key={style} value={style}>{style}</option>)}
              </select>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span>
                {activeArrows.length > 0 ? 'Custom Markers' : 'Auto-View Diversity'}
              </label>
              <div className="flex gap-2">
                {activeArrows.length > 0 ? (
                  <div className="flex-1 py-2 text-xs font-bold uppercase rounded-lg border border-brand-primary bg-brand-primary/10 text-brand-primary text-center">
                    {activeArrows.length} Distinct Vector{activeArrows.length > 1 ? 's' : ''} Locked
                  </div>
                ) : (
                  viewOptions.map(v => (
                    <button
                      key={v}
                      onClick={() => setNumViews(v)}
                      disabled={isLoading}
                      className={`flex-1 py-2 text-xs font-bold uppercase rounded-lg border transition-all ${numViews === v ? 'bg-brand-primary border-brand-primary text-white' : 'bg-black/30 border-white/10 text-white/40 hover:text-white/60'}`}
                    >
                      {v} View{v > 1 ? 's' : ''}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4 mb-6">
            <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
              Perspective-Specific Instructions
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: displayViewCount }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between items-center px-1">
                    <span className="text-[9px] text-white/40 uppercase font-bold">Angle {i + 1}</span>
                    {activeArrows.length > 0 && <span className="text-[8px] text-brand-primary/60 font-bold uppercase">Marker #{i+1}</span>}
                  </div>
                  <textarea
                    value={viewPrompts[i]}
                    onChange={(e) => updateViewPrompt(i, e.target.value)}
                    placeholder={`e.g. 'View looking at the feature wall' or 'Sofa in foreground'`}
                    className="w-full bg-black/30 border border-white/10 rounded-xl p-3 text-xs text-white focus:border-brand-primary outline-none transition-all placeholder:text-white/10 h-20 resize-none"
                    disabled={isLoading}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-6 border-t border-white/5">
            <div className="flex-1 w-full max-w-sm">
               <ProControls 
                  isPro={isPro} 
                  onProChange={setIsPro} 
                  resolution={resolution} 
                  onResolutionChange={setResolution}
                  className="!space-y-0"
                />
            </div>
            
            {/* Floating Action Button Container */}
            <div className={`transition-all duration-500 ${planImage ? 'fixed bottom-6 right-6 sm:bottom-10 sm:right-10 z-[100]' : 'w-full sm:w-auto'}`}>
              <button
                onClick={handleGenerate}
                disabled={!planImage || isLoading}
                className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 transform active:scale-95 ${planImage ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'w-full py-4 px-10'}`}
              >
                <SparklesIcon className={`w-5 h-5 group-hover:scale-125 transition-transform ${isLoading ? 'animate-spin' : ''}`} />
                <span className="uppercase tracking-widest text-xs whitespace-nowrap">
                  {isLoading ? `Rendering View ${resultImages.length + 1}/${displayViewCount}...` : `Generate ${displayViewCount} Different Angles`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
