
import React, { useRef, useState, useEffect } from 'react';
import { UploadIcon, FullscreenIcon, ExitFullscreenIcon } from './icons';

interface PhotoUploaderProps {
  previewUrl: string | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isLoading: boolean;
  markers?: { x: number; y: number }[][];
  onAddMarker?: (position: { x: number; y: number }) => void;
  onClearMarkers?: () => void;
  onUndo?: () => void;
  onNewZone?: () => void;
  markersEnabled?: boolean;
  previewMode?: 'dots' | 'lines' | 'arrows';
  title?: string;
  placeholderTitle?: string;
  placeholderSubtitle?: string;
  accept?: string;
  showNumbers?: boolean;
}

export const PhotoUploader: React.FC<PhotoUploaderProps> = ({ 
  previewUrl, 
  onFileChange, 
  isLoading, 
  markers = [], 
  onAddMarker = (_pos: { x: number; y: number }) => {}, 
  onClearMarkers = () => {}, 
  onUndo,
  onNewZone, 
  markersEnabled = true, 
  previewMode = 'dots',
  title = 'Original Photo',
  placeholderTitle = 'Click to upload an image',
  placeholderSubtitle = 'PNG, JPG, GIF, WEBP',
  accept = 'image/*',
  showNumbers = false
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mousePos, setMousePos] = useState<{ x: number, y: number } | null>(null);

  // Use ResizeObserver for more robust size tracking, especially for fullscreen transitions
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setContainerSize({ width, height });
      }
    });

    observer.observe(containerRef.current);
    
    // Initial size check
    const rect = containerRef.current.getBoundingClientRect();
    setContainerSize({ width: rect.width, height: rect.height });

    return () => observer.disconnect();
  }, [previewUrl, isFullscreen]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    if (isFullscreen) window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isFullscreen]);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isLoading) return;

    if (previewUrl && containerRef.current) {
      if (markersEnabled) {
        const rect = containerRef.current.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        onAddMarker({
          x: x / rect.width,
          y: y / rect.height,
        });
      } else {
        inputRef.current?.click();
      }
    } else {
      inputRef.current?.click();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (markersEnabled && previewUrl && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setMousePos({
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
      });
    }
  };

  const toggleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFullscreen(!isFullscreen);
  };

  const hasMarkers = markers.flat().length > 0;

  return (
    <div className={`flex flex-col items-center w-full ${isFullscreen ? 'fixed inset-0 z-[100] bg-[#344E41]/98 p-6 md:p-10' : ''}`}>
      <div className={`w-full flex justify-between items-center mb-4 h-9 ${isFullscreen ? 'max-w-6xl mx-auto' : ''}`}>
        <h2 className="text-xl sm:text-2xl font-semibold text-white truncate mr-4">{title}</h2>
        <div className="flex items-center gap-2">
          {previewUrl && !isLoading && (
            <>
              {markersEnabled && previewMode === 'lines' && onNewZone && markers.length > 0 && (markers[markers.length - 1]?.length ?? 0) >= 2 && (
                <button
                  onClick={(e) => { e.stopPropagation(); onNewZone(); }}
                  className="text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                >
                  New Zone
                </button>
              )}
              {markersEnabled && onUndo && hasMarkers && (
                <button
                  onClick={(e) => { e.stopPropagation(); onUndo(); }}
                  className="text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                >
                  Undo
                </button>
              )}
              {markersEnabled && hasMarkers && (
                <button
                  onClick={(e) => { e.stopPropagation(); onClearMarkers(); }}
                  className="text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                onClick={toggleFullscreen}
                className="p-1.5 rounded-md bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Mode"}
              >
                {isFullscreen ? <ExitFullscreenIcon className="w-5 h-5" /> : <FullscreenIcon className="w-5 h-5" />}
              </button>
              {!isFullscreen && (
                <button
                  onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
                  className="text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 rounded-md bg-brand-primary/20 border border-brand-primary/30 hover:bg-brand-primary/40 transition-colors"
                >
                  Upload
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div 
        ref={containerRef}
        className={`relative bg-black/20 border-2 border-dashed border-white/10 rounded-xl flex items-center justify-center text-white/80 transition-all duration-300 overflow-hidden group shadow-2xl ${isFullscreen ? 'flex-1 w-full max-w-6xl mx-auto' : 'w-full aspect-square sm:aspect-[16/10]'} ${markersEnabled && previewUrl ? 'cursor-crosshair' : 'cursor-pointer'}`}
        onClick={handleContainerClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setMousePos(null)}
        role="button"
        tabIndex={0}
        aria-label={previewUrl ? (markersEnabled ? "Image preview: click to place an edit marker" : "Image preview: click to change photo") : "Click to upload an image"}
      >
        <input
          type="file"
          ref={inputRef}
          onChange={onFileChange}
          className="hidden"
          accept={accept}
          disabled={isLoading}
        />
        {previewUrl ? (
          <>
            <img src={previewUrl} alt="Preview" className="w-full h-full object-contain pointer-events-none" />
            
            {markersEnabled && previewMode === 'dots' && markers.flat().map((position, index) => (
              <div
                key={index}
                className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400 bg-opacity-70 border-2 border-white pointer-events-none shadow-lg"
                style={{
                  left: `${position.x * 100}%`,
                  top: `${position.y * 100}%`,
                }}
                aria-hidden="true"
              />
            ))}

            {markersEnabled && previewMode === 'lines' && (
              <>
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${containerSize.width} ${containerSize.height}`}>
                  {markers.map((zone, zoneIndex) => 
                    zone.length > 1 && (
                      <polygon
                          key={zoneIndex}
                          points={zone.map(p => `${p.x * containerSize.width},${p.y * containerSize.height}`).join(' ')}
                          fill={zone.length > 2 ? "rgba(34, 211, 238, 0.2)" : "none"}
                          stroke="rgba(34, 211, 238, 1)"
                          strokeWidth={isFullscreen ? "2.5" : "1.5"}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                      />
                    )
                  )}
                </svg>
                {markers.map((zone, zoneIndex) => 
                  zone.map((position, pointIndex) => (
                    <div
                      key={`${zoneIndex}-${pointIndex}`}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none shadow-xl ${pointIndex === 0 && showNumbers ? 'w-6 h-6 bg-cyan-500 text-white flex items-center justify-center text-[10px] font-bold border-2 border-white' : 'w-2 h-2 bg-white border border-cyan-500'}`}
                      style={{
                        left: `${position.x * 100}%`,
                        top: `${position.y * 100}%`,
                        zIndex: pointIndex === 0 ? 10 : 1
                      }}
                      aria-hidden="true"
                    >
                      {pointIndex === 0 && showNumbers ? (zoneIndex + 1) : null}
                    </div>
                  ))
                )}
                {mousePos && !isLoading && (
                   <div 
                    className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400 border border-white pointer-events-none opacity-50 shadow-[0_0_10px_rgba(34, 211, 238, 0.8)]"
                    style={{ left: `${mousePos.x}%`, top: `${mousePos.y}%` }}
                   />
                )}
              </>
            )}

            {markersEnabled && previewMode === 'arrows' && (
              <>
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${containerSize.width} ${containerSize.height}`}>
                  <defs>
                    <marker id="arrowhead-red" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                      <polygon points="0 0, 10 3.5, 0 7" fill="#ef4444" />
                    </marker>
                  </defs>
                  {markers.map((arrow, idx) => {
                    if (arrow.length === 2) {
                      return (
                        <line
                          key={idx}
                          x1={arrow[0].x * containerSize.width}
                          y1={arrow[0].y * containerSize.height}
                          x2={arrow[1].x * containerSize.width}
                          y2={arrow[1].y * containerSize.height}
                          stroke="#ef4444"
                          strokeWidth="3"
                          markerEnd="url(#arrowhead-red)"
                        />
                      );
                    }
                    return null;
                  })}
                </svg>
                {markers.map((arrow, idx) => (
                  arrow.length > 0 && (
                    <div
                      key={idx}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-red-500 border-2 border-white flex items-center justify-center text-[10px] font-bold text-white shadow-lg pointer-events-none z-10"
                      style={{
                        left: `${arrow[0].x * 100}%`,
                        top: `${arrow[0].y * 100}%`,
                      }}
                    >
                      {idx + 1}
                    </div>
                  )
                ))}
                {mousePos && !isLoading && (
                   <div 
                    className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-400 border border-white pointer-events-none opacity-50 shadow-[0_0_10px_rgba(239,68,68,0.8)]"
                    style={{ left: `${mousePos.x}%`, top: `${mousePos.y}%` }}
                   />
                )}
              </>
            )}

            {!isFullscreen && (
              <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none text-cyan-400">
                <p className="text-xs font-bold uppercase tracking-widest">{markersEnabled ? (hasMarkers ? 'Click to mark' : 'Start marking') : 'Change photo'}</p>
              </div>
            )}
          </>
        ) : (
          <div className="text-center p-6">
            <UploadIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="text-sm font-bold uppercase tracking-widest">{placeholderTitle}</p>
            <p className="text-[10px] text-white/40 uppercase mt-1">{placeholderSubtitle}</p>
          </div>
        )}
      </div>
      {isFullscreen && (
         <p className="mt-4 text-[10px] text-white/40 uppercase tracking-widest font-bold">Press ESC to exit fullscreen mode</p>
      )}
    </div>
  );
};
