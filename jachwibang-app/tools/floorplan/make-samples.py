# 시험용 도면 그림 만들기 (정답을 아는 그림). 실행: python tools/floorplan/make-samples.py
import json, os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'samples')
FONT = 'C:/Windows/Fonts/malgun.ttf'
f = lambda s: ImageFont.truetype(FONT, s)
S = 0.09  # px per mm

def plan(name, w, d, cut=None, door='bottom', window='top', labels=True, bath=None, title='원룸'):
    """w, d in mm. cut = (corner, cw, cd) removes a corner rectangle. bath = (bw, bd) in the top-left."""
    ox, oy = 120, 120
    img = Image.new('RGB', (int(w * S) + 260, int(d * S) + 280), 'white')
    g = ImageDraw.Draw(img)
    X = lambda mm: ox + mm * S
    Y = lambda mm: oy + mm * S
    pts = [(0, 0), (w, 0), (w, d), (0, d)]
    if cut:
        c, cw, cd = cut
        if c == 'ne': pts = [(0, 0), (w - cw, 0), (w - cw, cd), (w, cd), (w, d), (0, d)]
        if c == 'sw': pts = [(0, 0), (w, 0), (w, d), (cw, d), (cw, d - cd), (0, d - cd)]
    g.polygon([(X(a), Y(b)) for a, b in pts], fill='#F4F1EA', outline='black')
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        g.line([(X(a[0]), Y(a[1])), (X(b[0]), Y(b[1]))], fill='black', width=9)
    if bath:
        bw, bd = bath
        g.line([(X(bw), Y(0)), (X(bw), Y(bd))], fill='black', width=5)
        g.line([(X(0), Y(bd)), (X(bw), Y(bd))], fill='black', width=5)
        g.text((X(bw / 2), Y(bd / 2)), '욕실', font=f(22), fill='black', anchor='mm')
    # door (gap + swing) and window (double line)
    if door == 'bottom':
        dx = w * 0.15
        g.line([(X(dx), Y(d)), (X(dx + 900), Y(d))], fill='white', width=11)
        g.arc([X(dx), Y(d - 900), X(dx + 1800), Y(d + 900)], 180, 270, fill='black', width=2)
        g.text((X(dx + 450), Y(d) + 18), '현관', font=f(18), fill='black', anchor='mt')
    if window == 'top':
        wx = (w - (cut[1] if cut and cut[0] == 'ne' else 0)) / 2 - 900
        g.rectangle([X(wx), Y(0) - 6, X(wx + 1800), Y(0) + 6], fill='white', outline='black', width=2)
        g.line([(X(wx), Y(0)), (X(wx + 1800), Y(0))], fill='black', width=1)
    g.text((X(w / 2), Y(d * 0.62)), title, font=f(28), fill='black', anchor='mm')
    if labels:
        # overall dimension lines (mm, comma style like Korean plans)
        g.line([(X(0), oy - 60), (X(w), oy - 60)], fill='#444', width=2)
        for x in (0, w): g.line([(X(x), oy - 70), (X(x), oy - 50)], fill='#444', width=2)
        g.text((X(w / 2), oy - 66), f'{w:,}', font=f(22), fill='black', anchor='mb')
        g.line([(ox - 60, Y(0)), (ox - 60, Y(d))], fill='#444', width=2)
        for y in (0, d): g.line([(ox - 70, Y(y)), (ox - 50, Y(y))], fill='#444', width=2)
        txt = Image.new('RGBA', (160, 40), (0, 0, 0, 0)); ImageDraw.Draw(txt).text((80, 20), f'{d:,}', font=f(22), fill='black', anchor='mm')
        img.paste(txt.rotate(90, expand=True), (ox - 104, int(Y(d / 2)) - 80), txt.rotate(90, expand=True))
        if cut:
            c, cw, cd = cut
            g.text((X(w - cw / 2), Y(cd / 2)), f'{cw:,} × {cd:,}\n(없는 부분)', font=f(16), fill='#888', anchor='mm', align='center')
    img.save(os.path.join(OUT, name + '.png'))

os.makedirs(OUT, exist_ok=True)
plan('01-rect-3600x6000', 3600, 6000, bath=(1500, 1800))
plan('02-rect-3200x4800', 3200, 4800, bath=(1400, 1600), title='방')
plan('03-L-4000x5500-ne1200x1500', 4000, 5500, cut=('ne', 1200, 1500))
plan('04-nolabels', 3000, 4500, labels=False)

expected = {
  '01-rect-3600x6000': {'width_cm': 360, 'depth_cm': 600, 'door_wall': 'bottom', 'cut': None},
  '02-rect-3200x4800': {'width_cm': 320, 'depth_cm': 480, 'door_wall': 'bottom', 'cut': None},
  '03-L-4000x5500-ne1200x1500': {'width_cm': 400, 'depth_cm': 550, 'door_wall': 'bottom', 'cut': {'corner': 'ne', 'width_cm': 120, 'depth_cm': 150}},
  '04-nolabels': {'width_cm': None, 'depth_cm': None, 'door_wall': 'bottom', 'cut': None},
}
json.dump(expected, open(os.path.join(OUT, 'expected.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('ok')
