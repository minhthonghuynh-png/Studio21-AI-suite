
import React, { useRef, useEffect, useState } from 'react';
import { SparklesIcon, HistoryIcon } from './icons';
import { ProControls } from './ProControls';
import { DebouncedTextarea } from './DebouncedInput';

interface GeneratePanelProps {
  prompt: string;
  setPrompt: (prompt: string) => void;
  onGenerate: () => void;
  isLoading: boolean;
  isReady: boolean;
  placeholder: string;
  buttonText: string;
  loadingButtonText: string;
  isPro?: boolean;
  onProChange?: (pro: boolean) => void;
  resolution?: "1K" | "2K" | "4K";
  onResolutionChange?: (res: "1K" | "2K" | "4K") => void;
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2";
  onAspectRatioChange?: (ratio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2") => void;
}

const HISTORY_KEY = 'studio21_generate_prompt_history';

export const GeneratePanel: React.FC<GeneratePanelProps> = ({ 
  prompt, setPrompt, onGenerate, isLoading, isReady, 
  placeholder, buttonText, loadingButtonText,
  isPro, onProChange, resolution, onResolutionChange,
  aspectRatio, onAspectRatioChange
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
    onGenerate();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && isReady && prompt.trim()) {
        handleAction();
      }
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto mt-10 space-y-6 animate-in slide-in-from-bottom-4 duration-500">
      {onProChange && onResolutionChange && isPro !== undefined && resolution !== undefined && (
        <div className="w-full flex justify-center">
          <ProControls 
            isPro={isPro} 
            onProChange={onProChange} 
            resolution={resolution} 
            onResolutionChange={onResolutionChange}
            aspectRatio={aspectRatio}
            onAspectRatioChange={onAspectRatioChange}
            className="w-full max-w-md"
          />
        </div>
      )}
      
      <div className="space-y-4 relative">
        <div className="relative" ref={historyRef}>
          <DebouncedTextarea
            ref={textareaRef}
            value={prompt}
            onChange={(val) => setPrompt(val)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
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
            disabled={!isReady || isLoading || !prompt.trim()}
            className={`group flex items-center justify-center gap-3 bg-brand-primary text-white font-bold rounded-2xl shadow-2xl hover:bg-brand-secondary transition-all disabled:opacity-50 disabled:scale-95 disabled:cursor-not-allowed transform active:scale-95 ${isReady ? 'px-6 py-4 sm:px-10 sm:py-5 border-2 border-white/20 backdrop-blur-md animate-pulse-subtle' : 'px-12 py-4'}`}
          >
            {isLoading ? (
              <span className="animate-spin text-xl">◌</span>
            ) : (
              <SparklesIcon className="w-5 h-5 group-hover:scale-125 transition-transform" />
            )}
            <span className="uppercase tracking-widest text-xs">
              {isLoading ? loadingButtonText : buttonText}
            </span>
          </button>
        </div>
        
        {/* Helper text when floating */}
        {isReady && !isLoading && (
          <div className="fixed bottom-2 right-6 sm:bottom-4 sm:right-10 z-[99] text-[8px] sm:text-[10px] uppercase font-bold text-white/30 tracking-widest pointer-events-none">
            Click to Render Design
          </div>
        )}
      </div>
    </div>
  );
};
