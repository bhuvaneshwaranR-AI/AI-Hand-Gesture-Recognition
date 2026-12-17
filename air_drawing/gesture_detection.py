"""
Gesture Detection Module.
Interprets hand landmarks to classify drawing states:
- DRAW: Index finger up, others closed
- MOVE / HOVER: Index and Middle fingers up
- ERASER: Closed fist
- THUMB_UP: Thumb pointing up, others closed (Save/Clear action)
- PAUSE: Open palm (all 5 fingers up)
- PINCH: Thumb tip & Index tip close together (Tool selection)
"""

import math
from typing import List, Tuple, Dict, Any


class GestureRecognizer:
    """
    Recognizes ergonomic drawing gestures from 21 MediaPipe hand landmarks.
    """

    # Landmark indices for fingertip and PIP/MCP joints
    TIP_IDS = [4, 8, 12, 16, 20]
    PIP_IDS = [2, 6, 10, 14, 18]

    def __init__(self, pinch_threshold_px: int = 40) -> None:
        self.pinch_threshold_px = pinch_threshold_px
        self.last_gesture: str = "NONE"
        self.gesture_hold_counter: int = 0
        self.current_stable_gesture: str = "NONE"
        self.stability_threshold: int = 2  # Frames required to confirm gesture change

    def get_finger_states(self, landmarks: List[Tuple[int, int, float]], hand_label: str = "Right") -> List[bool]:
        """
        Determines which of the 5 fingers (Thumb, Index, Middle, Ring, Pinky) are extended.
        Returns a list of 5 booleans [thumb, index, middle, ring, pinky].
        """
        fingers = [False, False, False, False, False]
        if len(landmarks) < 21:
            return fingers

        # Thumb logic: horizontal orientation relative to MCP joint (id 2) or IP joint (id 3)
        # In a mirrored camera feed:
        thumb_tip = landmarks[4]
        thumb_ip = landmarks[3]
        thumb_mcp = landmarks[2]

        if hand_label == "Right":
            fingers[0] = thumb_tip[0] < thumb_ip[0]
        else:
            fingers[0] = thumb_tip[0] > thumb_ip[0]

        # Four fingers (Index, Middle, Ring, Pinky):
        # Finger is extended if tip Y is higher (smaller value) than PIP joint Y
        for i in range(1, 5):
            tip_y = landmarks[self.TIP_IDS[i]][1]
            pip_y = landmarks[self.PIP_IDS[i]][1]
            fingers[i] = tip_y < pip_y

        return fingers

    def detect_gesture(self, hand_info: Dict[str, Any]) -> Dict[str, Any]:
        """
        Analyzes landmarks and distances to classify the active gesture.
        Returns dictionary with name, confidence, active points, and helper flags.
        """
        if not hand_info:
            self.last_gesture = "NONE"
            self.current_stable_gesture = "NONE"
            return {"name": "NONE", "description": "No hand detected", "pinch_distance": 999.0}

        landmarks = hand_info["landmarks"]
        label = hand_info.get("label", "Right")
        fingers = self.get_finger_states(landmarks, label)

        thumb_up, index_up, middle_up, ring_up, pinky_up = fingers

        # Compute Euclidean distance between Thumb Tip (4) and Index Tip (8)
        t_x, t_y = hand_info["thumb_tip_smooth"]
        i_x, i_y = hand_info["index_tip_smooth"]
        pinch_dist = math.hypot(t_x - i_x, t_y - i_y)

        detected = "UNKNOWN"
        description = "Analyzing hand pose"

        # 1. Pinch Gesture (Index & Thumb touching/very close)
        if pinch_dist < self.pinch_threshold_px:
            detected = "PINCH"
            description = "Pinch: Tool/Color Quick Select"

        # 2. Open Palm (All fingers up) -> Pause
        elif index_up and middle_up and ring_up and pinky_up:
            detected = "PAUSE"
            description = "Open Palm: Drawing Paused / Standby"

        # 3. Closed Fist (All fingers down) -> Eraser
        elif not index_up and not middle_up and not ring_up and not pinky_up and not thumb_up:
            detected = "ERASER"
            description = "Fist: Eraser Mode"

        # 4. Thumb Up (Only thumb is up, pointing upward, others folded)
        elif thumb_up and not index_up and not middle_up and not ring_up and not pinky_up:
            wrist_y = landmarks[0][1]
            thumb_y = landmarks[4][1]
            if thumb_y < wrist_y - 40:  # Thumb is distinctly pointing up
                detected = "THUMB_UP"
                description = "Thumb Up: Save / Confirm Action"
            else:
                detected = "UNKNOWN"

        # 5. Move / Hover (Index & Middle UP, Ring & Pinky DOWN)
        elif index_up and middle_up and not ring_up and not pinky_up:
            detected = "MOVE"
            description = "Index + Middle Up: Hover / Move Without Drawing"

        # 6. Draw (Only Index finger UP)
        elif index_up and not middle_up and not ring_up and not pinky_up:
            detected = "DRAW"
            description = "Index Up: Active Air Drawing"

        else:
            detected = "IDLE"
            description = "Hand ready"

        # Temporal filter for state stability
        if detected == self.last_gesture:
            self.gesture_hold_counter += 1
            if self.gesture_hold_counter >= self.stability_threshold:
                self.current_stable_gesture = detected
        else:
            self.last_gesture = detected
            self.gesture_hold_counter = 0

        return {
            "name": self.current_stable_gesture or detected,
            "raw_name": detected,
            "description": description,
            "fingers": fingers,
            "pinch_distance": pinch_dist,
            "pinch_active": pinch_dist < self.pinch_threshold_px,
        }
