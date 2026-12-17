import React from 'react';
import { X, CheckCircle, Hand, Sparkles } from 'lucide-react';
import { GestureType } from '../types/drawing';

interface GestureGuideProps {
  currentGesture: GestureType;
  onClose: () => void;
}

const GESTURE_ITEMS = [
  {
    type: 'DRAW',
    name: 'Draw',
    emoji: '☝️',
    handShape: 'Index Finger Extended, other 4 fingers folded',
    action: 'Draws smooth anti-aliased strokes on the active layer.',
    hotkey: 'Drag Mouse (Sim)',
  },
  {
    type: 'MOVE',
    name: 'Hover / Move',
    emoji: '✌️',
    handShape: 'Index and Middle Fingers Extended (V-sign)',
    action: 'Moves the cursor without drawing; hover over buttons.',
    hotkey: 'Move Mouse (Sim)',
  },
  {
    type: 'ERASER',
    name: 'Eraser Mode',
    emoji: '✊',
    handShape: 'Closed Fist (all 5 fingers folded)',
    action: 'Erases pixels cleanly from the active drawing layer.',
    hotkey: 'Key [E]',
  },
  {
    type: 'THUMB_UP',
    name: 'Save Snapshot',
    emoji: '👍',
    handShape: 'Thumb extended vertically, 4 fingers folded',
    action: 'Captures and saves your drawing as high-res PNG.',
    hotkey: 'Key [S]',
  },
  {
    type: 'PAUSE',
    name: 'Pause / Standby',
    emoji: '✋',
    handShape: 'Open Palm (all 5 fingers fully extended)',
    action: 'Pauses drawing stroke without leaving dots on canvas.',
    hotkey: 'Spacebar',
  },
  {
    type: 'PINCH',
    name: 'Quick Select',
    emoji: '🤏',
    handShape: 'Thumb tip touching or close to Index finger tip',
    action: 'Selects color swatches or activates toolbar buttons.',
    hotkey: 'Key [P]',
  },
];

export const GestureGuide: React.FC<GestureGuideProps> = ({ currentGesture, onClose }) => {
  return (
    <div className="fixed inset-0 bg-neutral-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-neutral-900 border border-neutral-700/80 rounded-2xl max-w-2xl w-full p-6 shadow-2xl text-neutral-100 max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Hand className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-neutral-100">AI Air Gesture Control Guide</h2>
              <p className="text-xs text-neutral-400">
                Hold your hand in front of the webcam. Current pose:{' '}
                <span className="font-mono font-semibold text-emerald-400 uppercase">
                  {currentGesture}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-100 p-1.5 rounded-lg hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          {GESTURE_ITEMS.map((g) => {
            const isActive = currentGesture === g.type;
            return (
              <div
                key={g.type}
                className={`p-3.5 rounded-xl border transition-all ${
                  isActive
                    ? 'bg-emerald-950/40 border-emerald-500/80 ring-1 ring-emerald-500/60 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                    : 'bg-neutral-950/50 border-neutral-800'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl p-1.5 bg-neutral-900 rounded-lg border border-neutral-800">
                      {g.emoji}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-neutral-200">{g.name}</h4>
                      <span className="text-[11px] font-mono text-neutral-400 block">{g.type}</span>
                    </div>
                  </div>

                  {isActive && (
                    <span className="flex items-center gap-1 text-[10px] font-semibold uppercase bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/40">
                      <CheckCircle className="w-3 h-3" />
                      Active
                    </span>
                  )}
                </div>

                <p className="text-xs text-neutral-300 mt-2 font-medium">{g.handShape}</p>
                <p className="text-xs text-neutral-400 mt-1">{g.action}</p>

                <div className="mt-2.5 pt-2 border-t border-neutral-800/80 flex items-center justify-between text-[11px] text-neutral-400">
                  <span>Simulation key:</span>
                  <kbd className="px-1.5 py-0.5 bg-neutral-800 rounded font-mono text-[10px] text-neutral-300">
                    {g.hotkey}
                  </kbd>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 p-3.5 bg-indigo-950/30 border border-indigo-900/60 rounded-xl text-xs text-neutral-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>
              <strong>Tip for best precision:</strong> Keep your hand 1.5 to 2.5 feet from the camera with decent room lighting for sharp 60 FPS landmark detection.
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold rounded-lg shrink-0 ml-3"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
