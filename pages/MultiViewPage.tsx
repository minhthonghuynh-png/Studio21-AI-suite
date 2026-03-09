
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { ResultDisplay } from '../components/ResultDisplay';
import { ProControls } from '../components/ProControls';
import { useToast } from '../components/Toast';
import { editImage, extractInteriorStyleDescription, analyzeRoomLayout } from '../services/geminiService';
import type { ImageFile } from '../types';
import { fileToImageFile, drawImageWithArrows } from '../utils/imageUtils';
import { SparklesIcon, UploadIcon, CloseIcon, PhotoIcon, SpinnerIcon } from '../components/icons';

const interiorStyles = [
  'Modern Minimalist',
  'Classic Hamptons',
  'Japandi',
  'Industrial Loft',
  'Scandinavian',
  'Modern Farmhouse',
  'Luxury Contemporary',
  'Boho Chic',
  'Mid-Century Modern'
];

interface DesignReference {
  id: string;
  image: ImageFile;
  previewUrl: string;
  label: string;
}

export const MultiViewPage: React.FC = () => {
  const [planImage, setPlanImage] = useState<ImageFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultImages, setResultImages] = useState<string[]>([]);
  const [selectedStyle, setSelectedStyle] = useState<string>(interiorStyles[0]);
  const [layoutDescription, setLayoutDescription] = useState<string>('');
  const [isAnalyzingLayout, setIsAnalyzingLayout] = useState<boolean>(false);
  const [userPrompt, setUserPrompt] = useState<string>('');
  const [numViews, setNumViews] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [resolution, setResolution] = useState<"1K" | "2K" | "4K">("1K");
  const { showToast } = useToast();
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1">("1:1");
  
  const [viewArrows, setViewArrows] = useState<{ x: number, y: number }[][]>([]);
  const [designRefs, setDesignRefs] = useState<DesignReference[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => { 
      if (previewUrl) URL.revokeObjectURL(previewUrl); 
      designRefs.forEach(ref => URL.revokeObjectURL(ref.previewUrl));
    };
  }, [previewUrl, designRefs]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(URL.createObjectURL(file));
      setResultImages([]);
      setViewArrows([]);
      setError(null);
      setLayoutDescription('');
      try {
        const imageFile = await fileToImageFile(file);
        setPlanImage(imageFile);
      } catch (err) {
        setError('Could not process the plan image.');
      }
    }
  };

  const handleAutoDescribe = async (lang: string) => {
    if (!planImage) return;
    setIsAnalyzingLayout(true);
    try {
      const desc = await analyzeRoomLayout(planImage, lang);
      setLayoutDescription(desc);
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzingLayout(false);
    }
  };

  const handleAddDesignRef = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const imageFile = await fileToImageFile(file);
        const newRef: DesignReference = {
          id: Math.random().toString(36).substr(2, 9),
          image: imageFile,
          previewUrl: URL.createObjectURL(file),
          label: `Reference ${designRefs.length + 1}`
        };
        setDesignRefs(prev => [...prev, newRef].slice(0, 3));
      } catch (err) {
        setError('Failed to process reference image.');
      }
      // Reset input
      if (e.target) e.target.value = '';
    }
  };

  const removeDesignRef = (id: string) => {
    setDesignRefs(prev => {
      const item = prev.find(d => d.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return prev.filter(d => d.id !== id);
    });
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

  const handleGenerate = useCallback(async () => {
    if (!planImage) {
      setError('Please upload a floor plan.');
      return;
    }

    const markers = viewArrows.filter(a => a.length === 2);
    const useAutoAngles = markers.length === 0;
    const totalViewsToGenerate = useAutoAngles ? numViews : markers.length;

    setIsLoading(true);
    setResultImages([]);
    setError(null);

    const generated: string[] = [];
    const baseSeed = Math.floor(Math.random() * 1000000);

    const autoPerspectives = [
      "VANTAGE 1: Stand in the North corner, look South-East.",
      "VANTAGE 2: Stand in the South corner, look North-West. (180 degree rotation from Vantage 1)",
      "VANTAGE 3: Stand in the West corner, look East.",
      "VANTAGE 4: Stand in the East corner, look West."
    ];

    try {
      let masterStyleDescription = "";

      for (let i = 0; i < totalViewsToGenerate; i++) {
        const floorPlanWithSingleMarker = useAutoAngles 
          ? planImage 
          : await drawImageWithArrows(planImage, markers, i);

        const spatialInstruction = !useAutoAngles
          ? `SPATIAL COMMAND: Locate the BRIGHT YELLOW TRIANGLE (View Cone) on the map (Image 1). YOUR CAMERA MUST BE AT THE RED CIRCLE, LOOKING INTO THE YELLOW CONE. This is a NEW, UNIQUE vantage point from a different corner of the room.`
          : `SPATIAL COMMAND: ${autoPerspectives[i]}. You have moved to the opposite side of the room.`;

        const layoutInfo = layoutDescription.trim() ? `ARCHITECTURAL LAYOUT: ${layoutDescription.trim()}. ` : '';
        const customDesignInstruction = userPrompt.trim() ? `ADDITIONAL DESIGN REQUIREMENTS: ${userPrompt.trim()}.` : '';

        // Prepare additional reference images
        const additionalImages: { label: string, image: ImageFile }[] = [];
        designRefs.forEach((ref, idx) => {
          additionalImages.push({ 
            label: `DESIGN_REFERENCE_${idx + 1} (Material/Joinery Inspiration)`, 
            image: ref.image 
          });
        });

        const designRefContext = designRefs.length > 0 
          ? `DESIGN INSPIRATION: Refer to the provided reference images for specific material finishes, joinery styles, and architectural details. Match the aesthetic consistency of these references across all views.`
          : "";

        let prompt = "";
        if (i === 0) {
          prompt = `ACT AS AN ARCHITECTURAL SPATIAL ENGINE. 
          MAP: Image 1.
          ${spatialInstruction}
          ${layoutInfo}
          TASK: Render a 3D architectural interior.
          STYLE: ${selectedStyle}. 
          ${designRefContext}
          ${customDesignInstruction}
          REQUIREMENT: 100% photorealism. Do not show red/yellow markers in final image.`;
        } else {
          prompt = `ACT AS AN ARCHITECTURAL SPATIAL ENGINE.
          MAP: Image 1.
          ${spatialInstruction}
          ${layoutInfo}
          DESIGN_DNA: ${masterStyleDescription}
          ${designRefContext}
          PIVOT RULE: YOU HAVE PHYSICALLY MOVED TO A NEW CORNER. DISCARD THE CAMERA VANTAGE OF ALL PREVIOUS SHOTS. 
          TASK: Re-render the room from this NEW coordinate while keeping furniture/style from DESIGN_DNA identical.
          ${customDesignInstruction}
          REQUIREMENT: No red/yellow markings in final photo.`;
        }

        const currentSeed = baseSeed + (i * 999);
        
        // Add a small delay between sequential calls to avoid hitting RPM limits
        if (i > 0) {
          console.log(`Waiting 2s before next view generation to respect quota...`);
          await new Promise(resolve => setTimeout(resolve, 2000));
        }

        const result = await editImage(floorPlanWithSingleMarker, prompt, isPro, resolution, aspectRatio, additionalImages, currentSeed);
        
        generated.push(result);
        setResultImages([...generated]);

        if (i === 0) {
          const base64 = result.split(',')[1];
          const firstRenderFile: ImageFile = { base64, mimeType: 'image/png' };
          masterStyleDescription = await extractInteriorStyleDescription(firstRenderFile);
        }
      }
      showToast(`Successfully generated ${totalViewsToGenerate} diverse view${totalViewsToGenerate > 1 ? 's' : ''}.`, 'success');
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'Multi-view generation failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [planImage, selectedStyle, layoutDescription, userPrompt, numViews, viewArrows, isPro, resolution, designRefs, aspectRatio]);

  const activeArrows = viewArrows.filter(a => a.length === 2);
  const displayViewCount = activeArrows.length > 0 ? activeArrows.length : numViews;

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-24">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-4">
        <div className="space-y-6">
          <PhotoUploader 
            title="Spatial Floor Plan"
            placeholderTitle="Upload 2D Plan"
            placeholderSubtitle="Draw 1-4 POV vectors with cones"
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
          
          <div className="bg-black/20 p-5 rounded-2xl border border-white/5">
            <h4 className="text-[10px] font-bold text-yellow-500 uppercase tracking-widest mb-3 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-yellow-500"></span>
              Attention Cones Enabled
            </h4>
            <p className="text-[11px] text-white/50 leading-relaxed">
              Each vantage point is now signaled to the AI using a yellow <strong>Field-of-View Cone</strong>. This forces the model to ignore its previous perspective and physically relocate the camera to the new position.
            </p>
          </div>

          {/* Design References Library */}
          <div className="bg-black/10 p-5 rounded-2xl border border-white/5 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                <PhotoIcon className="w-3 h-3 text-brand-primary" />
                Material & Joinery References
              </h3>
              <span className="text-[9px] text-white/30 uppercase font-bold">{designRefs.length}/3 Images</span>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {designRefs.map((ref) => (
                <div key={ref.id} className="relative aspect-square rounded-lg border border-white/10 bg-black/40 overflow-hidden group">
                  <img src={ref.previewUrl} className="w-full h-full object-cover" alt={ref.label} />
                  <button 
                    onClick={() => removeDesignRef(ref.id)} 
                    className="absolute top-1 right-1 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  >
                    <CloseIcon className="w-3 h-3 text-white" />
                  </button>
                  <div className="absolute bottom-0 inset-x-0 bg-black/60 py-1 px-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-[8px] text-white/60 font-bold truncate uppercase">{ref.label}</p>
                  </div>
                </div>
              ))}
              {designRefs.length < 3 && (
                <button 
                  onClick={() => fileInputRef.current?.click()} 
                  className="aspect-square rounded-lg border-2 border-dashed border-white/10 flex flex-col items-center justify-center text-white/20 hover:text-white/40 hover:border-white/20 transition-all hover:bg-white/5"
                  disabled={isLoading}
                >
                  <UploadIcon className="w-6 h-6 mb-1" />
                  <span className="text-[8px] font-bold uppercase">Add Ref</span>
                </button>
              )}
              <input 
                ref={fileInputRef}
                type="file" 
                className="hidden" 
                accept="image/*" 
                onChange={handleAddDesignRef} 
              />
            </div>
            <p className="mt-3 text-[9px] text-white/30 italic">
              Upload material swatches, joinery drawings, or interior finishes to guide style consistency.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <ResultDisplay image={resultImages} isLoading={isLoading} error={error} />
          {isLoading && (
            <div className="flex flex-col items-center gap-2 mt-4">
              <div className="w-full max-w-[200px] h-1.5 bg-white/5 rounded-full overflow-hidden text-center">
                <div 
                  className="h-full bg-brand-primary transition-all duration-500" 
                  style={{ width: `${(resultImages.length / displayViewCount) * 100}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-brand-primary uppercase tracking-widest animate-pulse">
                {resultImages.length === 0 ? "Mapping Space..." : `Rendering Rotation ${resultImages.length + 1} of ${displayViewCount}`}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="w-full max-w-4xl mx-auto">
        <div className="bg-black/10 p-6 rounded-2xl border border-white/5 shadow-xl space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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
                Perspective Diversity
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map(v => (
                  <button
                    key={v}
                    disabled={isLoading || activeArrows.length > 0}
                    onClick={() => setNumViews(v)}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${numViews === v && activeArrows.length === 0 ? 'bg-brand-primary border-brand-primary text-white' : 'bg-black/30 border-white/10 text-white/40 hover:text-white/60'} disabled:opacity-30`}
                  >
                    {v} Angle{v > 1 ? 's' : ''}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-primary"></span>
                  Room Layout Description
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleAutoDescribe('English')}
                    disabled={!planImage || isAnalyzingLayout || isLoading}
                    className="flex items-center gap-1.5 px-2 py-1 bg-brand-primary/20 hover:bg-brand-primary/40 text-brand-primary text-[9px] font-bold uppercase rounded border border-brand-primary/30 transition-all disabled:opacity-30"
                  >
                    {isAnalyzingLayout ? <SpinnerIcon className="w-2.5 h-2.5" /> : <SparklesIcon className="w-2.5 h-2.5" />}
                    <span>EN</span>
                  </button>
                  <button
                    onClick={() => handleAutoDescribe('Vietnamese')}
                    disabled={!planImage || isAnalyzingLayout || isLoading}
                    className="flex items-center gap-1.5 px-2 py-1 bg-brand-secondary/20 hover:bg-brand-secondary/40 text-brand-secondary text-[9px] font-bold uppercase rounded border border-brand-secondary/30 transition-all disabled:opacity-30"
                  >
                    {isAnalyzingLayout ? <SpinnerIcon className="w-2.5 h-2.5" /> : <SparklesIcon className="w-2.5 h-2.5" />}
                    <span>VN</span>
                  </button>
                </div>
              </div>
              <textarea
                value={layoutDescription}
                onChange={(e) => setLayoutDescription(e.target.value)}
                placeholder="e.g., 'Open plan kitchen and living area with a central island bench'..."
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs text-white focus:border-brand-primary outline-none transition-all placeholder:text-white/10 min-h-[100px] resize-none"
                disabled={isLoading || isAnalyzingLayout}
              />
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-bold text-brand-dark uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary"></span>
                Additional Instructions
              </label>
              <textarea
                value={userPrompt}
                onChange={(e) => setUserPrompt(e.target.value)}
                placeholder="e.g., 'add a velvet green sofa', 'warm sunset lighting through windows', 'marble flooring'..."
                className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs text-white focus:border-brand-primary outline-none transition-all placeholder:text-white/10 min-h-[100px] resize-none"
                disabled={isLoading}
              />
            </div>
          </div>

          {/* Floating Action Button Container */}
          <div className={`transition-all duration-500 ${planImage ? 'fixed bottom-6 right-6 sm:bottom-10 sm:right-10 z-[100]' : 'flex justify-center pt-2'}`}>
            <button
              onClick={handleGenerate}
              disabled={!planImage || isLoading}
              className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-95 ${planImage ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'px-12 py-4'}`}
            >
              <SparklesIcon className={`w-5 h-5 group-hover:scale-125 transition-transform ${isLoading ? 'animate-spin' : ''}`} />
              <span className="uppercase tracking-widest text-xs whitespace-nowrap">
                {isLoading ? `Pivoting Perspectives...` : displayViewCount > 1 ? `Generate ${displayViewCount} Diverse Views` : 'Generate Perspective'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
