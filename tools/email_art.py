"""Original banner art for the holiday email editions (1200 x 500 PNG).
Everything is drawn here with cairo: no stock art, no third-party imagery."""
import cairo, math, random, sys, os

W, H = 1200, 500
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/site/assets/email'
SERIF, SANS = 'Fraunces', 'Inter'


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def new():
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    c = cairo.Context(s)
    c.set_antialias(cairo.ANTIALIAS_BEST)
    return s, c


def bg(c, top, bottom):
    g = cairo.LinearGradient(0, 0, 0, H)
    g.add_color_stop_rgba(0, *hexrgb(top)); g.add_color_stop_rgba(1, *hexrgb(bottom))
    c.set_source(g); c.paint()


def glow(c, x, y, r, col, a):
    g = cairo.RadialGradient(x, y, 0, x, y, r)
    g.add_color_stop_rgba(0, *hexrgb(col, a)); g.add_color_stop_rgba(1, *hexrgb(col, 0))
    c.set_source(g); c.arc(x, y, r, 0, 2 * math.pi); c.fill()


def text(c, s, size, col, y, face=SERIF, slant=cairo.FONT_SLANT_NORMAL, weight=cairo.FONT_WEIGHT_NORMAL, spacing=0, x=None):
    c.select_font_face(face, slant, weight)
    c.set_font_size(size)
    if spacing:
        widths = [c.text_extents(ch).x_advance for ch in s]
        total = sum(widths) + spacing * (len(s) - 1)
        cx = (W - total) / 2 if x is None else x
        c.set_source_rgba(*hexrgb(col))
        for ch, w in zip(s, widths):
            c.move_to(cx, y); c.show_text(ch); cx += w + spacing
        return
    e = c.text_extents(s)
    c.move_to((W - e.x_advance) / 2 if x is None else x, y)
    c.set_source_rgba(*hexrgb(col)); c.show_text(s)


def star(c, x, y, r, points=5, inner=0.45, rot=-math.pi / 2):
    for i in range(points * 2):
        rr = r if i % 2 == 0 else r * inner
        a = rot + i * math.pi / points
        (c.move_to if i == 0 else c.line_to)(x + rr * math.cos(a), y + rr * math.sin(a))
    c.close_path()


def heart(c, x, y, s):
    c.move_to(x, y + s * 0.35)
    c.curve_to(x - s * 0.05, y - s * 0.05, x - s * 0.55, y - s * 0.05, x - s * 0.5, y + s * 0.3 - s * 0.55)
    c.new_path()
    # parametric heart for a clean shape
    for i in range(0, 361, 4):
        t = math.radians(i)
        hx = 16 * math.sin(t) ** 3
        hy = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        (c.move_to if i == 0 else c.line_to)(x + hx * s / 32, y + hy * s / 32)
    c.close_path()


def leaf(c, x, y, length, width, rot):
    c.save(); c.translate(x, y); c.rotate(rot)
    c.move_to(0, 0)
    c.curve_to(length * 0.3, -width, length * 0.7, -width, length, 0)
    c.curve_to(length * 0.7, width, length * 0.3, width, 0, 0)
    c.restore()


def maple(c, x, y, r, rot):
    c.save(); c.translate(x, y); c.rotate(rot)
    pts = []
    lobes = [(-90, 1.0), (-55, 0.55), (-35, 0.85), (-5, 0.5), (20, 0.62), (60, 0.25), (90, 0.12)]
    full = lobes + [(180 - a, rr) for a, rr in reversed(lobes[:-1])]
    for a, rr in full:
        pts.append((r * rr * math.cos(math.radians(a)), r * rr * math.sin(math.radians(a))))
    for i, (px, py) in enumerate(pts):
        (c.move_to if i == 0 else c.line_to)(px, py)
    c.close_path(); c.restore()


def burst(c, x, y, r, col, rays=24, a=0.9, width=2.2):
    for i in range(rays):
        ang = i * 2 * math.pi / rays
        r0 = r * 0.25
        c.set_source_rgba(*hexrgb(col, a * (0.6 + 0.4 * ((i * 7) % 5) / 4)))
        c.set_line_width(width); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.move_to(x + r0 * math.cos(ang), y + r0 * math.sin(ang))
        c.line_to(x + r * math.cos(ang), y + r * math.sin(ang)); c.stroke()
        c.arc(x + (r + 8) * math.cos(ang), y + (r + 8) * math.sin(ang), width * 0.9, 0, 2 * math.pi); c.fill()


def save(s, name):
    s.write_to_png(os.path.join(OUT, name)); print('wrote', name)


def holiday_season():
    random.seed(11); s, c = new()
    bg(c, '#24573F', '#163A2A'); glow(c, 600, 210, 520, '#3E7A5C', 0.45)
    for _ in range(140):
        x, y, r = random.uniform(0, W), random.uniform(0, H * 0.82), random.choice([1.2, 1.6, 2.2, 2.8])
        c.set_source_rgba(*hexrgb('#F4EBD6', random.uniform(0.25, 0.7))); c.arc(x, y, r, 0, 2 * math.pi); c.fill()
    for x, y, r in [(150, 90, 16), (1030, 120, 20), (320, 60, 9), (880, 60, 11), (1110, 300, 9), (90, 300, 10)]:
        c.set_source_rgba(*hexrgb('#E8C27A', 0.95)); star(c, x, y, r); c.fill()
    # tree line
    random.seed(4)
    for row, (col, base, hmin, hmax) in enumerate([('#13301F', 500, 110, 190), ('#0E2517', 515, 80, 140)]):
        x = -30
        while x < W + 40:
            h = random.uniform(hmin, hmax); w = h * 0.55
            c.set_source_rgba(*hexrgb(col))
            for k in range(3):
                t = base - h + k * h * 0.28
                c.move_to(x, t); c.line_to(x - w * (0.45 + k * 0.15), t + h * 0.42); c.line_to(x + w * (0.45 + k * 0.15), t + h * 0.42); c.close_path(); c.fill()
            x += random.uniform(55, 95)
    text(c, 'Happy holidays', 92, '#F7F0DE', 238, slant=cairo.FONT_SLANT_ITALIC)
    text(c, 'FROM ALL OF US AT DIAMONDBACK CODING', 17, '#E8C27A', 290, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=4)
    save(s, 'holiday-season.png')


def new_year():
    random.seed(21); s, c = new()
    bg(c, '#1C1A15', '#0F0E0B'); glow(c, 600, 250, 560, '#3A3122', 0.5)
    burst(c, 190, 130, 90, '#E8C27A', rays=28); burst(c, 1040, 110, 100, '#F4EBD6', rays=32, a=0.75)
    burst(c, 930, 360, 60, '#E8C27A', rays=20, a=0.7, width=1.8); burst(c, 300, 390, 50, '#F4EBD6', rays=18, a=0.5, width=1.6)
    for _ in range(170):
        x, y = random.uniform(0, W), random.uniform(0, H)
        c.save(); c.translate(x, y); c.rotate(random.uniform(0, math.pi))
        c.set_source_rgba(*hexrgb(random.choice(['#E8C27A', '#C9A35E', '#F4EBD6']), random.uniform(0.35, 0.85)))
        c.rectangle(-4, -1.6, 8, 3.2); c.fill(); c.restore()
    text(c, 'Here\u2019s to the new year', 82, '#F7F0DE', 262, slant=cairo.FONT_SLANT_ITALIC)
    text(c, 'A FRESH START FOR YOUR BUSINESS', 17, '#E8C27A', 312, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=4)
    save(s, 'new-year.png')


def valentines():
    random.seed(31); s, c = new()
    bg(c, '#F8E8E8', '#F1D6D8'); glow(c, 600, 250, 480, '#FFFFFF', 0.55)
    for _ in range(46):
        x, y, sz = random.uniform(-40, W + 40), random.uniform(-40, H + 40), random.uniform(26, 120)
        if 300 - sz * 0.6 < x < 900 + sz * 0.6 and 150 - sz * 0.6 < y < 340 + sz * 0.6: continue
        c.set_source_rgba(*hexrgb(random.choice(['#C94B5E', '#E07A88', '#9E2B3B', '#F0A9B2']), random.uniform(0.18, 0.55)))
        c.save(); c.translate(x, y); c.rotate(random.uniform(-0.4, 0.4)); heart(c, 0, 0, sz); c.fill(); c.restore()
    text(c, 'Happy Valentine\u2019s Day', 80, '#7E1F2E', 258, slant=cairo.FONT_SLANT_ITALIC)
    text(c, 'A LITTLE LOVE FOR YOUR BUSINESS', 17, '#9E2B3B', 306, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=4)
    save(s, 'valentines.png')


def spring():
    random.seed(41); s, c = new()
    bg(c, '#F2F6EC', '#E3ECDA')
    for _ in range(70):
        x, y = random.choice([random.uniform(-20, 330), random.uniform(870, W + 20)]), random.uniform(-20, H + 20)
        c.set_source_rgba(*hexrgb(random.choice(['#5E8C4E', '#3E6B3A', '#88AE6E', '#A9C68D']), random.uniform(0.45, 0.9)))
        leaf(c, x, y, random.uniform(40, 95), random.uniform(11, 22), random.uniform(0, 2 * math.pi)); c.fill()
    for _ in range(16):
        x, y = random.choice([random.uniform(20, 300), random.uniform(900, W - 20)]), random.uniform(30, H - 30)
        col = random.choice(['#F4F0E4', '#F2C9C1', '#F3DC9A'])
        for k in range(5):
            a = k * 2 * math.pi / 5
            c.set_source_rgba(*hexrgb(col, 0.95)); c.arc(x + 9 * math.cos(a), y + 9 * math.sin(a), 7.5, 0, 2 * math.pi); c.fill()
        c.set_source_rgba(*hexrgb('#D9A441')); c.arc(x, y, 4.5, 0, 2 * math.pi); c.fill()
    text(c, 'Spring is here', 92, '#2F5530', 250, slant=cairo.FONT_SLANT_ITALIC)
    text(c, 'A FRESH SEASON FOR YOUR WEBSITE', 17, '#3E6B3A', 298, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=4)
    save(s, 'spring.png')


def independence_day():
    random.seed(51); s, c = new()
    bg(c, '#22406F', '#16294A')
    # soft stripes along the bottom
    for i in range(7):
        c.set_source_rgba(*hexrgb('#B23A48' if i % 2 == 0 else '#F4EBD6', 0.22))
        c.rectangle(0, 400 + i * 14, W, 14); c.fill()
    for _ in range(90):
        x, y, r = random.uniform(0, W), random.uniform(0, 390), random.uniform(3, 9)
        if 260 < x < 940 and 160 < y < 330: continue
        c.set_source_rgba(*hexrgb('#F4EBD6', random.uniform(0.35, 0.9))); star(c, x, y, r); c.fill()
    burst(c, 120, 100, 70, '#E6A0A8', rays=22, a=0.8); burst(c, 1090, 110, 80, '#F4EBD6', rays=26, a=0.8)
    text(c, 'Happy Fourth of July', 84, '#F7F0DE', 256, slant=cairo.FONT_SLANT_ITALIC)
    text(c, 'BUILT IN TEXAS, PROUDLY', 17, '#E6A0A8', 304, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=4)
    save(s, 'independence-day.png')


def thanksgiving():
    random.seed(61); s, c = new()
    bg(c, '#F6ECDF', '#EEDCC6')
    for _ in range(55):
        x, y = random.uniform(-30, W + 30), random.uniform(-30, H + 30)
        if 250 < x < 950 and 130 < y < 360: continue
        c.set_source_rgba(*hexrgb(random.choice(['#B5621E', '#8A4B14', '#D4932F', '#9C3D22', '#C77D3A']), random.uniform(0.55, 0.92)))
        maple(c, x, y, random.uniform(24, 58), random.uniform(0, 2 * math.pi)); c.fill()
    text(c, 'With gratitude', 92, '#5E3310', 250, slant=cairo.FONT_SLANT_ITALIC)
    text(c, 'THANK YOU FOR A GREAT YEAR', 17, '#8A4B14', 298, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=4)
    save(s, 'thanksgiving.png')


def black_friday():
    s, c = new()
    bg(c, '#14130F', '#0B0A08')
    c.set_line_width(1.2)
    for i in range(-H, W, 22):
        c.set_source_rgba(*hexrgb('#C9A35E', 0.12 if (i // 22) % 4 else 0.28))
        c.move_to(i, H); c.line_to(i + H, 0); c.stroke()
    glow(c, 600, 250, 420, '#000000', 0.85)
    c.set_source_rgba(*hexrgb('#C9A35E', 0.9)); c.set_line_width(1.5)
    c.rectangle(250, 120, 700, 260); c.stroke()
    text(c, 'Black Friday', 104, '#E8C27A', 262)
    text(c, 'OUR BEST OFFER OF THE YEAR', 17, '#F4EBD6', 312, face=SANS, weight=cairo.FONT_WEIGHT_BOLD, spacing=5)
    save(s, 'black-friday.png')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in (holiday_season, new_year, valentines, spring, independence_day, thanksgiving, black_friday):
        f()
