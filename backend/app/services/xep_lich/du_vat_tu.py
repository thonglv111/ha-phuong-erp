"""Đủ vật tư để ĐẨY xuống xưởng (spec Xếp lịch làm lại 12/12/2026, mục 6.2 và 6.4).

MỘT hàm cho cả màn (đọc qua đệm `can_doi_cache`) lẫn cửa chặn ở máy chủ (tính bảng MỚI): hai nơi
dùng hai đường tính là hai con số sẽ lệch nhau đúng lúc cần tin nhất.

Đơn vị xét là CHỦ THỂ giữ chỗ: lệnh lẻ `(lsx_id, None)` và bài ghép `(None, bai_ghep_id)`. Lệnh trong
bài đủ khi bài đủ VÀ bước riêng của chính nó (nếu có dòng) đủ — lấy tình trạng tệ hơn (`xau_hon`).
"""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ...models.bai_ghep import BaiGhepThanhVien
from ..giu_cho_service import DAY_DUOC, GiuChoService, xau_hon

#: Chữ cho từng tình trạng ở ngăn và hộp thoại.
NHAN = {"khong_can": "Không cần vật tư", "du": "Đủ", "thieu": "Thiếu",
        "chua_giu": "Chưa giữ chỗ", "khong_ro": "Chưa quy đổi được"}


def dung_giu_cho(db: Session) -> GiuChoService:
    """`GiuChoService` kèm bộ máy kế hoạch vật tư — cùng cách dựng với `lsx_tong_quan._dung_vat_tu`."""
    from ...repositories.bai_ghep_repo import BaiGhepRepository
    from ...repositories.don_vi_do_repo import DonViDoRepository
    from ...repositories.lsx_repo import LsxRepository
    from ...repositories.purchase_repo import PurchaseRequestRepository, SupplierRepository
    from ...repositories.stock_lot_repo import StockLotRepository
    from ...repositories.stock_request_repo import StockRequestRepository
    from ...repositories.vat_lieu_kho_repo import VatLieuKhoRepository
    from ..ke_hoach_vat_tu_service import KeHoachVatTuService
    from ..vat_lieu_kho_service import VatLieuKhoService

    kh = KeHoachVatTuService(
        db, lsx_repo=LsxRepository(db), bai_ghep_repo=BaiGhepRepository(db),
        hang=VatLieuKhoService(VatLieuKhoRepository(db), DonViDoRepository(db)),
        lots=StockLotRepository(db), requests=StockRequestRepository(db),
        purchases=PurchaseRequestRepository(db), suppliers=SupplierRepository(db),
        don_vi=DonViDoRepository(db),
    )
    return GiuChoService(db, kh)


def bai_cua_lenh(db: Session, lsx_ids) -> dict[int, int]:
    """`{lsx_id: bai_ghep_id}` — lệnh nào đã vào bài ghép."""
    ids = [int(i) for i in lsx_ids]
    if not ids:
        return {}
    return {int(l): int(b) for l, b in db.execute(
        select(BaiGhepThanhVien.lsx_id, BaiGhepThanhVien.bai_ghep_id)
        .where(BaiGhepThanhVien.lsx_id.in_(ids))).all()}


def _mon(gc: GiuChoService, so_theo_hang: dict, ten_dv: dict[str, str]) -> list[dict]:
    """`{hang: số}` → danh sách món có tên: `{ten, kho_rong, kho_dai, so, don_vi}`."""
    objs = gc.kh.hang.map_theo_cap(sorted({(h[0], h[1]) for h in so_theo_hang}))
    ra = []
    for h, so in sorted(so_theo_hang.items(), key=lambda kv: (kv[0][0], kv[0][1], kv[0][2], kv[0][3])):
        o = objs.get((h[0], h[1]))
        goc = h[4] or getattr(o, "don_vi_gia", None) or ""
        ra.append({
            "ten": getattr(o, "ten", None) or getattr(o, "ma", None) or "Vật tư",
            "kho_rong": h[2] or None, "kho_dai": h[3] or None,
            "so": round(float(so), 4), "don_vi": ten_dv.get(goc, goc) if goc else None,
        })
    return ra


def danh_gia(db: Session, lsx_ids, *, bang: dict | None = None,
             gc: GiuChoService | None = None) -> dict[int, dict]:
    """`{lsx_id: {tinh_trang_day, thieu: [món], can: [món]}}` cho các lệnh.

    `bang` = bảng cân đối có sẵn (màn đọc truyền bản qua đệm). `None` ⇒ dựng MỚI, phạm vi hẹp theo
    đúng các lệnh này (`can_doi(chi_lsx_ids=…)` cho cùng con số, rẻ hơn) — đường của cửa chặn.

    `thieu` = món còn thiếu so với phần đã giữ TRONG KHO (với `chua_giu` đó là cả phần cần).
    """
    ids = sorted({int(i) for i in lsx_ids if i})
    if not ids:
        return {}
    gc = gc or dung_giu_cho(db)
    bai = bai_cua_lenh(db, ids)
    chu = [(i, None) for i in ids] + [(None, b) for b in sorted(set(bai.values()))]
    if bang is None:
        bang = gc.kh.can_doi(chi_lsx_ids=set(ids))
    kq = gc.tinh_trang_day_nhieu(chu, bang=bang)

    don_vi = {h[4] for k in kq.values() for h in (*k["thieu_kho"], *k["can"]) if h[4]}
    from ...repositories.xep_lich_lenh_repo import XepLichLenhRepository
    ten_dv = XepLichLenhRepository(db).ten_don_vi(sorted(don_vi)) if don_vi else {}

    ra: dict[int, dict] = {}
    for i in ids:
        cac = [kq[(i, None)]] + ([kq[(None, bai[i])]] if i in bai else [])
        tt = "khong_can"
        thieu: dict = {}
        can: dict = {}
        for k in cac:
            tt = xau_hon(tt, k["tinh_trang_day"])
            for h, so in k["thieu_kho"].items():
                thieu[h] = thieu.get(h, 0.0) + so
            for h, so in k["can"].items():
                can[h] = can.get(h, 0.0) + so
        ra[i] = {"tinh_trang_day": tt, "thieu": _mon(gc, thieu, ten_dv),
                 "can": _mon(gc, {h: s for h, s in can.items() if s > 0}, ten_dv)}
    return ra


def _chu_mon(m: dict) -> str:
    """"Kẽm CTP 4 tấm" / "Giấy GY-1 780×905 17 tờ"."""
    kho = f" {m['kho_rong']}×{m['kho_dai']}" if m.get("kho_rong") else ""
    so = f"{m['so']:g}".replace(".", ",")
    return f"{m['ten']}{kho} {so}{(' ' + m['don_vi']) if m.get('don_vi') else ''}"


def ly_do_chua_day(tt: str, ma: str, d: dict) -> str | None:
    """Một câu cho một lệnh KHÔNG đẩy được; `None` nếu lệnh đẩy được."""
    if tt in DAY_DUOC:
        return None
    if tt == "thieu":
        return f"{ma} còn thiếu {', '.join(_chu_mon(m) for m in d['thieu'])}"
    if tt == "chua_giu":
        return f"{ma} chưa giữ chỗ vật tư"
    return f"{ma} có vật tư chưa quy đổi được đơn vị"
