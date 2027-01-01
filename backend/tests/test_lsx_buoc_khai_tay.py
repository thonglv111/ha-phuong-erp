"""Bước NGOÀI dòng giấy: ĐƠN VỊ + SỐ do kế hoạch khai thẳng tại lệnh (10/09/2026).

Ghi kẽm CTP không chạm tờ giấy nào nên nó đứng ngoài chuỗi bù hao — số của nó không suy được từ
số hàng khách đặt. Số bản kẽm đổi theo số màu / số mặt / số bài của TỪNG đơn, lại còn ca cá biệt
(kẽm hỏng ghi lại 2 bản, khách sửa 1 màu, ghép chung bài nên chỉ gánh một nửa) — không công thức
chung nào nói hộ. Công thức sản lượng ra ở danh mục (`cong_doan.cong_thuc_san_luong`) GỠ 18/09/2026
(mg `0324`): khai tay ở đây là nguồn DUY NHẤT.

Nên drawer mở hai ô đơn vị + hai ô số cho đúng những bước ấy. Bài này soi CÁI GIÁ của việc mở:

  ① khai đủ cặp đơn vị ⇒ số của người khai sống qua mọi lần Lưu;
  ② xoá một ô đơn vị ⇒ bước trả ngay về cho danh mục (không cần cột cờ nào để gỡ);
  ③ số khai tay đi tới THẺ VIỆC của tổ, đúng cả đơn vị;
  ④ nửa cặp KHÔNG phải lời khai — bước tự thêm vẫn nối chuỗi giấy như cũ (hồi quy);
  ⑤ bước TRÊN dòng giấy gửi số lên vẫn bị chuỗi ngược ghi đè — mở cửa này không được thủng dòng giấy.
"""
from __future__ import annotations

from app.models.lsx import LB_MAY, LsxCongDoan
from app.models.san_xuat import SanXuatCongViec
from app.schemas.lsx import LsxCongDoanIn, XemTruocRoutingRow
from app.services.san_xuat import release

# Fixtures + helper luồng thật (đơn → lệnh → sẵn sàng → công đoạn ghi kẽm).
from tests.test_san_xuat_buoc_ngoai_dong import (  # noqa: F401
    _cd_ghi_kem,
    _to_ky_thuat,
)
from tests.test_xep_lich_service import (  # noqa: F401
    _hai_lsx_san_sang,
    _in_step,
    _nha_cho,
    admin,
    bg_svc,
    customer,
    db,
    lsx_svc,
    orders,
    xl_svc,
)


def _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, *, to_id):
    """Lệnh có bước Ghi kẽm CTP (chưa khai tay) đứng ĐẦU routing."""
    a, _b = _hai_lsx_san_sang(db, orders, lsx_svc, admin, customer)
    # Fixture chung giữ chỗ vật tư sẵn, mà giữ chỗ thì `replace_routing` chặn cứng (đúng luật).
    # Bài này soi ô số của bước chứ không soi cửa chặn ấy nên nhả chỗ ra — tương đương thao tác
    # "nhả chỗ ở màn Kế hoạch vật tư" mà chính câu báo lỗi chỉ đường tới.
    a.giu_cho_bat = False
    a.quy_cach_json = {**(a.quy_cach_json or {}), "so_kem": 4}
    cd = _cd_ghi_kem(db)
    dau = min(c.thu_tu or 0 for c in a.cong_doans)
    buoc = LsxCongDoan(
        lsx_id=a.id, thu_tu=dau - 1, ten="Ghi kẽm CTP", nhom="prepress", loai_buoc=LB_MAY,
        department_id=to_id, cong_doan_id=cd.id,
    )
    db.add(buoc)
    db.flush()
    db.expire(a, ["cong_doans"])
    lsx_svc._ap_chuoi_nguoc(a)
    db.commit()
    return a, buoc.step_key


def _rows(lsx, **doi_theo_key) -> list[LsxCongDoanIn]:
    """Payload REPLACE-ALL y như bảng routing gửi lên: mọi bước đang có, sửa vài ô theo `step_key`."""
    out = []
    for cd in sorted(lsx.cong_doans, key=lambda c: c.thu_tu):
        d = dict(
            step_key=cd.step_key, cong_doan_id=cd.cong_doan_id, ten=cd.ten, nhom=cd.nhom,
            loai_buoc=cd.loai_buoc, department_id=cd.department_id, may_id=cd.may_id,
            so_luong_vao=float(cd.so_luong_vao or 0), so_luong_ra=float(cd.so_luong_ra or 0),
            don_vi_vao=cd.don_vi_vao or "", don_vi_ra=cd.don_vi_ra or "",
        )
        d.update(doi_theo_key.get(cd.step_key, {}))
        out.append(LsxCongDoanIn(**d))
    return out


def _buoc(lsx, step_key) -> LsxCongDoan:
    return next(c for c in lsx.cong_doans if c.step_key == step_key)


# --- ① Khai đủ cặp: số của người khai sống qua mọi lần Lưu -----------------------------------
def test_khai_du_cap_don_vi_thi_so_go_tay_duoc_giu(
    db, orders, lsx_svc, admin, customer
):
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    # Trước khi khai: danh mục không còn công thức nào ⇒ bước đứng ở 0.
    assert float(_buoc(a, key).so_luong_ra or 0) == 0

    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="bai", don_vi_ra="kem", so_luong_vao=1, so_luong_ra=6)}))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (b.don_vi_vao, b.don_vi_ra) == ("bai", "kem")
    assert (float(b.so_luong_vao), float(b.so_luong_ra)) == (1.0, 6.0)

    # Lưu LẦN NỮA (không đổi gì) — đây đúng chỗ bản cũ nuốt số: `_ap_chuoi_nguoc` chạy ở MỌI cửa
    # làm số đổi, nên "giữ được lúc lưu" chưa chứng minh được gì nếu lần lưu sau kéo lại danh mục.
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(lsx_svc.get(a.id)))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (float(b.so_luong_vao), float(b.so_luong_ra)) == (1.0, 6.0)


def test_khai_tay_khong_con_loi_quy_doi_hay_dien_giai(
    db, orders, lsx_svc, admin, customer
):
    """Hai đầu đều là số người ta gõ ⇒ chẳng có phép đổi nào phải bắc cầu, cũng chẳng có công thức
    nào để diễn giải. `loi_quy_doi` + `san_luong_dien_giai` gỡ hẳn khỏi dòng bước (mg `0324`)."""
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="bai", don_vi_ra="kem", so_luong_vao=1, so_luong_ra=6)}))

    chi_tiet = lsx_svc.detail_dict(lsx_svc.get(a.id))
    hang = next(c for c in chi_tiet["cong_doans"] if c["step_key"] == key)
    assert hang["tren_dong_giay"] is False
    assert "loi_quy_doi" not in hang and "san_luong_dien_giai" not in hang
    assert "don_vi_san_luong" not in hang
    assert (hang["don_vi_vao"], hang["don_vi_ra"]) == ("bai", "kem")
    assert hang["so_luong_ra"] == 6


# --- ② Gỡ khai tay: xoá một ô đơn vị là xong --------------------------------------------------
def test_xoa_mot_o_don_vi_tra_buoc_ve_cho_danh_muc(db, orders, lsx_svc, admin, customer):
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="bai", don_vi_ra="kem", so_luong_vao=1, so_luong_ra=6)}))

    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        lsx_svc.get(a.id), **{key: dict(don_vi_ra="")}))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (b.don_vi_vao, b.don_vi_ra) == (None, None)


# --- ③ Số khai tay đi tới thẻ việc của tổ ------------------------------------------------------
def test_so_khai_tay_xuong_the_viec_cua_to(db, orders, lsx_svc, admin, customer):
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="bai", don_vi_ra="kem", so_luong_vao=1, so_luong_ra=6)}))

    goi = release.phat_hanh(db, lsx_ids={a.id}, actor=admin)
    db.commit()
    cv = db.query(SanXuatCongViec).filter_by(goi_id=goi.id, step_key=key).one()
    assert (cv.don_vi_vao, cv.don_vi_ra) == ("bai", "kem")
    assert (float(cv.so_luong_vao), float(cv.so_luong_ra)) == (1.0, 6.0)
    assert cv.dinh_muc_json["ngoai_dong"] is True


# --- ④⑤ Hai chỗ KHÔNG được xê dịch ------------------------------------------------------------
def test_nua_cap_don_vi_khong_phai_loi_khai(db, orders, lsx_svc, admin, customer):
    """Bước tự thêm giữa chuỗi vốn chỉ mang `don_vi_vao` rồi để lượt kế thừa nối vế RA. Nhận nửa
    cặp là bước ấy đứng lại ngoài dòng giấy và hao của nó biến mất khỏi số giấy phải mua, im lặng."""
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="bai", don_vi_ra="", so_luong_ra=6)}))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (b.don_vi_vao, b.don_vi_ra) == (None, None)     # kế thừa danh mục: ngoài dòng, để trống


def test_buoc_tren_dong_giay_van_bi_chuoi_nguoc_ghi_de(db, orders, lsx_svc, admin, customer):
    to = _to_ky_thuat(db, admin)
    a, _key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    in_key = _in_step(db, a.id).step_key
    vao_that = float(_buoc(a, in_key).so_luong_vao)

    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{in_key: dict(so_luong_vao=99, so_luong_ra=99, don_vi_vao="kem", don_vi_ra="kem")}))
    b = _buoc(lsx_svc.get(a.id), in_key)
    # In là bước cuối trên dòng giấy ⇒ ra chặng Thành phẩm (11/10/2026); client gửi "kem" vô hiệu.
    assert (b.don_vi_vao, b.don_vi_ra) == ("to", "cai")
    assert float(b.so_luong_vao) == vao_that


# --- ⑥ Đơn vị họ kẽm: số kẽm của lệnh thành kế hoạch của bước -----------------------------------
def _dat_ho(db, ma, ho):
    from app.models.don_vi_do import DonViDo
    dv = db.query(DonViDo).filter(DonViDo.ma == ma).first()
    if dv is None:
        dv = DonViDo(ma=ma, ten=ma, ho=ho)
        db.add(dv)
    dv.ho = ho
    db.commit()


def test_buoc_khai_tay_don_vi_ho_kem_lay_so_kem_cua_lenh(db, orders, lsx_svc, admin, customer):
    """Chọn đơn vị họ kẽm, số để 0 ⇒ máy chủ điền số vào = số ra = số kẽm của lệnh (4); số người
    đã gõ khác thì giữ."""
    _dat_ho(db, "kem", "kem")
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="kem", don_vi_ra="kem", so_luong_vao=0, so_luong_ra=0)}))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (float(b.so_luong_vao), float(b.so_luong_ra)) == (4.0, 4.0)

    # Người gõ 3 ⇒ giữ 3 qua lần Lưu sau, số vào không bị ép theo.
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        lsx_svc.get(a.id), **{key: dict(so_luong_vao=3, so_luong_ra=3)}))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (float(b.so_luong_vao), float(b.so_luong_ra)) == (3.0, 3.0)


def test_so_kem_doi_thi_buoc_chua_go_di_theo_buoc_da_go_giu(
    db, orders, lsx_svc, admin, customer
):
    from app.schemas.lsx import LsxQuyCachIn, LsxUpdateIn

    _dat_ho(db, "kem", "kem")
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="kem", don_vi_ra="kem", so_luong_vao=0, so_luong_ra=0)}))
    a = lsx_svc.get(a.id)
    kem_cu = int(a.quy_cach_json["so_kem"])
    assert kem_cu == 4 and float(_buoc(a, key).so_luong_ra) == 4.0
    muc_a = list(a.quy_cach_json.get("muc_a") or []) + ["185C", "186C"]

    a = lsx_svc.update(lsx_id=a.id, actor=admin, payload=LsxUpdateIn(
        quy_cach=LsxQuyCachIn(muc_a=muc_a, muc_b=a.quy_cach_json.get("muc_b") or [])))
    kem_moi = int(a.quy_cach_json["so_kem"])
    assert kem_moi != kem_cu
    b = _buoc(a, key)
    assert (float(b.so_luong_vao), float(b.so_luong_ra)) == (float(kem_moi), float(kem_moi))

    # Bước đã gõ khác số kẽm (7) thì đổi mực KHÔNG đụng tới.
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        lsx_svc.get(a.id), **{key: dict(so_luong_vao=7, so_luong_ra=7)}))
    a = lsx_svc.get(a.id)
    a = lsx_svc.update(lsx_id=a.id, actor=admin, payload=LsxUpdateIn(
        quy_cach=LsxQuyCachIn(muc_a=muc_a[:-2], muc_b=a.quy_cach_json.get("muc_b") or [])))
    assert int(a.quy_cach_json["so_kem"]) != kem_moi
    b = _buoc(a, key)
    assert (float(b.so_luong_vao), float(b.so_luong_ra)) == (7.0, 7.0)


def test_don_vi_ho_khac_khong_bi_dung_toi(db, orders, lsx_svc, admin, customer):
    _dat_ho(db, "bai", "bai")
    to = _to_ky_thuat(db, admin)
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=to.id)
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(
        a, **{key: dict(don_vi_vao="bai", don_vi_ra="bai", so_luong_vao=0, so_luong_ra=0)}))
    b = _buoc(lsx_svc.get(a.id), key)
    assert (float(b.so_luong_vao or 0), float(b.so_luong_ra or 0)) == (0.0, 0.0)


def _don_vi_kem(db, ma="kem", ten="bản kẽm"):
    from app.models.don_vi_do import DonViDo

    if db.query(DonViDo).filter(DonViDo.ma == ma).one_or_none() is None:
        db.add(DonViDo(ma=ma, ten=ten, ho="kem"))
        db.commit()


def test_chon_cong_doan_lam_kem_thi_dien_san_don_vi_ban_kem(
        db, orders, lsx_svc, admin, customer):
    """Công đoạn Trước In bỏ trống đơn vị ở danh mục (Ra kẽm) mà bước cũng trống thì xuống xưởng
    không ghi được sản lượng, trong khi lệnh vẫn báo đủ (31/12/2026)."""
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=_to_ky_thuat(db, admin).id)
    _don_vi_kem(db)
    m = lsx_svc.mac_dinh_buoc(lsx_id=a.id, cong_doan_id=_buoc(a, key).cong_doan_id)
    assert (m["don_vi_vao"], m["don_vi_ra"]) == ("kem", "kem")
    assert m["tren_dong_giay"] is False

    # Xem trước ngay lúc chọn cũng ra số kẽm, không xoá đơn vị vừa điền.
    xem = {r["step_key"]: r for r in lsx_svc.xem_truoc_routing(lsx_id=a.id, actor=admin, rows_in=[
        XemTruocRoutingRow(step_key=c.step_key, thu_tu=i, cong_doan_id=c.cong_doan_id, ten=c.ten, nhom=c.nhom,
                           loai_buoc=c.loai_buoc, department_id=c.department_id, may_id=c.may_id,
                           **(dict(don_vi_vao="kem", don_vi_ra="kem", so_luong_vao=0, so_luong_ra=0)
                              if c.step_key == key else {}))
        for i, c in enumerate(sorted(a.cong_doans, key=lambda c: c.thu_tu))])}
    assert (xem[key]["don_vi_ra"], xem[key]["so_luong_vao"], xem[key]["so_luong_ra"]) == ("kem", 4, 4)

    # Màn áp cặp đơn vị vừa lấy, bỏ trống số ⇒ máy chủ điền số kẽm của lệnh.
    lsx_svc.replace_routing(lsx_id=a.id, actor=admin, rows_in=_rows(a, **{key: dict(
        don_vi_vao="kem", don_vi_ra="kem", so_luong_vao=None, so_luong_ra=None)}))
    db.refresh(a)
    assert float(_buoc(a, key).so_luong_ra) == 4


def test_hai_don_vi_ho_kem_thi_de_trong_cho_nguoi_chon(
        db, orders, lsx_svc, admin, customer):
    a, key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=_to_ky_thuat(db, admin).id)
    _don_vi_kem(db)
    _don_vi_kem(db, "kem_nho", "bản kẽm nhỏ")
    m = lsx_svc.mac_dinh_buoc(lsx_id=a.id, cong_doan_id=_buoc(a, key).cong_doan_id)
    assert (m["don_vi_vao"], m["don_vi_ra"]) == (None, None)


def test_cong_doan_sau_in_bo_trong_don_vi_khong_bi_gan_kem(
        db, orders, lsx_svc, admin, customer):
    from app.models.cong_doan import CongDoan

    a, _key = _lenh_co_ghi_kem(db, orders, lsx_svc, admin, customer, to_id=_to_ky_thuat(db, admin).id)
    _don_vi_kem(db)
    dong_thung = CongDoan(ma="CD-DT-T", ten="Đóng thùng", nhom="finishing")
    db.add(dong_thung)
    db.commit()
    m = lsx_svc.mac_dinh_buoc(lsx_id=a.id, cong_doan_id=dong_thung.id)
    assert (m["don_vi_vao"], m["don_vi_ra"]) == (None, None)
