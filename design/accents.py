import sys, colorsys
from PIL import Image
for name in sys.argv[1:]:
    im = Image.open(name).convert("RGB"); im.thumbnail((240, 240))
    q = im.quantize(colors=32, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette(); res=[]
    for c,i in q.getcolors():
        r,g,b = pal[i*3:i*3+3]; h,l,s = colorsys.rgb_to_hls(r/255,g/255,b/255)
        res.append((s*min(1,c/80), "#%02x%02x%02x"%(r,g,b), round(h*360), round(s,2), round(l,2), c))
    res.sort(reverse=True); print(name, [x[1:] for x in res[:7]])
