"""Dựng tấm letterhead In Hà Phương (đầu trang báo giá) thành ảnh JPG.

Chạy:  python scripts/tao-letterhead.py
Ra:    frontend/src/assets/letterhead-ha-phuong.jpg   (2560×522, đúng tỉ lệ ảnh cũ)

Điền thông tin thật vào CONTACT rồi chạy lại là có tấm mới, không cần mở phần mềm đồ hoạ.
Trường để None sẽ in "Đang cập nhật" — KHÔNG bịa số liệu pháp nhân.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

CONTACT = {
    "name": "CÔNG TY CỔ PHẦN IN HÀ PHƯƠNG",
    "address": None,   # Trụ sở
    "phone": None,     # Điện thoại
    "tax_code": None,  # MST
    "email": None,
    "website": None,
}

ROOT = Path(__file__).resolve().parent.parent
LOGO = ROOT / "frontend/src/assets/ha-phuong-logo-mark.png"
OUT = ROOT / "frontend/src/assets/letterhead-ha-phuong.jpg"

W, H, SS = 2560, 522, 2          # SS: vẽ gấp đôi rồi thu nhỏ cho mịn nét
MAGENTA, GOLD, INK, MUTED = (214, 28, 127), (242, 183, 5), (45, 45, 55), (150, 150, 160)
FONTS = Path("C:/Windows/Fonts")
BOLD, REG = FONTS / "arialbd.ttf", FONTS / "arial.ttf"


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size * SS)


def main() -> None:
    img = Image.new("RGB", (W * SS, H * SS), "white")
    d = ImageDraw.Draw(img)

    # Logo bên trái, cắt sát phần có hình.
    logo = Image.open(LOGO).convert("RGBA")
    logo = logo.crop(logo.getchannel("A").getbbox())
    lh = 400 * SS
    logo = logo.resize((round(logo.width * lh / logo.height), lh), Image.LANCZOS)
    img.paste(logo, (70 * SS, 28 * SS), logo)
    x0 = 70 * SS + logo.width + 90 * SS
    right = (W - 70) * SS

    # Tên công ty: co chữ cho vừa bề ngang còn lại.
    size = 130
    while font(BOLD, size).getlength(CONTACT["name"]) > right - x0:
        size -= 2
    d.text((x0, 26 * SS), CONTACT["name"], font=font(BOLD, size), fill=MAGENTA)

    # Khối liên hệ: nhãn đậm + giá trị, hai cột.
    fl, fv = font(BOLD, 46), font(REG, 46)
    col2 = x0 + (right - x0) * 0.50
    rows = [
        [("Trụ sở", "address", x0)],
        [("Điện thoại", "phone", x0), ("MST", "tax_code", col2)],
        [("Email", "email", x0), ("Website", "website", col2)],
    ]
    # Cột giá trị bắt đầu sau nhãn dài nhất của từng cột, để không bao giờ đè nhau.
    gap = 40 * SS
    vx_of = {}
    for x in (x0, col2):
        vx_of[x] = x + max(fl.getlength(r[0]) for row in rows for r in row if r[2] == x) + gap
    y = 200 * SS
    for row in rows:
        for label, key, x in row:
            d.text((x, y), label, font=fl, fill=MAGENTA)
            vx = vx_of[x]
            val = CONTACT[key]
            d.text((vx, y), f": {val}" if val else ": Đang cập nhật",
                   font=fv, fill=INK if val else MUTED)
        y += 84 * SS

    # Viền kép dưới đầu trang: dày màu thương hiệu + mảnh vàng.
    d.rectangle([60 * SS, 468 * SS, (W - 60) * SS, 480 * SS], fill=MAGENTA)
    d.rectangle([60 * SS, 490 * SS, (W - 60) * SS, 495 * SS], fill=GOLD)

    img.resize((W, H), Image.LANCZOS).save(OUT, quality=92)
    print("OK", OUT)


if __name__ == "__main__":
    main()
