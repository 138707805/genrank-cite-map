# og.png(1200×630) 생성: Pillow + Noto Serif KR(@fontsource/noto-serif-kr, SIL OFL).
# 사용: pip install fonttools pillow; npm pack @fontsource/noto-serif-kr@5 후 압축 해제
#   python3 scripts/make-og.py <fonttools 경로 또는 .> <package/files 경로> public/og.png
import sys, glob
sys.path.insert(0, sys.argv[1])
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
FILES = sys.argv[2]; OUT = sys.argv[3]
def subsets(weight):
    res=[]
    for f in sorted(glob.glob(f"{FILES}/noto-serif-kr-*-{weight}-normal.woff")):
        cmap=TTFont(f).getBestCmap(); res.append((f,set(cmap)))
    return res
cache={}
def font_for(ch, weight, size):
    for f,cps in SUB[weight]:
        if ord(ch) in cps:
            k=(f,size)
            if k not in cache: cache[k]=ImageFont.truetype(f,size)
            return cache[k]
    raise SystemExit(f"glyph missing: {ch!r}")
SUB={w:subsets(w) for w in (400,700)}
def text(d, xy, s, weight, size, fill):
    x,y=xy
    for ch in s:
        if ch==' ':
            x+=size*0.3; continue
        f=font_for(ch,weight,size)
        d.text((x,y),ch,font=f,fill=fill)
        x+=f.getlength(ch)
    return x
W,H=1200,630
im=Image.new('RGB',(W,H),'#f6f1e6'); d=ImageDraw.Draw(im)
INK='#1f1b17'; MUTED='#5f564a'; ACC='#8a3519'
d.rectangle([64,64,W-64,66],fill=INK)
text(d,(64,96),'Cite-Map',700,96,INK)
text(d,(64,240),'AI 추천 격차를',700,64,INK)
text(d,(64,326),'이번 주 할 일 체크리스트로',700,64,ACC)
d.rectangle([64,450,W-64,451],fill=INK)
text(d,(64,478),'업종별 AI 추천 순위 · 경쟁 브랜드만 인용된 출처 · 사이트 AI 크롤러 점검',400,30,MUTED)
text(d,(64,536),'데이터 출처: GenRank.com',400,30,INK)
im.save(OUT, optimize=True)
print(im.size)
