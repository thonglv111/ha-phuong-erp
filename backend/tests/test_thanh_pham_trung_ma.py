"""Hai người chốt đơn cùng lúc: cùng tính ra một mã thành phẩm thì người sau lấy mã kế tiếp."""
from __future__ import annotations

from app.db import SessionLocal
from app.models.vat_lieu_kho import VatTuInAn
from app.services import thanh_pham_khai_bao as tp


def test_ma_vua_bi_nguoi_khac_lay_thi_dung_ma_ke_tiep(client, monkeypatch):
    with SessionLocal() as db:
        db.add(VatTuInAn(ma="TP-00001", la_thanh_pham=True, ten="Người trước", don_gia=0))
        db.commit()
    that = tp._ma_ke_tiep
    lan = {"n": 0}

    def ma_cu_mot_lan(db):
        # Lần đầu trả đúng mã người khác vừa lấy — như khi đọc danh sách trước lúc họ commit.
        lan["n"] += 1
        return "TP-00001" if lan["n"] == 1 else that(db)

    monkeypatch.setattr(tp, "_ma_ke_tiep", ma_cu_mot_lan)
    with SessionLocal() as db:
        db.add(VatTuInAn(ma="GHI-TRUOC", ten="Việc đang ghi dở", don_gia=0))
        db.flush()
        obj = tp._khai_moi(db, customer_id=None, ten="Người sau", dvt="cái",
                           order_id=None, order_line_id=None)
        assert obj.ma == "TP-00002"
        db.commit()
    with SessionLocal() as db:
        ma = {r.ma for r in db.query(VatTuInAn).filter(VatTuInAn.ma.in_(
            ["TP-00001", "TP-00002", "GHI-TRUOC"]))}
        assert ma == {"TP-00001", "TP-00002", "GHI-TRUOC"}
