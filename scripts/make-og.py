# og.png(1200×630) 생성: Pillow + Noto Serif CJK KR(명조 제목) + Noto Sans KR(본문).
# 사용: python3 scripts/make-og.py public/og.png [serif.ttf] [sans.ttf]
#   기본 글꼴 경로: /usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf · /workspace/work/fonts/NotoSansKR-VF.ttf
#   (Noto Serif KR·Noto Sans KR, SIL OFL 1.1)
import sys
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1] if len(sys.argv) > 1 else 'public/og.png'
SERIF = sys.argv[2] if len(sys.argv) > 2 else '/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf'
SANS = sys.argv[3] if len(sys.argv) > 3 else '/workspace/work/fonts/NotoSansKR-VF.ttf'

W, H = 1200, 630
PAPER, PAPER_LIGHT = '#f6f1e6', '#fbf8f2'
INK, MUTED, ACCENT = '#1f1b17', '#5f564a', '#8a3519'
im = Image.new('RGB', (W, H), PAPER)
d = ImageDraw.Draw(im)


def font(path, size):
    return ImageFont.truetype(path, size)


def fit(text, path, size, max_width, bold=0.0):
    """max_width 안에 들어오게 크기를 줄여서 (글꼴, 크기) 반환"""
    while size > 18:
        f = font(path, size)
        w = d.textlength(text, font=f)
        if w <= max_width:
            return f, size
        size -= 2
    return font(path, size), size


def line(xy, text, path, size, fill, max_width=1072, bold=0):
    f, size = fit(text, path, size, max_width)
    d.text(xy, text, font=f, fill=fill, stroke_width=bold, stroke_fill=fill)
    return size


# 위·아래 먹색 구분선
d.rectangle([56, 48, W - 56, 50], fill=INK)
d.rectangle([56, 522, W - 56, 523], fill=INK)

line((56, 70), '동네 호명부 — 우리 동네 이름으로 AI에게 물으면, AI가 부르는 가게', SANS, 26, ACCENT, bold=1)

# 큰 사실 두 줄: 동네 이름을 빼면 / AI 6곳 중 2곳은 가게 이름을 대지 않았다
line((56, 122), '동네 이름을 빼면,', SERIF, 78, INK, bold=1)
line((56, 214), 'AI 6곳 중 2곳은 가게 이름을 대지 않았습니다', SERIF, 60, INK, bold=1)

# 강조: 동네 이름을 넣으면 25곳
line((56, 320), '동네 이름을 넣으면 — “평촌 치과 추천해 줘”에', SERIF, 44, MUTED)
line((56, 382), 'AI 6곳이 25곳을 부릅니다', SERIF, 68, ACCENT, bold=1)

# 아래 출처 줄
line((56, 546), '출처: GenRank.com API v2 · 측정 주 2026-52주 (2026-12-20 기준) · 방법론 v7.2', SANS, 24, MUTED)
line((56, 584), 'genrank-cite-map.pages.dev', SANS, 26, INK, bold=1)

im.save(OUT, optimize=True)
print(im.size, OUT)
