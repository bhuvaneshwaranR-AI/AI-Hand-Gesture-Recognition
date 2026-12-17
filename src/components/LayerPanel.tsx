import React from 'react';
import { Eye, EyeOff, Trash2, X, Plus, Layers } from 'lucide-react';
import { DrawingLayer } from '../types/drawing';

interface LayerPanelProps {
  layers: DrawingLayer[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onChangeOpacity: (id: string, opacity: number) => void;
  onClearLayer: (id: string) => void;
  onClose: () => void;
}

export const LayerPanel: React.FC<LayerPanelProps> = ({
  layers,
  activeLayerId,
  onSelectLayer,
  onToggleVisibility,
  onChangeOpacity,
  onClearLayer,
  onClose,
}) => {
  return (
    <div className="absolute right-4 top-16 w-80 bg-neutral-900/95 backdrop-blur-lg border border-neutral-700/80 rounded-2xl shadow-2xl p-4 z-40 text-neutral-100 animate-in fade-in slide-in-from-top-2 duration-150">
      <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-indigo-400" />
          <h3 className="font-semibold text-sm">Drawing Layers</h3>
          <span className="text-[11px] font-mono text-neutral-400">({layers.length})</span>
        </div>
        <button
          onClick={onClose}
          className="text-neutral-400 hover:text-neutral-200 p-1 rounded-lg hover:bg-neutral-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-neutral-400 mt-2 mb-3">
        Active layer receives your air strokes. Adjust layer opacity and visibility independently.
      </p>

      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {layers.map((layer, idx) => {
          const isActive = layer.id === activeLayerId;
          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              className={`p-3 rounded-xl border transition-all cursor-pointer ${
                isActive
                  ? 'bg-indigo-950/40 border-indigo-500/80 ring-1 ring-indigo-500/50'
                  : 'bg-neutral-950/60 border-neutral-800 hover:border-neutral-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-semibold text-neutral-500">
                    L{idx + 1}
                  </span>
                  <span className={`text-xs font-medium ${isActive ? 'text-indigo-200' : 'text-neutral-300'}`}>
                    {layer.name}
                  </span>
                  {isActive && (
                    <span className="text-[10px] font-semibold uppercase bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded">
                      Active
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => onToggleVisibility(layer.id)}
                    className="p-1 rounded text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800"
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-500" />}
                  </button>
                  <button
                    onClick={() => onClearLayer(layer.id)}
                    className="p-1 rounded text-rose-400 hover:text-rose-300 hover:bg-rose-950/40"
                    title="Clear this layer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Opacity Slider */}
              <div
                className="mt-2.5 flex items-center gap-2 text-xs text-neutral-400"
                onClick={(e) => e.stopPropagation()}
              >
                <span>Opacity:</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(layer.opacity * 100)}
                  onChange={(e) => onChangeOpacity(layer.id, Number(e.target.value) / 100)}
                  className="flex-1 accent-indigo-500 h-1 bg-neutral-700 rounded-lg cursor-pointer"
                />
                <span className="font-mono text-[11px] w-8 text-right text-neutral-300">
                  {Math.round(layer.opacity * 100)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
