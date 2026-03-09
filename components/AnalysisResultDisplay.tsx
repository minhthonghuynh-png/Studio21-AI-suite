import React from 'react';
import { SpinnerIcon, DocumentTextIcon, ErrorIcon } from './icons';

interface AnalysisResultDisplayProps {
  analysis: string | null;
  isLoading: boolean;
  error: string | null;
  onTranslate?: () => void;
  isTranslating?: boolean;
}

export const AnalysisResultDisplay: React.FC<AnalysisResultDisplayProps> = ({ analysis, isLoading, error, onTranslate, isTranslating }) => {
  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center text-center text-white/80">
          <SpinnerIcon className="w-12 h-12" />
          <p className="mt-4 text-lg">Analyzing your drawing...</p>
          <p className="text-sm text-white/70">This might take a moment.</p>
        </div>
      );
    }
    if (error) {
      return (
        <div className="flex flex-col items-center justify-center text-center text-red-400 p-4">
          <ErrorIcon className="w-12 h-12" />
          <p className="mt-4 font-semibold">An Error Occurred</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      );
    }
    if (analysis) {
      return (
        <div className="w-full h-full p-4 sm:p-6 text-left overflow-y-auto">
          <pre className="text-sm text-white/90 whitespace-pre-wrap font-sans">
            {analysis}
          </pre>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center text-center text-white/70">
        <DocumentTextIcon className="w-12 h-12" />
        <p className="mt-4 text-lg">Analysis results will appear here</p>
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center">
      <div className="w-full flex justify-between items-center mb-4 h-9">
        <h2 className="text-2xl font-semibold text-white">Analysis Result</h2>
        {analysis && !isLoading && !error && onTranslate && (
             <button
              onClick={onTranslate}
              disabled={isTranslating}
              className="text-sm px-3 py-1.5 rounded-md bg-black/30 hover:bg-black/40 transition-colors flex items-center gap-2"
            >
              {isTranslating ? <SpinnerIcon className="w-3 h-3" /> : null}
              <span>Translate to Vietnamese</span>
            </button>
        )}
      </div>
      <div className="w-full aspect-square bg-black/20 border-2 border-white/10 rounded-xl flex items-center justify-center overflow-hidden">
        {renderContent()}
      </div>
    </div>
  );
};