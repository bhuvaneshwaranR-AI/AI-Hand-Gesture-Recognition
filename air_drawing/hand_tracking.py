"""
Hand Tracking Module using MediaPipe Hands and OpenCV.
Detects 21 hand landmarks, provides coordinate transformations,
confidence metrics, and exponential moving average (EMA) smoothing for jitter-free drawing.
"""

from typing import List, Tuple, Optional, Dict, Any
import cv2
import mediapipe as mp
import numpy as np


class HandTracker:
    """
    Robust real-time hand detector and landmark tracker with smoothing.
    """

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

        # MediaPipe initialization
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
        """
        Processes frame through MediaPipe Hands.
        Draws landmarks and connecting skeleton if draw=True.
        """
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
        """
        Returns structured dictionary containing 21 landmark pixel coordinates,
        bounding box, handedness (Left/Right), confidence, and smoothed tips.
        """
        if not self.results or not self.results.multi_hand_landmarks:
            self.smoothed_points.clear()
            return None

        if hand_idx >= len(self.results.multi_hand_landmarks):
            return None

        hand_landmarks = self.results.multi_hand_landmarks[hand_idx]
        h, w, _ = frame.shape

        landmarks: List[Tuple[int, int, float]] = []
        x_coords: List[int] = []
        y_coords: List[int] = []

        for lm_id, lm in enumerate(hand_landmarks.landmark):
            cx, cy = int(lm.x * w), int(lm.y * h)
            landmarks.append((cx, cy, lm.z))
            x_coords.append(cx)
            y_coords.append(cy)

        # Handedness label (Left/Right)
        label = "Hand"
        confidence = 0.8
        if self.results.multi_handedness and hand_idx < len(self.results.multi_handedness):
            handedness = self.results.multi_handedness[hand_idx]
            label = handedness.classification[0].label
            confidence = handedness.classification[0].score

        # Bounding box
        bbox = (min(x_coords) - 15, min(y_coords) - 15, max(x_coords) + 15, max(y_coords) + 15)

        # Apply exponential moving average (EMA) smoothing to index finger tip (id: 8)
        raw_x, raw_y, _ = landmarks[8]
        if 8 in self.smoothed_points:
            prev_x, prev_y = self.smoothed_points[8]
            smooth_x = prev_x * (1 - self.smoothing_factor) + raw_x * self.smoothing_factor
            smooth_y = prev_y * (1 - self.smoothing_factor) + raw_y * self.smoothing_factor
        else:
            smooth_x, smooth_y = float(raw_x), float(raw_y)
        self.smoothed_points[8] = (smooth_x, smooth_y)

        # Smooth thumb tip (id: 4) and middle finger tip (id: 12)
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
            "bbox": bbox,
            "label": label,
            "confidence": confidence,
            "index_tip_raw": (raw_x, raw_y),
            "index_tip_smooth": (int(smooth_x), int(smooth_y)),
            "thumb_tip_smooth": (int(self.smoothed_points[4][0]), int(self.smoothed_points[4][1])),
            "middle_tip_smooth": (int(self.smoothed_points[12][0]), int(self.smoothed_points[12][1])),
        }

    def reset_smoothing(self) -> None:
        """Clears smoothing cache when hand is lost or reset."""
        self.smoothed_points.clear()
