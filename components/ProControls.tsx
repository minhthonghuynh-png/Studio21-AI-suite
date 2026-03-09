
import React from 'react';
import { ErrorIcon } from './icons';

interface ProControlsProps {
  isPro: boolean;
  onProChange: (pro: boolean) => void;
  resolution: "1K" | "2K" | "4K";
  onResolutionChange: (res: "1K" | "2K" | "4K") => void;
  aspectRatio?: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1";
  onAspectRatioChange?: (ratio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" | "3:2" | "2:1") => void;
  className?: string;
}

export const ProControls: React.FC<ProControlsProps> = ({
  isPro,
  onProChange,
  resolution,
  onResolutionChange,
  aspectRatio,
  onAspectRatioChange,
  className = ""
}) => {
  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-4 p-3 bg-black/10 rounded-xl border border-white/5">
        <div className="flex items-center gap-2">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest font-bold text-brand-primary">
              Gemini 3 Pro Active
            </span>
            <span className="text-[8px] text-white/30 font-bold uppercase">Next-Gen AI Engine</span>
          </div>
          <button
            onClick={() => onProChange(!isPro)}
            className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${isPro ? 'bg-brand-primary' : 'bg-white/20'}`}
            aria-label="Toggle High-Fidelity Mode"
            title="High-fidelity mode enabled by default"
          >
            <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${isPro ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>

        <div className="flex items-center gap-4">
          {aspectRatio && onAspectRatioChange && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">Ratio:</span>
              <select
                value={aspectRatio}
                onChange={(e) => onAspectRatioChange(e.target.value as any)}
                className="bg-black/40 text-[10px] font-bold text-white border-none rounded px-2 py-1 outline-none cursor-pointer hover:bg-black/60 transition-colors"
              >
                <option value="1:1">1:1</option>
                <option value="3:2">3:2</option>
                <option value="4:3">4:3</option>
                <option value="3:4">3:4</option>
                <option value="16:9">16:9</option>
                <option value="9:16">9:16</option>
                <option value="2:1">2:1</option>
              </select>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-[10px] text-white/40 font-bold uppercase tracking-tighter">Target Res:</span>
            <select
              value={resolution}
              onChange={(e) => onResolutionChange(e.target.value as "1K" | "2K" | "4K")}
              className="bg-black/40 text-[10px] font-bold text-white border-none rounded px-2 py-1 outline-none cursor-pointer hover:bg-black/60 transition-colors"
            >
              <option value="1K">1K (Fast)</option>
              <option value="2K">2K (Fine)</option>
              <option value="4K">4K (Max)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 p-3 bg-brand-primary/10 border border-brand-primary/20 rounded-lg">
        <div className="p-1 bg-brand-primary rounded-md text-white text-[8px] font-bold uppercase shrink-0">G3</div>
        <p className="text-[10px] text-white/70 leading-tight">
          <strong>Full-Spectrum Gemini 3:</strong> Optimized for technical architectural accuracy and high-fidelity textures. Paid API key required.
        </p>
      </div>
    </div>
  );
};
