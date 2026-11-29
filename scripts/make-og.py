# 共有用の画像 public/og.png(1200x630)を作る。使い方: python scripts/make-og.py
# 姉妹サイトと同じ形(上に帯、サイト名、説明2行、短い線)。帯は道路の白線を思わせる赤と白。
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
BG = (246, 244, 240)
RED = (179, 18, 28)
INK = (28, 25, 23)
SUB = (87, 83, 78)
FONTS = Path("C:/Windows/Fonts")


def font(names, size):
    for n in names:
        p = FONTS / n
        if p.exists():
            return ImageFont.truetype(str(p), size)
    raise SystemExit(f"フォントが見つかりません: {names}")


img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# 帯: 赤地に白い破線(道路のセンターライン)
d.rectangle([0, 0, W, 150], fill=RED)
for x in range(-20, W, 120):
    d.rectangle([x, 70, x + 70, 80], fill=(255, 255, 255))

title = font(["yumindb.ttf", "YuGothB.ttc", "meiryob.ttc"], 104)
sub = font(["YuGothM.ttc", "meiryo.ttc"], 40)
small = font(["YuGothM.ttc", "meiryo.ttc"], 28)

d.text((88, 240), "転がし継ぐ", font=title, fill=INK)
d.text((88, 382), "トミカの新製品を、月ごと・番号ごとにたどる", font=sub, fill=SUB)
d.text((88, 452), "2020年1月からの全件 / No.1〜150の入れ替わり / 公式の発売情報で確認", font=small, fill=SUB)
d.rectangle([88, 520, 152, 524], fill=RED)

out = Path(__file__).resolve().parent.parent / "public" / "og.png"
img.save(out, optimize=True)
print(f"書き出し: {out}")
