"""Original pixel art for Web95: cursors, controls, toolbar icons, extension icon.

Everything here is drawn from scratch on a 16-colour VGA palette.
"""
from PIL import Image, ImageDraw
import math

PAL = {
    ".": None,
    "K": (0, 0, 0),
    "W": (255, 255, 255),
    "S": (192, 192, 192),
    "G": (128, 128, 128),
    "L": (223, 223, 223),
    "N": (0, 0, 128),
    "B": (0, 0, 255),
    "b": (0, 128, 255),
    "g": (0, 128, 0),
    "l": (0, 200, 0),
    "R": (255, 0, 0),
    "r": (128, 0, 0),
    "Y": (255, 255, 0),
    "y": (128, 128, 0),
    "T": (0, 128, 128),
    "C": (0, 255, 255),
    "O": (255, 160, 0),
    "o": (160, 82, 45),
}


def from_rows(rows):
    h, w = len(rows), max(len(r) for r in rows)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            c = PAL[ch]
            if c:
                px[x, y] = c + (255,)
    return img


def scale(img, n):
    return img.resize((img.width * n, img.height * n), Image.NEAREST)


# ---------------------------------------------------------------- cursors
ARROW = [
    "K...........",
    "KK..........",
    "KWK.........",
    "KWWK........",
    "KWWWK.......",
    "KWWWWK......",
    "KWWWWWK.....",
    "KWWWWWWK....",
    "KWWWWWWWK...",
    "KWWWWWWWWK..",
    "KWWWWWKKKKK.",
    "KWWKWWK.....",
    "KWK.KWWK....",
    "KK..KWWK....",
    "K....KWWK...",
    ".....KWWK...",
    "......KWWK..",
    "......KWWK..",
    ".......KK...",
]

HAND = [
    ".....KK.........",
    "....KWWK........",
    "....KWWK........",
    "....KWWK........",
    "....KWWK........",
    "....KWWKKK......",
    "....KWWKWWKKK...",
    "....KWWKWWKWWKK.",
    ".KK.KWWKWWKWWKWK",
    "KWWKKWWWWWWWWKWK",
    "KWWWKWWWWWWWWWWK",
    ".KWWKWWWWWWWWWWK",
    "..KWWWWWWWWWWWWK",
    "..KWWWWWWWWWWWWK",
    "...KWWWWWWWWWWWK",
    "...KWWWWWWWWWWK.",
    "....KWWWWWWWWWK.",
    "....KWWWWWWWWWK.",
    ".....KWWWWWWWK..",
    ".....KWWWWWWWK..",
    ".....KKKKKKKKK..",
]


# ---------------------------------------------------------------- controls
def bevel_button(w, h):
    """Raised Win95 button face, w x h."""
    img = Image.new("RGBA", (w, h), PAL["S"] + (255,))
    px = img.load()
    for y in range(h):
        for x in range(w):
            if x == w - 1 or y == h - 1:
                c = "K"
            elif x == 0 or y == 0:
                c = "L"
            elif x == w - 2 or y == h - 2:
                c = "G"
            elif x == 1 or y == 1:
                c = "W"
            else:
                continue
            px[x, y] = PAL[c] + (255,)
    return img


def arrow_button(direction, size=16):
    img = bevel_button(size, size)
    d = ImageDraw.Draw(img)
    cx, cy = 7, 7
    # 7-wide, 4-tall black triangle
    for i in range(4):
        half = i
        if direction == "up":
            y = cy - 2 + i
            d.line([(cx - half, y), (cx + half, y)], fill=PAL["K"])
        elif direction == "down":
            y = cy + 1 - i
            d.line([(cx - half, y), (cx + half, y)], fill=PAL["K"])
        elif direction == "left":
            x = cx - 2 + i
            d.line([(x, cy - half), (x, cy + half)], fill=PAL["K"])
        elif direction == "right":
            x = cx + 1 - i
            d.line([(x, cy - half), (x, cy + half)], fill=PAL["K"])
    return img


def sunken_box(w, h, fill="W"):
    img = Image.new("RGBA", (w, h), PAL[fill] + (255,))
    px = img.load()
    for y in range(h):
        for x in range(w):
            if x == w - 1 or y == h - 1:
                c = "W"
            elif x == 0 or y == 0:
                c = "G"
            elif x == w - 2 or y == h - 2:
                c = "L"
            elif x == 1 or y == 1:
                c = "K"
            else:
                continue
            px[x, y] = PAL[c] + (255,)
    return img


TICK = [
    "......K",
    ".....KK",
    "K...KKK",
    "KK.KKK.",
    "KKKKK..",
    ".KKK...",
    "..K....",
]


def checkbox(checked):
    img = sunken_box(13, 13)
    if checked:
        img.alpha_composite(from_rows(TICK), (3, 3))
    return img


def radio(checked):
    img = Image.new("RGBA", (12, 12), (0, 0, 0, 0))
    px = img.load()
    for y in range(12):
        for x in range(12):
            dx, dy = x - 5.5, y - 5.5
            d = math.hypot(dx, dy)
            topleft = (dx + dy) < 0
            if d <= 4.1:
                c = "W"
                if checked and d <= 1.6:
                    c = "K"
            elif d <= 5.1:
                c = "K" if topleft else "L"
            elif d <= 6.0:
                c = "G" if topleft else "W"
            else:
                continue
            px[x, y] = PAL[c] + (255,)
    return img


def dither():
    img = Image.new("RGBA", (2, 2), PAL["S"] + (255,))
    img.putpixel((0, 0), PAL["W"] + (255,))
    img.putpixel((1, 1), PAL["W"] + (255,))
    return img


# ---------------------------------------------------------------- toolbar icons (20x20)
def _canvas(n=20):
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def icon_back(flip=False):
    img, d = _canvas()
    pts = [(1, 10), (9, 2), (9, 6), (18, 6), (18, 14), (9, 14), (9, 18)]
    d.polygon(pts, fill=PAL["l"], outline=PAL["K"])
    d.line([(9, 4), (3, 10)], fill=(140, 255, 140))  # highlight
    d.line([(10, 7), (17, 7)], fill=(140, 255, 140))
    d.line([(10, 13), (17, 13)], fill=PAL["g"])
    return img.transpose(Image.FLIP_LEFT_RIGHT) if flip else img


def icon_stop():
    img, d = _canvas()
    r, c = 8.5, 9.5
    pts = [(c + r * math.cos(math.radians(22.5 + 45 * i)), c + r * math.sin(math.radians(22.5 + 45 * i))) for i in range(8)]
    d.polygon(pts, fill=PAL["R"], outline=PAL["r"])
    for o in (0, 1):
        d.line([(6 + o, 6), (13 + o, 13)], fill=PAL["W"])
        d.line([(13 + o, 6), (6 + o, 13)], fill=PAL["W"])
    return img


def icon_refresh():
    img, d = _canvas()
    # page
    d.rectangle([4, 2, 15, 18], fill=PAL["W"], outline=PAL["K"])
    # two curved arrows
    d.arc([5, 5, 14, 15], 200, 340, fill=PAL["g"], width=2)
    d.arc([5, 5, 14, 15], 20, 160, fill=PAL["g"], width=2)
    d.polygon([(13, 5), (15, 9), (11, 9)], fill=PAL["g"])
    d.polygon([(6, 15), (4, 11), (8, 11)], fill=PAL["g"])
    return img


def icon_home():
    img, d = _canvas()
    d.rectangle([4, 9, 15, 18], fill=PAL["Y"], outline=PAL["K"])
    d.polygon([(1, 10), (10, 2), (18, 10)], fill=PAL["R"], outline=PAL["K"])
    d.rectangle([13, 3, 15, 7], fill=PAL["r"], outline=PAL["K"])  # chimney
    d.rectangle([8, 12, 11, 18], fill=PAL["o"], outline=PAL["K"])  # door
    d.rectangle([5, 11, 6, 13], fill=PAL["b"])  # window
    return img


def icon_search():
    img, d = _canvas()
    d.ellipse([2, 2, 12, 12], fill=PAL["C"], outline=PAL["K"], width=2)
    d.point([(5, 5), (6, 5), (5, 6)], fill=PAL["W"])
    d.line([(11, 11), (17, 17)], fill=PAL["K"], width=3)
    d.line([(12, 11), (17, 16)], fill=PAL["o"], width=1)
    return img


def icon_star():
    img, d = _canvas()
    c, R, r = (9.5, 10.5), 9, 3.8
    pts = []
    for i in range(10):
        ang = math.radians(-90 + 36 * i)
        rad = R if i % 2 == 0 else r
        pts.append((c[0] + rad * math.cos(ang), c[1] + rad * math.sin(ang)))
    d.polygon(pts, fill=PAL["Y"], outline=PAL["K"])
    return img


def icon_history():
    img, d = _canvas()
    d.ellipse([1, 1, 18, 18], fill=PAL["W"], outline=PAL["K"], width=2)
    for i in range(12):
        a = math.radians(30 * i)
        d.point((9.5 + 6.5 * math.cos(a), 9.5 + 6.5 * math.sin(a)), fill=PAL["G"])
    d.line([(9, 9), (9, 4)], fill=PAL["K"], width=2)
    d.line([(9, 10), (13, 12)], fill=PAL["R"], width=1)
    return img


def icon_print():
    img, d = _canvas()
    d.rectangle([5, 1, 14, 8], fill=PAL["W"], outline=PAL["K"])  # paper in
    d.rectangle([1, 7, 18, 15], fill=PAL["S"], outline=PAL["K"])  # body
    d.line([(2, 8), (17, 8)], fill=PAL["W"])
    d.point((15, 10), fill=PAL["l"])
    d.rectangle([4, 13, 15, 18], fill=PAL["W"], outline=PAL["K"])  # paper out
    d.line([(6, 15), (13, 15)], fill=PAL["G"])
    return img


def icon_page(n=16):
    rows = [
        "..KKKKKKKK......",
        "..KWWWWWWKK.....",
        "..KWWWWWWKWK....",
        "..KWGGGGWKKKK...",
        "..KWWWWWWWWWK...",
        "..KWGGGGGGGWK...",
        "..KWWWWWWWWWK...",
        "..KWGGGGGGGWK...",
        "..KWWWWWWWWWK...",
        "..KWGGGGGWWWK...",
        "..KWWWWWWWWWK...",
        "..KWGGGGGGGWK...",
        "..KWWWWWWWWWK...",
        "..KWWWWWWWWWK...",
        "..KKKKKKKKKKK...",
        "................",
    ]
    return from_rows(rows)


def globe(n=16):
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    px = img.load()
    c = (n - 1) / 2
    R = n / 2 - 0.5
    # three made-up continents
    def land(x, y):
        u, v = x / n, y / n
        return ((u - 0.35) ** 2 * 3 + (v - 0.4) ** 2 * 1.5 < 0.06
                or (u - 0.72) ** 2 * 2 + (v - 0.68) ** 2 * 4 < 0.05
                or (u - 0.6) ** 2 * 8 + (v - 0.18) ** 2 * 10 < 0.03)

    hx, hy = c - R * 0.4, c - R * 0.4
    for y in range(n):
        for x in range(n):
            d = math.hypot(x - c, y - c)
            if d > R:
                continue
            if d > R - 1:
                col = PAL["N"]
            elif land(x, y):
                col = PAL["l"]
            elif math.hypot(x - hx, y - hy) < R * 0.55:
                col = PAL["b"]
            else:
                col = PAL["B"]
            px[x, y] = col + (255,)
    return img


def app_icon():
    """16x16 extension icon: a little Win95 window with a globe."""
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 15, 15], fill=PAL["S"])
    d.line([(0, 0), (15, 0)], fill=PAL["W"])
    d.line([(0, 0), (0, 15)], fill=PAL["W"])
    d.line([(15, 0), (15, 15)], fill=PAL["K"])
    d.line([(0, 15), (15, 15)], fill=PAL["K"])
    d.rectangle([1, 1, 14, 3], fill=PAL["N"])
    d.point([(12, 2), (13, 2)], fill=PAL["W"])
    d.rectangle([2, 5, 13, 13], fill=PAL["W"])
    d.line([(2, 5), (13, 5)], fill=PAL["G"])
    d.line([(2, 5), (2, 13)], fill=PAL["G"])
    g = globe(8)
    img.alpha_composite(g, (4, 5))
    return img


CONTINENTS = [  # (lon, lat, half-width, half-height) in radians, made up
    (0.6, -0.55, 0.55, 0.35), (1.05, 0.35, 0.35, 0.55), (2.7, -0.25, 0.65, 0.4),
    (3.7, 0.5, 0.45, 0.25), (4.7, -0.45, 0.5, 0.3), (5.55, 0.2, 0.3, 0.45),
]


def spinning_globe(n, phase):
    """Orthographic globe rotated by `phase` radians — frames make a spin."""
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    px = img.load()
    c, R = (n - 1) / 2, n / 2 - 0.5
    for y in range(n):
        for x in range(n):
            nx, ny = (x - c) / R, (y - c) / R
            d2 = nx * nx + ny * ny
            if d2 > 1:
                continue
            if math.sqrt(d2) > 1 - 1.2 / R:
                px[x, y] = PAL["N"] + (255,)
                continue
            nz = math.sqrt(1 - d2)
            lon = (math.atan2(nx, nz) + phase) % (2 * math.pi)
            lat = math.asin(max(-1, min(1, ny)))
            land = False
            for clon, clat, w, h in CONTINENTS:
                dl = (lon - clon + math.pi) % (2 * math.pi) - math.pi
                if (dl / w) ** 2 + ((lat - clat) / h) ** 2 < 1:
                    land = True
                    break
            lit = (-0.55 * nx - 0.55 * ny + 0.63 * nz) > 0.78
            if land:
                col = PAL["l"] if lit or (nx + ny) < 0.6 else PAL["g"]
            else:
                col = PAL["b"] if lit else PAL["B"]
            px[x, y] = col + (255,)
    return img


def globe_strip(n=28, frames=16):
    strip = Image.new("RGBA", (n * frames, n), (0, 0, 0, 0))
    for i in range(frames):
        strip.alpha_composite(spinning_globe(n, 2 * math.pi * i / frames), (i * n, 0))
    return strip


def throbber_globe():
    return spinning_globe(28, 0.0)
