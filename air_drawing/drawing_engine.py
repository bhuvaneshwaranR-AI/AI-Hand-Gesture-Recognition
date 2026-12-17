"""
Drawing Engine Module.
Provides multi-layer drawing management, anti-aliased stroke rendering,
neon glow effects, undo/redo history, and alpha-blending with OpenCV and NumPy.
"""

import copy
import os
import time
from typing import List, Tuple, Optional, Dict
import cv2
import numpy as np


class Layer:
    """Represents a single transparent drawing layer."""

    def __init__(self, name: str, width: int, height: int, visible: bool = True, opacity: float = 1.0) -> None:
        self.name = name
        self.width = width
        self.height = height
        self.visible = visible
        self.opacity = opacity
        # RGBA canvas: shape (H, W, 4), initially fully transparent zeros
        self.canvas = np.zeros((height, width, 4), dtype=np.uint8)

    def clear(self) -> None:
        self.canvas.fill(0)

    def clone(self) -> "Layer":
        new_layer = Layer(self.name, self.width, self.height, self.visible, self.opacity)
        new_layer.canvas = self.canvas.copy()
        return new_layer


class DrawingEngine:
    """
    Core virtual drawing engine with multi-layering, neon bloom, and undo/redo stacks.
    """

    def __init__(self, width: int = 1280, height: int = 720, max_undo: int = 25) -> None:
        self.width = width
        self.height = height
        self.max_undo = max_undo

        # Layer stack
        self.layers: List[Layer] = [
            Layer("Layer 1 (Main)", width, height, visible=True, opacity=1.0),
            Layer("Layer 2 (Detail)", width, height, visible=True, opacity=1.0),
            Layer("Layer 3 (Highlights)", width, height, visible=True, opacity=1.0),
        ]
        self.active_layer_idx: int = 0

        # Current stroke tracking
        self.prev_point: Optional[Tuple[int, int]] = None
        self.is_drawing_stroke: bool = False

        # Undo / Redo history
        self.undo_stack: List[List[np.ndarray]] = []
        self.redo_stack: List[List[np.ndarray]] = []

        # Advanced visual effects
        self.neon_glow_enabled: bool = True
        self.rainbow_mode: bool = False
        self._rainbow_hue: float = 0.0

        # Save history baseline
        self.save_history_state()

    @property
    def active_layer(self) -> Layer:
        return self.layers[self.active_layer_idx]

    def set_active_layer(self, idx: int) -> None:
        if 0 <= idx < len(self.layers):
            self.active_layer_idx = idx

    def toggle_layer_visibility(self, idx: int) -> bool:
        if 0 <= idx < len(self.layers):
            self.layers[idx].visible = not self.layers[idx].visible
            return self.layers[idx].visible
        return False

    def save_history_state(self) -> None:
        """Saves current state of all layers for undo functionality."""
        snapshot = [layer.canvas.copy() for layer in self.layers]
        self.undo_stack.append(snapshot)
        if len(self.undo_stack) > self.max_undo:
            self.undo_stack.pop(0)
        self.redo_stack.clear()

    def undo(self) -> bool:
        if len(self.undo_stack) > 1:
            current_state = self.undo_stack.pop()
            self.redo_stack.append(current_state)
            previous_state = self.undo_stack[-1]
            for i, layer_canvas in enumerate(previous_state):
                if i < len(self.layers):
                    self.layers[i].canvas = layer_canvas.copy()
            return True
        return False

    def redo(self) -> bool:
        if self.redo_stack:
            next_state = self.redo_stack.pop()
            self.undo_stack.append(next_state)
            for i, layer_canvas in enumerate(next_state):
                if i < len(self.layers):
                    self.layers[i].canvas = layer_canvas.copy()
            return True
        return False

    def clear_active_layer(self) -> None:
        self.save_history_state()
        self.active_layer.clear()
        self.prev_point = None

    def clear_all(self) -> None:
        self.save_history_state()
        for layer in self.layers:
            layer.clear()
        self.prev_point = None

    def draw_stroke(
        self,
        current_point: Tuple[int, int],
        color_bgr: Tuple[int, int, int],
        thickness: int,
        is_eraser: bool = False,
    ) -> None:
        """
        Draws an anti-aliased smooth segment from prev_point to current_point on active layer.
        """
        curr_x, curr_y = current_point

        # If starting a new stroke, save state for undo
        if not self.is_drawing_stroke:
            self.save_history_state()
            self.is_drawing_stroke = True

        if self.prev_point is None:
            self.prev_point = (curr_x, curr_y)
            return

        prev_x, prev_y = self.prev_point

        # Avoid drawing if movement is negligible
        dist = ((curr_x - prev_x) ** 2 + (curr_y - prev_y) ** 2) ** 0.5
        if dist < 1.0:
            return

        layer_canvas = self.active_layer.canvas

        if is_eraser:
            # Eraser clears pixels to RGBA=(0,0,0,0)
            mask = np.zeros((self.height, self.width), dtype=np.uint8)
            cv2.line(mask, (prev_x, prev_y), (curr_x, curr_y), 255, thickness, cv2.LINE_AA)
            cv2.circle(mask, (curr_x, curr_y), thickness // 2, 255, -1)
            layer_canvas[mask == 255] = [0, 0, 0, 0]
        else:
            # Drawing color
            if self.rainbow_mode:
                self._rainbow_hue = (self._rainbow_hue + 3) % 180
                hsv_color = np.uint8([[[int(self._rainbow_hue), 240, 255]]])
                bgr = cv2.cvtColor(hsv_color, cv2.COLOR_HSV2BGR)[0][0]
                color_bgr = (int(bgr[0]), int(bgr[1]), int(bgr[2]))

            b, g, r = color_bgr
            rgba_color = (b, g, r, 255)

            # Draw anti-aliased line and cap circles for seamless rounded strokes
            cv2.line(layer_canvas, (prev_x, prev_y), (curr_x, curr_y), rgba_color, thickness, cv2.LINE_AA)
            cv2.circle(layer_canvas, (curr_x, curr_y), max(1, thickness // 2), rgba_color, -1)

        self.prev_point = (curr_x, curr_y)

    def end_stroke(self) -> None:
        """Resets stroke pointer when finger is lifted or gesture changes."""
        self.prev_point = None
        self.is_drawing_stroke = False

    def composite_canvas(self) -> np.ndarray:
        """
        Merges all visible layers into a single RGBA image, applying layer opacities.
        """
        result = np.zeros((self.height, self.width, 4), dtype=np.uint8)

        for layer in self.layers:
            if not layer.visible or layer.opacity <= 0.0:
                continue

            src = layer.canvas
            alpha_src = (src[:, :, 3] / 255.0) * layer.opacity

            # If layer is fully opaque, blend directly
            for c in range(3):
                result[:, :, c] = (
                    alpha_src * src[:, :, c] + (1.0 - alpha_src) * result[:, :, c]
                ).astype(np.uint8)

            result[:, :, 3] = np.clip(
                (alpha_src * 255.0 + (1.0 - alpha_src) * result[:, :, 3]), 0, 255
            ).astype(np.uint8)

        return result

    def apply_neon_glow(self, rgba_canvas: np.ndarray) -> np.ndarray:
        """
        Generates vibrant multi-pass neon bloom effect using Gaussian blur kernels.
        """
        if not self.neon_glow_enabled:
            return rgba_canvas

        # Extract BGR and Alpha
        bgr = rgba_canvas[:, :, :3]
        alpha = rgba_canvas[:, :, 3]

        if not np.any(alpha > 0):
            return rgba_canvas

        # Multi-stage glow: tight vibrant halo + wide atmospheric bloom
        glow1 = cv2.GaussianBlur(bgr, (21, 21), 0)
        glow2 = cv2.GaussianBlur(bgr, (51, 51), 0)

        # Combine glows additively
        glow_combined = cv2.addWeighted(glow1, 0.7, glow2, 0.4, 0)
        bloom_result = cv2.addWeighted(bgr, 1.0, glow_combined, 0.8, 0)

        # Recombine with boosted alpha
        glow_alpha = cv2.GaussianBlur(alpha, (25, 25), 0)
        combined_alpha = np.maximum(alpha, (glow_alpha * 0.7).astype(np.uint8))

        out = np.zeros_like(rgba_canvas)
        out[:, :, :3] = bloom_result
        out[:, :, 3] = combined_alpha
        return out

    def blend_with_frame(self, frame: np.ndarray) -> np.ndarray:
        """
        Blends the virtual drawing board over the webcam video frame with alpha blending.
        """
        composite = self.composite_canvas()

        if self.neon_glow_enabled:
            composite = self.apply_neon_glow(composite)

        # Alpha blending between frame (BGR) and composite (RGBA)
        alpha = composite[:, :, 3] / 255.0
        inv_alpha = 1.0 - alpha

        output = np.empty_like(frame)
        for c in range(3):
            output[:, :, c] = (alpha * composite[:, :, c] + inv_alpha * frame[:, :, c]).astype(np.uint8)

        return output

    def save_drawing(self, output_dir: str = "drawings", transparent: bool = False) -> str:
        """
        Saves current drawing as high-res PNG artwork with timestamp.
        """
        os.makedirs(output_dir, exist_ok=True)
        timestamp = time.strftime("%Y%m%d_%H%M%S")
        filepath = os.path.join(output_dir, f"air_drawing_{timestamp}.png")

        composite = self.composite_canvas()
        if self.neon_glow_enabled:
            composite = self.apply_neon_glow(composite)

        if transparent:
            # Save RGBA directly
            cv2.imwrite(filepath, composite)
        else:
            # Save onto elegant dark canvas (or white background)
            bg = np.zeros((self.height, self.width, 3), dtype=np.uint8)
            # Subtle dark charcoal background
            bg[:] = (18, 18, 22)
            alpha = composite[:, :, 3] / 255.0
            for c in range(3):
                bg[:, :, c] = (alpha * composite[:, :, c] + (1.0 - alpha) * bg[:, :, c]).astype(np.uint8)
            cv2.imwrite(filepath, bg)

        return filepath
