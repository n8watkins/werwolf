# python3 tests/city_plan.py [x0 y0 x1 y1] [px] : draws shots/map.json as a plan, shade is height
import json, math, sys
from PIL import Image, ImageDraw
d = json.load(open(__file__.replace('tests/city_plan.py', 'shots/map.json'))); a = [float(v) for v in sys.argv[1:]]; box = a[:4] if len(a) >= 4 else [5600, 300, 16000, 11800]; W = int(a[4]) if len(a) > 4 else 1300
k = W / (box[2] - box[0]); H = int((box[3] - box[1]) * k); im = Image.new('RGB', (W, H), (92, 86, 72)); g = ImageDraw.Draw(im); P = lambda x, y: ((x - box[0]) * k, (y - box[1]) * k)
for q, r, w in d['edges']:
    g.line([P(q['x'], q['y']), P(r['x'], r['y'])], fill=(176, 160, 128) if w > 130 else (150, 138, 112), width=max(1, int(w * k)))
for x, y, c in d['trees']:
    X, Y = P(x, y); r = c * k; g.ellipse([X - r, Y - r, X + r, Y + r], fill=(70, 92, 56))
COL = {'house': (0, 0, 0), 'hay': (220, 190, 90), 'awning': (180, 70, 60), 'beam': (250, 120, 40), 'plank': (250, 120, 40), 'line': (240, 240, 240), 'shed': (120, 80, 50), 'fence': (110, 80, 50), 'garden': (90, 130, 60)}
for p in sorted(d['parts'], key=lambda p: p[6]):
    kind, x, y, hw, hd, an, pk, rnd, base = p
    if kind == 'tree': continue
    v = max(0, min(1, pk / 600)); c = (int(90 + 165 * v), int(60 + 120 * v), int(60 + 40 * (1 - v))) if kind not in COL or kind == 'house' else COL[kind]
    if rnd: X, Y = P(x, y); r = hw * k; g.ellipse([X - r, Y - r, X + r, Y + r], fill=c, outline=(30, 25, 20)); continue
    cs, sn = math.cos(an), math.sin(an); g.polygon([P(x + u * hw * cs - w * hd * sn, y + u * hw * sn + w * hd * cs) for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1))], fill=c, outline=(30, 25, 20))
im.save(__file__.replace('tests/city_plan.py', 'shots/plan.png')); print(W, H)
