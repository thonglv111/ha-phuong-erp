"""Đọc / ghi file Excel theo ĐÚNG KHUÔN MISA (docs/spec-dong-bo-misa.md, 30/11/2026).

Chỉ lo khuôn, không đụng DB: nghiệp vụ nằm ở `services/misa_dong_bo.py`.

Chủ dự án chốt 30/11/2026: bảy file kế toán gửi (danh sách khách hàng, nhà cung cấp, danh mục vật
tư, tổng hợp và chi tiết công nợ) CHÍNH LÀ khuôn nhập khẩu của MISA. Vì vậy file xuất ra giữ y khuôn
đó: dòng tiêu đề, tiêu đề cột (một hoặc hai tầng), dòng nhóm, dòng chân "Số dòng = N", phông
Times New Roman 14 đậm cho tiêu đề và Microsoft Sans Serif 8 cho bảng, nền tiêu đề cột C2CFF8, nền
dòng nhóm và dòng chân F0F0F0. Mọi con số khuôn bóc từ file gốc — đổi là lệch khuôn.

Luật đọc chung:
  • Tìm dòng tiêu đề cột theo CHỮ (vd "Mã khách hàng"), không theo số dòng.
  • Bỏ dòng chân bắt đầu bằng "Số dòng =".
  • KHÔNG cắt dấu cách trong mã: MISA coi " CT-247" và "CT-247" là hai đối tượng khác nhau.
  • Chữ đưa về Unicode NFC — "Tờ" trong file có cả dạng dựng sẵn lẫn dạng tổ hợp.
Không đính file gốc vào repo: chúng chứa tên và công nợ của khách thật.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from datetime import date
from io import BytesIO
from typing import Any

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

MEDIA_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

#: Trần dòng mỗi file — file danh mục thật của SVN ~2.200 dòng, công nợ chi tiết ~20.000.
TRAN_DONG = 50_000

_FONT_TIEU_DE = Font(name="Times New Roman", size=14, bold=True)
_FONT_KY = Font(name="Times New Roman", size=11, bold=True)
_FONT_BANG = Font(name="Microsoft Sans Serif", size=8)
_FONT_NHOM = Font(name="Microsoft Sans Serif", size=8, bold=True)
_NEN_TIEU_DE = PatternFill("solid", fgColor="FFC2CFF8")
_NEN_CHAN = PatternFill("solid", fgColor="FFF0F0F0")
_VIEN = Border(*(Side(style="thin"),) * 4)
_GIUA = Alignment(horizontal="center", vertical="center", wrap_text=True)
_TRAI = Alignment(horizontal="left", vertical="center")

NHAN_DONG_CHAN = "Số dòng ="
NHAN_NHOM_KHO = "Tên kho : "


class MisaSaiKhuon(ValueError):
    """File không đúng khuôn MISA mong đợi — báo cho người nhập, không phải lỗi máy."""


# ═══════════════════════════════════════════════════════════════════════════════════
# đọc
# ═══════════════════════════════════════════════════════════════════════════════════
def chu(v: Any) -> str:
    """Ô → chuỗi NFC, GIỮ NGUYÊN dấu cách (dùng cho mã). Ô trống → ""."""
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return unicodedata.normalize("NFC", str(v))


def chu_gon(v: Any) -> str:
    """Như `chu` nhưng cắt dấu cách hai đầu — chỉ để so nhãn cột / dòng chân. Dữ liệu (mã, tên, địa
    chỉ, ĐVT…) đọc bằng `chu` cho xuất lại khớp từng ký tự với file MISA."""
    return chu(v).strip()


def _so(v: Any) -> int:
    if v is None or v == "":
        return 0
    if isinstance(v, (int, float)):
        return int(round(v))
    s = str(v).strip().replace(".", "").replace(",", "")
    try:
        return int(s or 0)
    except ValueError:
        raise MisaSaiKhuon(f'Ô số tiền "{v}" không phải là số.') from None


def _bool(v: Any) -> bool:
    if isinstance(v, bool):
        return v
    return chu_gon(v).lower() in ("true", "1", "x", "có", "co")


def mo_file(du_lieu: bytes):
    if not du_lieu:
        raise MisaSaiKhuon("File trống.")
    try:
        wb = load_workbook(BytesIO(du_lieu), data_only=True, read_only=True)
    except Exception:
        raise MisaSaiKhuon("Không đọc được file — cần file .xlsx xuất từ MISA.") from None
    return wb.worksheets[0]


def _tim_tieu_de(hang: list[tuple], can: str, toi_da: int = 10) -> int:
    """Chỉ số dòng có ô đúng chữ `can` (dòng tiêu đề cột) trong `toi_da` dòng đầu."""
    for i, h in enumerate(hang[:toi_da]):
        if any(chu_gon(o) == can for o in h):
            return i
    raise MisaSaiKhuon(f'Không thấy cột "{can}" — file không đúng khuôn MISA.')


def _vi_tri(dong: tuple, nhan: tuple[str, ...], bat_buoc: tuple[str, ...]) -> dict[str, int]:
    tieu = [chu_gon(o) for o in dong]
    vt = {n: tieu.index(n) for n in nhan if n in tieu}
    thieu = [n for n in bat_buoc if n not in vt]
    if thieu:
        raise MisaSaiKhuon("File thiếu cột: " + ", ".join(thieu) + ".")
    return vt


def _o(dong: tuple, i: int | None) -> Any:
    return dong[i] if i is not None and i < len(dong) else None


def _la_chan(dong: tuple) -> bool:
    return any(chu_gon(o).startswith(NHAN_DONG_CHAN) for o in dong[:3])


def _doc_hang(ws) -> list[tuple]:
    hang = [tuple(r) for r in ws.iter_rows(values_only=True)]
    if len(hang) > TRAN_DONG:
        raise MisaSaiKhuon(f"File dài quá {TRAN_DONG:,} dòng.".replace(",", "."))
    return hang


# --- danh sách khách hàng / nhà cung cấp -----------------------------------------------
COT_DOI_TUONG = ("Địa chỉ", "Nhóm KH, NCC", "Mã số thuế", "Điện thoại", "Ngừng theo dõi", "Chi nhánh")


@dataclass
class DongDoiTuong:
    dong: int          # số dòng Excel (1-based) để báo lỗi
    ma: str            # GIỮ NGUYÊN dấu cách
    ten: str
    dia_chi: str
    nhom: str
    mst: str
    dien_thoai: str
    ngung: bool
    chi_nhanh: str


def doc_danh_sach(du_lieu: bytes, *, nhan_ma: str, nhan_ten: str) -> list[DongDoiTuong]:
    """File "DANH SÁCH KHÁCH HÀNG" / "DANH SÁCH NHÀ CUNG CẤP" của MISA."""
    hang = _doc_hang(mo_file(du_lieu))
    i = _tim_tieu_de(hang, nhan_ma)
    vt = _vi_tri(hang[i], (nhan_ma, nhan_ten, *COT_DOI_TUONG), (nhan_ma, nhan_ten))
    ra: list[DongDoiTuong] = []
    for so, d in enumerate(hang[i + 1:], start=i + 2):
        if _la_chan(d):
            break
        ma = chu(_o(d, vt[nhan_ma]))
        ten = chu(_o(d, vt[nhan_ten]))
        if not ma.strip() and not ten.strip():
            continue
        g = lambda n: chu(_o(d, vt.get(n)))  # noqa: E731 — giữ nguyên chữ MISA, kể cả dấu cách hai đầu
        ra.append(DongDoiTuong(
            dong=so, ma=ma, ten=ten, dia_chi=g("Địa chỉ"), nhom=g("Nhóm KH, NCC"),
            mst=g("Mã số thuế"), dien_thoai=g("Điện thoại"),
            ngung=_bool(_o(d, vt.get("Ngừng theo dõi"))), chi_nhanh=g("Chi nhánh"),
        ))
    return ra


# --- danh mục vật tư (khuôn "TỔNG HỢP TỒN KHO") -----------------------------------------
#: Cột THÊM của phần mềm, đứng sau ĐVT: "Giấy" hay "Vật tư khác". MISA không có — phần mềm tách hai
#: danh mục, mã MISA không nói được món nào là giấy (docs/spec-dong-bo-misa.md §6).
NHAN_LOAI_HANG = "Loại hàng"
LOAI_HANG_GIAY = "Giấy"
LOAI_HANG_VAT_TU = "Vật tư khác"


@dataclass
class DongVatTu:
    dong: int
    kho: str           # nhãn nhóm "Tên kho : X (n )" → "X"
    ma: str
    ten: str
    dvt: str
    loai: str          # "" nếu file không có cột Loại hàng


def _ten_kho(o: Any) -> str:
    s = chu_gon(o)[len(NHAN_NHOM_KHO):]
    return re.sub(r"\s*\(\s*\d+\s*\)\s*$", "", s).strip()


def doc_vat_tu(du_lieu: bytes) -> list[DongVatTu]:
    hang = _doc_hang(mo_file(du_lieu))
    i = _tim_tieu_de(hang, "Mã hàng")
    vt = _vi_tri(hang[i], ("Mã hàng", "Tên hàng", "ĐVT", NHAN_LOAI_HANG), ("Mã hàng", "Tên hàng", "ĐVT"))
    kho = ""
    ra: list[DongVatTu] = []
    for so, d in enumerate(hang[i + 1:], start=i + 2):
        if _la_chan(d):
            break
        dau = next((chu_gon(o) for o in d if chu_gon(o)), "")
        if dau.startswith(NHAN_NHOM_KHO.strip()):
            kho = _ten_kho(dau)
            continue
        ma = chu(_o(d, vt["Mã hàng"]))
        if not ma.strip():
            continue
        ra.append(DongVatTu(
            dong=so, kho=kho, ma=ma, ten=chu(_o(d, vt["Tên hàng"])),
            dvt=chu(_o(d, vt["ĐVT"])), loai=chu_gon(_o(d, vt.get(NHAN_LOAI_HANG))),
        ))
    return ra


# --- tổng hợp công nợ ---------------------------------------------------------------------
@dataclass
class DongSoDu:
    dong: int
    ma: str
    ten: str
    du_no: int
    du_co: int


_RE_KY = re.compile(r"Từ ngày\s*(\d{1,2})/(\d{1,2})/(\d{4})\s*đến ngày\s*(\d{1,2})/(\d{1,2})/(\d{4})")


def doc_tong_hop(du_lieu: bytes, *, nhan_ma: str, tk: str) -> tuple[date, list[DongSoDu]]:
    """File "TỔNG HỢP CÔNG NỢ PHẢI THU / PHẢI TRẢ". Trả `(đến ngày, dư cuối kỳ từng đối tượng)`."""
    hang = _doc_hang(mo_file(du_lieu))
    i = _tim_tieu_de(hang, nhan_ma)
    dong_ky = " ".join(chu_gon(o) for h in hang[:i] for o in h if o is not None)
    if f"Tài khoản: {tk}" not in dong_ky:
        raise MisaSaiKhuon(f"File không phải sổ tài khoản {tk}.")
    m = _RE_KY.search(dong_ky)
    if not m:
        raise MisaSaiKhuon('Không đọc được kỳ "Từ ngày … đến ngày …" ở đầu file.')
    den = date(int(m.group(6)), int(m.group(5)), int(m.group(4)))
    tieu = [chu_gon(o) for o in hang[i]]
    if "Số dư cuối kỳ" not in tieu:
        raise MisaSaiKhuon('Không thấy cột "Số dư cuối kỳ".')
    c_no = tieu.index("Số dư cuối kỳ")      # hai cột Nợ | Có dưới ô gộp
    c_ma, c_ten = tieu.index(nhan_ma), _cot_ten(tieu, nhan_ma)
    ra: list[DongSoDu] = []
    for so, d in enumerate(hang[i + 2:], start=i + 3):
        if _la_chan(d):
            break
        ma = chu(_o(d, c_ma))
        if not ma.strip():
            continue
        ra.append(DongSoDu(dong=so, ma=ma, ten=chu(_o(d, c_ten)),
                           du_no=_so(_o(d, c_no)), du_co=_so(_o(d, c_no + 1))))
    return den, ra


def _cot_ten(tieu: list[str], nhan_ma: str) -> int:
    nhan_ten = nhan_ma.replace("Mã", "Tên", 1)
    return tieu.index(nhan_ten) if nhan_ten in tieu else tieu.index(nhan_ma) + 1


# ═══════════════════════════════════════════════════════════════════════════════════
# ghi
# ═══════════════════════════════════════════════════════════════════════════════════
def _ngay_vn(d: date) -> str:
    return f"{d.day:02d}/{d.month:02d}/{d.year}"


def _o_bang(ws, hang: int, cot: int, gia_tri: Any, *, font=_FONT_BANG, nen=None,
            canh=_TRAI, dinh_dang: str | None = None):
    o = ws.cell(row=hang, column=cot, value=gia_tri)
    o.font = font
    o.border = _VIEN
    o.alignment = canh
    if nen is not None:
        o.fill = nen
    if dinh_dang:
        o.number_format = dinh_dang
    return o


def _tieu_de_cot(ws, hang: int, nhan: list[str]) -> None:
    for c, n in enumerate(nhan, start=1):
        _o_bang(ws, hang, c, n, nen=_NEN_TIEU_DE, canh=_GIUA)


def _luu(wb) -> bytes:
    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


def xuat_danh_sach(*, tieu_de: str, ten_sheet: str, nhan_ma: str, nhan_ten: str,
                   dong: list[dict]) -> bytes:
    """Khuôn "DANH SÁCH KHÁCH HÀNG / NHÀ CUNG CẤP": A1:H1 tiêu đề, dòng 2 tiêu đề cột, dòng chân.

    `dong`: mỗi phần tử có khoá ma, ten, dia_chi, nhom, mst, dien_thoai, ngung (bool), chi_nhanh."""
    wb = Workbook()
    ws = wb.active
    ws.title = ten_sheet
    ws.merge_cells("A1:H1")
    ws["A1"] = tieu_de
    ws["A1"].font = _FONT_TIEU_DE
    ws["A1"].alignment = Alignment(horizontal="center")
    _tieu_de_cot(ws, 2, [nhan_ma, nhan_ten, *COT_DOI_TUONG])
    h = 3
    for d in dong:
        for c, k in enumerate(("ma", "ten", "dia_chi", "nhom", "mst", "dien_thoai", "ngung",
                               "chi_nhanh"), start=1):
            v = d.get(k)
            _o_bang(ws, h, c, bool(v) if k == "ngung" else (v or ""))
        h += 1
    _o_bang(ws, h, 1, f"{NHAN_DONG_CHAN} {len(dong)}", nen=_NEN_CHAN)
    for cot, rong in {"A": 17.1, "B": 30.0, "C": 42.9, "D": 22.9, "E": 14.3, "G": 15.0, "H": 14.3}.items():
        ws.column_dimensions[cot].width = rong
    return _luu(wb)


def xuat_vat_tu(*, tu_ngay: date, den_ngay: date, nhom: list[tuple[str, list[dict]]]) -> bytes:
    """Khuôn "TỔNG HỢP TỒN KHO" rút gọn còn Mã hàng, Tên hàng, ĐVT, nhóm theo kho — đúng như file
    danh mục MISA. Thêm cột E "Loại hàng" (cột riêng của phần mềm, MISA bỏ qua) để nhập lại được.

    `nhom`: [(tên kho, [{ma, ten, dvt, loai}])]."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Báo cáo"
    ws.merge_cells("A1:D1")
    ws["A1"] = "TỔNG HỢP TỒN KHO"
    ws["A1"].font = _FONT_TIEU_DE
    ws["A1"].alignment = Alignment(horizontal="center")
    ws.merge_cells("A2:D2")
    ws["A2"] = f"Từ ngày {_ngay_vn(tu_ngay)} đến ngày {_ngay_vn(den_ngay)}"
    ws["A2"].font = _FONT_KY
    ws["A2"].alignment = Alignment(horizontal="center")
    for c, n in ((2, "Mã hàng"), (3, "Tên hàng"), (4, "ĐVT"), (5, NHAN_LOAI_HANG)):
        _o_bang(ws, 3, c, n, nen=_NEN_TIEU_DE, canh=_GIUA)
        _o_bang(ws, 4, c, None, nen=_NEN_TIEU_DE, canh=_GIUA)
        ws.merge_cells(start_row=3, start_column=c, end_row=4, end_column=c)
    h, tong = 5, 0
    for ten_kho, ds in nhom:
        _o_bang(ws, h, 1, f"{NHAN_NHOM_KHO}{ten_kho} ({len(ds)} )", font=_FONT_NHOM, nen=_NEN_CHAN)
        h += 1
        for d in ds:
            for c, k in ((2, "ma"), (3, "ten"), (4, "dvt"), (5, "loai")):
                _o_bang(ws, h, c, d.get(k) or "")
            h += 1
            tong += 1
    _o_bang(ws, h, 2, f"{NHAN_DONG_CHAN} {tong}", nen=_NEN_CHAN)
    for cot, rong in {"A": 1.4, "B": 30.3, "C": 75.0, "D": 14.3, "E": 14.3}.items():
        ws.column_dimensions[cot].width = rong
    return _luu(wb)
