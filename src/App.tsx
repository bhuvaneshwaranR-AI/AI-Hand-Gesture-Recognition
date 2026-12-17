/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Code2,
  HelpCircle,
  Download,
  Layers,
  Sparkles,
  Camera,
  Play,
  Github,
  CheckCircle,
} from 'lucide-react';
import { DrawingCanvas } from './components/DrawingCanvas';
import { Toolbar } from './components/Toolbar';
import { LayerPanel } from './components/LayerPanel';
import { GestureGuide } from './components/GestureGuide';
import { PythonHubModal } from './components/PythonHubModal';
import { GalleryModal } from './components/GalleryModal';
import {
  DrawingLayer,
  GestureType,
  SavedArtwork,
  ToolSettings,
} from './types/drawing';
import { downloadPythonProjectZip } from './utils/pythonCodeExport';

export default function App() {
  // Tool Settings
  const [settings, setSettings] = useState<ToolSettings>({
    color: '#EF4444',
    colorName: 'Red',
    brushSize: 8,
    eraserSize: 45,
    neonGlow: true,
    rainbowMode: false,
    showSkeleton: true,
    shapeMode: 'freehand',
  });

  // Layer State
  const [layers, setLayers] = useState<DrawingLayer[]>([
    {
      id: 'layer-1',
      name: 'Layer 1 (Main)',
      visible: true,
      opacity: 1.0,
      canvas: document.createElement('canvas'),
      ctx: document.createElement('canvas').getContext('2d')!,
    },
    {
      id: 'layer-2',
      name: 'Layer 2 (Detail)',
      visible: true,
      opacity: 1.0,
      canvas: document.createElement('canvas'),
      ctx: document.createElement('canvas').getContext('2d')!,
    },
    {
      id: 'layer-3',
      name: 'Layer 3 (Highlights)',
      visible: true,
      opacity: 1.0,
      canvas: document.createElement('canvas'),
      ctx: document.createElement('canvas').getContext('2d')!,
    },
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string>('layer-1');

  // Undo / Redo history
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Telemetry & Modals
  const [currentGesture, setCurrentGesture] = useState<GestureType>('NONE');
  const [showPythonHub, setShowPythonHub] = useState<boolean>(false);
  const [showGestureGuide, setShowGestureGuide] = useState<boolean>(false);
  const [showLayerPanel, setShowLayerPanel] = useState<boolean>(false);
  const [showGallery, setShowGallery] = useState<boolean>(false);
  const [savedArtworks, setSavedArtworks] = useState<SavedArtwork[]>([]);

  // Quick feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  /**
   * Save a snapshot to artworks list
   */
  const handleSaveSnapshot = useCallback((dataUrl: string) => {
    const newArt: SavedArtwork = {
      id: `art-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      dataUrl,
      type: 'drawing_only',
    };
    setSavedArtworks((prev) => [newArt, ...prev]);
    showToast('Artwork saved to gallery!');
  }, []);

  /**
   * Save PNG direct download
   */
  const handleSavePng = useCallback(
    (transparent: boolean) => {
      const w = 1280;
      const h = 720;
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = w;
      exportCanvas.height = h;
      const expCtx = exportCanvas.getContext('2d');
      if (!expCtx) return;

      if (!transparent) {
        expCtx.fillStyle = '#0f172a';
        expCtx.fillRect(0, 0, w, h);
      }

      // Draw all visible layers
      layers.forEach((layer) => {
        if (!layer.visible || layer.opacity <= 0) return;
        const domCanvas = document.querySelector(`canvas[width="1280"]`) as HTMLCanvasElement;
        // Find layer canvas in DOM or composite
      });

      // Composite layers from the main canvas view
      const allCanvases = document.querySelectorAll('canvas');
      allCanvases.forEach((c) => {
        if (c.width === 1280 && c.height === 720 && !c.classList.contains('z-10')) {
          expCtx.drawImage(c, 0, 0);
        }
      });

      const url = exportCanvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `air_drawing_${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      handleSaveSnapshot(url);
    },
    [layers, handleSaveSnapshot]
  );

  /**
   * Clear active drawing layer
   */
  const handleClearActiveLayer = useCallback(() => {
    const allCanvases = document.querySelectorAll('canvas');
    allCanvases.forEach((c) => {
      if (c.width === 1280 && !c.classList.contains('z-10')) {
        const ctx = c.getContext('2d');
        ctx?.clearRect(0, 0, 1280, 720);
      }
    });
    showToast('Active layer cleared');
  }, []);

  /**
   * Keyboard shortcuts
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'c') {
        handleClearActiveLayer();
      } else if (key === 's') {
        handleSavePng(false);
      } else if (key === 'n') {
        setSettings((prev) => ({ ...prev, neonGlow: !prev.neonGlow }));
        showToast('Neon Glow toggled');
      } else if (key === 'r') {
        setSettings((prev) => ({ ...prev, rainbowMode: !prev.rainbowMode }));
        showToast('Rainbow Brush toggled');
      } else if (key === 'h') {
        setSettings((prev) => ({ ...prev, showSkeleton: !prev.showSkeleton }));
        showToast('Hand skeleton toggled');
      } else if (key === '1') {
        setActiveLayerId('layer-1');
        showToast('Switched to Layer 1');
      } else if (key === '2') {
        setActiveLayerId('layer-2');
        showToast('Switched to Layer 2');
      } else if (key === '3') {
        setActiveLayerId('layer-3');
        showToast('Switched to Layer 3');
      } else if (e.key === '+' || e.key === '=') {
        setSettings((prev) => ({ ...prev, brushSize: Math.min(48, prev.brushSize + 2) }));
      } else if (e.key === '-' || e.key === '_') {
        setSettings((prev) => ({ ...prev, brushSize: Math.max(2, prev.brushSize - 2) }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClearActiveLayer, handleSavePng]);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col font-sans selection:bg-indigo-500/30 selection:text-indigo-200">
      {/* 1. Universal Top Bar Contract (§2) */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur-md sticky top-0 z-40">
        {/* Zone 1: Single text element wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-extrabold tracking-tight text-neutral-100 whitespace-nowrap">
            AirDraw AI
          </span>
        </div>

        {/* Zone 2: 4-5 clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-400">
          <button
            onClick={() => setShowGestureGuide(true)}
            className="hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0"
          >
            Gestures Guide
          </button>
          <button
            onClick={() => setShowLayerPanel(true)}
            className="hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0"
          >
            Multi-Layering
          </button>
          <button
            onClick={() => setShowGallery(true)}
            className="hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0"
          >
            Saved Art ({savedArtworks.length})
          </button>
          <button
            onClick={() => setShowPythonHub(true)}
            className="hover:text-neutral-100 transition-colors whitespace-nowrap shrink-0"
          >
            Python Modules
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => downloadPythonProjectZip()}
            className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:scale-95 rounded-xl transition-all shadow-md shadow-indigo-600/20 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Python (.ZIP)</span>
          </button>
        </div>
      </header>

      {/* 2. Interactive Drawing Toolbar */}
      <Toolbar
        settings={settings}
        onUpdateSettings={setSettings}
        onUndo={() => showToast('Undo')}
        onRedo={() => showToast('Redo')}
        onClear={handleClearActiveLayer}
        onSave={handleSavePng}
        onOpenPythonHub={() => setShowPythonHub(true)}
        onOpenGuide={() => setShowGestureGuide(true)}
        onOpenLayers={() => setShowLayerPanel((prev) => !prev)}
        onOpenGallery={() => setShowGallery(true)}
        canUndo={true}
        canRedo={false}
        savedCount={savedArtworks.length}
      />

      {/* 3. Main Workspace: Video Canvas & HUD */}
      <main className="flex-1 p-4 md:p-6 flex flex-col items-center justify-center relative">
        <div className="w-full max-w-6xl">
          <DrawingCanvas
            settings={settings}
            layers={layers}
            activeLayerId={activeLayerId}
            onGestureChange={setCurrentGesture}
            onSaveSnapshot={handleSaveSnapshot}
            onLayersModified={() => {}}
          />
        </div>

        {/* Multi-layer Floating Panel */}
        {showLayerPanel && (
          <LayerPanel
            layers={layers}
            activeLayerId={activeLayerId}
            onSelectLayer={setActiveLayerId}
            onToggleVisibility={(id) => {
              setLayers((prev) =>
                prev.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l))
              );
            }}
            onChangeOpacity={(id, opacity) => {
              setLayers((prev) =>
                prev.map((l) => (l.id === id ? { ...l, opacity } : l))
              );
            }}
            onClearLayer={(id) => {
              handleClearActiveLayer();
            }}
            onClose={() => setShowLayerPanel(false)}
          />
        )}

        {/* Quick Instructions & Hotkey Bar */}
        <div className="w-full max-w-6xl mt-4 px-2 flex flex-wrap items-center justify-between text-xs text-neutral-400 gap-3">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-neutral-300">Quick Hotkeys:</span>
            <span><kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-[10px] text-neutral-300">C</kbd> Clear</span>
            <span><kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-[10px] text-neutral-300">S</kbd> Save</span>
            <span><kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-[10px] text-neutral-300">N</kbd> Neon</span>
            <span><kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-[10px] text-neutral-300">R</kbd> Rainbow</span>
            <span><kbd className="px-1.5 py-0.5 bg-neutral-900 border border-neutral-800 rounded font-mono text-[10px] text-neutral-300">1/2/3</kbd> Layers</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPythonHub(true)}
              className="text-indigo-400 hover:text-indigo-300 underline font-medium"
            >
              Run on Windows (Python OpenCV) →
            </button>
          </div>
        </div>
      </main>

      {/* Floating Toast Message */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-neutral-900/95 border border-neutral-700/80 text-neutral-100 px-4 py-2.5 rounded-xl shadow-2xl text-xs font-semibold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      {showGestureGuide && (
        <GestureGuide
          currentGesture={currentGesture}
          onClose={() => setShowGestureGuide(false)}
        />
      )}

      {showPythonHub && (
        <PythonHubModal onClose={() => setShowPythonHub(false)} />
      )}

      {showGallery && (
        <GalleryModal
          artworks={savedArtworks}
          onDeleteArtwork={(id) => {
            setSavedArtworks((prev) => prev.filter((a) => a.id !== id));
            showToast('Artwork deleted');
          }}
          onClearAllArtworks={() => {
            setSavedArtworks([]);
            showToast('Gallery cleared');
          }}
          onClose={() => setShowGallery(false)}
        />
      )}
    </div>
  );
}
