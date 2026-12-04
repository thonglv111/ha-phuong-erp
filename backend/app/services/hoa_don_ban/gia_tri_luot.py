"""Giá trị đã giao của đơn bán theo từng CẶP (dòng đơn, lượt khách đã nhận) — 04/12/2026.

Nơi DUY NHẤT giữ công thức cộng dồn: giá trị một dòng = line_total × (1 + VAT) × thực nhận / số đặt,
tính CỘNG DỒN theo thứ tự giao rồi lấy hiệu, nên làm tròn rơi hết vào lượt sau. `hoa_don_theo_giao`
(`_gia_tri_cong_don`) và `chi_ck_ke` (`_cong_don`) gọi lại các hàm ở đây, không chép.

Lượt: chuyến giao `thanh_cong`/`giao_thieu` (kind "trip"), hoặc với đơn thương mại Hà Phương lượt xuất
`da_xuat` (kind "tm"). Một đơn chỉ có một trong hai loại.

Phần dữ liệu đọc bằng `text()` nêu đích danh cột để migration chuyển dữ liệu dùng chung được mà
không bị ORM kéo cột do migration sau thêm.
"""
from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from types import SimpleNamespace

from sqlalchemy import text
from sqlalchemy.orm import Session

KIND_TRIP = "trip"
KIND_TM = "tm"

TRUONG_CK = "chiet_khau"
TRUONG_KE = "ke_gia"


@dataclass(frozen=True)
class GiaTriDong:
    """Giá trị phần của MỘT dòng đơn rơi vào MỘT lượt. `thanh_tien` gồm VAT; `tien_thue` là phần suy
    ra (`thanh_tien − tien_truoc_thue`). `chiet_khau`/`ke_gia` trước VAT. `vat_pct` và `don_gia`
    (sau chiết khấu, trước VAT) để dựng dòng gợi ý."""

    qty_giao: int
    tien_truoc_thue: int
    tien_thue: int
    thanh_tien: int
    chiet_khau: int
    ke_gia: int
    vat_pct: int = 0
    don_gia: int = 0


# --- Công thức cộng dồn (dùng chung) -----------------------------------------------------------

def _dat(ln) -> int:
    return int(ln.qty or 0) if ln is not None else 0


def gia_tri_vat_x100(ln, sl: int) -> Fraction:
    """Giá trị gồm VAT ×100 của dòng `ln` khi đã nhận cộng dồn `sl` (không vượt số đặt)."""
    dat = _dat(ln)
    if dat <= 0:
        return Fraction(0)
    return Fraction(int(ln.line_total or 0) * (100 + int(ln.vat_pct_estimate or 0)) * min(int(sl), dat), dat)


def phan_theo_sl(gia: int, sl: int, dat: int) -> Fraction:
    """Phần `gia` (cả dòng) ứng với `sl` trên `dat`, không vượt `dat`."""
    if dat <= 0:
        return Fraction(0)
    return Fraction(int(gia or 0) * min(int(sl), dat), dat)


def tong_gia_tri_vat(dong: dict, da_nhan: dict[int, int]) -> int:
    """Tổng giá trị gồm VAT của các dòng theo số nhận cộng dồn (làm tròn xuống một lần ở cuối)."""
    tong = Fraction(0)
    for lid, sl in da_nhan.items():
        tong += gia_tri_vat_x100(dong.get(lid), sl)
    return int(tong // 100)


def tong_theo_truong(dong: dict, da_nhan: dict[int, int], truong: str) -> int:
    """Tổng `truong` (chiet_khau / ke_gia) của các dòng theo số nhận cộng dồn."""
    tong = Fraction(0)
    for lid, sl in da_nhan.items():
        ln = dong.get(lid)
        if _dat(ln) <= 0:
            continue
        tong += phan_theo_sl(getattr(ln, truong), sl, _dat(ln))
    return int(tong)


# --- Tính theo cặp (dòng đơn, lượt) ------------------------------------------------------------

def tinh_theo_dong_luot(
    dong: dict, luot: list[tuple[str, int, list[tuple[int, int]]]],
) -> dict[tuple[int, str, int], GiaTriDong]:
    """`dong`: {order_line_id: dòng đơn (qty, line_total, vat_pct_estimate, chiet_khau, ke_gia)}.
    `luot`: [(kind, luot_id, [(order_line_id, qty_giao)])] theo thứ tự nhận.

    Mỗi dòng tính cộng dồn rồi lấy hiệu. Tổng các dòng của MỘT lượt khớp đúng giá trị lượt của
    `hoa_don_theo_giao.gia_tri_luot_giao` (và CK / kê của `chi_ck_ke.ck_ke_luot`): phần lẻ do làm tròn
    từng dòng dồn về dòng CUỐI của lượt (dòng có id lớn nhất), như quy ước "dồn lẻ về dòng cuối"."""
    ra: dict[tuple[int, str, int], GiaTriDong] = {}
    da_nhan: dict[int, int] = {}
    truoc_dong = {"tt": {}, "bt": {}, "ck": {}, "ke": {}}  # cộng dồn (đã làm tròn xuống) theo dòng
    truoc_don = {"tt": 0, "ck": 0, "ke": 0}

    def cong_don_dong(lid: int, sl: int) -> dict[str, int]:
        ln = dong.get(lid)
        dat = _dat(ln)
        if dat <= 0:
            return {"tt": 0, "bt": 0, "ck": 0, "ke": 0}
        return {
            "tt": int(gia_tri_vat_x100(ln, sl) // 100),
            "bt": int(phan_theo_sl(ln.line_total, sl, dat)),
            "ck": int(phan_theo_sl(ln.chiet_khau, sl, dat)),
            "ke": int(phan_theo_sl(ln.ke_gia, sl, dat)),
        }

    for kind, luot_id, dong_luot in luot:
        qty_luot: dict[int, int] = {}
        for lid, q in dong_luot:
            q = int(q or 0)
            da_nhan[lid] = da_nhan.get(lid, 0) + q
            qty_luot[lid] = qty_luot.get(lid, 0) + q
        sau_don = {
            "tt": tong_gia_tri_vat(dong, da_nhan),
            "ck": tong_theo_truong(dong, da_nhan, TRUONG_CK),
            "ke": tong_theo_truong(dong, da_nhan, TRUONG_KE),
        }
        hieu: dict[int, dict[str, int]] = {}
        for lid in qty_luot:
            sau = cong_don_dong(lid, da_nhan[lid])
            hieu[lid] = {k: sau[k] - truoc_dong[k].get(lid, 0) for k in sau}
            for k in sau:
                truoc_dong[k][lid] = sau[k]
        # Phần lẻ của lượt = (hiệu cấp đơn) − Σ hiệu cấp dòng; dồn về dòng cuối của lượt.
        cuoi = max((lid for lid, q in qty_luot.items() if q > 0), default=None)
        if cuoi is not None:
            for k in ("tt", "ck", "ke"):
                le = (sau_don[k] - truoc_don[k]) - sum(h[k] for h in hieu.values())
                hieu[cuoi][k] += le
        for k in truoc_don:
            truoc_don[k] = sau_don[k]
        for lid, q in qty_luot.items():
            if q <= 0:
                continue
            h = hieu[lid]
            ln = dong.get(lid)
            dat = _dat(ln)
            ra[(lid, kind, luot_id)] = GiaTriDong(
                qty_giao=q,
                tien_truoc_thue=h["bt"],
                tien_thue=h["tt"] - h["bt"],
                thanh_tien=h["tt"],
                chiet_khau=h["ck"],
                ke_gia=h["ke"],
                vat_pct=int(ln.vat_pct_estimate or 0) if ln is not None else 0,
                don_gia=int(round(int(ln.line_total or 0) / dat)) if dat > 0 else 0,
            )
    return ra


# --- Đọc dữ liệu (text, đích danh cột) ---------------------------------------------------------

def doc_dong_don(db: Session, order_id: int) -> dict[int, SimpleNamespace]:
    rows = db.execute(text(
        "SELECT id, qty, line_total, vat_pct_estimate, chiet_khau, ke_gia "
        "FROM order_lines WHERE order_id = :o ORDER BY id"
    ), {"o": int(order_id)}).all()
    return {int(r[0]): SimpleNamespace(
        id=int(r[0]), qty=r[1], line_total=r[2], vat_pct_estimate=r[3], chiet_khau=r[4], ke_gia=r[5],
    ) for r in rows}


def la_don_thuong_mai(db: Session, order_id: int) -> bool:
    nguon = db.execute(text("SELECT source_type FROM orders WHERE id = :o"), {"o": int(order_id)}).scalar()
    return nguon == "thuong_mai"


def doc_luot(db: Session, order_id: int) -> list[tuple[str, int, list[tuple[int, int]]]]:
    """Các lượt khách đã nhận của đơn, theo thứ tự nhận, kèm (dòng đơn, số thực nhận)."""
    o = {"o": int(order_id)}
    if la_don_thuong_mai(db, order_id):
        luot = db.execute(text(
            "SELECT id FROM luot_xuat_thuong_mai WHERE order_id = :o AND trang_thai = 'da_xuat' "
            "ORDER BY xuat_luc, id"
        ), o).all()
        ra = []
        for (lid,) in luot:
            d = db.execute(text(
                "SELECT order_line_id, qty_thuc FROM luot_xuat_thuong_mai_dong WHERE luot_id = :l ORDER BY id"
            ), {"l": int(lid)}).all()
            ra.append((KIND_TM, int(lid), [(int(a), int(b or 0)) for a, b in d]))
        return ra
    chuyen = db.execute(text(
        "SELECT t.id FROM delivery_trips t JOIN delivery_requests r ON r.id = t.request_id "
        "WHERE r.order_id = :o AND t.trang_thai IN ('thanh_cong', 'giao_thieu') "
        "ORDER BY (t.thoi_gian_ket_thuc IS NULL), t.thoi_gian_ket_thuc, t.id"
    ), o).all()
    ra = []
    for (tid,) in chuyen:
        d = db.execute(text(
            "SELECT order_line_id, qty_giao FROM delivery_trip_lines WHERE trip_id = :t ORDER BY id"
        ), {"t": int(tid)}).all()
        ra.append((KIND_TRIP, int(tid), [(int(a), int(b or 0)) for a, b in d]))
    return ra


def gia_tri_theo_dong_luot(db: Session, order_id: int) -> dict[tuple[int, str, int], GiaTriDong]:
    """{(order_line_id, "trip" | "tm", luot_id): GiaTriDong} của mọi lượt khách đã nhận của đơn."""
    return tinh_theo_dong_luot(doc_dong_don(db, order_id), doc_luot(db, order_id))


def dong_hang_cua_luot(
    ket_qua: dict[tuple[int, str, int], GiaTriDong], kind: str, luot_id: int,
) -> list[tuple[int, GiaTriDong]]:
    """[(order_line_id, GiaTriDong)] của một lượt, theo id dòng đơn."""
    return sorted(
        ((k[0], v) for k, v in ket_qua.items() if k[1] == kind and k[2] == int(luot_id)),
        key=lambda x: x[0],
    )
