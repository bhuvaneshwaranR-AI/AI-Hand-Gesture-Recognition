"""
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
    """
    Initializes webcam with preferred resolution and fallback handling.
    """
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
    print("\nKeyboard Hotkeys:")
    print("  [C] Clear Active Layer  |  [S] Save Drawing  |  [N] Toggle Neon Glow")
    print("  [Z] Undo                |  [Y] Redo          |  [R] Rainbow Mode")
    print("  [1, 2, 3] Switch Layers |  [+/-] Brush Size  |  [Q / ESC] Exit")
    print("=" * 60)

    width = 1280
    height = 720

    cap = initialize_webcam(0, width, height)
    if not cap.isOpened():
        print("[FATAL] Exiting because webcam could not be initialized.")
        sys.exit(1)

    # Initialize modules
    tracker = HandTracker(max_hands=1, detection_confidence=0.75, tracking_confidence=0.6, smoothing_factor=0.4)
    recognizer = GestureRecognizer(pinch_threshold_px=42)
    engine = DrawingEngine(width=width, height=height)
    tools = ToolManager()
    ui = UIOverlay(width=width, height=height)

    show_landmarks = True
    save_cooldown = 0.0

    # FPS measurement
    prev_time = time.time()
    fps_smooth = 30.0

    window_name = "AirDraw AI - Virtual Drawing Board"
    cv2.namedWindow(window_name, cv2.WINDOW_NORMAL)
    cv2.resizeWindow(window_name, width, height)

    try:
        while True:
            success, raw_frame = cap.read()
            if not success or raw_frame is None:
                print("[WARN] Empty frame captured from camera. Retrying...")
                time.sleep(0.05)
                continue

            # Mirror frame horizontally so user movement is intuitive
            frame = cv2.flip(raw_frame, 1)
            f_h, f_w, _ = frame.shape

            # Sync engine resolution if webcam resolution differs
            if f_w != engine.width or f_h != engine.height:
                width, height = f_w, f_h
                engine = DrawingEngine(width=width, height=height)
                ui = UIOverlay(width=width, height=height)

            # 1. Hand Tracking
            tracked_frame = tracker.find_hands(frame, draw=show_landmarks)
            hand_info = tracker.get_hand_info(tracked_frame, hand_idx=0)

            # 2. Gesture Recognition
            gesture_info = recognizer.detect_gesture(hand_info)
            gesture = gesture_info.get("name", "NONE")

            # 3. Action Processing based on Gestures
            if hand_info:
                index_pt = hand_info["index_tip_smooth"]

                # Toolbar interaction check (top 66px)
                hit_btn = ui.check_button_selection(index_pt[0], index_pt[1])

                if gesture == "DRAW":
                    # If index is in toolbar, select tool/button instead of drawing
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
                        # Active drawing onto canvas
                        engine.draw_stroke(index_pt, tools.current_bgr, tools.brush_size, is_eraser=False)

                elif gesture == "MOVE":
                    engine.end_stroke()
                    # Check button click in move mode if hovering
                    if hit_btn and index_pt[1] < 66:
                        if hit_btn["type"] == "color":
                            tools.select_color(hit_btn["value"])

                elif gesture == "ERASER":
                    # Fist gesture: erase active layer pixels
                    engine.draw_stroke(index_pt, (0, 0, 0), tools.eraser_size, is_eraser=True)

                elif gesture == "PINCH":
                    engine.end_stroke()
                    if hit_btn and index_pt[1] < 66:
                        if hit_btn["type"] == "color":
                            tools.select_color(hit_btn["value"])
                            ui.notify(f"Selected: {hit_btn['value']}")
                        elif hit_btn["value"] == "save":
                            path = engine.save_drawing()
                            ui.notify(f"Saved: {path}")

                elif gesture == "THUMB_UP":
                    engine.end_stroke()
                    # Thumb up saves drawing with 2-second cooldown
                    if time.time() - save_cooldown > 2.0:
                        path = engine.save_drawing()
                        ui.notify(f"Saved to {path}!")
                        save_cooldown = time.time()

                elif gesture == "PAUSE":
                    engine.end_stroke()
            else:
                engine.end_stroke()

            # 4. Composite drawing layers with video frame
            blended_display = engine.blend_with_frame(tracked_frame)

            # 5. Measure FPS
            curr_time = time.time()
            instant_fps = 1.0 / max(1e-5, (curr_time - prev_time))
            prev_time = curr_time
            fps_smooth = 0.9 * fps_smooth + 0.1 * instant_fps

            # 6. Render HUD and dynamic cursors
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

            # 7. Display Window
            cv2.imshow(window_name, final_frame)

            # 8. Keyboard Controls
            key = cv2.waitKey(1) & 0xFF
            if key in [ord("q"), 27]:  # 'q' or ESC to quit
                print("[INFO] Quitting AirDraw AI...")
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
                state = "Visible" if show_landmarks else "Hidden"
                ui.notify(f"Hand Skeleton: {state}")
            elif key in [ord("+"), ord("=")]:
                new_size = tools.adjust_brush_size(2)
                ui.notify(f"Brush Size: {new_size}px")
            elif key in [ord("-"), ord("_")]:
                new_size = tools.adjust_brush_size(-2)
                ui.notify(f"Brush Size: {new_size}px")
            elif key == ord("1"):
                engine.set_active_layer(0)
                ui.notify("Switched to Layer 1 (Main)")
            elif key == ord("2"):
                engine.set_active_layer(1)
                ui.notify("Switched to Layer 2 (Detail)")
            elif key == ord("3"):
                engine.set_active_layer(2)
                ui.notify("Switched to Layer 3 (Highlights)")

    except KeyboardInterrupt:
        print("\n[INFO] Interrupted by user.")
    finally:
        cap.release()
        cv2.destroyAllWindows()
        print("[INFO] Webcam and resources released successfully.")


if __name__ == "__main__":
    main()
