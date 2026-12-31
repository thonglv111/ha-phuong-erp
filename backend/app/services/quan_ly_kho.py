"""Người quản lý từng kho — chỉ In Hà Phương, cờ `dieu_chuyen_hai_buoc`
(docs/design-ha-phuong-30-11-2026.md phần 5, "kho nào người nấy giữ").

- Kho đã khai người quản lý: chỉ người đó lập, ghi sổ, huỷ phiếu kho của kho đó (nhập mua, xuất bán, xuất
  sản xuất, điều chuyển). Có quyền kho phạm vi "tất cả" cũng không được làm ở kho người khác giữ.
- Kho chưa khai ai: như cũ, ai có quyền kho cũng làm được.
- Quản trị làm được ở mọi kho. Quản trị = người sửa được danh mục Kho (`dm_kho_hang:update`): người đó vốn
  tự gán mình làm người quản lý được, chặn họ không thêm an toàn gì.
- Cờ tắt (Sao Việt Nhật): không kiểm gì.
"""
from __future__ import annotations

from sqlalchemy.orm import Session

from ..phan_he import DIEU_CHUYEN_HAI_BUOC, KHO_GON, tat


def bat() -> bool:
    return not tat(DIEU_CHUYEN_HAI_BUOC)


def hai_buoc() -> bool:
    """Chuyển kho phải chờ kho nhận bấm nhập. Bật `kho_gon` thì chuyển là sang kho kia luôn."""
    return bat() and tat(KHO_GON)


def la_quan_tri(db: Session, user) -> bool:
    from ..repositories.rbac_repo import RoleRepository
    from .rbac_service import AuthorizationService

    return AuthorizationService(RoleRepository(db)).can(user, "dm_kho_hang", "update")


def giu_kho(db: Session, user, kho_id: int) -> bool:
    """Đứng tên quản lý kho này, hoặc kho chưa khai ai. Quản trị KHÔNG được tính: họ sửa được sổ mọi kho,
    nhưng không phải người đứng ở kho đưa hàng ra."""
    from ..repositories.kho_hang_repo import KhoHangRepository

    ql = KhoHangRepository(db).quan_ly_cua(kho_id)
    return not ql or user.id in ql


def duoc_lam_o_kho(db: Session, user, kho_id: int | None) -> bool:
    """`user` None = hệ thống tự làm (luồng nội bộ) ⇒ không chặn."""
    if not bat() or user is None or kho_id is None:
        return True
    from ..repositories.kho_hang_repo import KhoHangRepository

    ql = KhoHangRepository(db).quan_ly_cua(kho_id)
    if not ql or user.id in ql:
        return True
    return la_quan_tri(db, user)


def loi_khong_quan_ly(db: Session, kho_id: int) -> str:
    from ..repositories.kho_hang_repo import KhoHangRepository

    ten = KhoHangRepository(db).ten_theo_ids([kho_id]).get(kho_id) or "kho này"
    return f"Chỉ người quản lý {ten} mới lập và ghi sổ phiếu của kho đó."
