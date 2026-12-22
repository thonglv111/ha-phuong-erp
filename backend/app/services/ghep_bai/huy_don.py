"""Huỷ đơn kéo theo lệnh còn ở kế hoạch (spec 2026-12-23 mục 5.5).

Chạy SAU khi việc huỷ đơn đã ghi: mỗi lệnh một giao dịch riêng, lệnh nào không gỡ được thì nằm lại
kèm câu nói rõ vì sao. Không lỗi nào ở đây được làm hỏng thao tác huỷ đơn.
"""
from __future__ import annotations

import logging

from sqlalchemy import select

from ...models.lsx import TRANG_THAI_SUA_DUOC, TT_NHAP, Lsx
from ...realtime import hub
from ...repositories.audit_repo import AuditLogRepository
from ...repositories.bai_ghep_2_repo import BaiGhep2Repository
from ...repositories.document_sequence_repo import DocumentSequenceRepository
from ...repositories.notification_repo import NotificationRepository
from ...repositories.thue_gia_cong_repo import ThueGiaCongRepository
from ..bai_ghep_service import BaiGhepError
from ..giu_cho_service import GiuChoError
from ..lsx_service import LsxError
from ..sequence_service import SequenceService
from ..xep_lich.du_vat_tu import dung_giu_cho
from .ghep import GhepBaiService

_log = logging.getLogger(__name__)


class _GiuLai(Exception):
    """Lệnh phải nằm lại; chuỗi lỗi là lý do."""


def go_lenh_cua_don_huy(db, order, *, actor) -> list[str]:
    """Gỡ lệnh Nháp / Chờ bổ sung / Sẵn sàng của đơn vừa huỷ. Trả câu cho từng lệnh còn nằm lại."""
    lenhs = db.execute(
        select(Lsx.id, Lsx.ma)
        .where(Lsx.order_id == order.id, Lsx.trang_thai.in_(TRANG_THAI_SUA_DUOC))
        .order_by(Lsx.id)
    ).all()
    so_don, con_lai = order.order_no, []
    for lsx_id, ma in lenhs:
        da_rut: list[str] = []      # mã bài đã rút lệnh ra (đã commit, không quay lại được)
        try:
            _go_mot(db, lsx_id, so_don, actor, da_rut)
            continue
        except (_GiuLai, BaiGhepError, LsxError, GiuChoError) as e:
            ly_do = str(e)
        except Exception:  # noqa: BLE001 — huỷ đơn đã ghi, không được nổ ngược lên
            _log.exception("Không gỡ được lệnh %s của đơn huỷ %s", ma, so_don)
            ly_do = "máy không gỡ được, xoá tay ở Lệnh sản xuất"
        db.rollback()
        cau = (f"{ma} đã rút khỏi {da_rut[0]} nhưng chưa xoá được: {ly_do}" if da_rut
               else f"{ma} còn nguyên: {ly_do}")
        con_lai.append(cau)
        AuditLogRepository(db).create(
            actor_user_id=actor.id, action="cancel_order", target=f"order:{order.id}",
            detail=f"Hủy đơn {so_don}: {cau}")
    return con_lai


def _go_mot(db, lsx_id: int, so_don: str, actor, da_rut: list[str]) -> None:
    svc = GhepBaiService(db, BaiGhep2Repository(db), AuditLogRepository(db),
                         SequenceService(DocumentSequenceRepository(db)))
    lsx_svc = svc._lsx_svc()
    lsx = db.get(Lsx, lsx_id)
    if lsx is None:
        return
    if yc := svc._yeu_cau_xuat_con_hieu_luc(lsx_ids=[lsx_id]):
        raise _GiuLai(f"đã có yêu cầu xuất kho {yc[0][0]} còn hiệu lực — huỷ yêu cầu đó rồi xoá lệnh")
    tgc = ThueGiaCongRepository(db)
    viecs = tgc.viec_cua_lenh(lsx_id)
    if dat := tgc.dong_song_cua_viec([v.id for v in viecs]):
        raise _GiuLai(
            f"việc thuê ngoài đang nằm trong đơn gia công {', '.join(sorted(set(dat.values())))}")
    if (ghep := lsx_svc._ghep_cua(lsx)) is not None:
        bg = ghep[0]
        if bg.giu_cho_bat:
            _bao_nguoi_phu_trach(db, bg, lsx.ma, so_don)
            raise _GiuLai(
                f"còn trong {bg.ma}, bài đang giữ chỗ vật tư nên máy không tự nhả — nhả rồi rút lệnh")
        ma_bai = bg.ma
        svc.rut(bai_ghep_id=bg.id, lsx_id=lsx_id, actor=actor)
        da_rut.append(ma_bai)
        lsx = db.get(Lsx, lsx_id)
    if lsx.giu_cho_bat:
        dung_giu_cho(db).tat(lsx_id=lsx_id)
    for viec in viecs:
        db.delete(viec)
    lsx.trang_thai = TT_NHAP
    lsx_svc._roi_khay_xep_lich(lsx)
    lsx_svc.xoa(lsx_id=lsx_id, actor=actor)


def _bao_nguoi_phu_trach(db, bg, ma_lenh: str, so_don: str) -> None:
    nguoi = bg.nguoi_phu_trach_id
    if not nguoi:
        return
    NotificationRepository(db).add(
        user_id=nguoi, loai="don_huy_con_lenh",
        tieu_de=f"Đơn {so_don} đã huỷ, {ma_lenh} còn trong {bg.ma}",
        noi_dung="Bài đang giữ chỗ vật tư. Nhả giữ chỗ rồi rút lệnh khỏi bài.")
    hub.publish(nguoi, {"type": "notification_new"})
