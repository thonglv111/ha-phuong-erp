# Rà soát logic đơn bán và đơn mua cho hai module hóa đơn (04/12/2026)

Phụ lục của `2026-12-04-hoa-don-ban-mua-design.md`. Do agent rà đọc code, chưa chạy gì. BE tính từ
`backend/app/`, FE tính từ `frontend/src/`.

## 1. Điểm chạm

### Đơn bán: model

- `models/accounting.py:354-416` `SalesInvoice`:
  - `order_id` (:365) đang NOT NULL và được đọc khắp nơi.
  - `invoice_symbol/number` (:371-372) và `invoice_date` (:373) đang NOT NULL.
  - Unique `uq_sales_invoice_symbol_number` (:358). `db_migrations.py:7517` tạo unique INDEX, model
    khai CONSTRAINT, nên phải DROP cả hai dạng.
  - `chiet_khau/ke_gia/ke_thue_*` (:390-393) đang ở đầu chứng từ.
- `PaymentReceiptLine` (:605) và `PaymentReceipt.sales_invoice_id` (:448) đã mang cặp (đơn, hóa
  đơn). `_dong_thu_mac_dinh` (:695-718) suy đơn từ `hd.order_id`.
- `PhieuChiCkKe` (:333) chỉ có `sales_invoice_id`. Đọc ở `da_chi_ck_ke` (`accounting_repo.py:998`)
  và `create_voucher_ck_ke` (`accounting_service.py:1719`).

### Đơn bán: service

- Trong `accounting_service.py`:
  - `create_sales_invoice` (:2117-2222), `cancel_sales_invoice` (:2224);
  - `_luot_giao_ghi_hoa_don` (:2014), `list_order_sales_invoices` (:2051), `_sales_invoice_out` (:1958);
  - `chi_tiet_khoan_thu` (:3255), `create_sales_invoice_receipt` (:3058), `create_receipt_gop` (~:3120);
  - `_chan_huy_khi_da_chi_ck` (:3310).
- Đọc phần (chứng từ, đơn):
  - `receivable_rows` (:398-485), `_phan_bo_hoan` (:488);
  - `hoa_hong_service.py:89-95,149`, `chi_ck_ke.py:84-135`, `ban_hang_cho_thu_chi.py:51-127`;
  - `bao_cao_cong_no.py:245,303-345,459,557,575-620`;
  - `cong_no_lien_he.py:56`, `cong_no_khoa_so_service.py:172`.
- SQL tổng hóa đơn theo đơn:
  - `accounting_repo.py:943-1042,1303,1429-1441,1489`;
  - `order_repo.py:115-123` (`_hoa_don_x100`, dùng ở `_hoan_tat` :164 và bộ lọc :604-612);
  - `thuong_mai_repo.py:81-90`;
  - `don_hang_san_xuat.py:130,188`;
  - `bao_cao_kinh_doanh.py:114`.
- `order_service.py:1072` chặn huỷ đơn khi còn hóa đơn.
- Router: `routers/accounting.py:825-916`.

### Đơn bán: frontend

- `DonHangBanPage.tsx`:
  - state :666-709, `invoiceStage` :804;
  - `InvoicePanel` :1465-1910;
  - quyền `can("phieu_thu",…)` :669-670.
- Các file khác:
  - `napTruocNganDon.ts`, `api/client.ts:8475-8553,17086-17110`;
  - `giao-hang/tien-do-don/TienDoDon.tsx:258-259`;
  - `ReceivablesDrawer.tsx:211`, `AppShell.tsx:146,1472`;
  - `QuyTrinhKinhDoanhPage.tsx:77,187,220`.
- Màn kế toán khoá theo `invoice_id`: `AccountingReceivablesPage`, `ReceivablesDrawer`,
  `HoaDonConNoBlock`, `ThuTienHoaDon`, `LapPhieuThuGop`, `HangChoThuDon`, `HangChoCkKe`, `SoiHoaHong`,
  `SoChiTietDrawer`, `TabSaoKe`.

### Đơn mua

- `models/purchase.py:445-447`: bỏ 3 cột hóa đơn. `amount` (:457) vẫn ngủ.
- `purchase_service.py`:
  - `_clean_dot_header` (:3459-3483), `gan_hoa_don` (:3697);
  - `sua_dot_giao` (:3521), `xoa_dot_giao` (:3562): thêm chặn theo khuôn
    `_chan_neu_dot_da_co_phieu_chi` (:3366);
  - `tinh_han_dot` (:567), `_chot_han_dot` (:3485);
  - `_to_request_out` (:4434-4436), nhãn audit :149;
  - `undo_received` (:4053), `cancel` (:4106), `dong_don` (:3938).
- `routers/purchases.py:1072-1095`, event `purchase_invoice_updated` (:127).
- `schemas/purchase.py:679-681,721-723,734-736`.
- `accounting_service.py`:
  - `_no_tung_dot` (:741, :819-827);
  - `_co_dot_thieu_hoa_don` (:1005), lọc `thieu_hoa_don` (:1158-1263, `routers/accounting.py:282`);
  - payables (:1436-1438, :1500).
- `bao_cao_cong_no.py:406-408`.
- FE:
  - `DeliveryDialog.tsx` (:87-92, 278-314, 363-378, 592-634), `InvoiceDialog.tsx`, `PurchaseModals.tsx`;
  - `PurchaseRequestsPage.tsx:170,321,1127,1166`, `KhoDeNghiPage.tsx:162,1500`;
  - `NganDonMua.tsx` (:82-88, 289, 709-712, 746-766, 974-977), `HangChoMuaHang.tsx:244-249,405-408`;
  - `DotConNoBlock.tsx:78-82,204`, `locCongNo.ts`, `AppShell.tsx:995-1002`, `suKienNhom.ts:126`;
  - `api/client.ts:8124-8170,8899-8971,16688`.
- File scan hóa đơn `purchase_attachments.kind='hoa_don'` treo ở đợt (`models/purchase.py:521`), đọc
  ở `accounting_service.py:798`. Tiền tố file mới phải khai ở `routers/files.py:36-56`: tiền tố
  không khai thì ai đăng nhập cũng đọc được.

### Quyền và menu

- Khai báo module:
  - `seed.py:76-83` `MODULES`;
  - `role_service.py:50` `SCOPELESS_MODULES`;
  - migration chép quyền theo khuôn `db_migrations.py:11634` (`_migrate_tach_module_bao_cao_cong_no`).
- `PermissionMatrix.tsx`:
  - :212-230: hai ô "chung ô Phiếu thu" của `don_hang_ban`;
  - :654: hint `phieu_thu:can_cancel`;
  - :917-934: `MODULE_GROUPS`;
  - :1234-1245: `PHAM_VI_CHO_PHEP`;
  - :679: `MODULE_HINTS`.
- Menu và thông báo:
  - `Sidebar.tsx:210-247`, `AppShell.tsx:1626`;
  - `thongBaoMan.ts:5-17`, `thong_bao_man.KENH`.
- Guard `test_ma_tran_quyen_khop_thanh_ben`: nhãn ô quyền trùng chữ mục menu.
- `audit_registry.py:333,342-346,668`.

## 2. Dữ liệu sẵn có để dựng dòng

- **Đơn bán, lượt giao:** `delivery_trip_lines(order_line_id, qty_giao)` của chuyến
  `thanh_cong/giao_thieu`.
  - Đọc ở `delivery_repo.luot_khach_da_nhan_cua_don` (:607); đã giao theo dòng ở `da_giao_theo_dong`
    (:279).
  - Khi tắt Giao hàng, các lượt vẫn là chuyến ẩn (`delivery_service.py:1508-1513`). Mã lượt là số
    phiếu xuất kho, dựng ở `accounting_service.py:2029-2038`.
  - Giao thẳng của nhà gia công cũng là chuyến.
- **Đơn bán, thương mại Hà Phương:** `luot_xuat_thuong_mai_dong(order_line_id, qty_thuc)` của lượt
  `LXTM_DA_XUAT`, dựng dáng chuyến ở `thuong_mai/hoa_don.py:17`. Đây là hai không gian id, nên dòng
  hóa đơn cần hai cột (`delivery_trip_id`, `luot_xuat_tm_id`).
- **Giá bán:** `order_lines.line_total` (sau CK), `qty`, `vat_pct_estimate`, `chiet_khau`, `ke_gia`.
  `gia_tri_luot_giao` (`hoa_don_theo_giao.py:26`) chỉ trả giá trị cả lượt. Phải tách hàm cộng dồn
  (`_gia_tri_cong_don` :25, `_cong_don` ở `chi_ck_ke.py:23`) ra giá trị theo cặp (dòng đơn, lượt).
- **Đơn mua:** số nhận là `purchase_delivery_lines.quantity`, UNIQUE (đợt, dòng đặt). Giá, CK, VAT ở
  `purchase_request_lines`.
  - Tiền từng dòng đợt lấy từ `phan_bo_du_dot(row)[delivery_id]["lines"][dl.id]`, gồm
    `{tinh_tien, du, thanh_tien}` (`purchase_service.py:351-410`).
  - Tách trước thuế và thuế bằng `_purchase_line_amounts` (:270).
  - Phần `du` giá 0đ.
  - `PurchaseRequest.supplier_id` nullable: phiếu không có nhà cung cấp thì không gắn hóa đơn được.

## 3. Mâu thuẫn và thiếu

1. Spec §5.1 nói "sửa đơn giá phiếu mua rồi duyệt lại". Code không có đường đó sau khi đã mua.
2. Lọc trạng thái lệch nhau:
   - `== CANCELLED` ở `accounting_repo.py:1438,1499` và `hoa_hong_service.py:156`;
   - `!= ISSUED` ở `accounting_repo.py:1252` và `bao_cao_cong_no.py:557`.
3. Có truy vấn join `hd.order_id` thay vì `dong.order_id` (`accounting_repo.py:1243-1260,1434,1495`).
4. "In lại kỳ cũ ra số cũ" cần cột ngày hết hiệu lực. Hiện các truy vấn lọc theo trạng thái hiện tại.
5. Hạn trả, hoa hồng, khoá kỳ đang đọc `invoice_date`. Cần ngày chứng từ NOT NULL bất biến. Phải chốt
   việc điền ngày hóa đơn sau có đổi hạn hay không.
6. Trần theo `_order_total_with_vat` là phần sàn của tổng, nên cộng VAT từng dòng lệch 1–2 đ. Cần
   dung sai 1 đ như `_hoan_tat`.
7. `order_repo._da_giao_dong` không đếm lượt thương mại, nên đừng dùng nó làm nguồn "đã giao".
8. `payment_voucher_lines.purchase_request_id` NOT NULL. Công nợ dịch vụ là loại dòng mới ở màn Công
   nợ phải trả, hàng chờ chi, phiếu chi (`create_voucher` :1668) và `payables_summary`.
9. Chưa có kênh thông báo cho hàng chờ "đã giao chưa ghi". Bốn điểm một lượt thành "khách đã nhận":
   - `delivery_service.py:1511`;
   - `delivery_service.py:1896-1899`;
   - `thuong_mai/luot_xuat.py:146`;
   - `thue_gia_cong/giao_thang.py`.
10. Chiết khấu/kê khi gộp đơn: `chia_ck_ke` (:56) chia theo lượt. §9b cần hàm mới, tái dùng
    `chi_ck_ke.py`.
11. `orders.contact_id` (công nợ theo người liên hệ) nên đặt ở mức phần (chứng từ, đơn).
12. `docs/spec-dong-bo-misa.md:148-153` giả định số hóa đơn nằm ở `sales_invoices` và lượt nhận
    hàng.
13. Sổ 331 có một dòng cho mỗi đợt, mang một số hóa đơn (`bao_cao_cong_no.py:406`). Phải chọn cách
    hiển thị khi một đợt có nhiều hóa đơn.

## 4. Test bị ảnh hưởng

### Backend: hóa đơn bán

- **Gọi API hoặc dựng `SalesInvoice`:**
  - `test_sales_invoices_api` (nặng nhất);
  - `test_ban_hang_cho_thu_chi`, `test_bao_cao_cong_no`, `test_bao_cao_cong_no_loc_trang`, `test_chi_ck_ke`;
  - `test_cong_no_bang_du_cot`, `test_cong_no_tong_loc`, `test_hoa_don_ngay_chot_gio_vn`;
  - `test_ke_toan_cong_no_theo_ky`, `test_ke_toan_khong_n_cong_1`, `test_khoa_ky_cong_no_chan_chung_tu`;
  - `test_luot_xuat_thuong_mai`, `test_phieu_gop_phan_bo`, `test_phieu_truoc_do`, `test_so_chi_tiet_cong_no`;
  - `test_tra_lai_tien_hai_chieu`, `test_xuat_hang_don_ban`.
- **Dựng ORM:** `test_bao_cao_kinh_doanh`, `test_cong_no_duoi_1s`, `test_don_hang_san_xuat`,
  `test_hoa_hong_kinh_doanh`.
- **Gián tiếp:** `test_accounting_migration`, `test_coc_hai_tab`, `test_bao_gia_tien_e2e2510`,
  `test_bao_ban_hang_e2e2510`, `test_broadcast_theo_doi_tuong`.

### Backend: mua và quyền

- **Mua:** `test_payables_api`, `test_payables_gia_file_batch`, `test_ke_toan_cong_no_theo_ky:187`,
  `test_purchases_api`.
- **Quyền:** `test_rbac_seed`, `test_ma_tran_quyen_khop_thanh_ben`, `test_giao_dien_khop_may_chu`,
  `test_audit_registry`, `test_schema_documented`, `test_migration_tach_module_phan_quyen`.

### Frontend

- `luoi-mua-hang.test.tsx`.
- Kế toán:
  - `AccountingReceivablesPage`, `ReceivablesDrawer`, `ThuTienHoaDon`;
  - `PaymentReceiptsPage`, `ReceiptsDrawer`, `ReceiptsTable`, `LapPhieuThuGop`;
  - `PayablesDrawer`, `PaymentVouchersPage`, `PaymentVoucherDialog`, `VouchersDrawer`, `VouchersTable`;
  - `print`, `locCongNo`, `phieuGop`.
- Khác: `napTruocNganDon`, `SoiHoaHong`, `TienDoDon`, `QuyTrinhKinhDoanhPage`.
- `DonHangBanPage`, `DeliveryDialog`, `InvoiceDialog` không có test.

## 5. Tài liệu PDF

- **`huong-dan-kinh-doanh/huong-dan-su-dung-kinh-doanh.tex`:**
  - các dòng :146, :158, :617, :734;
  - mục :738-762, có câu "có hoá đơn thì khách mới phát sinh công nợ", nay sai;
  - ảnh `hinh/kd-52-hoa-don.png`.
- **`huong-dan-cau-hinh/cau-hinh-he-thong.tex`:**
  - :1039 câu "chung ô Phiếu thu";
  - :1091 hạn thanh toán;
  - ảnh `73-quyen-don-ban.png`, thêm mô tả hai module.
- **`huong-dan-ke-hoach-sx/huong-dan-ke-hoach-san-xuat.tex`:** không ảnh hưởng. Chỗ :946 là hóa đơn
  của nhà gia công, nằm ngoài phạm vi.
