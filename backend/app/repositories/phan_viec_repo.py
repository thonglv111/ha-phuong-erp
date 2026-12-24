"""Truy vấn của phân việc: chứng từ nguồn theo lô id, việc, người, và quan hệ cha con giữa các bảng.
Không chứa công thức nghiệp vụ."""
from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import exists, select, update
from sqlalchemy.orm import Session, selectinload

from ..db import Base
from ..models.department import Department
from ..models.order import STATUS_ORDERED, Order
from ..models.phan_viec import PhanViec, PhanViecDoLai, PhanViecKhau, PhanViecKhauBan, PhanViecNhan
from ..models.purchase import (
    DPR_DONE, DPR_IN_PURCHASE, DPR_OPEN, PR_APPROVED, PR_CANCELLED, PR_PARTIALLY_RECEIVED, PR_PURCHASED,
    PR_RECEIVED, DepartmentPurchaseRequest, PurchaseDelivery, PurchaseRequest,
)
from ..models.quotation import STATUS_ACCEPTED, STATUS_CONVERTED_TO_ORDER, Quote
from ..models.role import RolePermission
from ..models.stock_request import REQ_DONE, REQUEST_FULFILLABLE, StockRequest
from ..models.user import User

#: `loai_nguon -> (cột mã, trạng thái còn sinh được việc)`. Ra khỏi tập này là nguồn đã hủy hay bị kéo
#: về trước mốc: việc dở dang bị hủy chứ không tính là làm xong.
_NGUON = {
    "bao_gia": (Quote.id, Quote.quote_number, Quote.status, (STATUS_ACCEPTED, STATUS_CONVERTED_TO_ORDER)),
    "don_hang_ban": (Order.id, Order.order_no, Order.status, (STATUS_ORDERED,)),
    "yeu_cau_mua_hang": (DepartmentPurchaseRequest.id, DepartmentPurchaseRequest.code,
                         DepartmentPurchaseRequest.status, (DPR_OPEN, DPR_IN_PURCHASE, DPR_DONE)),
    "don_mua_hang": (PurchaseRequest.id, PurchaseRequest.code, PurchaseRequest.status,
                     (PR_APPROVED, PR_PURCHASED, PR_PARTIALLY_RECEIVED, PR_RECEIVED)),
    "yeu_cau_kho": (StockRequest.id, StockRequest.ma, StockRequest.trang_thai,
                    (*REQUEST_FULFILLABLE, REQ_DONE)),
}


class PhanViecRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def trang_thai_bao_gia(self, ids: Sequence[int]) -> dict[int, str]:
        return {i: s for i, s in self.db.execute(
            select(Quote.id, Quote.status).where(Quote.id.in_(ids))).all()}

    def don_ban(self, ids: Sequence[int]) -> list[Order]:
        return list(self.db.scalars(
            select(Order).where(Order.id.in_(ids)).options(selectinload(Order.lines))))

    def yeu_cau_mua(self, ids: Sequence[int]) -> list[DepartmentPurchaseRequest]:
        return list(self.db.scalars(
            select(DepartmentPurchaseRequest).where(DepartmentPurchaseRequest.id.in_(ids))))

    def yeu_cau_kho(self, ids: Sequence[int]) -> list[StockRequest]:
        return list(self.db.scalars(
            select(StockRequest).where(StockRequest.id.in_(ids)).options(selectinload(StockRequest.lines))))

    def nguon_con_song(self, loai: str, ids: Sequence[int]) -> dict[int, str]:
        """`{id: mã chứng từ}` của các nguồn còn sinh được việc.

        Khóa dòng nguồn (Postgres) để hai giao dịch không cùng sinh một việc. `FOR NO KEY UPDATE`: chèn
        dòng con (khóa KEY SHARE trên cha) không bị chặn, nên hai bên cùng thêm dòng không khóa chéo nhau."""
        if loai == "dot_nhan_hang":  # đợt nhận không có mã riêng, sống theo đơn mua
            return {i: f"{ma} đợt {so}" for i, ma, so in self.db.execute(
                select(PurchaseDelivery.id, PurchaseRequest.code, PurchaseDelivery.seq_no)
                .join(PurchaseRequest, PurchaseRequest.id == PurchaseDelivery.purchase_request_id)
                .where(PurchaseDelivery.id.in_(ids), PurchaseRequest.status != PR_CANCELLED)
                .order_by(PurchaseDelivery.id).with_for_update(key_share=True))}
        cot_id, cot_ma, cot_tt, song = _NGUON[loai]
        q = select(cot_id, cot_ma).where(cot_id.in_(ids), cot_tt.in_(song))
        return {i: ma for i, ma in self.db.execute(q.order_by(cot_id).with_for_update(key_share=True))}

    # --- quan hệ cha con giữa các bảng chứng từ (chỗ nghe chung) ------------------------------

    def cot_cua(self, bang: str, ids: Sequence[int], cot: Sequence[str]) -> list[tuple]:
        """`(id, cột 1, cột 2...)` của các dòng."""
        t = Base.metadata.tables[bang]
        return [tuple(r) for r in self.db.execute(select(t.c.id, *(t.c[c] for c in cot)).where(t.c.id.in_(ids)))]

    def con_cua(self, bang: str, cot: str, ids: Sequence[int]) -> list[int]:
        t = Base.metadata.tables[bang]
        return list(self.db.scalars(select(t.c.id).where(t.c[cot].in_(ids))))

    def cot_theo_dieu_kien(self, bang: str, dieu_kien, cot: Sequence[str]) -> list[tuple]:
        """Như `cot_cua` nhưng theo mệnh đề WHERE của một câu UPDATE/DELETE hàng loạt sắp chạy."""
        t = Base.metadata.tables[bang]
        q = select(t.c.id, *(t.c[c] for c in cot))
        if dieu_kien is not None:
            q = q.where(dieu_kien)
        return [tuple(r) for r in self.db.execute(q)]

    # --- việc và cấu hình ----------------------------------------------------------------------

    def co_khai_nhan(self) -> bool:
        """Có vai nhận nào được khai, hoặc còn việc đã sinh từ trước."""
        return bool(self.db.scalar(select(exists(select(PhanViecNhan.id)) | exists(select(PhanViec.id)))))

    def nhan(self) -> dict[str, PhanViecNhan]:
        return {n.loai_chung_tu: n for n in self.db.scalars(select(PhanViecNhan))}

    def khau(self) -> dict[str, tuple[bool, int | None]]:
        """`{khâu: (đang bật, id bản cấu hình mới nhất)}`; khâu chưa ai sửa thì không có."""
        return {k: (bat, ban) for k, bat, ban in self.db.execute(
            select(PhanViecKhau.khau, PhanViecKhau.bat, PhanViecKhauBan.id)
            .outerjoin(PhanViecKhauBan, (PhanViecKhauBan.khau_id == PhanViecKhau.id)
                       & (PhanViecKhauBan.so_ban == PhanViecKhau.so_ban)))}

    def noi_dung_ban(self, ban_id: int | None) -> dict:
        ban = self.db.get(PhanViecKhauBan, ban_id) if ban_id else None
        return ban.noi_dung if ban else {}

    def viec(self, viec_id: int) -> PhanViec | None:
        return self.db.get(PhanViec, viec_id)

    def viec_cua_nguon(self, loai: str, ids: Sequence[int]) -> list[PhanViec]:
        """Khóa dòng (Postgres): người đang nhận việc phải chờ máy đo xong rồi ghi theo `seq` mới."""
        return list(self.db.scalars(
            select(PhanViec).where(PhanViec.loai_nguon == loai, PhanViec.nguon_id.in_(ids))
            .order_by(PhanViec.id).with_for_update().execution_options(populate_existing=True)))

    def viec_dang_giu(self, user_ids: Sequence[int]) -> list[PhanViec]:
        return list(self.db.scalars(
            select(PhanViec).where(PhanViec.nguoi_id.in_(user_ids), PhanViec.trang_thai == "da_giao")
            .with_for_update().execution_options(populate_existing=True)))

    def them(self, viec: PhanViec) -> PhanViec:
        self.db.add(viec)
        self.db.flush()
        return viec

    def ghi_neu_con(self, viec: PhanViec, seq: int, gia_tri: dict) -> bool:
        """Ghi đè CHỈ khi việc còn đúng số `seq` người gọi đã đọc."""
        n = self.db.execute(
            update(PhanViec).where(PhanViec.id == viec.id, PhanViec.seq == seq).values(**gia_tri)
            .execution_options(synchronize_session=False)).rowcount
        self.db.expire(viec)
        return n == 1

    # --- phép đo lỗi, chờ đo lại ---------------------------------------------------------------

    def ghi_do_lai(self, loai: str, ids: Sequence[int], loi: str) -> None:
        co = {d.ban_ghi_id: d for d in self.db.scalars(
            select(PhanViecDoLai).where(PhanViecDoLai.loai == loai, PhanViecDoLai.ban_ghi_id.in_(ids)))}
        for i in ids:
            if i in co:
                co[i].loi = loi
            else:
                self.db.add(PhanViecDoLai(loai=loai, ban_ghi_id=i, loi=loi))
        self.db.flush()

    def cho_do_lai(self, gioi_han: int) -> list[PhanViecDoLai]:
        """Ít lần hỏng trước, để một chứng từ hỏng mãi không chiếm chỗ của cả lượt."""
        return list(self.db.scalars(
            select(PhanViecDoLai).order_by(PhanViecDoLai.so_lan, PhanViecDoLai.id).limit(gioi_han)
            .with_for_update(skip_locked=True)))

    def bo_do_lai(self, dong: PhanViecDoLai) -> None:
        self.db.delete(dong)
        self.db.flush()

    # --- người ---------------------------------------------------------------------------------

    def ten_nguoi(self, ids: Sequence[int]) -> dict[int, str]:
        return {i: ten or tk for i, ten, tk in self.db.execute(
            select(User.id, User.name, User.username).where(User.id.in_(ids)))}

    def nguoi(self, ids: Sequence[int]) -> dict[int, tuple[int | None, bool]]:
        """`{id: (vai, còn làm việc)}`."""
        return {i: (vai, bat) for i, vai, bat in self.db.execute(
            select(User.id, User.role_id, User.is_active).where(User.id.in_(ids)))}

    def nguoi_chia(self, vai_id: int) -> set[int]:
        """Người chia việc của một vai: trưởng phòng của những người giữ vai; không có thì trưởng phòng
        cấp trên; vẫn không có thì người được sửa Quy trình duyệt."""
        phong = {i: (cha, truong) for i, cha, truong in self.db.execute(
            select(Department.id, Department.parent_id, Department.head_user_id))}
        o_phong = set(self.db.scalars(
            select(User.department_id).where(User.role_id == vai_id, User.is_active.is_(True))))
        da_xet: set[int] = set()
        while o_phong := {p for p in o_phong if p in phong and p not in da_xet}:
            da_xet |= o_phong
            truong = {phong[p][1] for p in o_phong if phong[p][1] is not None}
            if truong:
                con_lam = set(self.db.scalars(
                    select(User.id).where(User.id.in_(truong), User.is_active.is_(True))))
                if con_lam:
                    return con_lam
            o_phong = {phong[p][0] for p in o_phong}
        return set(self.db.scalars(
            select(User.id).join(RolePermission, RolePermission.role_id == User.role_id)
            .where(RolePermission.module_key == "quy_trinh_duyet", RolePermission.can_update.is_(True),
                   User.is_active.is_(True))))
