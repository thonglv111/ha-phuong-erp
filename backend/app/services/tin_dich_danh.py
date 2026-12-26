"""Tin bật nổi gửi đích danh thì nằm lại ở Hộp thư (27/12).

SSE chỉ tới người đang mở phần mềm. Mỗi hàm ở đây ghi dòng cho đúng những người đã nhận tin nổi, đi
đường có sẵn (`thong_bao_man.bao`, bảng `notifications` cũ khi câu do nơi phát soạn). Gọi SAU khi
nghiệp vụ đã commit. Câu không bao giờ chứa số tiền. Việc đã có dòng khác (quy trình duyệt, "bàn
giao tới tổ", "KCS báo lỗi") thì không ghi thêm. Bảng đối chiếu từng sự kiện:
`.tham-khao-qt-mold/anh-cua-minh/hop-thu-tin-noi.md`.
"""
from __future__ import annotations

from collections.abc import Iterable
from datetime import date

from sqlalchemy import delete
from sqlalchemy.orm import Session

from ..models.notification import Notification
from ..realtime import hub
from ..repositories.notification_repo import NotificationRepository
from .thong_bao_man import bao, kenh_to

#: Dòng "đang tới đâu" của một yêu cầu kho: mỗi người mỗi yêu cầu giữ một dòng mới nhất.
KHO_TIEN_DO = "kho_tien_do"


def ngay_cong(db: Session, user_id: int | None, loai: str, ngay: date, *, actor_id: int | None) -> None:
    if user_id is not None:
        bao(db, kenh="cham_cong", loai=loai, actor_id=actor_id, nguoi_nhan=user_id, ma=f"{ngay:%d/%m/%Y}")


def may_bi_thu_hoi(db: Session, user_id: int | None, *, actor_id: int | None) -> None:
    if user_id is not None:
        bao(db, kenh="cham_cong", loai="may_cham_cong_thu_hoi", actor_id=actor_id, nguoi_nhan=user_id)


def phieu_luong(db: Session, loai: str, user_ids: Iterable[int], *, nam: int, thang: int) -> None:
    """`actor_id` để trống: người công bố cũng phải thấy phiếu của chính mình."""
    bao(db, kenh="luong", loai=loai, actor_id=None, nguoi_nhan=user_ids, ma=f"{thang:02d}/{nam}")


def hen_chuyen_toi(db: Session, user_id: int, so: int, *, actor_id: int | None) -> None:
    bao(db, kenh="khach_hang", loai="cham_soc_chuyen_toi", actor_id=actor_id, nguoi_nhan=user_id, ma=str(so))


def bao_hong_lai(db: Session, user_ids: Iterable[int], ma_phieu: str) -> None:
    bao(db, kenh="ky_thuat_may", loai="bao_hong_lai", actor_id=None, nguoi_nhan=user_ids, ma=ma_phieu)


def bao_hong_ket_qua(db: Session, user_id: int, ma: str, *, da_lap_phieu: bool,
                     actor_id: int | None) -> None:
    bao(db, kenh="ky_thuat_may", loai="bao_hong_tiep_nhan" if da_lap_phieu else "bao_hong_tu_choi",
        actor_id=actor_id, nguoi_nhan=user_id, ma=ma)


def giao_viec(db: Session, *, user_id: int | None, department_id: int | None, lsx_ma: str | None,
              actor_id: int | None) -> None:
    if user_id is not None and department_id:
        bao(db, kenh=kenh_to(department_id), loai="viec_duoc_giao", actor_id=actor_id,
            nguoi_nhan=user_id, ma=lsx_ma)


def ban_giao(db: Session, res: dict, *, actor_id: int | None) -> None:
    """Hai tin chưa có dòng nào: bên nhận đã xác nhận (tổ giao) và hàng sẵn sàng mang đi gia công
    (người lập phiếu giao). Lần giao mới hay vừa sửa đã có "bàn giao hàng tới tổ" ở bàn tổ nhận."""
    nguoi = res.get("notify_user_ids") or []
    if res.get("su_kien") == "xac_nhan" and res.get("nguon_department_id"):
        bao(db, kenh=kenh_to(res["nguon_department_id"]), loai="ban_giao_xac_nhan", actor_id=actor_id,
            nguoi_nhan=nguoi, ma=res.get("lsx_ma"))
    elif res.get("su_kien") == "san_sang_giao":
        bao(db, kenh="thue_gia_cong", loai="ban_giao_gia_cong", actor_id=actor_id, nguoi_nhan=nguoi,
            ma=res.get("lsx_ma"))


def kcs_dat(db: Session, res: dict, *, actor_id: int | None) -> None:
    """Kết quả kiểm không có lỗi. Có lỗi thì bàn tổ đã có dòng "KCS báo lỗi"."""
    so_loi = res.get("so_loi_cua_to", res.get("so_loi")) or 0
    if so_loi == 0 and res.get("department_id"):
        bao(db, kenh=kenh_to(res["department_id"]), loai="kcs_ket_qua", actor_id=actor_id,
            nguoi_nhan=res.get("notify_user_ids") or [], ma=res.get("lsx_ma"))


def may_hu_to_khac(db: Session, department_ids: Iterable[int], ma: str | None) -> None:
    """Một dòng cho mỗi tổ đang chạy việc trên máy (cả người xem bàn tổ, đúng nơi tin nổi đã tới)."""
    for to in sorted({t for t in department_ids if t}):
        bao(db, kenh=kenh_to(to), loai="may_hu_to_khac", actor_id=None, ma=ma)


def kho_tien_do(db: Session, *, user_id: int, request_id: int, ma: str, cau: str) -> None:
    db.execute(delete(Notification).where(
        Notification.user_id == user_id, Notification.loai == KHO_TIEN_DO,
        Notification.link_id == request_id))
    NotificationRepository(db).add(user_id=user_id, loai=KHO_TIEN_DO, tieu_de=cau, noi_dung=ma,
                                   link_loai="kho_mine", link_id=request_id)
    hub.publish(user_id, {"type": "notification_new"})


def giao_hang(db: Session, user_id: int, cau: str, *, link_loai: str, link_id: int | None) -> None:
    """Tin giao hàng có câu riêng (kho chuẩn bị xong, kho hủy…)."""
    NotificationRepository(db).add(user_id=user_id, loai="giao_hang", tieu_de="Giao hàng",
                                   noi_dung=cau[:500], link_loai=link_loai, link_id=link_id)
    hub.publish(user_id, {"type": "notification_new"})
