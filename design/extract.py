import sys, json
from PIL import Image
out = {}
for name in sys.argv[1:]:
    im = Image.open(name).convert("RGB"); im.thumbnail((200, 200))
    q = im.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()[:24]; counts = sorted(q.getcolors(), reverse=True)
    out[name] = [("#%02x%02x%02x" % tuple(pal[i*3:i*3+3]), c) for c, i in counts]
print(json.dumps(out, indent=1))
