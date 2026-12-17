import React, { useState } from 'react';
import {
  Sparkles,
  RotateCcw,
  RotateCw,
  Trash2,
  Download,
  Palette,
  Sliders,
  Eraser,
  Layers,
  HelpCircle,
  Code2,
  Camera,
  Layers as LayersIcon,
  Circle,
  Square,
  Minus,
  PenTool,
} from 'lucide-react';
import { ToolSettings } from '../types/drawing';

interface ToolbarProps {
  settings: ToolSettings;
  onUpdateSettings: (updater: (prev: ToolSettings) => ToolSettings) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onSave: (transparent: boolean) => void;
  onOpenPythonHub: () => void;
  onOpenGuide: () => void;
  onOpenLayers: () => void;
  onOpenGallery: () => void;
  canUndo: boolean;
  canRedo: boolean;
  savedCount: number;
}

const PRESET_COLORS = [
  { name: 'Red', hex: '#EF4444' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Yellow', hex: '#EAB308' },
  { name: 'Purple', hex: '#A855F7' },
  { name: 'White', hex: '#F8FAFC' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Cyan', hex: '#06B6D4' },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  settings,
  onUpdateSettings,
  onUndo,
  onRedo,
  onClear,
  onSave,
  onOpenPythonHub,
  onOpenGuide,
  onOpenLayers,
  onOpenGallery,
  canUndo,
  canRedo,
  savedCount,
}) => {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showSaveMenu, setShowSaveMenu] = useState(false);

  return (
    <div className="w-full bg-neutral-900/95 backdrop-blur-md border-b border-neutral-800 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-neutral-200">
      {/* Left: Color Swatches & Custom Picker */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mr-1 hidden sm:inline">
          Colors
        </span>
        <div className="flex items-center gap-1.5 p-1 bg-neutral-950/60 rounded-xl border border-neutral-800">
          {PRESET_COLORS.map((c) => {
            const isSelected = settings.color.toLowerCase() === c.hex.toLowerCase() && !settings.rainbowMode;
            return (
              <button
                key={c.name}
                onClick={() => {
                  onUpdateSettings((prev) => ({
                    ...prev,
                    color: c.hex,
                    colorName: c.name,
                    rainbowMode: false,
                  }));
                }}
                title={c.name}
                className={`relative w-7 h-7 rounded-lg transition-transform hover:scale-110 active:scale-95 ${
                  isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-neutral-950 scale-105' : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: c.hex }}
              >
                {isSelected && (
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-neutral-950">
                    ✓
                  </span>
                )}
              </button>
            );
          })}

          {/* Custom Color Input */}
          <div className="relative">
            <input
              type="color"
              id="custom-color-picker"
              value={settings.color}
              onChange={(e) => {
                onUpdateSettings((prev) => ({
                  ...prev,
                  color: e.target.value,
                  colorName: 'Custom',
                  rainbowMode: false,
                }));
              }}
              className="w-7 h-7 rounded-lg cursor-pointer opacity-0 absolute inset-0 z-10"
              title="Pick Custom RGB Color"
            />
            <button
              type="button"
              className={`w-7 h-7 rounded-lg flex items-center justify-center border border-neutral-700 bg-gradient-to-tr from-pink-500 via-indigo-500 to-amber-400 transition-transform hover:scale-110 ${
                settings.colorName === 'Custom' ? 'ring-2 ring-white ring-offset-2 ring-offset-neutral-950' : 'opacity-80'
              }`}
            >
              <Palette className="w-3.5 h-3.5 text-white drop-shadow" />
            </button>
          </div>
        </div>

        {/* Rainbow Mode Toggle */}
        <button
          onClick={() => {
            onUpdateSettings((prev) => ({ ...prev, rainbowMode: !prev.rainbowMode }));
          }}
          className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-all ${
            settings.rainbowMode
              ? 'bg-gradient-to-r from-red-500 via-green-500 to-blue-500 text-white font-semibold border-white/40 shadow-sm'
              : 'bg-neutral-800/80 hover:bg-neutral-800 text-neutral-300 border-neutral-700'
          }`}
          title="Rainbow Cycle Brush"
        >
          🌈 Rainbow
        </button>

        {/* Neon Glow Toggle */}
        <button
          onClick={() => {
            onUpdateSettings((prev) => ({ ...prev, neonGlow: !prev.neonGlow }));
          }}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-all ${
            settings.neonGlow
              ? 'bg-purple-900/60 border-purple-500/80 text-purple-200 shadow-[0_0_12px_rgba(168,85,247,0.4)]'
              : 'bg-neutral-800/80 hover:bg-neutral-800 text-neutral-400 border-neutral-700'
          }`}
          title="Toggle Neon Bloom Effect"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Neon Glow</span>
        </button>
      </div>

      {/* Middle: Brush & Eraser Size Controls */}
      <div className="flex items-center gap-4">
        {/* Brush Size */}
        <div className="flex items-center gap-2 bg-neutral-950/60 px-3 py-1 rounded-xl border border-neutral-800">
          <div className="flex items-center gap-1.5">
            <span
              className="rounded-full bg-neutral-200 transition-all"
              style={{
                width: `${Math.max(4, Math.min(18, settings.brushSize))}px`,
                height: `${Math.max(4, Math.min(18, settings.brushSize))}px`,
                backgroundColor: settings.rainbowMode ? '#A855F7' : settings.color,
              }}
            />
            <span className="text-xs text-neutral-400">Brush:</span>
            <span className="text-xs font-mono font-medium text-neutral-200 tabular-nums w-8">
              {settings.brushSize}px
            </span>
          </div>
          <input
            type="range"
            min="2"
            max="40"
            value={settings.brushSize}
            onChange={(e) => {
              const val = Number(e.target.value);
              onUpdateSettings((prev) => ({ ...prev, brushSize: val }));
            }}
            className="w-20 accent-indigo-500 cursor-pointer h-1.5 bg-neutral-700 rounded-lg"
          />
        </div>

        {/* Eraser Size */}
        <div className="flex items-center gap-2 bg-neutral-950/60 px-3 py-1 rounded-xl border border-neutral-800 hidden md:flex">
          <Eraser className="w-3.5 h-3.5 text-neutral-400" />
          <span className="text-xs text-neutral-400">Eraser:</span>
          <span className="text-xs font-mono font-medium text-neutral-200 tabular-nums w-8">
            {settings.eraserSize}px
          </span>
          <input
            type="range"
            min="15"
            max="90"
            value={settings.eraserSize}
            onChange={(e) => {
              const val = Number(e.target.value);
              onUpdateSettings((prev) => ({ ...prev, eraserSize: val }));
            }}
            className="w-16 accent-pink-500 cursor-pointer h-1.5 bg-neutral-700 rounded-lg"
          />
        </div>

        {/* Skeleton Tracking Visibility */}
        <button
          onClick={() => {
            onUpdateSettings((prev) => ({ ...prev, showSkeleton: !prev.showSkeleton }));
          }}
          className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
            settings.showSkeleton
              ? 'bg-neutral-800 text-neutral-200 border-neutral-600'
              : 'bg-neutral-950 text-neutral-500 border-neutral-800'
          }`}
          title="Toggle hand skeletal landmarks display"
        >
          Skeleton: {settings.showSkeleton ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Right: Actions (Undo, Redo, Layers, Clear, Save, Python Hub) */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`p-1.5 rounded-lg border transition-colors ${
            canUndo
              ? 'bg-neutral-800/80 hover:bg-neutral-700 text-neutral-200 border-neutral-700'
              : 'bg-neutral-900 text-neutral-600 border-neutral-800 cursor-not-allowed'
          }`}
          title="Undo (Ctrl+Z or Z)"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={`p-1.5 rounded-lg border transition-colors ${
            canRedo
              ? 'bg-neutral-800/80 hover:bg-neutral-700 text-neutral-200 border-neutral-700'
              : 'bg-neutral-900 text-neutral-600 border-neutral-800 cursor-not-allowed'
          }`}
          title="Redo (Ctrl+Y or Y)"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-neutral-800 mx-1" />

        {/* Layers Toggle */}
        <button
          onClick={onOpenLayers}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border bg-neutral-800/80 hover:bg-neutral-700 text-neutral-200 border-neutral-700 transition-colors"
          title="Manage Drawing Layers"
        >
          <LayersIcon className="w-3.5 h-3.5 text-indigo-400" />
          <span>Layers</span>
        </button>

        {/* Clear Canvas */}
        <button
          onClick={onClear}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border-rose-800/60 transition-colors"
          title="Clear active drawing layer (C)"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>

        {/* Save Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowSaveMenu(!showSaveMenu)}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>

          {showSaveMenu && (
            <div className="absolute right-0 mt-1 w-48 bg-neutral-900 border border-neutral-700 rounded-xl shadow-xl p-1 z-30">
              <button
                onClick={() => {
                  onSave(false);
                  setShowSaveMenu(false);
                }}
                className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-neutral-800 text-neutral-200"
              >
                Artwork (Dark Studio Canvas)
              </button>
              <button
                onClick={() => {
                  onSave(true);
                  setShowSaveMenu(false);
                }}
                className="w-full text-left px-3 py-2 text-xs rounded-lg hover:bg-neutral-800 text-neutral-200"
              >
                Transparent Background (Alpha)
              </button>
            </div>
          )}
        </div>

        {/* Gallery Button */}
        {savedCount > 0 && (
          <button
            onClick={onOpenGallery}
            className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700"
            title="View saved air drawings"
          >
            <span>Gallery</span>
            <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-400 font-mono rounded text-[10px]">
              {savedCount}
            </span>
          </button>
        )}

        {/* Gesture Guide & Python Hub */}
        <button
          onClick={onOpenGuide}
          className="p-1.5 rounded-lg border bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border-neutral-700"
          title="Gesture Controls Cheat Sheet"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenPythonHub}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg border bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-sm"
          title="View Python source code and download package"
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Python Project</span>
        </button>
      </div>
    </div>
  );
};
