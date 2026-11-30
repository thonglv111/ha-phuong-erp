"""Đẩy thông báo "ca làm việc của bạn vừa bị đổi" tới đúng người bị đổi.

Tách khỏi service vì có tới **5 đường** đổi ca (lưới phân ca · panel Gán ca · gán hàng loạt ·
sửa hồ sơ NV · gỡ mốc) nằm ở hai service khác nhau — mỗi chỗ tự viết một kiểu đẩy là bắt đầu
lệch nhau (chỗ gộp, chỗ bắn từng dòng; chỗ đếm, chỗ không).

Nguyên tắc sản phẩm (CLAUDE.md): thông báo NỘI BỘ phải REAL-TIME — badge tự nhảy + toast tức
thì, không bắt người ta F5.
"""
from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar

from .realtime import hub

# Cờ "đang xem trước, đừng báo" — gắn theo NGỮ CẢNH của lượt gọi chứ không tráo hàm của cả tiến trình.
# Bản cũ (employee_excel `_im_lang_neu_xem_truoc`) gán đè `employee_service.push_shift_changes` bằng
# `lambda logs: ...`: (1) chỗ gọi thêm `db=` từ 29/09 làm lambda nổ TypeError ⇒ nhập Excel nhân sự có
# dòng SỬA người cũ ra 500 ở bước xem trước (prod 30/11/2026); (2) trong lúc một người xem trước, mọi
# luồng khác đổi ca thật cũng mất thông báo vì biến module là của chung.
_TAT_BAO: ContextVar[bool] = ContextVar("tat_bao_doi_ca", default=False)


@contextmanager
def tat_bao_doi_ca(tat: bool = True) -> Iterator[None]:
    """Trong khối `with`, `push_shift_changes` của CHÍNH lượt gọi này không đẩy gì. `tat=False` = no-op."""
    token = _TAT_BAO.set(tat)
    try:
        yield
    finally:
        _TAT_BAO.reset(token)


def push_shift_changes(logs, db=None) -> tuple[int, int]:
    """Đẩy SSE cho các dòng `EmployeeShiftChangeLog` VỪA GHI. Trả `(đã báo, chưa báo được)`.

    ⚠️ **Gọi SAU `commit()`.** Bắn trước là báo cho người lao động một thay đổi còn có thể
    rollback ngay sau đó — mất niềm tin vào chuông nhanh hơn là không có chuông.

    Gộp theo NGƯỜI, mỗi người MỘT sự kiện dù bị đổi 30 ngày: lưới phân ca hay được bấm Lưu cả
    tháng một lần, bắn từng dòng là 30 toast liên tiếp vào mặt một người.

    `notified_user_id = None` nghĩa là nhân viên **không có tài khoản đăng nhập** (công nhân
    xưởng) ⇒ không có chỗ nào để nhận. Đếm riêng để màn Khai ca nói thẳng "N người chưa báo
    được" thay vì im lặng bỏ qua — chốt của chủ 28/07/2026.
    """
    if _TAT_BAO.get():
        return 0, 0
    by_user: dict[int, int] = {}
    not_notified = 0
    for log in logs:
        uid = getattr(log, "notified_user_id", None)
        if uid is None:
            not_notified += 1
            continue
        by_user[uid] = by_user.get(uid, 0) + 1
    for uid, n in by_user.items():
        hub.publish(uid, {"type": "shift_changed", "count": n})
    # Chấm đỏ Chấm công ĐÍCH DANH người bị đổi ca (không cần quyền màn — thợ xưởng vẫn phải biết).
    if db is not None and by_user:
        from .services.thong_bao_man import bao

        bao(db, kenh="cham_cong", loai="doi_ca",
            actor_id=getattr(logs[0], "actor_user_id", None), nguoi_nhan=list(by_user))
    return sum(by_user.values()), not_notified
