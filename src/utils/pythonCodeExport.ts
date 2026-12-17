import JSZip from 'jszip';

export interface PythonFileMeta {
  path: string;
  name: string;
  category: 'core' | 'cv' | 'ui' | 'config' | 'docs';
  description: string;
  content: string;
}

export const PYTHON_PROJECT_FILES: PythonFileMeta[] = [
  {
    path: 'main.py',
    name: 'main.py',
    category: 'core',
    description: 'Main event loop, webcam capture, hotkey bindings, and system integration.',
    content: `"""
AirDraw AI - Main Entry Point.
Modular real-time virtual air drawing application using OpenCV, MediaPipe, and NumPy.
"""

import sys
import time
from typing import Optional
import cv2
import numpy as np

from hand_tracking import HandTracker
from gesture_detection import GestureRecognizer
from drawing_engine import DrawingEngine
from drawing_tools import ToolManager
from ui import UIOverlay


def initialize_webcam(device_index: int = 0, width: int = 1280, height: int = 720) -> cv2.VideoCapture:
    cap = cv2.VideoCapture(device_index)
    if not cap.isOpened():
        print(f"[WARN] Failed to open camera index {device_index}. Trying index 1...")
        cap = cv2.VideoCapture(1)

    if not cap.isOpened():
        print("[ERROR] No camera detected. Please check webcam connection or permissions.")
        return cap

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, width)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
    cap.set(cv2.CAP_PROP_FPS, 60)
    return cap


def main() -> None:
    print("=" * 60)
    print("  AirDraw AI - AI-Powered Virtual Drawing Board")
    print("=" * 60)
    print("Gesture Controls:")
    print("  * Index finger UP              : Draw on canvas")
    print("  * Index + Middle fingers UP    : Move/Hover without drawing")
    print("  * Closed fist                  : Eraser mode")
    print("  * Thumb UP                     : Save drawing as PNG")
    print("  * Open palm                    : Pause drawing / Standby")
    print("  * Pinch (Thumb + Index)        : Select color / Quick action")
    print("=" * 60)

    width = 1280
    height = 720

    cap = initialize_webcam(0, width, height)
    if not cap.isOpened():
        print("[FATAL] Exiting because webcam could not be initialized.")
        sys.exit(1)

    tracker = HandTracker(max_hands=1, detection_confidence=0.75, tracking_confidence=0.6, smoothing_factor=0.4)
    recognizer = GestureRecognizer(pinch_threshold_px=42)
    engine = DrawingEngine(width=width, height=height)
    tools = ToolManager()
    ui = UIOverlay(width=width, height=height)

    show_landmarks = True
    save_cooldown = 0.0

    prev_time = time.time()
    fps_smooth = 30.0

    window_name = "AirDraw AI - Virtual Drawing Board"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(window_name, width, height)

    try:
        while True:
            success, raw_frame = cap.read()
            if not success or raw_frame is None:
                time.sleep(0.05)
                continue

            frame = cv2.flip(raw_frame, 1)
            f_h, f_w, _ = frame.shape

            if f_w != engine.width or f_h != engine.height:
                width, height = f_w, f_h
                engine = DrawingEngine(width=width, height=height)
                ui = UIOverlay(width=width, height=height)

            tracked_frame = tracker.find_hands(frame, draw=show_landmarks)
            hand_info = tracker.get_hand_info(tracked_frame, hand_idx=0)

            gesture_info = recognizer.detect_gesture(hand_info)
            gesture = gesture_info.get("name", "NONE")

            if hand_info:
                index_pt = hand_info["index_tip_smooth"]
                hit_btn = ui.check_button_selection(index_pt[0], index_pt[1])

                if gesture == "DRAW":
                    if hit_btn and index_pt[1] < 66:
                        if hit_btn["type"] == "color":
                            tools.select_color(hit_btn["value"])
                            ui.notify(f"Color: {hit_btn['value']}")
                        elif hit_btn["value"] == "clear":
                            engine.clear_active_layer()
                            ui.notify("Active Layer Cleared")
                        elif hit_btn["value"] == "undo":
                            engine.undo()
                            ui.notify("Undo")
                        elif hit_btn["value"] == "redo":
                            engine.redo()
                            ui.notify("Redo")
                        elif hit_btn["value"] == "neon":
                            engine.neon_glow_enabled = not engine.neon_glow_enabled
                            state = "ON" if engine.neon_glow_enabled else "OFF"
                            ui.notify(f"Neon Bloom {state}")
                        elif hit_btn["value"] == "save":
                            path = engine.save_drawing()
                            ui.notify(f"Saved: {path}")
                        engine.end_stroke()
                    else:
                        engine.draw_stroke(index_pt, tools.current_bgr, tools.brush_size, is_eraser=False)

                elif gesture == "MOVE":
                    engine.end_stroke()
                    if hit_btn and index_pt[1] < 66 and hit_btn["type"] == "color":
                        tools.select_color(hit_btn["value"])

                elif gesture == "ERASER":
                    engine.draw_stroke(index_pt, (0, 0, 0), tools.eraser_size, is_eraser=True)

                elif gesture == "PINCH":
                    engine.end_stroke()
                    if hit_btn and index_pt[1] < 66 and hit_btn["type"] == "color":
                        tools.select_color(hit_btn["value"])
                        ui.notify(f"Selected: {hit_btn['value']}")

                elif gesture == "THUMB_UP":
                    engine.end_stroke()
                    if time.time() - save_cooldown > 2.0:
                        path = engine.save_drawing()
                        ui.notify(f"Saved to {path}!")
                        save_cooldown = time.time()

                elif gesture == "PAUSE":
                    engine.end_stroke()
            else:
                engine.end_stroke()

            blended_display = engine.blend_with_frame(tracked_frame)

            curr_time = time.time()
            instant_fps = 1.0 / max(1e-5, (curr_time - prev_time))
            prev_time = curr_time
            fps_smooth = 0.9 * fps_smooth + 0.1 * instant_fps

            final_frame = ui.draw_hud(
                frame=blended_display,
                fps=fps_smooth,
                gesture_info=gesture_info,
                hand_info=hand_info,
                current_color_name=tools.current_color_name,
                current_color_bgr=tools.current_bgr,
                brush_size=tools.brush_size,
                eraser_size=tools.eraser_size,
                active_layer_idx=engine.active_layer_idx,
                neon_enabled=engine.neon_glow_enabled,
            )

            cv2.imshow(window_name, final_frame)

            key = cv2.waitKey(1) & 0xFF
            if key in [ord("q"), 27]:
                break
            elif key == ord("c"):
                engine.clear_active_layer()
                ui.notify("Canvas Cleared")
            elif key == ord("z"):
                engine.undo()
                ui.notify("Undo")
            elif key == ord("y"):
                engine.redo()
                ui.notify("Redo")
            elif key == ord("s"):
                out_path = engine.save_drawing()
                ui.notify(f"Saved: {out_path}")
            elif key == ord("n"):
                engine.neon_glow_enabled = not engine.neon_glow_enabled
                state = "ON" if engine.neon_glow_enabled else "OFF"
                ui.notify(f"Neon Bloom {state}")
            elif key == ord("r"):
                engine.rainbow_mode = not engine.rainbow_mode
                state = "ON" if engine.rainbow_mode else "OFF"
                ui.notify(f"Rainbow Brush {state}")
            elif key == ord("h"):
                show_landmarks = not show_landmarks
            elif key in [ord("+"), ord("=")]:
                tools.adjust_brush_size(2)
            elif key in [ord("-"), ord("_")]:
                tools.adjust_brush_size(-2)
            elif key == ord("1"):
                engine.set_active_layer(0)
            elif key == ord("2"):
                engine.set_active_layer(1)
            elif key == ord("3"):
                engine.set_active_layer(2)

    except KeyboardInterrupt:
        pass
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
`,
  },
  {
    path: 'hand_tracking.py',
    name: 'hand_tracking.py',
    category: 'cv',
    description: 'MediaPipe 21 landmark detection and coordinate smoothing with EMA.',
    content: `"""
Hand Tracking Module using MediaPipe Hands and OpenCV.
"""

from typing import List, Tuple, Optional, Dict, Any
import cv2
import mediapipe as mp
import numpy as np


class HandTracker:
    def __init__(
        self,
        mode: bool = False,
        max_hands: int = 2,
        detection_confidence: float = 0.7,
        tracking_confidence: float = 0.5,
        smoothing_factor: float = 0.45,
    ) -> None:
        self.mode = mode
        self.max_hands = max_hands
        self.detection_confidence = detection_confidence
        self.tracking_confidence = tracking_confidence
        self.smoothing_factor = smoothing_factor

        self.mp_hands = mp.solutions.hands
        self.hands = self.mp_hands.Hands(
            static_image_mode=self.mode,
            max_num_hands=self.max_hands,
            min_detection_confidence=self.detection_confidence,
            min_tracking_confidence=self.tracking_confidence,
        )
        self.mp_draw = mp.solutions.drawing_utils
        self.mp_styles = mp.solutions.drawing_styles
        self.results = None
        self.smoothed_points: Dict[int, Tuple[float, float]] = {}

    def find_hands(self, frame: np.ndarray, draw: bool = True) -> np.ndarray:
        img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        img_rgb.flags.writeable = False
        self.results = self.hands.process(img_rgb)
        img_rgb.flags.writeable = True

        if draw and self.results and self.results.multi_hand_landmarks:
            for hand_landmarks in self.results.multi_hand_landmarks:
                self.mp_draw.draw_landmarks(
                    frame,
                    hand_landmarks,
                    self.mp_hands.HAND_CONNECTIONS,
                    self.mp_styles.get_default_hand_landmarks_style(),
                    self.mp_styles.get_default_hand_connections_style(),
                )
        return frame

    def get_hand_info(self, frame: np.ndarray, hand_idx: int = 0) -> Optional[Dict[str, Any]]:
        if not self.results or not self.results.multi_hand_landmarks:
            self.smoothed_points.clear()
            return None

        if hand_idx >= len(self.results.multi_hand_landmarks):
            return None

        hand_landmarks = self.results.multi_hand_landmarks[hand_idx]
        h, w, _ = frame.shape

        landmarks = []
        for lm in hand_landmarks.landmark:
            cx, cy = int(lm.x * w), int(lm.y * h)
            landmarks.append((cx, cy, lm.z))

        label = "Right"
        confidence = 0.8
        if self.results.multi_handedness and hand_idx < len(self.results.multi_handedness):
            handedness = self.results.multi_handedness[hand_idx]
            label = handedness.classification[0].label
            confidence = handedness.classification[0].score

        # Smooth index tip (8)
        raw_x, raw_y, _ = landmarks[8]
        if 8 in self.smoothed_points:
            p_x, p_y = self.smoothed_points[8]
            smooth_x = p_x * (1 - self.smoothing_factor) + raw_x * self.smoothing_factor
            smooth_y = p_y * (1 - self.smoothing_factor) + raw_y * self.smoothing_factor
        else:
            smooth_x, smooth_y = float(raw_x), float(raw_y)
        self.smoothed_points[8] = (smooth_x, smooth_y)

        for tip_id in [4, 12]:
            t_raw_x, t_raw_y, _ = landmarks[tip_id]
            if tip_id in self.smoothed_points:
                p_x, p_y = self.smoothed_points[tip_id]
                s_x = p_x * (1 - self.smoothing_factor) + t_raw_x * self.smoothing_factor
                s_y = p_y * (1 - self.smoothing_factor) + t_raw_y * self.smoothing_factor
            else:
                s_x, s_y = float(t_raw_x), float(t_raw_y)
            self.smoothed_points[tip_id] = (s_x, s_y)

        return {
            "landmarks": landmarks,
            "label": label,
            "confidence": confidence,
            "index_tip_smooth": (int(smooth_x), int(smooth_y)),
            "thumb_tip_smooth": (int(self.smoothed_points[4][0]), int(self.smoothed_points[4][1])),
            "middle_tip_smooth": (int(self.smoothed_points[12][0]), int(self.smoothed_points[12][1])),
        }
`,
  },
  {
    path: 'gesture_detection.py',
    name: 'gesture_detection.py',
    category: 'cv',
    description: 'Finger state analysis and gesture state machine with stability filtering.',
    content: `"""
Gesture Detection Module.
Recognizes DRAW, MOVE, ERASER, THUMB_UP, PAUSE, and PINCH gestures.
"""

import math
from typing import List, Tuple, Dict, Any


class GestureRecognizer:
    TIP_IDS = [4, 8, 12, 16, 20]
    PIP_IDS = [2, 6, 10, 14, 18]

    def __init__(self, pinch_threshold_px: int = 40) -> None:
        self.pinch_threshold_px = pinch_threshold_px
        self.last_gesture: str = "NONE"
        self.gesture_hold_counter: int = 0
        self.current_stable_gesture: str = "NONE"
        self.stability_threshold: int = 2

    def get_finger_states(self, landmarks: List[Tuple[int, int, float]], hand_label: str = "Right") -> List[bool]:
        fingers = [False, False, False, False, False]
        if len(landmarks) < 21:
            return fingers

        thumb_tip = landmarks[4]
        thumb_ip = landmarks[3]
        fingers[0] = thumb_tip[0] < thumb_ip[0] if hand_label == "Right" else thumb_tip[0] > thumb_ip[0]

        for i in range(1, 5):
            tip_y = landmarks[self.TIP_IDS[i]][1]
            pip_y = landmarks[self.PIP_IDS[i]][1]
            fingers[i] = tip_y < pip_y

        return fingers

    def detect_gesture(self, hand_info: Dict[str, Any]) -> Dict[str, Any]:
        if not hand_info:
            return {"name": "NONE", "description": "No hand detected"}

        landmarks = hand_info["landmarks"]
        label = hand_info.get("label", "Right")
        fingers = self.get_finger_states(landmarks, label)
        thumb_up, index_up, middle_up, ring_up, pinky_up = fingers

        t_x, t_y = hand_info["thumb_tip_smooth"]
        i_x, i_y = hand_info["index_tip_smooth"]
        pinch_dist = math.hypot(t_x - i_x, t_y - i_y)

        detected = "IDLE"
        description = "Hand ready"

        if pinch_dist < self.pinch_threshold_px:
            detected = "PINCH"
            description = "Pinch: Quick Tool Select"
        elif index_up and middle_up and ring_up and pinky_up:
            detected = "PAUSE"
            description = "Open Palm: Paused"
        elif not index_up and not middle_up and not ring_up and not pinky_up and not thumb_up:
            detected = "ERASER"
            description = "Fist: Eraser Mode"
        elif thumb_up and not index_up and not middle_up and not ring_up and not pinky_up:
            detected = "THUMB_UP"
            description = "Thumb Up: Save / Snapshot"
        elif index_up and middle_up and not ring_up and not pinky_up:
            detected = "MOVE"
            description = "Index + Middle: Hover / Move"
        elif index_up and not middle_up and not ring_up and not pinky_up:
            detected = "DRAW"
            description = "Index Up: Drawing"

        if detected == self.last_gesture:
            self.gesture_hold_counter += 1
            if self.gesture_hold_counter >= self.stability_threshold:
                self.current_stable_gesture = detected
        else:
            self.last_gesture = detected
            self.gesture_hold_counter = 0

        return {
            "name": self.current_stable_gesture or detected,
            "description": description,
            "fingers": fingers,
            "pinch_distance": pinch_dist,
        }
`,
  },
  {
    path: 'drawing_engine.py',
    name: 'drawing_engine.py',
    category: 'core',
    description: 'Multi-layer transparent canvas, anti-aliased strokes, undo/redo, and neon glow filter.',
    content: `"""
Drawing Engine Module with multi-layering, neon glow, and undo/redo.
"""

import os
import time
from typing import List, Tuple, Optional
import cv2
import numpy as np


class Layer:
    def __init__(self, name: str, width: int, height: int, visible: bool = True, opacity: float = 1.0) -> None:
        self.name = name
        self.width = width
        self.height = height
        self.visible = visible
        self.opacity = opacity
        self.canvas = np.zeros((height, width, 4), dtype=np.uint8)

    def clear(self) -> None:
        self.canvas.fill(0)


class DrawingEngine:
    def __init__(self, width: int = 1280, height: int = 720, max_undo: int = 25) -> None:
        self.width = width
        self.height = height
        self.max_undo = max_undo

        self.layers: List[Layer] = [
            Layer("Layer 1 (Main)", width, height, visible=True, opacity=1.0),
            Layer("Layer 2 (Detail)", width, height, visible=True, opacity=1.0),
            Layer("Layer 3 (Highlights)", width, height, visible=True, opacity=1.0),
        ]
        self.active_layer_idx: int = 0
        self.prev_point: Optional[Tuple[int, int]] = None
        self.is_drawing_stroke: bool = False

        self.undo_stack: List[List[np.ndarray]] = []
        self.redo_stack: List[List[np.ndarray]] = []

        self.neon_glow_enabled: bool = True
        self.rainbow_mode: bool = False
        self._rainbow_hue: float = 0.0

        self.save_history_state()

    @property
    def active_layer(self) -> Layer:
        return self.layers[self.active_layer_idx]

    def set_active_layer(self, idx: int) -> None:
        if 0 <= idx < len(self.layers):
            self.active_layer_idx = idx

    def save_history_state(self) -> None:
        snapshot = [layer.canvas.copy() for layer in self.layers]
        self.undo_stack.append(snapshot)
        if len(self.undo_stack) > self.max_undo:
            self.undo_stack.pop(0)
        self.redo_stack.clear()

    def undo(self) -> bool:
        if len(self.undo_stack) > 1:
            curr = self.undo_stack.pop()
            self.redo_stack.append(curr)
            prev = self.undo_stack[-1]
            for i, layer_canvas in enumerate(prev):
                self.layers[i].canvas = layer_canvas.copy()
            return True
        return False

    def redo(self) -> bool:
        if self.redo_stack:
            nxt = self.redo_stack.pop()
            self.undo_stack.append(nxt)
            for i, layer_canvas in enumerate(nxt):
                self.layers[i].canvas = layer_canvas.copy()
            return True
        return False

    def clear_active_layer(self) -> None:
        self.save_history_state()
        self.active_layer.clear()
        self.prev_point = None

    def draw_stroke(
        self,
        current_point: Tuple[int, int],
        color_bgr: Tuple[int, int, int],
        thickness: int,
        is_eraser: bool = False,
    ) -> None:
        curr_x, curr_y = current_point

        if not self.is_drawing_stroke:
            self.save_history_state()
            self.is_drawing_stroke = True

        if self.prev_point is None:
            self.prev_point = (curr_x, curr_y)
            return

        prev_x, prev_y = self.prev_point
        layer_canvas = self.active_layer.canvas

        if is_eraser:
            mask = np.zeros((self.height, self.width), dtype=np.uint8)
            cv2.line(mask, (prev_x, prev_y), (curr_x, curr_y), 255, thickness, cv2.LINE_AA)
            cv2.circle(mask, (curr_x, curr_y), thickness // 2, 255, -1)
            layer_canvas[mask == 255] = [0, 0, 0, 0]
        else:
            b, g, r = color_bgr
            rgba = (b, g, r, 255)
            cv2.line(layer_canvas, (prev_x, prev_y), (curr_x, curr_y), rgba, thickness, cv2.LINE_AA)
            cv2.circle(layer_canvas, (curr_x, curr_y), max(1, thickness // 2), rgba, -1)

        self.prev_point = (curr_x, curr_y)

    def end_stroke(self) -> None:
        self.prev_point = None
        self.is_drawing_stroke = False

    def composite_canvas(self) -> np.ndarray:
        result = np.zeros((self.height, self.width, 4), dtype=np.uint8)
        for layer in self.layers:
            if not layer.visible or layer.opacity <= 0:
                continue
            src = layer.canvas
            alpha = (src[:, :, 3] / 255.0) * layer.opacity
            for c in range(3):
                result[:, :, c] = (alpha * src[:, :, c] + (1.0 - alpha) * result[:, :, c]).astype(np.uint8)
            result[:, :, 3] = np.clip((alpha * 255.0 + (1.0 - alpha) * result[:, :, 3]), 0, 255).astype(np.uint8)
        return result

    def apply_neon_glow(self, rgba_canvas: np.ndarray) -> np.ndarray:
        if not self.neon_glow_enabled:
            return rgba_canvas

        bgr = rgba_canvas[:, :, :3]
        alpha = rgba_canvas[:, :, 3]
        if not np.any(alpha > 0):
            return rgba_canvas

        glow1 = cv2.GaussianBlur(bgr, (21, 21), 0)
        glow2 = cv2.GaussianBlur(bgr, (51, 51), 0)
        glow_combined = cv2.addWeighted(glow1, 0.7, glow2, 0.4, 0)
        bloom = cv2.addWeighted(bgr, 1.0, glow_combined, 0.8, 0)

        glow_alpha = cv2.GaussianBlur(alpha, (25, 25), 0)
        out = np.zeros_like(rgba_canvas)
        out[:, :, :3] = bloom
        out[:, :, 3] = np.maximum(alpha, (glow_alpha * 0.7).astype(np.uint8))
        return out

    def blend_with_frame(self, frame: np.ndarray) -> np.ndarray:
        comp = self.composite_canvas()
        if self.neon_glow_enabled:
            comp = self.apply_neon_glow(comp)

        alpha = comp[:, :, 3] / 255.0
        inv_alpha = 1.0 - alpha
        output = np.empty_like(frame)
        for c in range(3):
            output[:, :, c] = (alpha * comp[:, :, c] + inv_alpha * frame[:, :, c]).astype(np.uint8)
        return output

    def save_drawing(self, output_dir: str = "drawings") -> str:
        os.makedirs(output_dir, exist_ok=True)
        timestamp = time.strftime("%Y%m%d_%H%M%S")
        filepath = os.path.join(output_dir, f"air_drawing_{timestamp}.png")
        comp = self.composite_canvas()
        if self.neon_glow_enabled:
            comp = self.apply_neon_glow(comp)

        bg = np.zeros((self.height, self.width, 3), dtype=np.uint8)
        bg[:] = (18, 18, 22)
        alpha = comp[:, :, 3] / 255.0
        for c in range(3):
            bg[:, :, c] = (alpha * comp[:, :, c] + (1.0 - alpha) * bg[:, :, c]).astype(np.uint8)
        cv2.imwrite(filepath, bg)
        return filepath
`,
  },
  {
    path: 'drawing_tools.py',
    name: 'drawing_tools.py',
    category: 'core',
    description: 'Color palette definition (Red, Blue, Green, etc.), custom RGB, and diameter control.',
    content: `"""
Drawing Tools & Palette Module.
"""

from typing import Dict, Tuple, List, Optional


class ToolManager:
    PALETTE_BGR: Dict[str, Tuple[int, int, int]] = {
        "Red": (50, 50, 255),
        "Blue": (255, 130, 20),
        "Green": (60, 220, 60),
        "Yellow": (20, 230, 255),
        "Purple": (230, 60, 180),
        "White": (250, 250, 250),
        "Orange": (20, 140, 255),
        "Cyan": (255, 240, 30),
    }

    def __init__(self) -> None:
        self.color_names: List[str] = list(self.PALETTE_BGR.keys())
        self.current_color_idx: int = 0
        self.current_color_name: str = self.color_names[0]
        self.custom_color_bgr: Optional[Tuple[int, int, int]] = None

        self.brush_size: int = 8
        self.min_brush_size: int = 2
        self.max_brush_size: int = 48

        self.eraser_size: int = 45
        self.min_eraser_size: int = 15
        self.max_eraser_size: int = 120

    @property
    def current_bgr(self) -> Tuple[int, int, int]:
        if self.custom_color_bgr is not None:
            return self.custom_color_bgr
        return self.PALETTE_BGR[self.current_color_name]

    def select_color(self, name: str) -> bool:
        if name in self.PALETTE_BGR:
            self.current_color_name = name
            self.current_color_idx = self.color_names.index(name)
            self.custom_color_bgr = None
            return True
        return False

    def adjust_brush_size(self, delta: int) -> int:
        self.brush_size = max(self.min_brush_size, min(self.max_brush_size, self.brush_size + delta))
        return self.brush_size
`,
  },
  {
    path: 'ui.py',
    name: 'ui.py',
    category: 'ui',
    description: 'OpenCV HUD rendering, top toolbar, cursor shapes, and telemetry display.',
    content: `"""
UI Overlay Module for OpenCV frames.
"""

import time
from typing import List, Tuple, Dict, Any, Optional
import cv2
import numpy as np


class UIOverlay:
    def __init__(self, width: int = 1280, height: int = 720) -> None:
        self.width = width
        self.height = height
        self.notification_text: str = ""
        self.notification_expiry: float = 0.0
        self.buttons: List[Dict[str, Any]] = []
        self._setup_toolbar()

    def _setup_toolbar(self) -> None:
        palette = [
            ("Red", (50, 50, 255)),
            ("Blue", (255, 130, 20)),
            ("Green", (60, 220, 60)),
            ("Yellow", (20, 230, 255)),
            ("Purple", (230, 60, 180)),
            ("White", (240, 240, 240)),
            ("Orange", (20, 140, 255)),
            ("Cyan", (255, 240, 30)),
        ]
        curr_x = 16
        for name, bgr in palette:
            self.buttons.append({
                "name": name,
                "type": "color",
                "value": name,
                "bgr": bgr,
                "rect": (curr_x, 8, curr_x + 52, 56),
            })
            curr_x += 60

        actions = [
            ("CLEAR", "action", "clear", (35, 35, 180)),
            ("UNDO", "action", "undo", (60, 60, 75)),
            ("REDO", "action", "redo", (60, 60, 75)),
            ("NEON", "action", "neon", (180, 50, 180)),
            ("SAVE", "action", "save", (40, 160, 60)),
        ]
        curr_x += 16
        for name, b_type, val, bg_col in actions:
            self.buttons.append({
                "name": name,
                "type": b_type,
                "value": val,
                "bgr": bg_col,
                "rect": (curr_x, 8, curr_x + 75, 56),
            })
            curr_x += 83

    def notify(self, message: str, duration_sec: float = 2.5) -> None:
        self.notification_text = message
        self.notification_expiry = time.time() + duration_sec

    def check_button_selection(self, x: int, y: int) -> Optional[Dict[str, Any]]:
        for btn in self.buttons:
            x1, y1, x2, y2 = btn["rect"]
            if x1 <= x <= x2 and y1 <= y <= y2:
                return btn
        return None

    def draw_hud(
        self,
        frame: np.ndarray,
        fps: float,
        gesture_info: Dict[str, Any],
        hand_info: Optional[Dict[str, Any]],
        current_color_name: str,
        current_color_bgr: Tuple[int, int, int],
        brush_size: int,
        eraser_size: int,
        active_layer_idx: int,
        neon_enabled: bool,
    ) -> np.ndarray:
        h, w, _ = frame.shape

        # Top Bar
        toolbar_bg = frame[0:66, 0:w].copy()
        cv2.addWeighted(np.zeros_like(toolbar_bg), 0.7, toolbar_bg, 0.3, 0, toolbar_bg)
        frame[0:66, 0:w] = toolbar_bg

        for btn in self.buttons:
            x1, y1, x2, y2 = btn["rect"]
            is_active = (btn["type"] == "color" and btn["value"] == current_color_name) or (
                btn["value"] == "neon" and neon_enabled
            )
            cv2.rectangle(frame, (x1, y1), (x2, y2), btn["bgr"], -1)
            border_col = (255, 255, 255) if is_active else (50, 50, 50)
            cv2.rectangle(frame, (x1, y1), (x2, y2), border_col, 2 if is_active else 1)

            if btn["type"] == "action":
                text = btn["name"]
                t_size = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 0.42, 1)[0]
                tx = x1 + (x2 - x1 - t_size[0]) // 2
                ty = y1 + (y2 - y1 + t_size[1]) // 2
                cv2.putText(frame, text, (tx, ty), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1, cv2.LINE_AA)

        # Status Bar
        status_bar_y = h - 38
        bottom_bg = frame[status_bar_y:h, 0:w].copy()
        cv2.addWeighted(np.zeros_like(bottom_bg), 0.75, bottom_bg, 0.25, 0, bottom_bg)
        frame[status_bar_y:h, 0:w] = bottom_bg

        gesture_name = gesture_info.get("name", "NONE")
        cv2.putText(frame, f"MODE: {gesture_name}", (16, h - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (50, 220, 50), 2)
        cv2.putText(frame, f"Color: {current_color_name} | Brush: {brush_size}px", (200, h - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 200, 200), 1)
        cv2.putText(frame, f"FPS: {fps:0.1f}", (w - 100, h - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 200), 1)

        # Cursor
        if hand_info:
            ix, iy = hand_info["index_tip_smooth"]
            if gesture_name == "DRAW":
                cv2.circle(frame, (ix, iy), brush_size // 2, current_color_bgr, -1)
            elif gesture_name == "ERASER":
                cv2.circle(frame, (ix, iy), eraser_size // 2, (80, 80, 255), 2)

        return frame
`,
  },
  {
    path: 'requirements.txt',
    name: 'requirements.txt',
    category: 'config',
    description: 'Python pip dependencies (opencv-python, mediapipe, numpy, Pillow).',
    content: `opencv-python>=4.8.0.76
mediapipe>=0.10.9
numpy>=1.24.3
Pillow>=10.0.0
pygame>=2.5.2
`,
  },
  {
    path: 'run_windows.bat',
    name: 'run_windows.bat',
    category: 'config',
    description: 'Windows double-click batch script for auto virtualenv and launch.',
    content: `@echo off
title AirDraw AI - Virtual Drawing Board
echo Checking Python and Environment...

python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not found in your PATH.
    pause
    exit /b
)

if not exist venv (
    echo Creating virtual environment...
    python -m venv venv
)

echo Activating virtual environment...
call venv\\Scripts\\activate.bat

echo Installing dependencies...
pip install -r requirements.txt

echo Starting AirDraw AI...
python main.py

pause
`,
  },
  {
    path: 'README.md',
    name: 'README.md',
    category: 'docs',
    description: 'Comprehensive setup guide, gesture controls reference, and architecture documentation.',
    content: `# AirDraw AI - AI-Powered Virtual Drawing Board

Real-time virtual drawing board that enables you to draw in the air using hand gestures in front of your webcam, powered by **MediaPipe Hands**, **OpenCV**, and **NumPy**.

## Gestures
- **Index Finger Up**: Draw on canvas
- **Index + Middle Fingers Up**: Move without drawing (hover)
- **Closed Fist**: Eraser mode
- **Thumb Up**: Save snapshot to drawings/
- **Open Palm**: Pause / Standby
- **Pinch**: Quick tool / color select

## Quick Start
\`\`\`bash
cd air_drawing
pip install -r requirements.txt
python main.py
\`\`\`
`,
  },
];

/**
 * Packages all Python files into a single zip file and triggers a browser download.
 */
export async function downloadPythonProjectZip(): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('air_drawing');

  if (!folder) return;

  for (const file of PYTHON_PROJECT_FILES) {
    folder.file(file.path, file.content);
  }

  // Add dummy placeholder folder for drawings
  folder.folder('drawings')?.file('.gitkeep', '');

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);

  const a = document.createElement('a');
  a.href = url;
  a.download = 'air_drawing_python_project.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
