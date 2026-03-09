
import React, { useState, useEffect } from 'react';
import { SpinnerIcon, PhotoIcon, ErrorIcon, DownloadIcon, CloseIcon, SparklesIcon } from './icons';
import { getApiKey } from '../services/geminiService';

interface ImagePreviewModalProps {
  imageUrl: string;
  onClose: () => void;
}

const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ imageUrl, onClose }) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
    >
      <div
        className="relative max-w-full max-h-full"
        onClick={(e) => e.stopPropagation()} 
      >
        <img
          src={imageUrl}
          alt="Zoomed preview"
          className="block max-w-[90vw] max-h-[90vh] object-contain rounded-lg shadow-2xl"
        />
      </div>
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors"
        aria-label="Close preview"
      >
        <CloseIcon className="w-8 h-8" />
      </button>
    </div>
  );
};

interface ResultDisplayProps {
  image: string | string[] | null;
  isLoading: boolean;
  error: string | null;
  prompt?: string;
  category?: string;
}

export const ResultDisplay: React.FC<ResultDisplayProps> = ({ image, isLoading, error }) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const images = Array.isArray(image) ? image : (image ? [image] : []);

  const handleDownload = (imgUrl: string, index: number) => {
    const link = document.createElement('a');
    link.href = imgUrl;
    link.download = `edited-photo-${index + 1}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLinkPaidKey = async () => {
    if ((window as any).aistudio) {
      await (window as any).aistudio.openSelectKey();
      window.location.reload();
    }
  };

  const renderContent = () => {
    if (isLoading && images.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center text-center text-white/80 p-10">
          <SpinnerIcon className="w-12 h-12" />
          <p className="mt-4 text-lg">Processing your request...</p>
          <p className="text-sm text-white/70">Generating high-quality visualizations with Gemini 3 Pro.</p>
        </div>
      );
    }
    
    if (error) {
      const isBillingError = error.includes("BILLING") || error.includes("ACCESS_DENIED");
      const isQuotaError = error.includes("QUOTA_EXCEEDED");
      const isModelError = error.includes("MODEL_NOT_FOUND");
      
      const currentKey = getApiKey();
      const maskedKey = currentKey ? `...${currentKey.slice(-4)}` : "None";

      return (
        <div className="flex flex-col items-center justify-center text-center text-red-400 p-8 max-w-md">
          <ErrorIcon className="w-12 h-12 mb-4" />
          <p className="font-bold text-lg mb-2">
            {isQuotaError ? "High Traffic / Rate Limit" : 
             isBillingError ? "Access / Billing Issue" : 
             "Generation Failed"}
          </p>
          
          <div className="text-xs text-white/30 mb-4 font-mono bg-black/40 px-2 py-1 rounded">
            Active Key: {maskedKey}
          </div>

          <div className="text-sm mb-6 text-white/70 space-y-2 text-left bg-black/20 p-4 rounded-lg border border-white/5">
            {isQuotaError ? (
              <>
                <p><strong className="text-white">What happened?</strong> Google's API received too many requests in a short time (Rate Limit).</p>
                <p><strong className="text-white">Is this my fault?</strong> Not necessarily. Even paid plans have "Requests Per Minute" limits.</p>
                <p><strong className="text-white">Solution:</strong> Please wait 30-60 seconds and try again. The system usually resets quickly.</p>
                <a 
                  href="https://console.cloud.google.com/apis/api/generativelanguage.googleapis.com/quotas" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block mt-2 text-[10px] text-brand-primary hover:underline font-bold"
                >
                  Check your Google API Quotas →
                </a>
              </>
            ) : isBillingError ? (
              <>
                 <p><strong className="text-white">What happened?</strong> The API key was rejected by Google (403 Forbidden).</p>
                 <p className="text-[11px] text-white/50 mt-1">This usually means your key has <strong>Website Restrictions</strong> that block this domain.</p>
                 
                 <div className="mt-4 p-3 bg-black/40 rounded border border-white/10 text-left">
                    <p className="text-[10px] font-bold text-white mb-1 uppercase tracking-tighter">Step 1: Copy this domain</p>
                    <code className="block text-[10px] bg-black/60 p-2 rounded text-brand-primary break-all mb-3 select-all">
                      {window.location.origin}/*
                    </code>
                    
                    <p className="text-[10px] font-bold text-white mb-1 uppercase tracking-tighter">Step 2: Add to Google Cloud</p>
                    <a 
                      href="https://console.cloud.google.com/apis/credentials" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="block text-center py-2 bg-brand-primary/20 hover:bg-brand-primary/40 text-brand-primary text-[10px] font-bold rounded border border-brand-primary/30 transition-all"
                    >
                      Open Credentials Console →
                    </a>
                 </div>

                 <div className="mt-4 text-left">
                    <details className="group">
                      <summary className="text-[9px] text-white/20 cursor-pointer hover:text-white/40 transition-colors list-none flex items-center gap-1">
                        <span>▶ Show Raw Debug Data (For Support)</span>
                      </summary>
                      <div className="mt-2 p-2 bg-black/60 rounded text-[9px] font-mono text-white/40 break-all max-h-32 overflow-y-auto">
                        {error}
                      </div>
                    </details>
                 </div>
              </>
            ) : (
              <p>{error}</p>
            )}
          </div>
          
          {(isBillingError || isModelError) && (
            <button
              onClick={handleLinkPaidKey}
              className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white font-bold rounded-xl shadow-lg hover:bg-brand-secondary transition-all"
            >
              <SparklesIcon className="w-4 h-4" />
              <span>Update API Key</span>
            </button>
          )}
          
          {isQuotaError && (
             <button
              onClick={() => window.location.reload()}
              className="mt-2 px-6 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors text-sm"
            >
              Reload App
            </button>
          )}
        </div>
      );
    }

    if (images.length > 0) {
      const gridCols = images.length === 1 ? 'grid-cols-1' : 'grid-cols-2';
      return (
        <div className={`grid ${gridCols} gap-2 w-full h-full p-2`}>
          {images.map((img, idx) => (
            <div key={idx} className="relative group overflow-hidden rounded-lg bg-black/40 border border-white/5 aspect-square">
              <img 
                src={img} 
                alt={`Result ${idx + 1}`} 
                className="w-full h-full object-contain cursor-zoom-in transition-transform duration-500 group-hover:scale-105" 
                onClick={() => setSelectedImage(img)}
              />
              <button
                onClick={(e) => { e.stopPropagation(); handleDownload(img, idx); }}
                className="absolute bottom-2 right-2 p-1.5 bg-black/60 rounded-md text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-brand-primary"
                title="Download this view"
              >
                <DownloadIcon className="w-4 h-4" />
              </button>
            </div>
          ))}
          {isLoading && (
            <div className="flex items-center justify-center bg-black/20 rounded-lg aspect-square border border-dashed border-white/10">
              <SpinnerIcon className="w-8 h-8 text-white/20" />
            </div>
          )}
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center text-center text-white/70 py-20">
        <PhotoIcon className="w-12 h-12" />
        <p className="mt-4 text-lg">Results will appear here</p>
      </div>
    );
  };

  return (
    <>
      <div className="flex flex-col items-center w-full">
        <div className="w-full flex justify-between items-center mb-4 h-9">
          <h2 className="text-2xl font-semibold text-white">Visual Results</h2>
          <div className="flex items-center gap-2">
            {images.length > 0 && !isLoading && !error && (
              <button
                onClick={() => handleDownload(images[0], 0)}
                className="flex items-center gap-2 text-sm px-3 py-1.5 rounded-md bg-black/30 hover:bg-black/40 transition-colors"
              >
                <DownloadIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}
          </div>
        </div>
        <div className="w-full min-h-[400px] bg-black/20 border-2 border-white/10 rounded-xl flex items-center justify-center overflow-hidden">
          {renderContent()}
        </div>
      </div>
      {selectedImage && (
        <ImagePreviewModal imageUrl={selectedImage} onClose={() => setSelectedImage(null)} />
      )}
    </>
  );
};
