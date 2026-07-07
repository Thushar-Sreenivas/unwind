"""Generate Unwind's menubar template icon: a soft closed-eye arc.

Template images are black + alpha; macOS recolors them automatically.
Writes 22/44/66px PNGs (1x/2x/3x) into resources/tray/.
"""
import math
import struct
import zlib


def make_icon(size):
    px = [[0.0] * size for _ in range(size)]
    cx, cy = size / 2, size * 0.40
    r = size * 0.34          # arc radius
    stroke = size * 0.09     # line weight
    # Closed-eye arc: lower half-circle (like a relaxed eyelid)
    steps = size * 40
    for i in range(steps + 1):
        a = math.pi * (0.15 + 0.70 * i / steps)  # 27deg..153deg sweep
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        paint(px, x, y, stroke, size)
    # three short lashes radiating from the arc
    for frac in (0.28, 0.5, 0.72):
        a = math.pi * (0.15 + 0.70 * frac)
        for t in range(int(size * 8)):
            d = r + (t / (size * 8)) * size * 0.16
            x, y = cx + d * math.cos(a), cy + d * math.sin(a)
            paint(px, x, y, stroke * 0.85, size)
    return px


def paint(px, x, y, stroke, size):
    rad = stroke / 2
    for yy in range(max(0, int(y - rad - 1)), min(size, int(y + rad + 2))):
        for xx in range(max(0, int(x - rad - 1)), min(size, int(x + rad + 2))):
            d = math.hypot(xx + 0.5 - x, yy + 0.5 - y)
            a = max(0.0, min(1.0, rad + 0.5 - d))
            px[yy][xx] = max(px[yy][xx], a)


def write_png(path, px):
    size = len(px)
    raw = b""
    for row in px:
        raw += b"\x00"
        for a in row:
            raw += struct.pack("BBBB", 0, 0, 0, int(a * 255))

    def chunk(tag, data):
        c = tag + data
        return struct.pack(">I", len(data)) + c + struct.pack(">I", zlib.crc32(c))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", ihdr))
        f.write(chunk(b"IDAT", zlib.compress(raw)))
        f.write(chunk(b"IEND", b""))


for scale, suffix in ((1, ""), (2, "@2x"), (3, "@3x")):
    write_png(
        f"resources/tray/tray-iconTemplate{suffix}.png",
        make_icon(22 * scale),
    )
print("tray icons written")
