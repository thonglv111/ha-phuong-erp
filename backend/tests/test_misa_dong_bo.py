"""Nhập / xuất qua lại với MISA — năm file chắc chắn (30/11/2026, docs/spec-dong-bo-misa.md).

File test DỰNG TAY theo khuôn MISA (tiêu đề, dòng tiêu đề cột, dòng chân "Số dòng = N"), không
dùng file thật của kế toán: file thật chứa tên và công nợ của khách thật.
"""
from __future__ import annotations

from datetime import date, timedelta
from io import BytesIO

from openpyxl import Workbook, load_workbook

ADMIN = {"username": "admin", "password": "admin123"}
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _h(client) -> dict[str, str]:
    t = client.post("/api/auth/login", json=ADMIN).json()["access_token"]
    return {"Authorization": f"Bearer {t}"}


def _luu(wb) -> bytes:
    b = BytesIO()
    wb.save(b)
    return b.getvalue()


def _danh_sach(tieu_de: str, nhan_ma: str, nhan_ten: str, dong: list[list]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.append([tieu_de])
    ws.append([nhan_ma, nhan_ten, "Địa chỉ", "Nhóm KH, NCC", "Mã số thuế", "Điện thoại",
               "Ngừng theo dõi", "Chi nhánh"])
    for d in dong:
        ws.append(d)
    ws.append([f"Số dòng = {len(dong)}"])
    return _luu(wb)


def _vat_tu(nhom: list[tuple[str, list[list]]], *, co_loai: bool) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.append(["TỔNG HỢP TỒN KHO"])
    ws.append(["Từ ngày 01/01/2026 đến ngày 30/11/2026"])
    ws.append([None, "Mã hàng", "Tên hàng", "ĐVT"] + (["Loại hàng"] if co_loai else []))
    ws.append([])
    n = 0
    for kho, ds in nhom:
        ws.append([f"Tên kho : {kho} ({len(ds)} )"])
        for d in ds:
            ws.append([None, *d])
            n += 1
    ws.append([None, f"Số dòng = {n}"])
    return _luu(wb)


def _tong_hop(tk: str, nhan_ma: str, den: date, dong: list[tuple[str, str, int, int]]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.append(["TỔNG HỢP CÔNG NỢ"])
    ws.append([f"Tài khoản: {tk}; Loại tiền: Tổng hợp; Từ ngày 01/01/2026 đến ngày {den:%d/%m/%Y}"])
    ws.append([nhan_ma, nhan_ma.replace("Mã", "Tên"), "TK công nợ", "Số dư đầu kỳ", None,
               "Số phát sinh", None, "Số dư cuối kỳ", None])
    ws.append([None, None, None, "Nợ", "Có", "Nợ", "Có", "Nợ", "Có"])
    for ma, ten, no, co in dong:
        ws.append([ma, ten, tk, 0, 0, 0, 0, no, co])
    ws.append([f"Số dòng = {len(dong)}"])
    return _luu(wb)


def _nhap(client, h, duong: str, du_lieu: bytes, mode: str = "preview"):
    return client.post(f"/api/misa/{duong}?mode={mode}", files={"file": ("f.xlsx", du_lieu, XLSX)},
                       headers=h)


def _bang(noi_dung: bytes) -> list[tuple]:
    return [tuple(r) for r in load_workbook(BytesIO(noi_dung)).active.iter_rows(values_only=True)]


# ── khách hàng ─────────────────────────────────────────────────────────────────────────
def test_khach_giu_nguyen_ma_misa_va_bo_rao_form(client):
    h = _h(client)
    f = _danh_sach("DANH SÁCH KHÁCH HÀNG", "Mã khách hàng", "Tên khách hàng", [
        [" CT-247", "Công ty A ", " Q1", "", "0304422444-024", "C Phương 0912/0988 C Tâm", False,
         "Văn phòng Tổng công ty"],
        ["CT-247", "Công ty A chi nhánh", "", "", "123", "", True, ""],
    ])
    xem = _nhap(client, h, "khach-hang", f).json()
    assert (xem["hop_le"], xem["da_ghi"], xem["tao_moi"]) == (True, False, 2)
    assert client.get("/api/customers?q=Công ty A", headers=h).json()["total"] == 0

    ghi = _nhap(client, h, "khach-hang", f, "commit").json()
    assert (ghi["da_ghi"], ghi["tao_moi"]) == (True, 2)
    lai = _nhap(client, h, "khach-hang", f, "commit").json()
    assert (lai["tao_moi"], lai["cap_nhat"], lai["khong_doi"]) == (0, 0, 2)

    r = client.get("/api/misa/khach-hang.xlsx", headers=h)
    assert r.status_code == 200
    bang = _bang(r.content)
    assert bang[0][0] == "DANH SÁCH KHÁCH HÀNG"
    assert bang[1][0] == "Mã khách hàng"
    dong = {d[0]: d for d in bang[2:-1]}
    assert dong[" CT-247"][1:3] == ("Công ty A ", " Q1")  # dấu cách hai đầu giữ y file MISA
    assert dong[" CT-247"][4] == "0304422444-024"
    assert dong[" CT-247"][7] == "Văn phòng Tổng công ty"
    assert dong["CT-247"][6] is True
    assert bang[-1][0] == f"Số dòng = {len(bang) - 3}"


def test_khach_trung_ma_trong_file_la_loi(client):
    h = _h(client)
    f = _danh_sach("DANH SÁCH KHÁCH HÀNG", "Mã khách hàng", "Tên khách hàng", [
        ["K1", "A", "", "", "", "", False, ""], ["K1", "B", "", "", "", "", False, ""],
    ])
    kq = _nhap(client, h, "khach-hang", f, "commit").json()
    assert kq["hop_le"] is False and kq["da_ghi"] is False
    assert [l["dong"] for l in kq["loi"]] == [3, 4]


def test_file_sai_khuon_bao_422(client):
    h = _h(client)
    f = _danh_sach("DANH SÁCH NHÀ CUNG CẤP", "Mã nhà cung cấp", "Tên nhà cung cấp", [])
    r = _nhap(client, h, "khach-hang", f)
    assert r.status_code == 422
    assert "Mã khách hàng" in r.json()["detail"]


# ── nhà cung cấp ───────────────────────────────────────────────────────────────────────
def test_ncc_khong_can_email_lien_he_va_cho_trung_ten(client):
    h = _h(client)
    f = _danh_sach("DANH SÁCH NHÀ CUNG CẤP", "Mã nhà cung cấp", "Tên nhà cung cấp", [
        [" C-ANCA", "AN CA", "324 Tân Kỳ", "", "", "", False, "Văn phòng Tổng công ty"],
        ["C-ANCA", "AN CA", "", "", "0101360697", "024 3763 2552", True, ""],
    ])
    kq = _nhap(client, h, "nha-cung-cap", f, "commit").json()
    assert (kq["hop_le"], kq["tao_moi"]) == (True, 2), kq
    bang = _bang(client.get("/api/misa/nha-cung-cap.xlsx", headers=h).content)
    dong = {d[0]: d for d in bang[2:-1]}
    assert dong[" C-ANCA"][1] == "AN CA" and dong[" C-ANCA"][6] is False
    assert dong["C-ANCA"][6] is True


# ── danh mục vật tư ────────────────────────────────────────────────────────────────────
def test_vat_tu_moi_phai_co_loai_hang(client):
    h = _h(client)
    f = _vat_tu([("Kho NVL", [["G-1", "Giấy Couche", "Tờ"]])], co_loai=False)
    kq = _nhap(client, h, "vat-tu", f).json()
    assert kq["hop_le"] is False
    assert "Loại hàng" in kq["loi"][0]["ly_do"]


def test_vat_tu_nhap_gop_ma_hai_kho_va_xuat_lai(client):
    h = _h(client)
    f = _vat_tu([
        ("Kho NVL", [["G-1", "Giấy Couche 150", "Tờ", "Giấy"], ["M-1", "Mực đen", "Cuộn lạ", "Vật tư khác"]]),
        ("Kho CCDC", [["M-1", "Mực đen", "Cuộn lạ", ""]]),
    ], co_loai=True)
    kq = _nhap(client, h, "vat-tu", f, "commit").json()
    assert (kq["hop_le"], kq["tong_dong"], kq["tao_moi"]) == (True, 2, 2), kq
    assert [c["ly_do"][:15] for c in kq["canh_bao"]] == ['ĐVT "Cuộn lạ" (']

    r = client.get("/api/misa/vat-tu.xlsx", headers=h)
    bang = _bang(r.content)
    assert bang[0][0] == "TỔNG HỢP TỒN KHO"
    assert bang[2][1:5] == ("Mã hàng", "Tên hàng", "ĐVT", "Loại hàng")
    nhom = [d[0] for d in bang if d[0]]
    assert any(str(n).startswith("Tên kho : Chưa vào kho") for n in nhom)
    hang = {d[1]: d for d in bang[4:] if d[1] and not str(d[1]).startswith("Số dòng")}
    assert hang["G-1"][4] == "Giấy" and hang["M-1"][4] == "Vật tư khác"
    # ĐVT xuất ra giữ đúng chữ MISA: "Tờ" không thành "tờ", ĐVT lạ không mất.
    assert (hang["G-1"][3], hang["M-1"][3]) == ("Tờ", "Cuộn lạ")

    lai = _nhap(client, h, "vat-tu", r.content, "commit").json()
    assert (lai["tao_moi"], lai["cap_nhat"]) == (0, 0), lai


def test_vat_tu_dvt_chua_co_thi_tu_them_don_vi(client):
    """ĐVT chưa có trong danh mục ⇒ tự thêm đơn vị (mã sinh từ tên) và gắn vào mặt hàng (04/12/2026)."""
    from app.db import SessionLocal
    from app.models.don_vi_do import DonViDo
    from app.models.vat_lieu_kho import GiayNguyen, VatTuInAn

    h = _h(client)
    f = _vat_tu([("Kho NVL", [
        ["V-1", "Nhãn dán", "chiếc", "Vật tư khác"],
        ["V-2", "Tem bảo hành", "Chiếc", "Vật tư khác"],
        ["G-1", "Giấy Couche 150", "Ream", "Giấy"],
    ])], co_loai=True)

    thu = _nhap(client, h, "vat-tu", f).json()
    assert thu["hop_le"] is True and thu["da_ghi"] is False, thu
    assert [c["ly_do"] for c in thu["canh_bao"]] == [
        'ĐVT "chiếc" (2 mã) chưa có trong danh mục Đơn vị & quy đổi — sẽ thêm đơn vị mới mã "chiec".',
        'ĐVT "Ream" (1 mã) chưa có trong danh mục Đơn vị & quy đổi — sẽ thêm đơn vị mới mã "ream".',
    ]
    s = SessionLocal()
    try:
        assert s.query(DonViDo).filter(DonViDo.ma.in_(["chiec", "ream"])).count() == 0
    finally:
        s.close()

    kq = _nhap(client, h, "vat-tu", f, "commit").json()
    assert (kq["hop_le"], kq["tao_moi"]) == (True, 3), kq
    s = SessionLocal()
    try:
        dv = {d.ma: d for d in s.query(DonViDo).filter(DonViDo.ma.in_(["chiec", "ream"]))}
        assert (dv["chiec"].ten, dv["ream"].ten, dv["chiec"].ho) == ("chiếc", "Ream", "khac")
        vt = {v.ma: v.don_vi_gia for v in s.query(VatTuInAn).filter(VatTuInAn.ma.in_(["V-1", "V-2"]))}
        assert vt == {"V-1": "chiec", "V-2": "chiec"}
        assert s.query(GiayNguyen).filter_by(ma="G-1").one().don_vi_gia == "ream"
    finally:
        s.close()

    # Nhập lại: đơn vị đã có ⇒ không thêm nữa, không cảnh báo.
    lai = _nhap(client, h, "vat-tu", f, "commit").json()
    assert lai["canh_bao"] == [] and (lai["tao_moi"], lai["cap_nhat"]) == (0, 0), lai


def test_ma_don_vi_moi_bo_dau_va_tranh_trung():
    from app.services.don_vi_tu_them import ma_don_vi_moi

    da_co = {"cap", "m2"}
    assert ma_don_vi_moi("cặp", da_co) == "cap_2"
    assert ma_don_vi_moi("m2", da_co) == "m2_2"
    assert ma_don_vi_moi("Cuộn (lớn)", da_co) == "cuon_lon"
    assert ma_don_vi_moi("***", da_co) == "dv"
    assert len(ma_don_vi_moi("x" * 40, da_co)) == 24


# ── số dư công nợ ──────────────────────────────────────────────────────────────────────
def test_so_du_phai_thu_vao_dau_ky_va_nhap_lai_la_thay(client):
    h = _h(client)
    _nhap(client, h, "khach-hang", _danh_sach("DANH SÁCH KHÁCH HÀNG", "Mã khách hàng", "Tên khách hàng", [
        [" KH-MISA", "Khách MISA", "", "", "", "", False, ""],
    ]), "commit")
    ngay = date.today() - timedelta(days=10)
    f = _tong_hop("131", "Mã khách hàng", ngay, [(" KH-MISA", "Khách MISA", 5_000_000, 0)])
    kq = _nhap(client, h, "so-du/phai_thu", f, "commit").json()
    assert (kq["hop_le"], kq["tao_moi"], kq["tong_no"]) == (True, 1, 5_000_000), kq

    def _dong(tu: date, den: date) -> dict:
        bc = client.get("/api/accounting/reports/receivables",
                        params={"tu_ngay": tu.isoformat(), "den_ngay": den.isoformat()}, headers=h).json()
        return next(d for d in bc["items"] if d["ma"] == " KH-MISA")

    sau = _dong(ngay + timedelta(days=1), date.today())
    assert (sau["dau_no"], sau["ps_no"], sau["cuoi_no"]) == (5_000_000, 0, 5_000_000)
    trong = _dong(ngay - timedelta(days=5), date.today())
    assert (trong["dau_no"], trong["ps_no"]) == (0, 5_000_000)

    f2 = _tong_hop("131", "Mã khách hàng", ngay, [(" KH-MISA", "Khách MISA", 3_000_000, 0)])
    lai = _nhap(client, h, "so-du/phai_thu", f2, "commit").json()
    assert lai["thay_cu"] == 1
    assert _dong(ngay + timedelta(days=1), date.today())["dau_no"] == 3_000_000


def test_so_du_phai_tra_ma_chua_co_thi_tao_ncc(client):
    """File Tổng hợp thật có đối tượng không nằm trong file Danh sách ⇒ tạo theo mã + tên trên dòng."""
    h = _h(client)
    ngay = date.today() - timedelta(days=3)
    f = _tong_hop("331", "Mã nhà cung cấp", ngay, [("KHONG-CO", "Ai đó", 0, 1_000)])
    kq = _nhap(client, h, "so-du/phai_tra", f, "commit").json()
    assert (kq["hop_le"], kq["da_ghi"], kq["tong_co"]) == (True, True, 1_000), kq
    assert "KHONG-CO" in kq["canh_bao"][0]["ly_do"]
    bang = _bang(client.get("/api/misa/nha-cung-cap.xlsx", headers=h).content)
    assert any(d[0] == "KHONG-CO" and d[1] == "Ai đó" for d in bang)
    # File sổ 131 mà nhập vào 331 ⇒ sai khuôn.
    r = _nhap(client, h, "so-du/phai_tra", _tong_hop("131", "Mã nhà cung cấp", ngay, []))
    assert r.status_code == 422
