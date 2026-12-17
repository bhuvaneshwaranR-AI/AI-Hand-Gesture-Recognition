import { GestureType, HandLandmark, HandTrackingResult } from '../types/drawing';

declare global {
  interface Window {
    Hands?: any;
    Camera?: any;
  }
}

// Finger tip and joint landmark IDs
const TIP_IDS = [4, 8, 12, 16, 20];
const PIP_IDS = [2, 6, 10, 14, 18];

/**
 * Calculates Euclidean distance between two 2D points.
 */
export function getDistance(p1: { x: number; y: number }, p2: { x: number; y: number }): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

/**
 * Checks which of the 5 fingers are extended.
 * Returns [thumb, index, middle, ring, pinky]
 */
export function getFingerStates(landmarks: HandLandmark[], handedness: 'Left' | 'Right'): boolean[] {
  const fingers = [false, false, false, false, false];
  if (!landmarks || landmarks.length < 21) return fingers;

  // Thumb detection
  // In mirrored camera feed:
  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  if (handedness === 'Right') {
    fingers[0] = thumbTip.x < thumbIp.x;
  } else {
    fingers[0] = thumbTip.x > thumbIp.x;
  }

  // Four fingers: Index, Middle, Ring, Pinky
  // Extended if tip Y is higher up (smaller value) than PIP joint Y
  for (let i = 1; i < 5; i++) {
    const tipY = landmarks[TIP_IDS[i]].y;
    const pipY = landmarks[PIP_IDS[i]].y;
    fingers[i] = tipY < pipY;
  }

  return fingers;
}

/**
 * Classifies the active hand gesture from 21 landmarks.
 */
export function recognizeGesture(
  landmarks: HandLandmark[],
  handedness: 'Left' | 'Right',
  viewportWidth: number,
  viewportHeight: number
): { gesture: GestureType; description: string; pinchDistance: number } {
  if (!landmarks || landmarks.length < 21) {
    return { gesture: 'NONE', description: 'No hand detected', pinchDistance: 999 };
  }

  const fingers = getFingerStates(landmarks, handedness);
  const [thumbUp, indexUp, middleUp, ringUp, pinkyUp] = fingers;

  // Convert normalized coords to pixel distance for pinch
  const thumbPx = { x: landmarks[4].x * viewportWidth, y: landmarks[4].y * viewportHeight };
  const indexPx = { x: landmarks[8].x * viewportWidth, y: landmarks[8].y * viewportHeight };
  const pinchDist = getDistance(thumbPx, indexPx);

  // 1. Pinch gesture: Thumb tip & Index tip very close (< 45px)
  if (pinchDist < 45) {
    return { gesture: 'PINCH', description: 'Pinch: Quick Tool Select', pinchDistance: pinchDist };
  }

  // 2. Open palm: all 4 or 5 fingers extended -> Pause / Standby
  if (indexUp && middleUp && ringUp && pinkyUp) {
    return { gesture: 'PAUSE', description: 'Open Palm: Standby / Paused', pinchDistance: pinchDist };
  }

  // 3. Closed fist: all fingers folded down -> Eraser mode
  if (!indexUp && !middleUp && !ringUp && !pinkyUp && !thumbUp) {
    return { gesture: 'ERASER', description: 'Fist: Eraser Mode', pinchDistance: pinchDist };
  }

  // 4. Thumb Up: Thumb extended upward, all 4 fingers folded
  if (thumbUp && !indexUp && !middleUp && !ringUp && !pinkyUp) {
    const wristY = landmarks[0].y;
    const thumbY = landmarks[4].y;
    if (thumbY < wristY - 0.08) {
      return { gesture: 'THUMB_UP', description: 'Thumb Up: Snapshot / Save', pinchDistance: pinchDist };
    }
  }

  // 5. Move / Hover mode: Index and Middle fingers up, Ring & Pinky down
  if (indexUp && middleUp && !ringUp && !pinkyUp) {
    return { gesture: 'MOVE', description: 'Index + Middle: Hover / Move', pinchDistance: pinchDist };
  }

  // 6. Draw mode: Only Index finger up
  if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    return { gesture: 'DRAW', description: 'Index Up: Air Drawing', pinchDistance: pinchDist };
  }

  return { gesture: 'IDLE', description: 'Hand ready', pinchDistance: pinchDist };
}

/**
 * Exponential Moving Average (EMA) smoother for landmark coordinates
 */
export class PointSmoother {
  private prevX: number | null = null;
  private prevY: number | null = null;
  private alpha: number;

  constructor(alpha = 0.4) {
    this.alpha = alpha;
  }

  smooth(rawX: number, rawY: number): { x: number; y: number } {
    if (this.prevX === null || this.prevY === null) {
      this.prevX = rawX;
      this.prevY = rawY;
      return { x: rawX, y: rawY };
    }

    const smoothedX = this.prevX * (1 - this.alpha) + rawX * this.alpha;
    const smoothedY = this.prevY * (1 - this.alpha) + rawY * this.alpha;

    this.prevX = smoothedX;
    this.prevY = smoothedY;

    return { x: smoothedX, y: smoothedY };
  }

  reset(): void {
    this.prevX = null;
    this.prevY = null;
  }
}
