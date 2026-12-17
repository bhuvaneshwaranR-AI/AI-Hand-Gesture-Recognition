export type GestureType =
  | 'DRAW'
  | 'MOVE'
  | 'ERASER'
  | 'THUMB_UP'
  | 'PAUSE'
  | 'PINCH'
  | 'IDLE'
  | 'NONE';

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export interface HandTrackingResult {
  landmarks: HandLandmark[];
  handedness: 'Left' | 'Right';
  confidence: number;
  smoothedIndex: { x: number; y: number };
  smoothedMiddle: { x: number; y: number };
  smoothedThumb: { x: number; y: number };
}

export interface DrawingLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

export interface ToolSettings {
  color: string;
  colorName: string;
  brushSize: number;
  eraserSize: number;
  neonGlow: boolean;
  rainbowMode: boolean;
  showSkeleton: boolean;
  shapeMode: 'freehand' | 'line' | 'rectangle' | 'circle';
}

export interface SavedArtwork {
  id: string;
  timestamp: string;
  dataUrl: string;
  type: 'drawing_only' | 'composite';
}
