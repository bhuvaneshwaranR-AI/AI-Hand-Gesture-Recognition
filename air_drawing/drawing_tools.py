"""
Drawing Tools & Color Palette Module.
Manages colors (BGR & RGB), brush sizes, eraser settings, and tool modes.
"""

from typing import Dict, Tuple, List, Optional


class ToolManager:
    """
    Manages active drawing colors, brush/eraser diameters, and presets.
    """

    # BGR format colors for OpenCV rendering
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

    # Corresponding RGB for UI display and export
    PALETTE_RGB: Dict[str, Tuple[int, int, int]] = {
        name: (bgr[2], bgr[1], bgr[0]) for name, bgr in PALETTE_BGR.items()
    }

    def __init__(self) -> None:
        self.color_names: List[str] = list(self.PALETTE_BGR.keys())
        self.current_color_idx: int = 0
        self.current_color_name: str = self.color_names[0]
        self.custom_color_bgr: Optional[Tuple[int, int, int]] = None

        # Thickness parameters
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

    @property
    def current_rgb(self) -> Tuple[int, int, int]:
        b, g, r = self.current_bgr
        return (r, g, b)

    def select_color(self, name: str) -> bool:
        if name in self.PALETTE_BGR:
            self.current_color_name = name
            self.current_color_idx = self.color_names.index(name)
            self.custom_color_bgr = None
            return True
        return False

    def cycle_next_color(self) -> str:
        """Cycles to the next color in the palette (for gesture-based switching)."""
        self.current_color_idx = (self.current_color_idx + 1) % len(self.color_names)
        self.current_color_name = self.color_names[self.current_color_idx]
        self.custom_color_bgr = None
        return self.current_color_name

    def set_custom_rgb(self, r: int, g: int, b: int) -> None:
        """Sets a custom RGB color."""
        r = max(0, min(255, int(r)))
        g = max(0, min(255, int(g)))
        b = max(0, min(255, int(b)))
        self.custom_color_bgr = (b, g, r)
        self.current_color_name = f"Custom ({r},{g},{b})"

    def adjust_brush_size(self, delta: int) -> int:
        self.brush_size = max(self.min_brush_size, min(self.max_brush_size, self.brush_size + delta))
        return self.brush_size

    def set_brush_size(self, size: int) -> int:
        self.brush_size = max(self.min_brush_size, min(self.max_brush_size, int(size)))
        return self.brush_size

    def adjust_eraser_size(self, delta: int) -> int:
        self.eraser_size = max(self.min_eraser_size, min(self.max_eraser_size, self.eraser_size + delta))
        return self.eraser_size

    def set_eraser_size(self, size: int) -> int:
        self.eraser_size = max(self.min_eraser_size, min(self.max_eraser_size, int(size)))
        return self.eraser_size
