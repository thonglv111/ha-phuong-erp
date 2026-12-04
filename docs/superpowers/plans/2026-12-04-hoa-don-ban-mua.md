# Hai module Hóa đơn bán và Hóa đơn mua: kế hoạch triển khai

> Dành cho agent thực thi: làm từng Task theo đúng thứ tự người điều phối giao. Bước dùng ô `- [ ]`.

**Mục tiêu:** tách hóa đơn ra thành hai module Kế toán.

- Hóa đơn bán là chứng từ bán:
  - gộp được nhiều đơn và nhiều lượt giao;
  - có dòng hàng;
  - được để trống số;
  - có thay thế và điều chỉnh.
- Hóa đơn mua là bản ghi riêng:
  - trỏ dòng đợt giao của nhiều phiếu mua;
  - có dòng dịch vụ sinh nợ;
  - lưu ba con số theo hóa đơn để đối chiếu.

**Kiến trúc:** backend theo `routers → services → repositories → DB`. Công nợ phải thu đọc bảng phần
`sales_invoice_parts`, khoá theo cặp (chứng từ, đơn), không đọc đầu chứng từ. Nợ hàng mua vẫn sinh
từ đợt giao. Nợ dịch vụ là loại khoản mới.

**Công nghệ:** FastAPI, SQLAlchemy, Postgres (dev) / SQLite (pytest); React, Vite, TS.

**Spec:**

- `docs/superpowers/specs/2026-12-04-hoa-don-ban-mua-design.md`. §11 là các quyết định cuối và thắng
  mọi đoạn trước nếu lệch.
- Phụ lục điểm chạm, có số dòng:
  - `docs/superpowers/specs/2026-12-04-hoa-don-ra-soat-cong-no.md`;
  - `docs/superpowers/specs/2026-12-04-hoa-don-ra-soat-don-ban-mua.md`.

Đọc spec, phụ lục và `AGENTS.md` trước khi làm.

## Luật chung (áp cho mọi Task)

**Nơi làm và git**

- Làm thẳng trong `D:\jobs\SVN`, nhánh `dev`. Không worktree, không đổi nhánh.
- **Không commit, không push, không `git stash`, không `git add -A`, không `git checkout -- <file>` lên
  file người khác.** Nhiều phiên khác đang sửa cùng thư mục.
- Chỉ sửa file thuộc Task của mình. Gặp file đang có thay đổi lạ của người khác thì sửa đúng vùng
  mình cần, không hoàn tác vùng khác.

**Migration**

- Viết vào `backend/app/db_migrations.py` theo khuôn `MIGRATIONS.append(("04xx_ten", _migrate_ten))`.
- Đầu Task, `grep` số lớn nhất rồi lấy số kế tiếp còn trống.
- Raw SQL đích danh cột, không ORM full-select.
- Đọc inspector trước lệnh ghi đầu tiên.
- Đổi unique thì DROP cả INDEX lẫn CONSTRAINT.
- Bảng và cột mới khai trong `docs/DB_SCHEMA.md`.

**Không đụng DB dev, chạy test có chọn lọc**

- Không chạy `python -c` hay script đụng DB trong `backend/`, vì nó trỏ Postgres dev thật.
- Không chạy `./init.ps1`, không chạy cả bộ pytest.
- Chạy `python -m pytest tests/<file> -q` từ `backend/` cho đúng file liên quan, và
  `npx tsc --noEmit` từ `frontend/`.

**Logic nghiệp vụ**

- Tiền gác ở router.
- Tên người do máy chủ gán từ tài khoản.
- Không tính ngầm: công thức đã có thì gọi lại, không chép.
- Mọi thao tác ghi gọi nhật ký với mã action khai ở `audit_registry.py`.
- Gửi và đổi trạng thái đẩy SSE (`backend/app/realtime.py`).

**Chữ và commit**

- Chữ UI tiếng Việt dễ hiểu.
- Commit, nếu người điều phối làm sau này, viết tiếng Việt và không có dòng ghi công AI.

**Báo cáo cuối Task**

- File đã sửa.
- Lệnh test đã chạy và kết quả nguyên văn dòng tóm tắt.
- Chỗ nào lệch spec và vì sao.

## Điểm dễ vỡ (phải có test)

1. Chứng từ gộp hai đơn của cùng khách, có cọc ở đơn A: cọc chỉ cấn phần của A; còn nợ của B không bị
   cọc A trừ.
2. Điều chỉnh âm sau khi đã thu đủ: tiền thừa nằm trong quỹ đơn hoặc tiền chờ trả lại, không biến
   mất. Tổng thu = nợ + quỹ.
3. Thay thế một chứng từ gốc ở kỳ đã khoá: báo cáo công nợ đến ngày trước ngày thay thế vẫn ra số cũ.
   Báo cáo sau ngày đó ra số mới. Hạn trả giữ theo gốc.
4. Một dòng đợt giao chia cho hai hóa đơn mua: tổng số lượng không vượt số nhận. Tiền đợt và nợ 331
   không đổi, không tính hai lần.
5. Hóa đơn dịch vụ có phiếu chi trỏ vào: còn nợ của hóa đơn về 0. Số dư 331 bằng nợ hàng + nợ dịch vụ
   − đã trả, không cộng trả trước hai lần.

---

### Task 1: Dữ liệu hóa đơn bán và chuyển dữ liệu cũ

**Files**

- Sửa:
  - `backend/app/models/accounting.py` (`SalesInvoice`; thêm `SalesInvoiceLine`, `SalesInvoicePart`);
  - `backend/app/db_migrations.py`;
  - `docs/DB_SCHEMA.md`.
- Tạo:
  - `backend/app/services/hoa_don_ban/__init__.py`;
  - `backend/app/services/hoa_don_ban/phan.py`;
  - `backend/app/services/hoa_don_ban/gia_tri_luot.py`.
- Test: `backend/tests/test_hoa_don_ban_du_lieu.py`.

**Làm theo §11.1–11.2 spec**

- Cột và bảng như spec.
- Trong migration này **giữ** các cột cũ trên đầu chứng từ: `order_id`, `delivery_trip_id`,
  `luot_xuat_tm_id`, `chiet_khau`, `ke_gia`, `ke_thue_*`.
  - Nới `order_id` thành nullable.
  - Task 3 gỡ các cột này khi không còn reader.
- Migration chuyển dữ liệu (raw SQL):
  - mỗi `sales_invoices` cũ được `ngay_chung_tu = invoice_date`, `ngay_tinh_han = invoice_date`,
    `loai = 'goc'`, `customer_id` từ đơn;
  - hóa đơn có `delivery_trip_id` hoặc `luot_xuat_tm_id`: dòng `hang` tính theo `gia_tri_luot.py`;
  - hóa đơn không gắn lượt: một dòng `khac` trỏ đơn, tiền bằng `amount_vnd`;
  - dựng phần với `chiet_khau`, `ke_gia`, `ke_thue_tndn`, `contact_id` lấy từ đầu cũ và đơn;
  - chuỗi rỗng ở ký hiệu và số đổi thành NULL; unique dựng lại.

**Giao diện cho Task sau**

- `gia_tri_luot.py`:
  - `gia_tri_theo_dong_luot(db, order_id) -> dict[tuple[int, str, int], GiaTriDong]`;
  - khoá là `(order_line_id, "trip" | "tm", luot_id)`;
  - `GiaTriDong` gồm `qty_giao`, `tien_truoc_thue`, `tien_thue`, `thanh_tien`, `chiet_khau`, `ke_gia`;
  - tách từ `_gia_tri_cong_don` (`services/hoa_don_theo_giao.py`) và `_cong_don`
    (`services/chi_ck_ke.py`); hai hàm cũ gọi lại hàm mới, không chép công thức;
  - tổng các lượt của một dòng khớp đúng kết quả cũ.
- `phan.py`:
  - `dung_lai_phan(db, invoice: SalesInvoice) -> list[SalesInvoicePart]`;
  - xoá phần cũ, gom dòng theo `order_id`, cập nhật tổng đầu chứng từ;
  - không commit.
- Hằng `TRANG_THAI_SINH_NO = "issued"` đặt ở `models/accounting.py`.

**Bước**

- [ ] Viết test đỏ:
  - `test_gia_tri_theo_dong_luot_khop_tong_cu`;
  - `test_dung_lai_phan_hai_don` (một chứng từ hai đơn ra hai phần, tổng khớp);
  - `test_migration_hoa_don_cu_thanh_chung_tu` (dựng dữ liệu cũ, chạy hàm migrate, kiểm dòng và
    phần; trường hợp không lượt ra dòng `khac`);
  - `test_so_rong_thanh_null`.
- [ ] Chạy test, thấy đỏ.
- [ ] Code model, migration, DB_SCHEMA, hai service.
- [ ] Chạy cho xanh: `python -m pytest tests/test_hoa_don_ban_du_lieu.py tests/test_schema_documented.py tests/test_accounting_migration.py -q`.

### Task 2: Ghi chứng từ bán gốc, quyền module, hàng chờ

**Files**

- Tạo:
  - `backend/app/services/hoa_don_ban/ghi.py`;
  - `backend/app/services/hoa_don_ban/hang_cho.py`;
  - `backend/app/repositories/hoa_don_ban_repo.py`;
  - `backend/app/routers/hoa_don_ban.py`;
  - `backend/app/schemas/hoa_don_ban.py`.
- Sửa:
  - `main.py` hoặc nơi include router;
  - `seed.py` (`MODULES`), `services/role_service.py` (`SCOPELESS_MODULES`);
  - `db_migrations.py` (chép quyền theo §11.7);
  - `audit_registry.py`, `services/thong_bao_man.py` (kênh `hoa_don_ban`), `doi_tuong_nhan.py` /
    nhóm SSE;
  - bốn điểm lượt thành "khách đã nhận" (§11.5): đẩy SSE `hoa_don_ban`.
- Test: `backend/tests/test_hoa_don_ban_api.py`.

**API**, tiền tố `/api/hoa-don-ban`, quyền `hoa_don_ban`:

| Phương thức | Đường | Quyền | Làm gì |
| --- | --- | --- | --- |
| GET | `/` | read | Lọc kỳ `tu_ngay`, `den_ngay`, `moc`; `q`, `loai`, `trang_thai`, `co_so`, `customer_id`, `order_id`; `page`, `size`; trả `items`, `total`, `facets` |
| GET | `/{id}` | read | Đầu, dòng, phần kèm đã thu và còn nợ từng phần, lịch sử |
| GET | `/luot-chua-ghi?customer_id=` | read | Lượt khách đã nhận còn phần chưa ghi, của mọi đơn đã chốt, kèm dòng gợi ý |
| GET | `/hang-cho` | read | Danh sách theo khách cho hàng chờ "đã giao chưa ghi" |
| POST | `/` | create | Tạo chứng từ gốc |
| PATCH | `/{id}` | update | Điền hoặc sửa ký hiệu, số, ngày hóa đơn, ghi chú; sửa dòng khi chưa có phiếu thu trỏ vào |
| POST | `/{id}/huy` | cancel | Huỷ, bắt lý do |

Dòng gợi ý của `/luot-chua-ghi` lấy từ `gia_tri_theo_dong_luot` trừ phần đã ghi.

**Luật ghi** (§4.2 và §11)

- Mọi dòng cùng khách.
- Đơn đã chốt.
- Ngày hóa đơn không ở tương lai, không trước ngày chốt, dùng `_ngay_vn`.
- Gọi `_chan_ky_khoa` theo `ngay_chung_tu`.
- Σ số lượng theo cặp (dòng đơn, lượt) không vượt số đã giao.
- Trần mỗi đơn = tổng đơn gồm VAT + điều chỉnh, dung sai 1 đ.
- Dòng `khac` ngoài trần: trả `canh_bao`, không chặn.
- Tiền dòng `hang` do máy tính từ số lượng × đơn giá dòng đơn; người ghi sửa được đơn giá.
- `ngay_tinh_han` và `due_date` theo §11.2. Gọi `dung_lai_phan`.

**Luật huỷ**

- Giữ luật cũ của `cancel_sales_invoice`: đã thu vẫn huỷ, tiền về quỹ đơn; đã chi CK/kê thì chặn.
- Chỉ huỷ khi `ngay_chung_tu` ở kỳ mở.

**Endpoint cũ** `POST/GET /api/accounting/sales-invoices`

- Giữ GET (danh sách theo đơn) nhưng trả theo phần.
- POST trả 410 kèm câu "Ghi hóa đơn ở mục Hóa đơn bán".

**Bước**

- [ ] Viết test đỏ:
  - `test_ghi_gop_hai_don_mot_khach`;
  - `test_chan_khac_khach`;
  - `test_chan_vuot_so_da_giao`;
  - `test_ban_khong_so_van_sinh_no`;
  - `test_dong_khac_chi_canh_bao`;
  - `test_dien_so_sau_khong_doi_han`;
  - `test_huy_da_thu_tien_ve_quy_don`;
  - `test_quyen_doc_moi_thay_tien`;
  - `test_luot_thuong_mai_trong_luot_chua_ghi`;
  - `test_hang_cho_rung_khi_ghi_du`;
  - `test_migration_chep_quyen_hoa_don_ban`.
- [ ] Chạy test, thấy đỏ.
- [ ] Code.
- [ ] Chạy cho xanh: file mới cùng `test_rbac_seed`, `test_audit_registry`,
  `test_hoa_don_ngay_chot_gio_vn`, `test_broadcast_theo_doi_tuong`.

### Task 3: Công nợ phải thu đọc phần; gỡ cột cũ

**Files:** mọi reader ở §1 "Phải thu" và "Báo cáo, hoa hồng…" của phụ lục công nợ, cùng §1 "Đơn bán:
service" của phụ lục đơn bán. Chính là:

- `services/accounting_service.py`:
  - `receivable_rows`, `_phan_bo_hoan`, `receivables_summary`;
  - thu theo hóa đơn, phiếu thu gộp, `_doi_chieu_dong_thu`, `chi_tiet_khoan_thu`;
  - `create_voucher_ck_ke`, `_chan_huy_khi_da_chi_ck`.
- `repositories/accounting_repo.py`: các hàm có số dòng trong phụ lục.
- Các file service và repository khác:
  - `order_repo.py`, `thuong_mai_repo.py`;
  - `don_hang_san_xuat.py`, `bao_cao_kinh_doanh.py`, `order_service.py`;
  - `thuong_mai/thu_tien.py`, `thuong_mai/hoa_don.py`.
- Công nợ, hoa hồng, chiết khấu/kê:
  - `hoa_hong_service.py`, `chi_ck_ke.py`, `ban_hang_cho_thu_chi.py`;
  - `bao_cao_cong_no.py` cùng Excel;
  - `cong_no_lien_he.py`, `deps.py:get_ar_balance`;
  - `cong_no_khoa_so_service.py`, `cong_no_khoa_ky.py`.
- Model và migration:
  - `models/accounting.py` (`_dong_thu_mac_dinh`; `PhieuChiCkKe.order_id`);
  - `db_migrations.py`: thêm `phieu_chi_ck_ke.order_id` và backfill; gỡ các cột cũ đầu chứng từ ở
    cuối Task.
- Test cũ trong danh sách phụ lục: sửa để dựng dữ liệu bằng chứng từ mới qua helper chung
  `tests/helpers_hoa_don_ban.py`, gồm `ghi_chung_tu(db, customer, [(order, line, trip, qty)…])`.

**Làm theo §11.2–11.4**

- Hằng sinh nợ thống nhất.
- Thu thừa vào quỹ đơn.
- Kiểm cặp (đơn, chứng từ) trên phiếu thu.
- Hoa hồng theo phần, đếm ngày từ `ngay_tinh_han`.
- CK/kê theo phần, so số đã thu thật.
- Snapshot khoá sổ dùng `ref_id` là id phần.

**Bước**

- [ ] Viết test đỏ trong `backend/tests/test_cong_no_theo_phan.py`:
  - `test_coc_chi_can_phan_cua_don` (điểm dễ vỡ 1);
  - `test_dieu_chinh_am_khong_mat_tien_thu` (điểm dễ vỡ 2, dựng dòng âm trực tiếp vì Task 4 chưa có);
  - `test_hoa_hong_theo_phan`;
  - `test_ck_ke_theo_phan_va_order_id`;
  - `test_phieu_thu_sai_cap_don_chung_tu_bi_chan`;
  - `test_bi_thay_the_tien_ve_quy_don`.
- [ ] Code reader, rồi gỡ cột cũ.
- [ ] Chạy cho xanh: `test_cong_no_theo_phan.py` và từng file test trong danh sách phụ lục phần phải
  thu.

### Task 4: Thay thế, điều chỉnh, giảm CK/kê theo tỷ lệ

**Files**

- Tạo: `services/hoa_don_ban/thay_the.py`, `services/hoa_don_ban/dieu_chinh.py`.
- Sửa:
  - `routers/hoa_don_ban.py`, `schemas/hoa_don_ban.py`;
  - `chi_ck_ke.py` (hàm giảm theo tỷ lệ §9b);
  - reader công nợ theo mốc ngày ở `bao_cao_cong_no.py` và `accounting_repo.py` (dùng
    `het_hieu_luc_tu`);
  - `audit_registry.py`.
- Gỡ nhãn mồ côi `*_sales_invoice_adjustment`.
- Test: `backend/tests/test_hoa_don_ban_thay_the_dieu_chinh.py`.

**API**

- `POST /api/hoa-don-ban/thay-the`:
  - nhận `goc_ids`, cùng khách;
  - dòng mới;
  - ký hiệu, số, ngày.
- `POST /api/hoa-don-ban/dieu-chinh`: mỗi dòng có `goc_line_id`, số lượng hoặc tiền dương hoặc âm.

**Luật**

- Theo §4.4 và §11.2.
- Điều chỉnh giảm số lượng thì CK/kê giảm cùng tỷ lệ.
- Chưa chi thì hạ khoản chờ.
- Đã chi thì phần thừa trừ vào tiền chờ trả lại của đơn, rồi cộng vào còn nợ. Ghi nhật ký. Không sửa
  phiếu chi cũ.

**Bước**

- [ ] Viết test đỏ:
  - `test_thay_the_nhieu_goc_cung_khach`;
  - `test_thay_the_goc_ky_khoa_bao_cao_cu_giu_so` (điểm dễ vỡ 3);
  - `test_han_tra_thay_the_theo_goc`;
  - `test_tien_thu_goc_can_sang_thay_the`;
  - `test_dieu_chinh_giam_tra_lai`;
  - `test_ck_ke_giam_ty_le_chua_chi`;
  - `test_ck_ke_giam_ty_le_da_chi_bu_tru`.
- [ ] Code.
- [ ] Chạy cho xanh: file mới, `test_bao_cao_cong_no`, `test_ke_toan_cong_no_theo_ky`, `test_chi_ck_ke`.

### Task 5: Dữ liệu và ghi hóa đơn mua

**Files**

- Sửa:
  - `models/purchase.py`: thêm `PurchaseInvoice`, `PurchaseInvoiceLine`, `purchase_attachments.purchase_invoice_id`;
  - `db_migrations.py`, `docs/DB_SCHEMA.md`;
  - `purchase_service.py`: `tinh_han_dot`, `_chot_han_dot`, các chặn ở §11.6, gỡ `gan_hoa_don` và
    phần hóa đơn của `_clean_dot_header`, `_to_request_out` trả danh sách hóa đơn chỉ đọc;
  - `routers/purchases.py`: gỡ endpoint `/invoice` và event `purchase_invoice_updated`;
  - `schemas/purchase.py`;
  - `routers/files.py` (tiền tố mới);
  - `seed.py`, `role_service.py`, `audit_registry.py`, chép quyền ở `db_migrations.py`.
- Tạo:
  - `services/hoa_don_mua/{__init__,ghi}.py`;
  - `repositories/hoa_don_mua_repo.py`;
  - `routers/hoa_don_mua.py`;
  - `schemas/hoa_don_mua.py`.
- **Không sửa** `accounting_service.py` hay `bao_cao_cong_no.py`: việc đó của Task 6.
- Test: `backend/tests/test_hoa_don_mua_api.py`.

**API**, tiền tố `/api/hoa-don-mua`, quyền `hoa_don_mua`:

| Phương thức | Đường | Quyền | Làm gì |
| --- | --- | --- | --- |
| GET | `/` | read | Lọc kỳ, `q`, `supplier_id`, `lech`, `trang_thai`, phân trang, `facets` |
| GET | `/{id}` | read | Chi tiết |
| GET | `/dong-chua-ghi?supplier_id=` | read | Dòng đợt giao còn số lượng chưa ghi, mọi phiếu mua của nhà cung cấp |
| POST | `/` | create | Tạo |
| PATCH | `/{id}` | update | Sửa |
| POST | `/{id}/huy` | cancel | Huỷ |

Kết quả trả về có `doi_chieu`: tổng dòng so với ba số gõ, kèm cờ `lech`.

**Migration chuyển dữ liệu**

- Cụm đợt cùng (phiếu mua, ký hiệu, số) thành một hóa đơn.
- Dòng sinh từ dòng đợt.
- Ba số gõ bằng tiền máy tính `gia_tri_cac_dot` (gọi qua raw SQL tương đương, hoặc hàm thuần không
  đụng ORM full-select).
- Nối file `hoa_don`.
- Sau đó gỡ ba cột hóa đơn trên `purchase_deliveries`.

**Bước**

- [ ] Viết test đỏ:
  - `test_hoa_don_mua_nhieu_phieu_cung_ncc`;
  - `test_chia_dong_dot_hai_hoa_don_khong_vuot` (điểm dễ vỡ 4, phần số lượng);
  - `test_tien_dong_hang_may_tinh`;
  - `test_lech_doi_chieu_chi_canh_bao`;
  - `test_han_dot_theo_hoa_don_som_nhat_va_chot_lai_khi_huy`;
  - `test_chan_xoa_dot_da_co_hoa_don`;
  - `test_chan_giam_so_duoi_da_ghi`;
  - `test_migration_cum_dot_thanh_hoa_don_mua`;
  - `test_file_hoa_don_mua_gac_quyen`;
  - `test_migration_chep_quyen_hoa_don_mua`.
- [ ] Code.
- [ ] Chạy cho xanh: file mới, `test_purchases_api`, `test_payables_api` (sửa phần `/invoice` cũ
  sang API mới), `test_payables_gia_file_batch`, `test_rbac_seed`, `test_schema_documented`.

### Task 6: Công nợ dịch vụ và phần phải trả còn lại

**Files**

- `models/accounting.py`: `payment_voucher_lines.purchase_request_id` nullable,
  `purchase_invoice_id`, CHECK.
- `db_migrations.py`, `docs/DB_SCHEMA.md`.
- `accounting_service.py`:
  - `_no_tung_dot`, `_co_dot_thieu_hoa_don` theo nghĩa mới;
  - `payables_summary`, `create_voucher`, `create_voucher_gop`, `_dong_chi_mac_dinh`;
  - danh sách khoản phải trả, hàng chờ chi.
- `purchase_service.han_muc_ncc`.
- `bao_cao_cong_no.py`: dòng 331, dịch vụ, `_can_theo_so_du`, cột số hóa đơn ghép.
- `bao_cao_cong_no_excel.py`, `cong_no_khoa_ky.py`, `cong_no_khoa_so_service.py`.
- Test: `backend/tests/test_cong_no_dich_vu.py`.

**Bước**

- [ ] Viết test đỏ:
  - `test_dich_vu_sinh_no_han_theo_hoa_don`;
  - `test_phieu_chi_tro_hoa_don_dich_vu_tru_con_no`;
  - `test_tran_phieu_chi_dich_vu`;
  - `test_so_du_331_khong_tinh_hai_lan` (điểm dễ vỡ 5);
  - `test_han_muc_ncc_gom_dich_vu`;
  - `test_thieu_hoa_don_theo_so_luong`;
  - `test_so_331_ghep_so_hoa_don`;
  - `test_khoa_ky_chan_phieu_chi_dich_vu`.
- [ ] Code.
- [ ] Chạy cho xanh: file mới, `test_payables_api`, `test_mg_0415_chot_cong_no_theo_ncc`,
  `test_phan_tuoi_cong_no`, `test_bao_cao_cong_no`, `test_seam_customer_finance`.

### Task 7: Giao diện Hóa đơn bán

Bố cục theo **phương án A** trong `docs/mockups/hoa-don-ban-mua-3-phuong-an.html`, chủ dự án chọn ngày
04/12/2026.

Màn ghi là ngăn phải hai bước, mở từ danh sách:

- **Bước 1:** chọn khách, rồi tích các lượt khách đã nhận còn phần chưa ghi. Lượt gom theo đơn, mỗi
  lượt mang mã phiếu xuất kho, ngày nhận, giá trị chưa ghi. Bấm "Tiếp".
- **Bước 2:**
  - dòng hàng máy điền sẵn; sửa được số lượng và đơn giá, thêm dòng khác;
  - ký hiệu, số, ngày hóa đơn để trống được, kèm câu giải thích bán không hóa đơn;
  - tổng từng đơn và tổng chứng từ;
  - nút "Quay lại" giữ nguyên các dòng đã sửa của lượt vẫn còn tích;
  - nút "Lưu".

Ngăn mở rộng được bằng cách kéo mép trái, theo luật ngăn chi tiết, để bảng dòng của chứng từ nhiều đơn
đỡ phải cuộn ngang.

- Mở từ hàng chờ "Đã giao chưa ghi" thì vào thẳng Bước 1 với khách và lượt đã chọn sẵn.
- Danh sách và ngăn chi tiết theo phần chung của mockup.
- Chữ chân bảng lấy theo `PhanTrangDayDu.tsx`, không theo câu mẫu.

**Files**

- Tạo `frontend/src/pages/ke-toan/hoa-don-ban/*`:
  - trang danh sách: `ThanhLoc`, `useCauHinhLuoi`, `PhanTrangDayDu`;
  - ngăn chi tiết có tab Dòng hàng / Phần theo đơn và tiền thu / Lịch sử;
  - màn ghi chứng từ;
  - hộp thay thế, điều chỉnh, huỷ;
  - hàng chờ.
- Sửa `api/client.ts`: thêm hàm, chỉ thêm khối mới, không sửa vùng của người khác.
- Sửa `Sidebar.tsx` (NAV), `AppShell.tsx` (route), `thongBaoMan.ts` (kênh), `PermissionMatrix.tsx`
  (§11.7).
- `DonHangBanPage.tsx`, theo spec §4.5:
  - bỏ hẳn chặng "Hóa đơn" (`invoiceStage`), dải tiến độ còn bốn chặng;
  - bỏ hẳn `InvoicePanel` cùng state và tải sổ hóa đơn;
  - bỏ `salesInvoices` khỏi `napTruocNganDon.ts`.
- Đổi liên kết sang module Hóa đơn bán, lọc theo đơn:
  - `TienDoDon.tsx`;
  - `ReceivablesDrawer.tsx` (bỏ `openOrderChang: "hoadon"`);
  - `QuyTrinhKinhDoanhPage.tsx` (ô "Ghi hóa đơn" trỏ màn mới);
  - `AppShell.tsx`.
- Màn kế toán khoá theo `invoice_id` (phụ lục đơn bán §1) đổi sang khoá phần (`sales_invoice_id` +
  `order_id`):
  - `AccountingReceivablesPage`, `ReceivablesDrawer`, `HoaDonConNoBlock`, `ThuTienHoaDon`;
  - `LapPhieuThuGop`, `HangChoThuDon`, `HangChoCkKe`;
  - `SoiHoaHong`, `SoChiTietDrawer`, `TabSaoKe`.
- Ô ngày dùng `ChonNgay`, ô tiền dùng `OGoDinhDang`.

**Bước**

- [ ] Sửa test FE có sẵn trong danh sách phụ lục.
- [ ] Thêm `hoa-don-ban/*.test.tsx`: danh sách gọi API với `page`, `size`, kỳ; màn ghi tích lượt điền
  dòng; bán không số hiện câu giải thích.
- [ ] Chạy cho xanh:
  - `npx tsc --noEmit`;
  - `npx vitest run src/pages/ke-toan src/pages/hoa-don-ban src/pages/napTruocNganDon.test.ts src/pages/QuyTrinhKinhDoanhPage.test.tsx src/pages/giao-hang`;
  - backend `test_ma_tran_quyen_khop_thanh_ben`, `test_giao_dien_khop_may_chu`.

### Task 8: Giao diện Hóa đơn mua và công nợ dịch vụ

**Files**

- Tạo `frontend/src/pages/ke-toan/hoa-don-mua/*`, cùng khuôn Task 7. Màn ghi cũng là ngăn phải hai
  bước, như phương án A bên bán:
  - Bước 1: chọn nhà cung cấp, tích các dòng đợt giao còn chưa ghi của mọi phiếu mua, gom theo phiếu
    mua rồi tới đợt.
  - Bước 2: dòng hàng, dòng dịch vụ, ba ô gõ, đối chiếu, đính file.

  Nội dung từng phần lấy theo mục 2.2 của mockup:
  - ba ô gõ;
  - dòng hàng chọn từ dòng đợt chưa ghi;
  - dòng dịch vụ;
  - dải đối chiếu lệch.
- Bỏ `InvoiceDialog.tsx`.
- Đổi:
  - `DeliveryDialog.tsx`, `PurchaseModals.tsx`, `NganDonMua.tsx`;
  - `HangChoMuaHang.tsx`, `DotConNoBlock.tsx`, `locCongNo.ts`;
  - `PurchaseRequestsPage.tsx`, `KhoDeNghiPage.tsx`, `suKienNhom.ts`.

  Theo spec §5.4, bỏ toàn bộ phần hóa đơn khỏi phiếu mua và đợt giao: ô ký hiệu, số, ngày, đính
  file hóa đơn, danh sách hóa đơn, nút ghi. Không thay bằng khối chỉ đọc.
- Rà màn đơn thương mại Hà Phương (`pages/**/thuong-mai*`, `services/thuong_mai/hoa_don.py`). Nếu còn
  chỗ ghi hóa đơn thì bỏ, giống ngăn Đơn hàng bán.
- Công nợ phải trả, hàng chờ chi, lập phiếu chi: dòng dịch vụ.
- `Sidebar.tsx`, `AppShell.tsx`, `PermissionMatrix.tsx`: phần `hoa_don_mua`.

**Bước**

- [ ] Sửa test FE có sẵn: `PayablesDrawer`, `PaymentVouchersPage`, `PaymentVoucherDialog`,
  `VouchersDrawer`, `VouchersTable`, `print`, `locCongNo`, `luoi-mua-hang`.
- [ ] Thêm test cho `hoa-don-mua`.
- [ ] Chạy cho xanh: `npx tsc --noEmit` và vitest các thư mục đã chạm.

### Task 9: Bấm thử luồng thật và tài liệu

- Bấm thử trên dev-browser, bằng chuột và phím thật:
  - ghi chứng từ gộp hai đơn;
  - bán không số;
  - thu tiền;
  - thay thế;
  - điều chỉnh;
  - ghi hóa đơn mua hai phiếu;
  - hóa đơn dịch vụ cùng phiếu chi.

  Dùng launcher SQLite như memory `bam-thu-tren-sqlite-khong-bat-docker`. Báo cáo theo
  `.agents/rules/testing.md`.
- Sửa và biên dịch các tài liệu, chụp lại ảnh theo phụ lục đơn bán §5 và `.agents/rules/pdf-docs.md`:
  - `huong-dan-su-dung-kinh-doanh.tex`;
  - `cau-hinh-he-thong.tex`.
- `huong-dan-ke-hoach-san-xuat.tex` không ảnh hưởng tài liệu.
- Sửa `docs/spec-dong-bo-misa.md` (§11.9).

## Thứ tự và song song

Tối đa hai agent một lúc, không chung file.

| Đợt | Việc |
| --- | --- |
| 1 | T1 ‖ T5 (mockup xong trước; T5 migration số 0500–0502; T5 không đụng `models/accounting.py`, chỉ thay chỗ đọc cột cũ ở `accounting_service.py`/`bao_cao_cong_no.py`) |
| 2 | T2 |
| 3 | T3 ‖ T7a. T7a gồm module Hóa đơn bán, bỏ hóa đơn khỏi ngăn đơn, sidebar và ma trận quyền cho cả hai module, liên kết. |
| 4 | T4 ‖ T8a. T8a gồm module Hóa đơn mua và bỏ hóa đơn khỏi phiếu mua. |
| 5 | T6, sửa luôn N+1 `hoa_don_cua_dot` trong `_no_tung_dot` |
| 6 | T7b ‖ T8b. T7b đổi các màn kế toán phải thu sang khoá theo phần. T8b làm dòng dịch vụ ở Công nợ phải trả và phiếu chi. |
| 7 | T9 |

`db_migrations.py`, `DB_SCHEMA.md`, `seed.py` và `audit_registry.py` có thể bị hai Task cùng chạm ở
đợt 3. Mỗi Task chỉ thêm khối của mình ở cuối file hoặc cuối mục, dùng Edit theo đoạn, không ghi đè
cả file.

Sau mỗi Task, người điều phối rà diff, chạy lại test của Task, và lưu bản vá
`git diff -- <file của Task>` vào scratchpad phòng phiên khác làm mất việc.

## Việc tồn sau T7a, gom vào T7b

- **Danh sách Hóa đơn bán thêm cột Còn nợ.** Hiện API danh sách trả `remaining_amount = 0`. Sau
  T3, máy chủ trả số thật theo phần.
- **`DongOut` thêm mã lượt.** Máy chủ thêm `luot_ma`: số phiếu xuất kho hoặc mã lượt thương mại. Tab
  Dòng hàng hiện cột Lượt.
- **Nút Sửa sửa được dòng.** Chỉ cho sửa khi chứng từ chưa có phiếu thu trỏ vào; máy chủ đã nhận
  `lines` ở PATCH.
- **Khung huỷ ghi đúng tên.** Khung huỷ chứng từ bán ghi "Huỷ chứng từ", không ghi "Hủy phiếu".
- **Bật Thay thế và Điều chỉnh.** Bật hai nút sau khi T4 có API.
