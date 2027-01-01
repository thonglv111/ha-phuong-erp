"""Tổ yêu cầu NHẬP LẠI vật tư thừa vào kho (spec 2026-10-01 §3.5) + cột Thực dùng của bảng đối chiếu.

Dựng nền như `test_sx_vat_tu_de_nghi.py` (đơn → SX → phát hành vào tổ); phiếu xuất/nhập đi qua
service kho thật, không qua HTTP.
"""
from __future__ import annotations

import pytest

from app.models.stock_request import REQ_NHAP, StockRequest
from tests.test_sx_vat_tu_de_nghi import (  # noqa: F401
    _T0, _authz, _dang_kho, _khai_them_vat_tu_vao_buoc, _kh_service,
    _phieu_xuat_khop_yeu_cau,
)
from tests.test_san_xuat_thuc_thi import (  # noqa: F401
    _gan_giay_len_buoc, _mot_cv, admin, customer, db, lsx_svc, orders,
)


def _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, ma, *, so_to=2700):
    """Công việc có dòng giấy C300 800×1090, đã xin + kho đã xuất `so_to` tờ (phiếu XUẤT posted)."""
    from app.models.lsx import Lsx
    from app.services.san_xuat import vat_tu_de_nghi as V

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma=ma)
    lsx = db.get(Lsx, cv.lsx_id)
    lsx.quy_cach_json = {**(lsx.quy_cach_json or {}), "kho_nguyen_rong": 800,
                         "kho_nguyen_dai": 1090, "to_nguyen": so_to}
    lsx.so_to_nguyen = so_to
    db.commit()
    _gan_giay_len_buoc(db, cv)
    kh = _kh_service(db).nhu_cau_cua_cong_viec(cv)
    k0 = next(k for k in kh if k["hang_loai"] == "giay")
    ra = V.tao(db, user=admin, cong_viec_id=cv.id, can_luc=_T0, lines=[
        {"hang_loai": "giay", "hang_id": k0["hang_id"], **_dang_kho(k0), "dvt": k0["dvt"],
         "sl_yeu_cau": so_to}])
    req = db.get(StockRequest, ra["stock_request_id"])
    _phieu_xuat_khop_yeu_cau(db, admin, req, ma=f"PXK-{ma}")
    return cv, k0


def _nhap_lai(db, admin, cv, lines, **kw):
    from app.services.san_xuat import vat_tu_nhap_lai as NL
    return NL.tao(db, user=admin, cong_viec_id=cv.id, lines=lines, ghi_chu=None, **kw)


def test_tao_yeu_cau_nhap_lai_giay_khac_kho(db, orders, lsx_svc, admin, customer):
    from app.services.kho_giay import don_vi_goc_to

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NL1")
    ra = _nhap_lai(db, admin, cv, [{
        "hang_loai": "giay", "hang_id": k0["hang_id"], "dvt": don_vi_goc_to(), "so_luong": 70,
        "kho_rong": 790, "kho_dai": 1090}])

    req = db.get(StockRequest, ra["id"])
    assert req.loai == REQ_NHAP
    assert req.vat_tu_tra_cong_viec_id == cv.id
    assert req.san_xuat_cong_viec_id is None
    assert req.bo_phan_id == admin.department_id and req.bo_phan_id != cv.department_id
    assert req.ghi_chu.startswith("Nhập lại vật tư từ ")
    [ln] = req.lines
    assert (ln.don_vi_goc, ln.kho_rong, ln.kho_dai) == ("to", 790, 1090)
    assert float(ln.sl_de_nghi) == 70
    assert ra["ma"] == req.ma and ra["trang_thai"] == req.trang_thai


def test_nhap_lai_vat_tu_thuong(db, orders, lsx_svc, admin, customer):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL2")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL2", ten="Mực đen", so_luong=5)
    ra = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 2}])
    [ln] = db.get(StockRequest, ra["id"]).lines
    assert (ln.hang_loai, ln.dvt, float(ln.sl_de_nghi)) == ("vat_tu", "kg", 2)
    # Vật tư mang đơn vị gốc (mg 0390, nhiều ĐVT): mực khai kg ⇒ gốc kg.
    assert (ln.don_vi_goc, ln.kho_rong, ln.kho_dai) == ("kg", 0, 0)


def test_nhap_lai_co_gio_can(db, orders, lsx_svc, admin, customer):
    """Tổ nhập giờ trả hàng ⇒ yêu cầu nhập lại mang `ngay_can` + `can_luc` (mg 0384)."""
    from datetime import date, datetime

    from app.services.san_xuat.vat_tu_de_nghi import can_luc_hien_thi

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL-GIO")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL-GIO", ten="Mực đen", so_luong=5)
    ra = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 2}], can_luc=datetime(2026, 10, 9, 16, 15))
    req = db.get(StockRequest, ra["id"])
    assert req.ngay_can == date(2026, 10, 9)
    assert can_luc_hien_thi(req.can_luc) == datetime(2026, 10, 9, 16, 15)


def test_giay_to_thieu_kho_bi_chan(db, orders, lsx_svc, admin, customer):
    from app.services.kho_giay import don_vi_goc_to

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NL3")
    with pytest.raises(ValueError, match="hai cạnh khổ"):
        _nhap_lai(db, admin, cv, [{
            "hang_loai": "giay", "hang_id": k0["hang_id"], "dvt": don_vi_goc_to(),
            "so_luong": 10, "kho_rong": 790, "kho_dai": 0}])
    assert db.query(StockRequest).filter(StockRequest.vat_tu_tra_cong_viec_id.is_not(None)).count() == 0


def test_so_luong_khong_hop_le_va_don_vi_la_bi_chan(db, orders, lsx_svc, admin, customer):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL4")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL4", ten="Mực xanh", so_luong=5)
    with pytest.raises(ValueError, match="lớn hơn 0"):
        _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                   "so_luong": 0}])
    with pytest.raises(ValueError):
        _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "tờ-không-có",
                                   "so_luong": 1}])
    with pytest.raises(ValueError, match="Chưa chọn"):
        _nhap_lai(db, admin, cv, [])


def test_khong_lan_vao_nhap_thanh_pham(db, orders, lsx_svc, admin, customer):
    from app.repositories.stock_request_repo import StockRequestRepository

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL5")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL5", ten="Mực vàng", so_luong=5)
    _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                               "so_luong": 1}])
    assert StockRequestRepository(db).dong_nhap_tu_cong_viec([cv.id]) == []


def test_ghi_nhat_ky_va_bao_kho_sau_commit(db, orders, lsx_svc, admin, customer, monkeypatch):
    from app.models.audit import AuditLog
    from app.services import stock_request_service as SRS

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL6")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL6", ten="Mực đỏ", so_luong=5)
    goi: list = []
    monkeypatch.setattr(SRS.StockRequestService, "thong_bao_yeu_cau_moi",
                        lambda self, req: goi.append(req.id))
    ra = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 1}])
    assert goi == [ra["id"]]
    assert db.query(AuditLog).filter_by(action="san_xuat_nhap_lai_vat_tu",
                                        target=f"san_xuat_cong_viec:{cv.id}").count() == 1


def test_don_gia_la_binh_quan_gia_von_phan_da_xuat(db, orders, lsx_svc, admin, customer):
    """Giá vốn lấy từ LÔ đã xuất (phiếu xuất không lưu don_gia): 100 kg × 20.000 + 100 kg × 30.000
    ⇒ bình quân 25.000 đ/kg; nhập lại 2 kg ⇒ dòng yêu cầu mang don_gia 25.000."""
    from app.models.stock_request import REQ_APPROVED, REQ_XUAT, StockRequestLine
    from app.models.stock_lot import StockLot
    from app.models.stock_voucher import (
        VOUCHER_POSTED, VOUCHER_XUAT, StockVoucher, StockVoucherLine,
    )
    from app.services.san_xuat import vat_tu_de_nghi as V

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL7")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL7", ten="Mực bạc", so_luong=200)
    kh = _kh_service(db).nhu_cau_cua_cong_viec(cv)
    km = next(k for k in kh if k["hang_loai"] == "vat_tu" and k["hang_id"] == muc.id)
    ra = V.tao(db, user=admin, cong_viec_id=cv.id, can_luc=_T0, lines=[
        {"hang_loai": k["hang_loai"], "hang_id": k["hang_id"], **_dang_kho(k), "dvt": k["dvt"],
         "sl_yeu_cau": k["sl"]} for k in kh])
    req = db.get(StockRequest, ra["stock_request_id"])
    rl = next(l for l in req.lines if l.hang_id == muc.id)
    v = StockVoucher(ma="PXK-NL7", loai=VOUCHER_XUAT, request_id=req.id, kho_id=1,
                     ngay=_T0.date(), nguoi_lap_id=admin.id, trang_thai=VOUCHER_POSTED)
    db.add(v)
    db.flush()
    for gia in (20000, 30000):
        lot = StockLot(ma_lo=f"L-NL7-{gia}", hang_loai="vat_tu", hang_id=muc.id, kho_id=1,
                       ngay_nhap=_T0.date(), don_gia_nhap=gia, sl_ban_dau=100, sl_con_lai=100)
        db.add(lot)
        db.flush()
        db.add(StockVoucherLine(voucher_id=v.id, request_line_id=rl.id, hang_loai="vat_tu",
                                hang_id=muc.id, lot_id=lot.id, so_luong=100, sl_goc=100,
                                don_vi_goc="kg"))
    db.commit()

    nl = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": km["dvt"],
                                    "so_luong": 2}])
    [ln] = db.get(StockRequest, nl["id"]).lines
    assert km["dvt"] == km["dvt_goc"]       # mực khai kg = đơn vị gốc ⇒ không phải quy giá
    assert ln.don_gia == 25000


def test_thuc_dung_tru_nhap_lai(db, orders, lsx_svc, admin, customer):
    """Kho xuất 5 kg mực, tổ nhập lại 2 kg, kho ghi sổ phiếu NHẬP ⇒ thực dùng 3."""
    from app.models.kho_hang import KhoHang
    from app.routers.kho_voucher import get_service as voucher_service
    from app.services.san_xuat import board
    from app.services.san_xuat import vat_tu_de_nghi as V

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL8")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL8", ten="Mực nâu", so_luong=5)
    kh = _kh_service(db).nhu_cau_cua_cong_viec(cv)
    km = next(k for k in kh if k["hang_loai"] == "vat_tu" and k["hang_id"] == muc.id)
    ra = V.tao(db, user=admin, cong_viec_id=cv.id, can_luc=_T0, lines=[
        {"hang_loai": k["hang_loai"], "hang_id": k["hang_id"], **_dang_kho(k), "dvt": k["dvt"],
         "sl_yeu_cau": k["sl"]} for k in kh])
    _phieu_xuat_khop_yeu_cau(db, admin, db.get(StockRequest, ra["stock_request_id"]), ma="PXK-NL8")

    nl = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id,
                                    "dvt": km["dvt"], "so_luong": 2}])

    def dong_muc():
        ct = board.chi_tiet_cong_viec(db, admin, _authz(db), cong_viec_id=cv.id)
        return next(d for d in ct["vat_tu_cap"]["doi_chieu"] if d["hang_id"] == muc.id)

    # Chưa có phiếu NHẬP ghi sổ ⇒ chưa trừ.
    d = dong_muc()
    assert (d["sl_thuc_xuat"], d["sl_nhap_lai"], d["sl_thuc_dung"]) == (5, 0, 5)

    kho_ = KhoHang(ma="KHO-NL8", ten="Kho test")
    db.add(kho_)
    db.commit()
    svc = voucher_service(db)
    req = db.get(StockRequest, nl["id"])
    [rl] = req.lines
    v = svc.create(user=admin, request_id=req.id, kho_id=kho_.id,
                   lines=[{"request_line_id": rl.id, "so_luong": 2}])
    svc.post(v.id, admin)

    d = dong_muc()
    assert (d["sl_thuc_xuat"], d["sl_nhap_lai"], d["sl_thuc_dung"]) == (5, 2, 3)


def _ghi_so_phieu_nhap(db, admin, nl_id, so):
    from app.models.kho_hang import KhoHang
    from app.routers.kho_voucher import get_service as voucher_service

    kho_ = db.query(KhoHang).first()
    if kho_ is None:
        kho_ = KhoHang(ma="KHO-NLX", ten="Kho test")
        db.add(kho_)
        db.commit()
    svc = voucher_service(db)
    [rl] = db.get(StockRequest, nl_id).lines
    v = svc.create(user=admin, request_id=nl_id, kho_id=kho_.id,
                   lines=[{"request_line_id": rl.id, "so_luong": so}])
    svc.post(v.id, admin)


def test_tra_khac_kho_tru_vao_dong_da_xuat_cung_ma_dang(db, orders, lsx_svc, admin, customer):
    """Xin + xuất 2.700 tờ; trả 70 tờ KHỔ KHÁC ⇒ dòng đã xuất ra thực dùng 2.630; dòng trả là dòng
    thông tin (không thực dùng riêng, không âm)."""
    from app.services.kho_giay import don_vi_goc_to
    from app.services.san_xuat import board

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NL9")
    kr, kd = k0["kho_rong"] - 10, k0["kho_dai"]
    nl = _nhap_lai(db, admin, cv, [{
        "hang_loai": "giay", "hang_id": k0["hang_id"], "dvt": don_vi_goc_to(), "so_luong": 70,
        "kho_rong": kr, "kho_dai": kd}])
    _ghi_so_phieu_nhap(db, admin, nl["id"], 70)

    ct = board.chi_tiet_cong_viec(db, admin, _authz(db), cong_viec_id=cv.id)
    rows = [d for d in ct["vat_tu_cap"]["doi_chieu"] if d["hang_loai"] == "giay"]
    xuat = next(d for d in rows if (d["kho_rong"], d["kho_dai"]) == (k0["kho_rong"], k0["kho_dai"]))
    tra = next(d for d in rows if (d["kho_rong"], d["kho_dai"]) == (kr, kd))
    assert xuat["sl_thuc_xuat"] == pytest.approx(k0["sl_goc"])
    assert xuat["sl_nhap_lai"] == pytest.approx(70)
    assert xuat["sl_thuc_dung"] == pytest.approx(k0["sl_goc"] - 70)
    assert xuat["nhap_lai_vao"] is None
    assert tra["sl_nhap_lai"] == pytest.approx(70)
    assert tra["sl_thuc_dung"] is None
    assert tra["nhap_lai_vao"]
    assert tra["dvt"] and tra["dvt_goc"]            # mang đơn vị gốc của mã, không rỗng


def test_tra_giay_khong_co_dong_da_xuat_cung_ma_dang_thi_dung_rieng(db, orders, lsx_svc, admin,
                                                                       customer):
    """Trả theo đơn vị giá (kg — giấy khổ rộng) trong khi chỉ xuất TỜ ⇒ không có dòng đích: dòng trả đứng riêng, thực dùng âm
    (bất thường thật) — và vẫn mang đơn vị gốc."""
    from app.services.san_xuat import board

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NL10")
    from app.models.vat_lieu_kho import GiayNguyen
    g = db.get(GiayNguyen, k0["hang_id"])
    nl = _nhap_lai(db, admin, cv, [{
        "hang_loai": "giay", "hang_id": g.id, "dvt": g.don_vi_gia, "so_luong": 0.5,
        "kho_rong": 790}])
    _ghi_so_phieu_nhap(db, admin, nl["id"], 0.5)
    ct = board.chi_tiet_cong_viec(db, admin, _authz(db), cong_viec_id=cv.id)
    cuon = next(d for d in ct["vat_tu_cap"]["doi_chieu"]
                if d["hang_loai"] == "giay" and d["don_vi_goc"] not in ("", "to"))
    assert cuon["sl_thuc_dung"] == pytest.approx(-cuon["sl_nhap_lai"])
    assert cuon["nhap_lai_vao"] is None and cuon["dvt_goc"]


def test_don_gia_khac_kho_lay_binh_quan_cung_ma_dang(db, orders, lsx_svc, admin, customer):
    from app.models.stock_lot import StockLot
    from app.models.stock_voucher import (
        VOUCHER_POSTED, VOUCHER_XUAT, StockVoucher, StockVoucherLine,
    )
    from app.services.kho_giay import don_vi_goc_to

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NL11")
    req = db.query(StockRequest).filter(StockRequest.loai == "XUAT").order_by(
        StockRequest.id.desc()).first()
    rl = next(l for l in req.lines if l.hang_loai == "giay")
    v = StockVoucher(ma="PXK-NL11", loai=VOUCHER_XUAT, request_id=req.id, kho_id=1,
                     ngay=_T0.date(), nguoi_lap_id=admin.id, trang_thai=VOUCHER_POSTED)
    db.add(v)
    db.flush()
    lot = StockLot(ma_lo="L-NL11", hang_loai="giay", hang_id=k0["hang_id"], kho_id=1,
                   ngay_nhap=_T0.date(), don_gia_nhap=50000, sl_ban_dau=100, sl_con_lai=100,
                   don_vi_goc="to", kho_rong=k0["kho_rong"], kho_dai=k0["kho_dai"])
    db.add(lot)
    db.flush()
    db.add(StockVoucherLine(voucher_id=v.id, request_line_id=rl.id, hang_loai="giay",
                            hang_id=k0["hang_id"], don_vi_goc="to", kho_rong=k0["kho_rong"],
                            kho_dai=k0["kho_dai"], lot_id=lot.id, so_luong=100, sl_goc=100))
    db.commit()
    nl = _nhap_lai(db, admin, cv, [{
        "hang_loai": "giay", "hang_id": k0["hang_id"], "dvt": don_vi_goc_to(), "so_luong": 10,
        "kho_rong": k0["kho_rong"] - 10, "kho_dai": k0["kho_dai"]}])
    [ln] = db.get(StockRequest, nl["id"]).lines
    assert ln.don_gia == 50000


def test_cho_tra_ca_khi_lenh_da_dong(db, orders, lsx_svc, admin, customer, monkeypatch):
    from app.services.san_xuat import dong_lenh

    def _chan(*_a, **_k):
        raise ValueError("Lệnh đã đóng")

    monkeypatch.setattr(dong_lenh, "chan_neu_da_dong", _chan)
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL12")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL12", ten="Mực tím", so_luong=5)
    ra = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 1}])
    assert ra["id"]


def test_loi_phan_loai_404_va_400(db, orders, lsx_svc, admin, customer):
    from app.services.san_xuat import vat_tu_nhap_lai as NL

    with pytest.raises(ValueError) as e404:
        NL.tao(db, user=admin, cong_viec_id=999999, lines=[], ghi_chu=None)
    assert not isinstance(e404.value, NL.VatTuNhapLaiError)
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL13")
    db.commit()
    with pytest.raises(NL.VatTuNhapLaiError):
        NL.tao(db, user=admin, cong_viec_id=cv.id, lines=[], ghi_chu=None)


def test_ngan_vat_tu_hien_yeu_cau_nhap_vua_gui(db, orders, lsx_svc, admin, customer):
    """Tổ vừa gửi yêu cầu nhập (kho chưa ghi sổ) ⇒ ngăn đã có dòng chứng từ đó, chỉ số lượng."""
    from app.services.san_xuat import board

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL20")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL20", ten="Mực xanh", so_luong=5)
    nl = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 2}])

    ct = board.chi_tiet_cong_viec(db, admin, _authz(db), cong_viec_id=cv.id)
    [r] = ct["vat_tu_cap"]["cac_nhap_lai"]
    assert (r["id"], r["ma"], r["trang_thai"]) == (nl["id"], nl["ma"], nl["trang_thai"])
    assert r["created_by_ten"] == admin.name
    [d] = r["dongs"]
    assert (d["ten"], d["dvt"], d["sl"]) == ("Mực xanh", "kg", 2)
    assert "don_gia" not in d


def test_kho_lam_yeu_cau_cua_to_thi_bao_ban_to(db, orders, lsx_svc, admin, customer, monkeypatch):
    """Kho đổi yêu cầu nhập của tổ ⇒ đẩy `san_xuat_cong_viec_changed` tới đúng tổ của việc."""
    from app.services.san_xuat import kho as K

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL21")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL21", ten="Mực vàng", so_luong=5)
    nl = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 1}])
    gui = []
    monkeypatch.setattr(K.hub, "gui", lambda ev, **kw: gui.append((ev, kw)))

    K.phat_su_kien_kho(db.get(StockRequest, nl["id"]), bao_nguoi_tao=False)

    [(ev, kw)] = gui
    assert ev["type"] == "san_xuat_cong_viec_changed"
    assert kw["to"] == [cv.department_id]


def test_yeu_cau_nhap_lai_gan_kho_da_xuat(db, orders, lsx_svc, admin, customer):
    """Tổ trả hàng ⇒ yêu cầu nhập mang sẵn kho đã xuất hàng cho việc (phiếu nhập mở ra đúng kho)."""
    from app.services.kho_giay import don_vi_goc_to

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NL22")
    ra = _nhap_lai(db, admin, cv, [{
        "hang_loai": "giay", "hang_id": k0["hang_id"], "dvt": don_vi_goc_to(), "so_luong": 5,
        "kho_rong": 800, "kho_dai": 1090}])
    assert db.get(StockRequest, ra["id"]).kho_id == 1       # `_phieu_xuat_khop_yeu_cau` xuất ở kho 1


def test_chua_xuat_gi_thi_khong_gan_kho(db, orders, lsx_svc, admin, customer):
    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL23")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL23", ten="Mực tím", so_luong=5)
    ra = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 1}])
    assert db.get(StockRequest, ra["id"]).kho_id is None


def test_phieu_nhap_ghi_so_nam_cung_yeu_cau(db, orders, lsx_svc, admin, customer):
    """Kho ghi sổ phiếu nhập ⇒ ngăn đặt phiếu đó vào đúng yêu cầu nhập sinh ra nó."""
    from app.services.san_xuat import board

    _to, cv = _mot_cv(db, orders, lsx_svc, admin, customer, ma="TO-NL24")
    db.commit()
    muc = _khai_them_vat_tu_vao_buoc(db, cv, ma="VT-NL24", ten="Mực hồng", so_luong=5)
    nl = _nhap_lai(db, admin, cv, [{"hang_loai": "vat_tu", "hang_id": muc.id, "dvt": "kg",
                                    "so_luong": 2}])
    _ghi_so_phieu_nhap(db, admin, nl["id"], 2)

    ct = board.chi_tiet_cong_viec(db, admin, _authz(db), cong_viec_id=cv.id)
    [r] = ct["vat_tu_cap"]["cac_nhap_lai"]
    [p] = r["cac_phieu"]
    assert p["ma"].startswith("PNK") and p["nguoi_nhap"] == admin.name and p["nhap_luc"]


# ------------------------------------------------ không trả quá số kho đã xuất (01/01/2027)
def _tra_to(k0, so, kr=800, kd=1090):
    from app.services.kho_giay import don_vi_goc_to

    return [{"hang_loai": "giay", "hang_id": k0["hang_id"], "dvt": don_vi_goc_to(), "so_luong": so,
             "kho_rong": kr, "kho_dai": kd}]


def test_tra_qua_so_kho_da_xuat_bi_chan(db, orders, lsx_svc, admin, customer):
    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NLQ1", so_to=135)
    with pytest.raises(ValueError, match="chỉ còn trả được 135 "):
        _nhap_lai(db, admin, cv, _tra_to(k0, 500))
    assert db.query(StockRequest).filter(StockRequest.vat_tu_tra_cong_viec_id.is_not(None)).count() == 0
    _nhap_lai(db, admin, cv, _tra_to(k0, 135))          # trả đúng hết thì được


def test_lan_tra_sau_tru_lan_tra_truoc_ke_ca_dang_cho_kho(db, orders, lsx_svc, admin, customer):
    from app.models.stock_request import REQ_CANCELLED

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NLQ2", so_to=135)
    ra = _nhap_lai(db, admin, cv, _tra_to(k0, 100))
    with pytest.raises(ValueError, match="chỉ còn trả được 35 "):
        _nhap_lai(db, admin, cv, _tra_to(k0, 36))
    _nhap_lai(db, admin, cv, _tra_to(k0, 35))
    with pytest.raises(ValueError, match="đã trả hết"):
        _nhap_lai(db, admin, cv, _tra_to(k0, 1))
    db.get(StockRequest, ra["id"]).trang_thai = REQ_CANCELLED   # kho hủy yêu cầu ⇒ trả lại được
    db.commit()
    _nhap_lai(db, admin, cv, _tra_to(k0, 100))


def test_hai_dong_cung_mon_cong_don(db, orders, lsx_svc, admin, customer):
    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NLQ3", so_to=135)
    with pytest.raises(ValueError, match="chỉ còn trả được 35 "):
        _nhap_lai(db, admin, cv, _tra_to(k0, 100) + _tra_to(k0, 100))


def test_tra_to_da_cat_so_theo_dien_tich(db, orders, lsx_svc, admin, customer):
    """Kho xuất tờ nguyên 800×1090, tổ trả tờ cắt đôi 400×1090 ⇒ trả được gấp đôi số tờ, không hơn."""
    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NLQ4", so_to=100)
    with pytest.raises(ValueError, match="chỉ còn trả được 200 "):
        _nhap_lai(db, admin, cv, _tra_to(k0, 201, 400, 1090))
    _nhap_lai(db, admin, cv, _tra_to(k0, 200, 400, 1090))


def test_tra_theo_kg_khong_lach_duoc_tran(db, orders, lsx_svc, admin, customer):
    """Đổi sang kg không thoát trần: 100 tờ C300 800×1090 nặng 26,16 kg."""
    from app.models.vat_lieu_kho import GiayNguyen

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NLQ5", so_to=100)
    g = db.get(GiayNguyen, k0["hang_id"])
    nang = 100 * 0.8 * 1.09 * float(g.gsm) / 1000
    dong = {"hang_loai": "giay", "hang_id": g.id, "dvt": "kg", "kho_rong": 800}
    with pytest.raises(ValueError, match="chỉ còn trả được"):
        _nhap_lai(db, admin, cv, [{**dong, "so_luong": round(nang + 1, 2)}])
    _nhap_lai(db, admin, cv, [{**dong, "so_luong": round(nang - 1, 2)}])


def test_da_xin_ma_kho_chua_xuat_thi_chua_tra_duoc(db, orders, lsx_svc, admin, customer):
    from app.models.stock_voucher import StockVoucher

    cv, k0 = _cv_giay_da_cap(db, orders, lsx_svc, admin, customer, "TO-NLQ6", so_to=135)
    db.query(StockVoucher).filter(StockVoucher.ma == "PXK-TO-NLQ6").one().trang_thai = "draft"
    db.commit()
    with pytest.raises(ValueError, match="Kho chưa xuất"):
        _nhap_lai(db, admin, cv, _tra_to(k0, 1))
