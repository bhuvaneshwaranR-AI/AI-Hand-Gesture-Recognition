# AirDraw AI – AI-Powered Virtual Drawing Board

Real-time virtual drawing board that enables you to draw, sketch, and create artwork in the air using hand gestures in front of your webcam, powered by **MediaPipe Hands**, **OpenCV**, and **NumPy**.

---

## 🌟 Key Features

1. **Real-Time Hand Tracking**
   - High-fidelity tracking of all 21 hand landmarks.
   - Exponential Moving Average (EMA) coordinate smoothing to eliminate webcam jitter.
   - Live confidence score and Left/Right hand recognition.
   - Toggleable skeletal landmark overlay.

2. **Intuitive Gesture Controls**
   - ☝️ **Index Finger Up**: Draw anti-aliased strokes on the active canvas.
   - ✌️ **Index + Middle Fingers Up**: Move / Hover cursor without drawing.
   - ✊ **Closed Fist**: Eraser mode to wipe drawing.
   - 👍 **Thumb Up**: Instant snapshot and save drawing to PNG.
   - ✋ **Open Palm**: Pause drawing / Standby mode.
   - 🤏 **Pinch Gesture (Thumb + Index)**: Quick color / tool selection on top toolbar.

3. **Multi-Layer Drawing System**
   - Independent RGBA layers: Layer 1 (Main), Layer 2 (Detail), Layer 3 (Highlights).
   - Independent layer clearing, switching, and opacity compositing.

4. **Visual Effects & Drawing Tools**
   - **Neon Bloom Glow**: Real-time dual-kernel Gaussian blur lighting effect.
   - **Rainbow Mode**: Dynamic HSV color cycling while you draw.
   - **8 Curated Colors**: Red, Blue, Green, Yellow, Purple, White, Orange, Cyan + Custom RGB.
   - **Undo & Redo**: Deep history state stacks.
   - **Export**: Save high-resolution PNGs directly into the `drawings/` folder.

---

## 📁 Project Structure

```
air_drawing/
├── main.py                 # Main application runner and event loop
├── hand_tracking.py        # MediaPipe 21-landmark tracking & EMA smoothing
├── gesture_detection.py    # Finger state analysis & gesture classifier
├── drawing_engine.py       # Multi-layer canvas, anti-aliased lines & neon glow
├── drawing_tools.py        # Color palette, brush/eraser diameter managers
├── ui.py                   # OpenCV HUD overlay, interactive top-bar & telemetry
├── requirements.txt        # Python dependency declarations
├── run_windows.bat         # One-click Windows starter script
├── README.md               # Documentation & setup guide
├── assets/                 # UI assets and icons
└── drawings/               # Auto-saved artwork directory
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.8, 3.9, 3.10, 3.11, or 3.12 installed
- Standard USB webcam or built-in laptop camera

### Quick Start (Windows)
Double-click `run_windows.bat`, or execute via Command Prompt:

```cmd
git clone <repo-url>
cd air_drawing

:: 1. Create a virtual environment
python -m venv venv

:: 2. Activate virtual environment
venv\Scripts\activate

:: 3. Install required packages
pip install -r requirements.txt

:: 4. Run application
python main.py
```

### Quick Start (macOS / Linux)

```bash
cd air_drawing
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3 main.py
```

---

## 🎮 Controls & Shortcuts

| Action | Hand Gesture | Keyboard Shortcut |
| :--- | :--- | :--- |
| **Draw** | Index finger UP | Left Click Drag (UI) |
| **Move / Hover** | Index + Middle UP | Mouse Hover |
| **Eraser** | Closed Fist | Hold `E` |
| **Save PNG** | Thumb UP | `S` |
| **Pause** | Open Palm | Spacebar |
| **Pinch Select** | Index + Thumb pinch | - |
| **Clear Canvas** | Top toolbar CLEAR | `C` |
| **Undo** | Top toolbar UNDO | `Z` |
| **Redo** | Top toolbar REDO | `Y` |
| **Neon Glow** | Top toolbar NEON | `N` |
| **Rainbow Mode** | - | `R` |
| **Brush Size** | - | `+` / `-` |
| **Switch Layer** | - | `1`, `2`, `3` |
| **Toggle Skeleton** | - | `H` |
| **Quit** | - | `Q` or `ESC` |

---

## 🔧 Technical Details

- **Separate Alpha Layer**: Drawing operations are written to a transparent 4-channel `uint8` NumPy array (`H x W x 4`) and alpha-blended over the webcam feed via normalized linear interpolation.
- **Line Smoothing**: Uses consecutive coordinate interpolation with `cv2.LINE_AA` combined with circle joints to eliminate jagged edges.
- **Performance**: Runs smoothly at 30–60 FPS on standard modern CPUs without requiring an external GPU.
