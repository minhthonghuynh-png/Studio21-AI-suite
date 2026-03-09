
import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { PhotoEditorPage } from './pages/PhotoEditorPage';
import { InteriorFitOutPage } from './pages/InteriorFitOutPage';
import { StreetScapeInjectionPage } from './pages/StreetScapeInjectionPage';
import { PanoramicViewPage } from './pages/PanoramicViewPage';
import { FloorPlanPage } from './pages/FloorPlanPage';
import { SketchTo2DPage } from './pages/SketchTo2DPage';
import { LandscapeDesignPage } from './pages/LandscapeDesignPage';
import { MapTo3DPage } from './pages/MapTo3DPage';
import { MultiViewPage } from './pages/MultiViewPage';
import { JoineryDesignPage } from './pages/JoineryDesignPage';
import { AutoHDRPage } from './pages/AutoHDRPage';
import { FlambientEditorPage } from './pages/FlambientEditorPage';
import { LoginPage } from './pages/LoginPage';
import { SpinnerIcon, CloudIcon } from './components/icons';
import { ToastProvider, useToast } from './components/Toast';
import { API_KEY } from './services/geminiService';
import { checkCloudConnection } from './services/storageService';

// Updated hardcoded password for the application.
const APP_PASSWORD = '393979';

const AppContent: React.FC = () => {
  const [hasApiKey, setHasApiKey] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState('multiView');
  const [checkingKey, setCheckingKey] = useState(true);
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const checkApiKey = async () => {
      try {
        // Prioritize AI Studio environment check
        if ((window as any).aistudio) {
            const hasSelected = await (window as any).aistudio.hasSelectedApiKey();
            if (hasSelected) {
                setHasApiKey(true);
            } else {
                setHasApiKey(false);
            }
            setCheckingKey(false);
            return;
        }

        // Fallback for other environments
        if (API_KEY && API_KEY.length > 0) {
            setHasApiKey(true);
            setCheckingKey(false);
            return;
        } 
      } catch (e) {
        console.error("Error checking API key:", e);
      } finally {
        setCheckingKey(false);
      }
    };
    checkApiKey();
    setIsCloudConnected(checkCloudConnection());
  }, []);

  const handleSelectApiKey = async () => {
    try {
      if ((window as any).aistudio) {
        await (window as any).aistudio.openSelectKey();
        // Re-check if key was selected
        const hasSelected = await (window as any).aistudio.hasSelectedApiKey();
        if (hasSelected) {
            setHasApiKey(true);
            showToast("API Key connected successfully!", "success");
        }
      } else {
        console.error("window.aistudio is undefined");
        showToast("AI Studio environment not detected. If this is a deployed app, please set the API_KEY environment variable.", "error");
      }
    } catch (e) {
      console.error("Error selecting API key:", e);
      showToast("Failed to open key selection dialog. Please try again.", "error");
    }
  };

  const handleLogin = (password: string) => {
    setIsLoggingIn(true);
    setLoginError(null);

    setTimeout(() => {
      if (password === APP_PASSWORD) {
        setIsAuthenticated(true);
      } else {
        setLoginError('Incorrect password. Please try again.');
      }
      setIsLoggingIn(false);
    }, 500);
  };

  if (checkingKey) {
     return (
        <div className="min-h-screen bg-[#344E41] flex items-center justify-center">
             <SpinnerIcon className="w-8 h-8 text-white animate-spin" />
        </div>
     );
  }

  if (!hasApiKey) {
    const isAIStudio = !!(window as any).aistudio;

    return (
        <div className="min-h-screen bg-[#344E41] text-white flex flex-col items-center justify-center p-4">
          <div className="w-full max-sm text-center">
            <div className="flex items-center justify-center gap-3">
              <img src="https://www.dropbox.com/scl/fi/d4m0bz6chmvh2ooupyi1d/logo2-01.png?rlkey=3480o17sdyyczniuyspv0ny97&raw=1" alt="Studio21 Logo" className="w-[72px] h-[72px]" />
              <h1 className="text-4xl sm:text-5xl font-bold text-brand-dark font-display tracking-tight">
                Studio21
              </h1>
            </div>
            <p className="mt-3 text-lg text-white/80">
              Gemini 3 Pro Creative Suite
            </p>
            
            <div className="mt-10 bg-black/20 p-6 rounded-xl border border-white/10 max-w-md mx-auto">
                <h2 className="text-xl font-semibold mb-4 text-brand-dark">Gemini 3 Pro Connection</h2>
                
                {isAIStudio ? (
                    <>
                        <p className="text-white/80 mb-6 text-sm">
                           To access the full Gemini 3 series for 4K architectural rendering, you must select an API key from a paid Google Cloud project.
                        </p>
                        <button
                            onClick={handleSelectApiKey}
                            className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-brand-primary text-white font-semibold rounded-lg shadow-md hover:bg-brand-secondary transition-all duration-300"
                        >
                            Connect Gemini 3 Key
                        </button>
                    </>
                ) : (
                    <div className="text-left space-y-4">
                        <div className="bg-yellow-500/10 border border-yellow-500/20 p-3 rounded-lg flex items-start gap-3">
                            <span className="text-yellow-500 text-lg">⚠️</span>
                            <p className="text-yellow-200/80 text-xs leading-relaxed">
                                You are viewing a deployed version of this app. The "Connect Key" button only works in the AI Studio preview environment.
                            </p>
                        </div>
                        
                        <div className="bg-black/40 p-4 rounded-lg border border-white/10">
                            <p className="text-[10px] font-bold text-brand-primary uppercase tracking-widest mb-2">Configuration Required</p>
                            <p className="text-xs text-white/70 mb-3">
                                To use this app in production, you must set your API key as an environment variable in your hosting provider's settings (Cloud Run, Vercel, etc.):
                            </p>
                            <div className="bg-black/60 p-3 rounded border border-white/5 flex items-center justify-between group">
                                <code className="text-xs font-mono text-brand-primary">
                                    API_KEY=your_gemini_api_key
                                </code>
                            </div>
                        </div>
                        <p className="text-[10px] text-white/40 italic text-center">
                            After adding the variable, please redeploy or restart your service.
                        </p>
                    </div>
                )}

                <a 
                  href="https://ai.google.dev/gemini-api/docs/billing" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="block mt-6 text-[11px] text-white/40 hover:text-white/60 transition-colors"
                >
                  Get a Gemini API Key
                </a>
            </div>
          </div>
        </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginPage
        onLogin={handleLogin}
        error={loginError}
        isLoading={isLoggingIn}
      />
    );
  }

  return (
      <div className="min-h-screen bg-[#344E41] text-white flex flex-col items-center p-4 sm:p-6 md:p-8">
        <div className="w-full max-w-6xl mx-auto">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-black/20 rounded-full border border-white/5">
              <CloudIcon className={`w-3.5 h-3.5 ${isCloudConnected ? 'text-brand-primary' : 'text-white/20'}`} />
              <span className="text-[9px] uppercase tracking-widest font-bold text-white/40">
                {isCloudConnected ? 'Supabase Connected' : 'Local Storage Mode'}
              </span>
            </div>
            <button 
              onClick={handleSelectApiKey}
              className="text-[10px] uppercase tracking-wider font-bold text-white/40 hover:text-white/80 transition-colors bg-black/20 px-3 py-1.5 rounded-full border border-white/5"
            >
              Update Gemini 3 Key
            </button>
          </div>
          <Header activeTab={activeTab} setActiveTab={setActiveTab} />
          <main>
            {activeTab === 'multiView' && <MultiViewPage />}
            {activeTab === 'autoHDR' && <AutoHDRPage />}
            {activeTab === 'flambient' && <FlambientEditorPage />}
            {activeTab === 'photoEditor' && <PhotoEditorPage />}
            {activeTab === 'joineryDesign' && <JoineryDesignPage />}
            {activeTab === 'interiorFitOut' && <InteriorFitOutPage />}
            {activeTab === 'streetScape' && <StreetScapeInjectionPage />}
            {activeTab === 'panoramicView' && <PanoramicViewPage />}
            {activeTab === 'floorPlan' && <FloorPlanPage />}
            {activeTab === 'sketchTo2D' && <SketchTo2DPage />}
            {activeTab === 'mapTo3D' && <MapTo3DPage />}
            {activeTab === 'landscapeDesign' && <LandscapeDesignPage />}
          </main>
        </div>
      </div>
  );
};

const App: React.FC = () => {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
};

export default App;
