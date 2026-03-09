
import React, { useRef, useEffect, useState } from 'react';
import { SparklesIcon, HistoryIcon } from './icons';
import { ProControls } from './ProControls';
import { DebouncedTextarea } from './DebouncedInput';

interface EditPanelProps {
  prompt: string;
  setPrompt: (prompt: string) => void;
  onEdit: () => void;
  isLoading: boolean;
  isReady: boolean;
  removeFurnitureChecked?: boolean;
  onRemoveFurnitureChange?: (checked: boolean) => void;
  removeDecorationsChecked?: boolean;
  onRemoveDecorationsChange?: (checked: boolean) => void;
  removeObjectsChecked?: boolean;
  onRemoveObjectsChange?: (checked: boolean) => void;
  atmosphere?: string;
  onAtmosphereChange?: (atm: string) => void;
  lightingTemp?: string;
  onLightingTempChange?: (temp: string) => void;
  season?: string;
  onSeasonChange?: (season: string) => void;
  aspectRatio?: string;
  onAspectRatioChange?: (ratio: string) => void;
  isPro: boolean;
  onProChange: (pro: boolean) => void;
  resolution: "1K" | "2K" | "4K";
  onResolutionChange: (res: "1K" | "2K" | "4K") => void;
}

const HISTORY_KEY = 'studio21_edit_prompt_history';

const atmosphereOptions = [
    { id: 'original', label: 'Original' },
    { id: 'dawn', label: 'Dawn' },
    { id: 'day', label: 'Daylight' },
    { id: 'twilight', label: 'Twilight' },
    { id: 'sunset', label: 'Sunset' },
    { id: 'night', label: 'Night' },
];

const lightingTempOptions = [
    { id: 'original', label: 'Original' },
    { id: '3000k', label: '3000k (Warm)' },
    { id: '4000k', label: '4000k (Neutral)' },
    { id: '5000k', label: '5000k (Cool)' },
    { id: '6000k', label: '6000k (Daylight)' },
];

const seasonOptions = [
    { id: 'original', label: 'Original' },
    { id: 'spring', label: 'Spring' },
    { id: 'summer', label: 'Summer' },
    { id: 'autumn', label: 'Autumn' },
    { id: 'winter', label: 'Winter' },
];

const aspectRatioOptions = [
    { id: 'auto', label: 'Auto Detect' },
    { id: '1:1', label: '1:1' },
    { id: '3:2', label: '3:2' },
    { id: '4:3', label: '4:3' },
    { id: '3:4', label: '3:4' },
    { id: '16:9', label: '16:9' },
    { id: '9:16', label: '9:16' },
    { id: '2:1', label: '2:1' },
];

export const EditPanel: React.FC<EditPanelProps> = ({ 
  prompt, setPrompt, onEdit, isLoading, isReady, 
  removeFurnitureChecked, onRemoveFurnitureChange, 
  removeDecorationsChecked, onRemoveDecorationsChange, 
  atmosphere, onAtmosphereChange,
  lightingTemp, onLightingTempChange,
  season, onSeasonChange,
  aspectRatio, onAspectRatioChange,
  isPro, onProChange, resolution, onResolutionChange
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem(HISTORY_KEY);
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(e.target as Node)) {
        setShowHistory(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const saveToHistory = (newPrompt: string) => {
    if (!newPrompt.trim()) return;
    const updated = [newPrompt, ...history.filter(p => p !== newPrompt)].slice(0, 20);
    setHistory(updated);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  };

  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.max(100, textarea.scrollHeight)}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [prompt]);

  const handleAction = () => {
    saveToHistory(prompt);
    onEdit();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && isReady && (prompt.trim() || removeFurnitureChecked || removeDecorationsChecked || (atmosphere && atmosphere !== 'original') || (lightingTemp && lightingTemp !== 'original') || (season && season !== 'original'))) {
        handleAction();
      }
    }
  };

  const isAnyActionSelected = prompt.trim() || removeFurnitureChecked || removeDecorationsChecked || (atmosphere && atmosphere !== 'original') || (lightingTemp && lightingTemp !== 'original') || (season && season !== 'original');

  return (
    <div className="w-full max-w-3xl mx-auto mt-10 space-y-6 animate-in slide-in-from-bottom-4 duration-500 pb-20 sm:pb-32">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 p-4 bg-black/10 rounded-2xl border border-white/5 h-fit">
                {onRemoveFurnitureChange && (
                    <div className="flex items-center">
                    <input
                        id="rem-furn"
                        type="checkbox"
                        checked={removeFurnitureChecked}
                        onChange={(e) => onRemoveFurnitureChange(e.target.checked)}
                        className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20 focus:ring-brand-primary"
                    />
                    <label htmlFor="rem-furn" className="ml-2 text-xs font-bold text-white/70 uppercase tracking-widest cursor-pointer whitespace-nowrap">Furniture</label>
                    </div>
                )}
                {onRemoveDecorationsChange && (
                    <div className="flex items-center">
                    <input
                        id="rem-dec"
                        type="checkbox"
                        checked={removeDecorationsChecked}
                        onChange={(e) => onRemoveDecorationsChange(e.target.checked)}
                        className="w-4 h-4 text-brand-primary rounded bg-transparent border-white/20 focus:ring-brand-primary"
                    />
                    <label htmlFor="rem-dec" className="ml-2 text-xs font-bold text-white/70 uppercase tracking-widest cursor-pointer whitespace-nowrap">Decor</label>
                    </div>
                )}
            </div>

            <div className="space-y-4">
                {onAspectRatioChange && (
                    <div className="p-4 bg-black/10 rounded-2xl border border-white/5 space-y-3">
                        <div className="flex justify-between items-center">
                            <label className="block text-[10px] font-bold text-white/40 uppercase tracking-widest">Target Aspect Ratio</label>
                            <div className="flex items-center gap-2">
                                <span className="text-[8px] text-white/20 font-bold uppercase">Manual:</span>
                                <input 
                                    type="text" 
                                    value={aspectRatio !== 'auto' ? aspectRatio : ''} 
                                    onChange={(e) => onAspectRatioChange(e.target.value)}
                                    placeholder="e.g. 16:9"
                                    className="bg-black/40 border border-white/10 rounded px-2 py-0.5 text-[10px] text-white outline-none focus:border-cyan-500 w-16 transition-all"
                                />
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {aspectRatioOptions.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => onAspectRatioChange(opt.id)}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                        aspectRatio === opt.id 
                                        ? 'bg-cyan-600 border-cyan-600 text-white shadow-lg' 
                                        : 'bg-black/20 border-white/10 text-white/40 hover:text-white hover:border-white/20'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {onAtmosphereChange && (
                    <div className="p-4 bg-black/10 rounded-2xl border border-white/5 space-y-3">
                        <label className="block text-[10px] font-bold text-white/40 uppercase tracking-widest">Lighting Atmosphere</label>
                        <div className="flex flex-wrap gap-2">
                            {atmosphereOptions.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => onAtmosphereChange(opt.id)}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                        atmosphere === opt.id 
                                        ? 'bg-brand-primary border-brand-primary text-white shadow-lg' 
                                        : 'bg-black/20 border-white/10 text-white/40 hover:text-white hover:border-white/20'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {onLightingTempChange && (
                    <div className="p-4 bg-black/10 rounded-2xl border border-white/5 space-y-3">
                        <label className="block text-[10px] font-bold text-white/40 uppercase tracking-widest">House Lighting (3000k-6000k)</label>
                        <div className="flex flex-wrap gap-2">
                            {lightingTempOptions.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => onLightingTempChange(opt.id)}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                        lightingTemp === opt.id 
                                        ? 'bg-brand-secondary border-brand-secondary text-white shadow-lg' 
                                        : 'bg-black/20 border-white/10 text-white/40 hover:text-white hover:border-white/20'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {onSeasonChange && (
                    <div className="p-4 bg-black/10 rounded-2xl border border-white/5 space-y-3">
                        <label className="block text-[10px] font-bold text-white/40 uppercase tracking-widest">Exterior Season</label>
                        <div className="flex flex-wrap gap-2">
                            {seasonOptions.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => onSeasonChange(opt.id)}
                                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
                                        season === opt.id 
                                        ? 'bg-amber-600 border-amber-600 text-white shadow-lg' 
                                        : 'bg-black/20 border-white/10 text-white/40 hover:text-white hover:border-white/20'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>

        <ProControls 
          isPro={isPro} 
          onProChange={onProChange} 
          resolution={resolution} 
          onResolutionChange={onResolutionChange} 
        />
      </div>

      <div className="space-y-4 relative">
        <div className="relative" ref={historyRef}>
          <DebouncedTextarea
            ref={textareaRef}
            value={prompt}
            onChange={(val) => setPrompt(val)}
            onKeyDown={handleKeyDown}
            placeholder="Describe your edits in detail..."
            className="w-full bg-black/20 border-2 border-white/10 rounded-2xl p-5 pr-12 resize-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-all duration-300 min-h-[100px] overflow-hidden shadow-inner text-sm placeholder:text-white/20"
            disabled={isLoading}
          />
          {history.length > 0 && (
            <button 
              onClick={() => setShowHistory(!showHistory)}
              className={`absolute top-4 right-4 p-1.5 rounded-lg transition-all ${showHistory ? 'text-brand-primary bg-brand-primary/10' : 'text-white/20 hover:text-white/50 hover:bg-white/5'}`}
              title="Prompt History"
            >
              <HistoryIcon className="w-5 h-5" />
            </button>
          )}

          {showHistory && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-[#2d4439] border border-white/10 rounded-xl shadow-2xl z-50 max-h-60 overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-2">
              <div className="p-2 border-b border-white/5 flex justify-between items-center">
                <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest px-2">Recent Prompts</span>
                <button onClick={() => { setHistory([]); localStorage.removeItem(HISTORY_KEY); setShowHistory(false); }} className="text-[9px] text-red-400/60 hover:text-red-400 font-bold uppercase tracking-wider px-2">Clear All</button>
              </div>
              {history.map((h, i) => (
                <button
                  key={i}
                  onClick={() => { setPrompt(h); setShowHistory(false); }}
                  className="w-full text-left px-4 py-3 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors border-b border-white/5 last:border-0 line-clamp-2"
                >
                  {h}
                </button>
              ))}
            </div>
          )}
        </div>
        
        {/* Floating Action Button Container */}
        <div className={`transition-all duration-500 ${isReady ? 'fixed bottom-6 right-6 sm:bottom-10 sm:right-10 z-[100]' : 'flex justify-center'}`}>
          <button
            onClick={handleAction}
            disabled={!isReady || isLoading || !isAnyActionSelected}
            className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-2xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 disabled:scale-95 disabled:cursor-not-allowed transform active:scale-95 ${isReady ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'px-12 py-4'}`}
          >
            {isLoading ? (
              <span className="animate-spin text-xl">◌</span>
            ) : (
              <SparklesIcon className="w-5 h-5 group-hover:scale-125 transition-transform" />
            )}
            <span className="uppercase tracking-widest text-xs">
              {isLoading ? 'Processing Edits' : 'Apply Visual Changes'}
            </span>
          </button>
        </div>
        
        {/* Helper text when floating */}
        {isReady && !isLoading && (
          <div className="fixed bottom-2 right-6 sm:bottom-4 sm:right-10 z-[99] text-[8px] sm:text-[10px] uppercase font-bold text-white/30 tracking-widest pointer-events-none">
            Click to Apply Edits
          </div>
        )}
      </div>
    </div>
  );
};
