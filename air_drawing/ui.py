"""
User Interface & OpenCV HUD Overlay Module.
Renders responsive top toolbar, color swatches, gesture HUD, FPS counter,
hand confidence meters, and dynamic fingertip cursors onto the live video frame.
"""

import time
from typing import List, Tuple, Dict, Any, Optional
import cv2
import numpy as np


class UIOverlay:
    """
    Renders a modern, high-contrast HUD for the Air Drawing application.
    """

    def __init__(self, width: int = 1280, height: int = 720) -> None:
        self.width = width
        self.height = height

        # Notification banner state
        self.notification_text: str = ""
        self.notification_expiry: float = 0.0

        # Toolbar interactive buttons definition: (name, x1, y1, x2, y2, type, value)
        self.buttons: List[Dict[str, Any]] = []
        self._setup_toolbar()

    def _setup_toolbar(self) -> None:
        """Pre-computes rectangular coordinates for top-bar buttons."""
        self.buttons.clear()
        bar_y1 = 8
        bar_y2 = 56
        btn_width = 75
        gap = 8
        start_x = 16

        # Standard Colors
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

        curr_x = start_x
        for name, bgr in palette:
            self.buttons.append({
                "name": name,
                "type": "color",
                "value": name,
                "bgr": bgr,
                "rect": (curr_x, bar_y1, curr_x + 52, bar_y2),
            })
            curr_x += 52 + gap

        curr_x += 16
        # Action Buttons
        actions = [
            ("CLEAR", "action", "clear", (35, 35, 180)),
            ("UNDO", "action", "undo", (60, 60, 75)),
            ("REDO", "action", "redo", (60, 60, 75)),
            ("NEON", "action", "neon", (180, 50, 180)),
            ("SAVE", "action", "save", (40, 160, 60)),
        ]

        for name, b_type, val, bg_col in actions:
            self.buttons.append({
                "name": name,
                "type": b_type,
                "value": val,
                "bgr": bg_col,
                "rect": (curr_x, bar_y1, curr_x + btn_width, bar_y2),
            })
            curr_x += btn_width + gap

    def notify(self, message: str, duration_sec: float = 2.5) -> None:
        """Triggers a floating notification toast."""
        self.notification_text = message
        self.notification_expiry = time.time() + duration_sec

    def check_button_selection(self, x: int, y: int) -> Optional[Dict[str, Any]]:
        """Checks if a given coordinate hits any top-bar button."""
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
        """
        Overlays all HUD elements, toolbars, telemetry badges, and interactive cursors.
        """
        h, w, _ = frame.shape

        # 1. Semi-transparent Top Toolbar Bar
        toolbar_bg = frame[0:66, 0:w].copy()
        dark_overlay = np.zeros_like(toolbar_bg)
        cv2.addWeighted(dark_overlay, 0.7, toolbar_bg, 0.3, 0, toolbar_bg)
        frame[0:66, 0:w] = toolbar_bg
        cv2.line(frame, (0, 66), (w, 66), (50, 50, 60), 1)

        # 2. Render Buttons on Toolbar
        for btn in self.buttons:
            x1, y1, x2, y2 = btn["rect"]
            b_type = btn["type"]
            is_active = (b_type == "color" and btn["value"] == current_color_name) or (
                btn["value"] == "neon" and neon_enabled
            )

            # Button background
            if b_type == "color":
                col = btn["bgr"]
                cv2.rectangle(frame, (x1, y1), (x2, y2), col, -1)
                border_col = (255, 255, 255) if is_active else (30, 30, 30)
                thickness = 3 if is_active else 1
                cv2.rectangle(frame, (x1, y1), (x2, y2), border_col, thickness)
                if is_active:
                    # White active dot
                    cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
                    cv2.circle(frame, (cx, cy), 4, (255, 255, 255), -1)
            else:
                # Text action button
                bg_col = btn["bgr"]
                if is_active:
                    bg_col = (220, 80, 220)
                cv2.rectangle(frame, (x1, y1), (x2, y2), bg_col, -1)
                cv2.rectangle(frame, (x1, y1), (x2, y2), (200, 200, 200), 1)
                text = btn["name"]
                t_size = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 0.42, 1)[0]
                tx = x1 + (x2 - x1 - t_size[0]) // 2
                ty = y1 + (y2 - y1 + t_size[1]) // 2
                cv2.putText(frame, text, (tx, ty), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 255, 255), 1, cv2.LINE_AA)

        # 3. Bottom Status Bar / HUD Telemetry
        status_bar_y = h - 42
        bottom_bg = frame[status_bar_y:h, 0:w].copy()
        cv2.addWeighted(np.zeros_like(bottom_bg), 0.75, bottom_bg, 0.25, 0, bottom_bg)
        frame[status_bar_y:h, 0:w] = bottom_bg
        cv2.line(frame, (0, status_bar_y), (w, status_bar_y), (60, 60, 70), 1)

        # Telemetry: Mode badge
        gesture_name = gesture_info.get("name", "NONE")
        mode_colors = {
            "DRAW": (50, 220, 50),
            "MOVE": (255, 180, 40),
            "ERASER": (40, 60, 255),
            "THUMB_UP": (240, 200, 20),
            "PAUSE": (140, 140, 140),
            "PINCH": (220, 60, 220),
            "NONE": (100, 100, 100),
        }
        badge_col = mode_colors.get(gesture_name, (180, 180, 180))

        # Status pills / text
        cv2.putText(frame, f"MODE: {gesture_name}", (16, h - 16), cv2.FONT_HERSHEY_SIMPLEX, 0.55, badge_col, 2, cv2.LINE_AA)

        # Active tool stats
        tool_info = f"Color: {current_color_name} | Brush: {brush_size}px | Eraser: {eraser_size}px | Layer {active_layer_idx + 1}"
        cv2.putText(frame, tool_info, (220, h - 16), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (210, 210, 210), 1, cv2.LINE_AA)

        # Hand confidence and FPS (Right side of status bar)
        fps_text = f"FPS: {fps:0.1f}"
        cv2.putText(frame, fps_text, (w - 110, h - 16), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (0, 255, 200), 1, cv2.LINE_AA)

        if hand_info:
            hand_label = hand_info.get("label", "Hand")
            conf = int(hand_info.get("confidence", 0.0) * 100)
            hand_stat = f"{hand_label} ({conf}%)"
            cv2.putText(frame, hand_stat, (w - 270, h - 16), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (180, 220, 255), 1, cv2.LINE_AA)

        # 4. Floating Notification Banner
        if time.time() < self.notification_expiry and self.notification_text:
            text = self.notification_text
            t_size = cv2.getTextSize(text, cv2.FONT_HERSHEY_SIMPLEX, 0.65, 2)[0]
            cx, cy = w // 2, 110
            box_x1, box_y1 = cx - t_size[0] // 2 - 20, cy - 25
            box_x2, box_y2 = cx + t_size[0] // 2 + 20, cy + 15
            sub = frame[box_y1:box_y2, box_x1:box_x2].copy()
            cv2.addWeighted(np.zeros_like(sub), 0.85, sub, 0.15, 0, sub)
            frame[box_y1:box_y2, box_x1:box_x2] = sub
            cv2.rectangle(frame, (box_x1, box_y1), (box_x2, box_y2), (60, 220, 100), 2)
            cv2.putText(frame, text, (cx - t_size[0] // 2, cy), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 2, cv2.LINE_AA)

        # 5. Dynamic Fingertip Cursors
        if hand_info:
            ix, iy = hand_info["index_tip_smooth"]
            if gesture_name == "DRAW":
                # Glowing drawing cursor
                cv2.circle(frame, (ix, iy), brush_size // 2 + 4, (255, 255, 255), 1, cv2.LINE_AA)
                cv2.circle(frame, (ix, iy), brush_size // 2, current_color_bgr, -1)
            elif gesture_name == "MOVE":
                # Reticle cursor
                mx, my = hand_info["middle_tip_smooth"]
                avg_x, avg_y = (ix + mx) // 2, (iy + my) // 2
                cv2.circle(frame, (avg_x, avg_y), 14, (255, 200, 50), 2, cv2.LINE_AA)
                cv2.circle(frame, (avg_x, avg_y), 3, (255, 255, 255), -1)
            elif gesture_name == "ERASER":
                # Eraser boundary circle
                cv2.circle(frame, (ix, iy), eraser_size // 2, (80, 80, 255), 2, cv2.LINE_AA)
                cv2.circle(frame, (ix, iy), 3, (80, 80, 255), -1)
            elif gesture_name == "PINCH":
                tx, ty = hand_info["thumb_tip_smooth"]
                mid_x, mid_y = (ix + tx) // 2, (iy + ty) // 2
                cv2.line(frame, (ix, iy), (tx, ty), (255, 50, 255), 2, cv2.LINE_AA)
                cv2.circle(frame, (mid_x, mid_y), 8, (255, 255, 255), -1)

        return frame
