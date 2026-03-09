
import React, { useState, useRef, useEffect } from 'react';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab }) => {
  const [isSitingsOpen, setIsSitingsOpen] = useState(false);
  const [isInteriorOpen, setIsInteriorOpen] = useState(false);
  // Fix: Changed type from HTMLDivElement to HTMLLIElement to match usage on 'li' tags
  const sitingsRef = useRef<HTMLLIElement>(null);
  const interiorRef = useRef<HTMLLIElement>(null);

  const mainTabs = [
    { id: 'photoEditor', name: 'Photo Editor' },
    { id: 'floorPlan', name: '3D Plan' },
    { id: 'sketchTo2D', name: 'Sketch to 2D' },
    { id: 'landscapeDesign', name: 'Landscape' },
  ];

  const interiorTabs = [
    { id: 'multiView', name: 'Multi-View' },
    { id: 'autoHDR', name: 'Auto HDR' },
    { id: 'flambient', name: 'Flambient' },
    { id: 'joineryDesign', name: 'Joinery' },
    { id: 'interiorFitOut', name: 'Interior' },
  ];

  const sitingsTabs = [
    { id: 'streetScape', name: 'Street Scape' },
    { id: 'panoramicView', name: 'Panorama' },
    { id: 'mapTo3D', name: 'Map 3D' },
  ];

  const isSitingActive = sitingsTabs.some(tab => tab.id === activeTab);
  const isInteriorActive = interiorTabs.some(tab => tab.id === activeTab);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (sitingsRef.current && !sitingsRef.current.contains(target)) {
        setIsSitingsOpen(false);
      }
      if (interiorRef.current && !interiorRef.current.contains(target)) {
        setIsInteriorOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="text-center mb-6">
      <div className="flex items-center justify-center gap-2 sm:gap-3">
        <img src="https://www.dropbox.com/scl/fi/d4m0bz6chmvh2ooupyi1d/logo2-01.png?rlkey=3480o17sdyyczniuyspv0ny97&raw=1" alt="Studio21 Logo" className="w-10 h-10 sm:w-12 sm:h-12" />
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-dark font-display tracking-tight leading-none">
          Studio21 AI
        </h1>
      </div>
      <p className="mt-1 text-xs sm:text-sm text-white/60 max-w-xl mx-auto hidden sm:block">
        Creative suite for visual design and architectural visualization.
      </p>
      <nav className="mt-4 border-b border-white/10">
        <ul className="flex flex-wrap justify-center -mb-px px-2 gap-1 sm:gap-2">
          
          {/* Main Direct Tabs */}
          {mainTabs.map((tab) => (
            <li key={tab.id} className="shrink-0">
              <button
                onClick={() => {
                  setActiveTab(tab.id);
                  setIsSitingsOpen(false);
                  setIsInteriorOpen(false);
                }}
                className={`inline-block px-3 py-2 sm:px-4 sm:py-3 border-b-2 rounded-t-lg transition-all duration-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider ${
                  activeTab === tab.id
                    ? 'text-brand-primary border-brand-primary bg-white/5'
                    : 'border-transparent text-white/50 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.name}
              </button>
            </li>
          ))}

          {/* Interior Tools Dropdown */}
          <li className="relative shrink-0" ref={interiorRef}>
            <button
              onMouseEnter={() => { setIsInteriorOpen(true); setIsSitingsOpen(false); }}
              onClick={() => setIsInteriorOpen(!isInteriorOpen)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-3 border-b-2 rounded-t-lg transition-all duration-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider ${
                isInteriorActive
                  ? 'text-brand-primary border-brand-primary bg-white/5'
                  : 'border-transparent text-white/50 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>Interior tools</span>
              <svg 
                className={`w-3 h-3 transition-transform duration-300 ${isInteriorOpen ? 'rotate-180' : ''}`} 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Interior Dropdown Menu */}
            <div 
              onMouseLeave={() => setIsInteriorOpen(false)}
              className={`absolute left-1/2 -translate-x-1/2 mt-0 w-48 bg-[#2d4439] border border-white/10 rounded-b-xl shadow-2xl z-[150] overflow-hidden transition-all duration-300 origin-top ${
                isInteriorOpen 
                  ? 'opacity-100 scale-y-100 pointer-events-auto' 
                  : 'opacity-0 scale-y-0 pointer-events-none'
              }`}
            >
              <div className="py-1">
                {interiorTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setIsInteriorOpen(false);
                    }}
                    className={`w-full text-left px-5 py-3 text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-colors ${
                      activeTab === tab.id
                        ? 'bg-brand-primary/20 text-brand-primary'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.name}
                  </button>
                ))}
              </div>
            </div>
          </li>

          {/* Sitings Dropdown */}
          <li className="relative shrink-0" ref={sitingsRef}>
            <button
              onMouseEnter={() => { setIsSitingsOpen(true); setIsInteriorOpen(false); }}
              onClick={() => setIsSitingsOpen(!isSitingsOpen)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 sm:px-4 sm:py-3 border-b-2 rounded-t-lg transition-all duration-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider ${
                isSitingActive
                  ? 'text-brand-primary border-brand-primary bg-white/5'
                  : 'border-transparent text-white/50 hover:text-white hover:bg-white/5'
              }`}
            >
              <span>Sitings</span>
              <svg 
                className={`w-3 h-3 transition-transform duration-300 ${isSitingsOpen ? 'rotate-180' : ''}`} 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Sitings Dropdown Menu */}
            <div 
              onMouseLeave={() => setIsSitingsOpen(false)}
              className={`absolute left-1/2 -translate-x-1/2 mt-0 w-48 bg-[#2d4439] border border-white/10 rounded-b-xl shadow-2xl z-[150] overflow-hidden transition-all duration-300 origin-top ${
                isSitingsOpen 
                  ? 'opacity-100 scale-y-100 pointer-events-auto' 
                  : 'opacity-0 scale-y-0 pointer-events-none'
              }`}
            >
              <div className="py-1">
                {sitingsTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setIsSitingsOpen(false);
                    }}
                    className={`w-full text-left px-5 py-3 text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-colors ${
                      activeTab === tab.id
                        ? 'bg-brand-primary/20 text-brand-primary'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.name}
                  </button>
                ))}
              </div>
            </div>
          </li>

        </ul>
      </nav>
    </header>
  );
};
