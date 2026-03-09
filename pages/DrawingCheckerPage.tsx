import React, { useState, useEffect, useCallback } from 'react';
import { PhotoUploader } from '../components/PhotoUploader';
import { AnalysisResultDisplay } from '../components/AnalysisResultDisplay';
import { analyzeDrawing, translateText } from '../services/geminiService';
import type { ImageFile } from '../types';
import { processPdfFile } from '../utils/imageUtils';
import { SparklesIcon, ChevronLeftIcon, ChevronRightIcon } from '../components/icons';

const DEFAULT_CHECKLIST = `1. All spelling errors in the text.
2. Any instances of text overlapping with other text.
3. Any instances of text overlapping with lines or drawing elements, making it hard to read.
4. Any instances of important lines overlapping in a confusing way.
5. Check if the scale is mentioned on the page.`;

export const DrawingCheckerPage: React.FC = () => {
  const [stitchedImage, setStitchedImage] = useState<ImageFile | null>(null);
  const [pdfPages, setPdfPages] = useState<ImageFile[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<string>(DEFAULT_CHECKLIST);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);

  useEffect(() => {
    // This effect is for object URLs if we used them, currently using base64 data URIs.
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Update preview URL when current page changes
  useEffect(() => {
    if (pdfPages.length > 0 && currentPage > 0 && currentPage <= pdfPages.length) {
       const page = pdfPages[currentPage - 1];
       setPreviewUrl(`data:${page.mimeType};base64,${page.base64}`);
    } else {
       setPreviewUrl(null);
    }
  }, [currentPage, pdfPages]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      if (file.type !== 'application/pdf') {
        setError('Only PDF files are accepted for drawing analysis.');
        setStitchedImage(null);
        setPdfPages([]);
        setAnalysisResult(null);
        if (e.target) e.target.value = ''; // Clear file input
        return;
      }
      
      // Reset state for new file
      setStitchedImage(null);
      setPdfPages([]);
      setAnalysisResult(null);
      setError(null);
      setIsLoading(true); // Show loading state during PDF processing

      try {
        const { stitched, pages } = await processPdfFile(file);
        setStitchedImage(stitched);
        setPdfPages(pages);
        setCurrentPage(1); // Reset to first page
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Please try another one.';
        setError(`Could not process the PDF file. ${message}`);
        setStitchedImage(null);
        setPdfPages([]);
      } finally {
        setIsLoading(false);
      }
    }
  };
  
  const handleAnalyze = useCallback(async () => {
    if (!stitchedImage) {
      setError('Please upload a PDF drawing to analyze.');
      return;
    }

    if (!checklist.trim()) {
      setError('Please provide a checklist for analysis.');
      return;
    }

    setIsLoading(true);
    setAnalysisResult(null);
    setError(null);

    try {
      const resultText = await analyzeDrawing(stitchedImage, checklist);
      setAnalysisResult(resultText);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An error occurred while analyzing the drawing. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [stitchedImage, checklist]);

  const handleTranslate = useCallback(async () => {
    if (!analysisResult) return;
    
    setIsTranslating(true);
    try {
        const translated = await translateText(analysisResult, 'Vietnamese');
        setAnalysisResult(translated);
    } catch (err) {
        console.error(err);
        // If translation fails, we show the error but try to keep the original text visible if possible, 
        // though ResultDisplay shows error if set.
        setError(err instanceof Error ? err.message : 'Translation failed');
    } finally {
        setIsTranslating(false);
    }
  }, [analysisResult]);

  const prevPage = () => {
    if (currentPage > 1) setCurrentPage(c => c - 1);
  };

  const nextPage = () => {
    if (currentPage < pdfPages.length) setCurrentPage(c => c + 1);
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <div className="flex flex-col gap-4">
          <PhotoUploader 
            title="Drawing to Analyze"
            placeholderTitle="Click to upload drawing"
            placeholderSubtitle="Only PDF files are accepted"
            previewUrl={previewUrl} 
            onFileChange={handleFileChange} 
            isLoading={isLoading} 
            markersEnabled={false}
            markers={[]}
            onAddMarker={() => {}}
            onClearMarkers={() => {}}
            accept="application/pdf"
          />
          {pdfPages.length > 1 && (
            <div className="flex items-center justify-center gap-4 bg-black/20 p-2 rounded-lg inline-flex mx-auto">
              <button 
                onClick={prevPage} 
                disabled={currentPage === 1 || isLoading} 
                className="p-1 hover:bg-white/10 rounded disabled:opacity-30 text-white transition-colors"
                aria-label="Previous page"
              >
                <ChevronLeftIcon className="w-6 h-6" />
              </button>
              <span className="text-sm font-medium text-white min-w-[100px] text-center">
                Page {currentPage} of {pdfPages.length}
              </span>
              <button 
                onClick={nextPage} 
                disabled={currentPage === pdfPages.length || isLoading} 
                className="p-1 hover:bg-white/10 rounded disabled:opacity-30 text-white transition-colors"
                aria-label="Next page"
              >
                <ChevronRightIcon className="w-6 h-6" />
              </button>
            </div>
          )}
        </div>
        <AnalysisResultDisplay
          analysis={analysisResult} 
          isLoading={isLoading} 
          error={error}
          onTranslate={handleTranslate}
          isTranslating={isTranslating}
        />
      </div>

       <div className="w-full max-w-3xl mx-auto mt-10 flex flex-col gap-4">
        <div className="bg-black/20 border-2 border-white/10 rounded-xl p-4">
            <label htmlFor="checklist" className="block text-white font-semibold mb-2">
                Inspection Checklist
            </label>
            <textarea
                id="checklist"
                value={checklist}
                onChange={(e) => setChecklist(e.target.value)}
                className="w-full h-40 bg-black/20 border border-white/10 rounded-lg p-3 text-white/90 focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-colors duration-300 resize-y"
                placeholder="Enter your checklist items here..."
                disabled={isLoading}
            />
            <p className="text-xs text-white/50 mt-2">
                Edit the checklist above to customize what the AI looks for in your drawing.
            </p>
        </div>

        <div className="flex flex-col items-center gap-2">
            <button
            onClick={handleAnalyze}
            disabled={!stitchedImage || isLoading || !checklist.trim()}
            className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-white font-semibold rounded-lg shadow-md hover:bg-brand-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#344E41] focus:ring-brand-secondary transition-all duration-300 disabled:bg-black/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
            <SparklesIcon className="w-5 h-5" />
            <span>{isLoading ? 'Analyzing...' : 'Analyze Drawing'}</span>
            </button>
            <p className="text-center text-sm text-white/60">
                All pages of the PDF will be combined and analyzed based on your checklist.
            </p>
        </div>
      </div>
    </>
  );
};