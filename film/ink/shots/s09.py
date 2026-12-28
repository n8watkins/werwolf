"""9. The shadow. Three seconds of the arm, the bowls and the rolling lantern, then the six seconds of ink.py."""
import os, sys
from functools import lru_cache
import numpy as np
from PIL import Image
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shadow'))

SECONDS, BOARD, FIRST = 9, 6.36, 3.0


@lru_cache(None)
def set_up():
    import draw, ink, room
    house = draw.House(extra=[('rag', room.rag())]); return ink, house, ink.shoulder(house)


def picture(t, number, size):
    ink, house, him = set_up(); return np.asarray(Image.fromarray(ink.scene(house, t - FIRST, number, him)).resize(size, Image.LANCZOS))
