"""Danh mục Kho hàng — KHAI BÁO kho (master data nhẹ).

Chỉ khai báo kho (mã / tên / vị trí / ghi chú) để đổ ra navbar và về sau gắn vận
hành (nhập / xuất / tồn). Bản này KHÔNG kèm tồn kho. Bảng MỚI → create_all tự dựng
(không cần migration; migration chỉ cho ALTER cột bảng cũ). Đặt tên `kho_hang` để
KHÔNG đụng bảng `warehouses` cũ (đã gỡ) có thể còn sót với schema khác.
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    false as sa_false,
    true as sa_true,
)
from sqlalchemy.orm import Mapped, mapped_column

from ..db import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


#: KHO THÀNH PHẨM của hệ thống (12/10/2026, mg 0398) — cùng khuôn các mục cố định `HT-xx` của Mục thu
#: chi: một dòng có sẵn, mã cố định, KHÔNG xoá / ngừng dùng / đổi tên được (`KhoHangService`). Vẫn là
#: dòng thật trong bảng (lô tồn trỏ khoá ngoại vào), nên sửa vị trí / ghi chú / vị trí cất vẫn được.
#: Mã không theo dạng `KHO-####` ⇒ `next_ma()` bỏ qua nó.
MA_KHO_THANH_PHAM = "KHO-TP"
TEN_KHO_THANH_PHAM = "Kho thành phẩm"


class KhoHang(Base):
    """1 dòng = 1 kho đã khai báo (vd "Kho thành phẩm")."""

    __tablename__ = "kho_hang"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    ma: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    ten: Mapped[str] = mapped_column(String(150), nullable=False)          # "Kho thành phẩm"
    vi_tri: Mapped[str | None] = mapped_column(String(255), nullable=True)  # "Tầng 1 — xưởng A"
    ghi_chu: Mapped[str | None] = mapped_column(String(500), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_true(), default=True)
    #: Kho hàng thương mại (13/11/2026, chỉ In Hà Phương, mg 0477): ô Kho xuất của đơn thương mại chỉ liệt
    #: kê kho có cờ này. Ô tick chỉ hiện khi bật phân hệ `thuong_mai`.
    la_kho_thuong_mai: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_false(), default=False)
    #: Kho chứa thành phẩm (31/12/2026, chỉ In Hà Phương, mg 0555): ngoài `KHO-TP`, thành phẩm vào và giao từ kho có
    #: cờ này. Chỉ đọc khi bật `kho_gon` (`services/kho_thanh_pham.py`).
    chua_thanh_pham: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_false(), default=False)
    #: Kho nằm ở đâu: `xuong` | `van_phong` (31/12/2026, chỉ In Hà Phương, mg 0555). Kế hoạch vật tư đọc để tách tồn
    #: ở xưởng và ở văn phòng. Trống = chưa khai, tồn kho đó không vào cột nào.
    noi_kho: Mapped[str | None] = mapped_column(String(12), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )


class KhoHangQuanLy(Base):
    """Người quản lý của MỘT kho (In Hà Phương, cờ `dieu_chuyen_hai_buoc`, docs/design-ha-phuong-30-11-2026.md
    phần 5): chỉ người quản lý của kho mới lập và ghi sổ phiếu kho đó. Kho chưa khai ai thì như cũ. Bảng
    MỚI ⇒ create_all tự dựng."""

    __tablename__ = "kho_hang_quan_ly"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kho_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("kho_hang.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )

    __table_args__ = (UniqueConstraint("kho_id", "user_id", name="uq_kho_hang_quan_ly"),)


class KhoViTri(Base):
    """1 dòng = 1 VỊ TRÍ cất (kệ/ô) đã khai của MỘT kho. Danh sách này để khai lô chọn từ dropdown
    thay vì gõ tự do (`stock_lots.vi_tri`/`stock_voucher_lines.vi_tri` vẫn là chuỗi — chỉ dùng danh
    sách này làm GỢI Ý/chọn, không ràng buộc cứng để không vỡ dữ liệu cũ). Bảng MỚI → create_all tự
    dựng, KHÔNG cần migration."""

    __tablename__ = "kho_vi_tri"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    kho_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("kho_hang.id", ondelete="CASCADE"), index=True, nullable=False
    )
    ma: Mapped[str] = mapped_column(String(60), nullable=False)   # "Kệ A - Ô 1", "Tầng 2 lô 3"…
    ghi_chu: Mapped[str | None] = mapped_column(String(255), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sa_true(), default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, nullable=False
    )

    __table_args__ = (
        # Không trùng tên vị trí trong CÙNG một kho (khác kho được trùng).
        UniqueConstraint("kho_id", "ma", name="uq_kho_vi_tri_kho_ma"),
    )
