"""Tự thêm đơn vị vào danh mục Đơn vị & quy đổi khi NHẬP FILE gặp ĐVT chưa có (04/12/2026).

Chủ dự án chốt: mọi đường nhập file có cột ĐVT (nhập MISA, nhập Excel danh mục Giấy / Vật tư khác /
Thành phẩm / Hàng thương mại, nhập kho tạo mã mới) gặp ĐVT lạ thì tự thêm đơn vị và tự sinh mã, không
bắt người dùng sang danh mục Đơn vị khai trước rồi nhập lại.

Đơn vị tự thêm: tên = đúng chữ trong file, loại đo "khac", chưa có cặp quy đổi; mã sinh từ tên (bỏ dấu,
chữ thường). Tên đang trùng ở hai đơn vị thì KHÔNG thêm đơn vị thứ ba, vì không biết người dùng muốn
đơn vị nào (`DonViDoRepository.ma_theo_ten` cũng bỏ tên trùng khỏi bảng tra).

Lớp này chỉ `add` + `flush`, KHÔNG commit: nơi gọi đang chạy trong giao dịch của lượt nhập, xem trước
hoặc có lỗi thì rollback cả đơn vị mới theo.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import date

from ..models.don_vi_do import DonViDo
from ..repositories.audit_repo import AuditLogRepository
from ..van_ban import bo_dau

#: Rộng cột `don_vi_do.ma`.
DAI_MA = 24
#: Rộng cột `don_vi_do.ten`.
DAI_TEN = 60


def khoa_dvt(s: str | None) -> str:
    return unicodedata.normalize("NFC", s or "").strip().lower()


def ma_don_vi_moi(ten: str, da_co: set[str]) -> str:
    """Mã cho đơn vị tự thêm: tên bỏ dấu, chữ thường, ký tự lạ thành `_`, tối đa 24 ký tự. Trùng mã
    đã có thì nối `_2`, `_3`… Ghi luôn mã mới vào `da_co`."""
    goc = re.sub(r"[^a-z0-9]+", "_", bo_dau(ten)).strip("_")[:DAI_MA] or "dv"
    ma, n = goc, 1
    while ma in da_co:
        n += 1
        duoi = f"_{n}"
        ma = goc[:DAI_MA - len(duoi)] + duoi
    da_co.add(ma)
    return ma


class TuThemDonVi:
    """Tra chữ ĐVT ra mã đơn vị; chưa có thì thêm. Một đối tượng cho một lượt nhập."""

    def __init__(self, db, *, actor_id: int | None, nguon: str) -> None:
        self.db = db
        self.actor_id = actor_id
        self.nguon = nguon                      # "nhập từ MISA", "nhập Excel"… — ghi vào nhật ký
        rows = list(db.query(DonViDo).all())
        self._ma = {(d.ma or "").strip().lower() for d in rows}
        dem: dict[str, int] = {}
        self._theo_ten: dict[str, str] = {}
        for d in rows:
            t = khoa_dvt(d.ten)
            if t and (d.ma or "").strip():
                dem[t] = dem.get(t, 0) + 1
                self._theo_ten[t] = d.ma.strip().lower()
        self._ten_trung = {t for t, n in dem.items() if n > 1}
        for t in self._ten_trung:
            self._theo_ten.pop(t, None)
        #: Đơn vị đã thêm trong lượt: `[(mã, tên)]`, theo thứ tự gặp.
        self.da_them: list[tuple[str, str]] = []

    def tra(self, chu: str | None) -> str | None:
        """Mã của chữ ĐVT — đúng mã thì giữ, đúng tên (duy nhất) thì đổi ra mã. Không có ⇒ None."""
        k = khoa_dvt(chu)
        if not k:
            return None
        if k in self._ma:
            return k
        return self._theo_ten.get(k)

    def la_ten_trung(self, chu: str | None) -> bool:
        return khoa_dvt(chu) in self._ten_trung

    def ma_se_them(self, chu: str) -> str | None:
        """Mã sẽ dùng nếu thêm đơn vị cho `chu` (không ghi gì). None khi đã có, trùng tên, hoặc rỗng."""
        if not khoa_dvt(chu) or self.tra(chu) is not None or self.la_ten_trung(chu):
            return None
        return ma_don_vi_moi(chu.strip(), set(self._ma))

    def dam_bao(self, chu: str | None) -> str | None:
        """Mã của chữ ĐVT; chưa có thì THÊM đơn vị mới (flush, ghi nhật ký) rồi trả mã. Rỗng, dài quá
        cột tên, hoặc tên đang trùng ở hai đơn vị ⇒ None (để nơi gọi báo như cũ)."""
        ma = self.tra(chu)
        if ma is not None:
            return ma
        ten = (chu or "").strip()
        if not ten or len(ten) > DAI_TEN or self.la_ten_trung(ten):
            return None
        ma = ma_don_vi_moi(ten, self._ma)
        dv = DonViDo(ma=ma, ten=ten, ho="khac", hieu_luc_tu=date.today(), active=True)
        self.db.add(dv)
        self.db.flush()
        self._theo_ten[khoa_dvt(ten)] = ma
        self.da_them.append((ma, ten))
        AuditLogRepository(self.db).create(
            actor_user_id=self.actor_id, action="create_don_vi", target=f"don_vi_do:{dv.id}",
            detail=f"Thêm đơn vị {ma} ({ten}) ({self.nguon})", commit=False)
        return ma
