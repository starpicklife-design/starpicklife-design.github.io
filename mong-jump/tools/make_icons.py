# -*- coding: utf-8 -*-
"""와글몽 통통 점프 아이콘 생성 — 하늘색 구름/마시멜로 와글몽 (오리지널 캐릭터)
   실행: python3 tools/make_icons.py  (repo/mong-jump 기준)
"""
import math
from PIL import Image, ImageDraw, ImageFilter

OUT = "."

def lerp(a, b, t):
    return a + (b - a) * t

def mix(c1, c2, t):
    return tuple(int(round(lerp(c1[i], c2[i], t))) for i in range(3))

def vgrad(size, top, bot):
    im = Image.new("RGB", (size, size), top)
    d = ImageDraw.Draw(im)
    for y in range(size):
        d.line([(0, y), (size, y)], fill=mix(top, bot, y / (size - 1)))
    return im

def star(draw, cx, cy, r, fill, outline=None, width=1, points=5):
    pts = []
    for i in range(points * 2):
        ang = -math.pi / 2 + i * math.pi / points
        rr = r if i % 2 == 0 else r * 0.44
        pts.append((cx + math.cos(ang) * rr, cy + math.sin(ang) * rr))
    draw.polygon(pts, fill=fill)
    if outline:
        draw.line(pts + [pts[0]], fill=outline, width=width, joint="curve")

def character(S, cx, cy, w):
    """구름/마시멜로 와글몽 — 둥근 몸통 + 구름 봉우리 + 별핀 + 볼터치 + 미소"""
    h = w * 0.92
    half_w, half_h = w / 2, h / 2
    mask = Image.new("L", (S, S), 0)
    md = ImageDraw.Draw(mask)
    r = w * 0.34
    md.rounded_rectangle([cx - half_w, cy - half_h * 0.86, cx + half_w, cy + half_h],
                         radius=r, fill=255)
    # 구름 봉우리 3개
    md.ellipse([cx - w * 0.44, cy - h * 0.72, cx - w * 0.02, cy - h * 0.20], fill=255)
    md.ellipse([cx - w * 0.18, cy - h * 0.86, cx + w * 0.24, cy - h * 0.30], fill=255)
    md.ellipse([cx + w * 0.06, cy - h * 0.66, cx + w * 0.46, cy - h * 0.18], fill=255)
    # 작은 구름 꼬리 (왼쪽 아래) — 편지·말풍선 형태가 아닌 구름다운 실루엣
    md.ellipse([cx - w * 0.56, cy + h * 0.10, cx - w * 0.30, cy + h * 0.36], fill=255)

    body = vgrad(S, (205, 242, 255), (44, 160, 226))
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    # 흰 테두리(하늘 배경과 분리)
    rim = mask.filter(ImageFilter.MaxFilter(max(3, (S // 110) * 2 + 1)))
    im.paste(Image.new("RGBA", (S, S), (255, 255, 255, 235)), (0, 0), rim)
    im.paste(body, (0, 0), mask)

    # 아래쪽 음영
    shade = Image.new("L", (S, S), 0)
    sd = ImageDraw.Draw(shade)
    sd.ellipse([cx - half_w, cy + h * 0.30, cx + half_w, cy + h * 1.25], fill=70)
    shade = shade.filter(ImageFilter.GaussianBlur(S // 90))
    shade = Image.composite(shade, Image.new("L", (S, S), 0), mask)
    dark = Image.new("RGBA", (S, S), (18, 104, 160, 255))
    im.paste(dark, (0, 0), shade)

    d = ImageDraw.Draw(im)
    # 볼터치
    for sx in (-1, 1):
        ex = cx + sx * w * 0.27
        ey = cy + h * 0.13
        d.ellipse([ex - w * 0.075, ey - h * 0.055, ex + w * 0.075, ey + h * 0.055],
                  fill=(255, 146, 178, 150))
    # 눈
    for sx in (-1, 1):
        ex = cx + sx * w * 0.135
        ey = cy - h * 0.04
        d.ellipse([ex - w * 0.062, ey - h * 0.078, ex + w * 0.062, ey + h * 0.078],
                  fill=(19, 42, 66, 255))
        d.ellipse([ex - w * 0.034, ey - h * 0.056, ex + w * 0.008, ey - h * 0.010],
                  fill=(255, 255, 255, 255))
        d.ellipse([ex + w * 0.012, ey + h * 0.018, ex + w * 0.044, ey + h * 0.048],
                  fill=(255, 255, 255, 210))
    # 미소
    d.arc([cx - w * 0.085, cy + h * 0.03, cx + w * 0.085, cy + h * 0.19],
          start=15, end=165, fill=(19, 42, 66, 255), width=max(2, int(S * 0.012)))
    # 별핀
    star(d, cx + w * 0.315, cy - h * 0.215, w * 0.115, (255, 205, 60, 255), (255, 255, 255, 235), max(2, int(S * 0.008)))
    return im

def make(size, maskable=False, name=""):
    S = size * 4
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sky = vgrad(S, (176, 231, 255), (74, 186, 246)).convert("RGBA")
    if maskable:
        base.alpha_composite(sky)
    else:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.23), fill=255)
        base.alpha_composite(Image.composite(sky, Image.new("RGBA", (S, S), (0, 0, 0, 0)), mask))

    # 배경 구름 · 별
    bg = ImageDraw.Draw(base)
    for (fx, fy, fr, a) in [(0.10, 0.20, 0.16, 70), (0.90, 0.80, 0.20, 55), (0.18, 0.86, 0.12, 60)]:
        bg.ellipse([S * fx - S * fr, S * fy - S * fr * 0.62,
                    S * fx + S * fr, S * fy + S * fr * 0.62], fill=(255, 255, 255, a))
    for (fx, fy, fr) in [(0.15, 0.12, 0.030), (0.86, 0.16, 0.024), (0.80, 0.90, 0.028), (0.24, 0.72, 0.020)]:
        star(bg, S * fx, S * fy, S * fr, (255, 246, 190, 235))

    # 와글몽 (마스커블은 안전영역 안쪽)
    cw = S * (0.52 if maskable else 0.60)
    ch = character(S, S / 2, S * (0.54 if maskable else 0.55), cw)
    base.alpha_composite(ch)

    out = base.resize((size, size), Image.LANCZOS)
    out.save(name)
    print("saved", name)

make(512, False, OUT + "/icon-512.png")
make(192, False, OUT + "/icon-192.png")
make(512, True, OUT + "/icon-maskable-512.png")
make(180, False, OUT + "/apple-touch-icon.png")
