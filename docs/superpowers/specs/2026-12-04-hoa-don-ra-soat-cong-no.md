# Rà soát logic công nợ và thu chi cho hai module hóa đơn (04/12/2026)

Phụ lục của `2026-12-04-hoa-don-ban-mua-design.md`. Do agent rà đọc code, chưa chạy gì. Đường dẫn
tính từ `backend/app/`.

## 1. Điểm chạm

Gốc rễ: gần như mọi phép tính công nợ lấy `sales_invoices.id` làm khoá và đọc `SalesInvoice.order_id`.
Chứng từ gộp nhiều đơn thì khoá phải thành **phần (chứng từ, đơn)**.

### Phải thu

- `services/accounting_service.py:398-485` `receivable_rows`:
  - khoá `direct_sums[invoice.id]`;
  - gom `by_order[invoice.order_id]`;
  - cấn cọc theo `(invoice_date, id)`.

  Đổi thành dòng phần.
- `repositories/accounting_repo.py`:
  - `1044-1062` `received_invoice_receipt_sums`;
  - `1236-1269` `tien_thu_hoa_don_va_coc`;
  - `1429-1452` `thu_hoa_don_huy_theo_don`.

  Đều group theo hóa đơn; đổi thành group theo phần.
- `accounting_repo.py:1303-1324` `hoa_don_phat_hanh_nhe` và `_COT_HOA_DON_NHE` (90-95) nuôi các chỗ
  sau, nên phải trả dòng phần:
  - màn Công nợ phải thu;
  - sổ 131;
  - hàng chờ thu;
  - hàng chờ CK/kê.
- Đếm theo đơn, phải cộng từ dòng chứng từ:
  - `accounting_repo.py:943-1042`: `hoa_don_va_da_thu_toi_ngay`, `issued_invoice_sums`,
    `issued_invoice_amount_for_order`, `_by_trip`, `ck_ke_da_ghi_cua_don`, `hoa_don_cua_don_co_ck_ke`;
  - `repositories/order_repo.py:114-122` `_hoa_don_x100`;
  - `thuong_mai_repo.py:80-90`;
  - `order_service.py:1072`;
  - `don_hang_san_xuat.py:130`.
- `services/thuong_mai/thu_tien.py:11-19` `tien_da_thu`: với chứng từ gộp sẽ cộng cả tiền thu của
  đơn khác.
- Viết lại theo chứng từ nhiều dòng:
  - `accounting_service.py:2014-2115` (`_luot_giao_ghi_hoa_don`, `list_order_sales_invoices`);
  - `accounting_service.py:2117-2247` (tạo, huỷ);
  - `accounting_service.py:2844-2874` `_doi_chieu_dong_thu`;
  - `accounting_service.py:3058-3253` (thu theo hóa đơn, phiếu thu gộp);
  - `routers/accounting.py:825-916, 1531-1610`;
  - `schemas/accounting.py:636+`.
- `models/accounting.py:695-718` `_dong_thu_mac_dinh`: phiếu thu lẻ suy một dòng từ `hd.order_id`.
  Chứng từ gộp thì phải bắt chọn đơn.

### Phải trả

- `services/purchase_service.py:553-584` `tinh_han_dot`, `han_tra_dot` đọc `delivery.invoice_date`.
  `_chot_han_dot` (3485-3488) phải chạy lại khi tạo, sửa, huỷ hóa đơn mua.
- Gỡ ô hóa đơn trên đợt:
  - `purchase_service.py:3459-3482` `_clean_dot_header`;
  - `purchase_service.py:3697-3734` `gan_hoa_don`;
  - `purchase_service.py:4430-4436`;
  - `routers/purchases.py:1081-1092`;
  - `schemas/purchase.py:679-736`;
  - `models/purchase.py:445-447`.
- `accounting_service.py:822-824` `_no_tung_dot`, `1004-1012` `_co_dot_thieu_hoa_don`: đổi thành
  "còn phần số lượng chưa có dòng hóa đơn còn hiệu lực".
- `services/bao_cao_cong_no.py:406-408`: sổ chi tiết 331 in hóa đơn theo đợt. Một đợt nhiều hóa đơn
  thì cần quy ước hiển thị.
- `purchase_service.py:3738-3776` `han_muc_ncc`: nợ dịch vụ chưa vào hạn mức.
- Nguồn nợ duy nhất hiện là `list_for_payables()` (phiếu mua). Phải thêm nguồn dịch vụ ở ba nơi:
  - `accounting_service.py:1014+` `payables_summary`;
  - `bao_cao_cong_no.py:477-504, 1004-1072`;
  - `bao_cao_cong_no_excel.py`.
- `models/accounting.py:552`: `payment_voucher_lines.purchase_request_id` NOT NULL.
  - Nới thành nullable, ràng buộc đúng một trong hai: phiếu mua hoặc hóa đơn mua.
  - `create_voucher_gop` (`accounting_service.py:1794+`) và `_dong_chi_mac_dinh` (678) phải biết dòng
    trỏ hóa đơn.

### Báo cáo, hoa hồng, khoá kỳ, realtime, audit

- `services/hoa_hong_service.py:89-94, 132-159`: xem §3 ca 3.
- CK/kê đang ở header hóa đơn và khoá theo `sales_invoice_id`:
  - `services/chi_ck_ke.py:52-146`;
  - `accounting_repo.py:998-1019`;
  - `accounting_service.py:1719-1792`;
  - `models/accounting.py:333-351` (`PhieuChiCkKe`).

  Chuyển sang theo phần; `phieu_chi_ck_ke` thêm `order_id`.
- `services/cong_no_khoa_ky.py:41-102` (`_phan_he_phieu_chi`, `_COT_NGAY`):
  - thêm class chứng từ mới;
  - thêm điều kiện `purchase_invoice_id`.
- `cong_no_khoa_so_service.py:170-215` (snapshot `ref_id=invoice_id`):
  - snapshot phải thu bị trùng `ref_id` khi một chứng từ có nhiều phần;
  - snapshot phải trả thiếu dịch vụ.
- Đọc `order_id` của hóa đơn, phải đổi sang phần:
  - `services/cong_no_lien_he.py:165-198`;
  - `deps.py:281-286` `get_ar_balance`;
  - `accounting_service.py:2362-2376` `receivables_summary`.
- `services/bao_cao_cong_no.py:245-251, 303-375, 547-625`: PS Nợ là `hd.amount_vnd` với
  `hd.invoice_date`.
- Realtime và audit:
  - `routers/accounting.py:132-169` `_notify_accounting_changed`;
  - `doi_tuong_nhan.py:36, 41-44`;
  - `services/thong_bao_man.py`;
  - `audit_registry.py:332-346`.

  Thêm khoá `hoa_don_ban` và `hoa_don_mua` vào nhóm SSE. Nhãn `*_sales_invoice_adjustment` mồ côi
  từ mg 0427.
- Frontend:
  - `pages/ke-toan/cong-no-phai-thu/*`;
  - `phieu-thu/*`;
  - `phieu-chi/modals/LapPhieuChiCkKeModal.tsx`;
  - `phieu-chi/components/HangChoCkKe.tsx`;
  - `shared/phieuGop.ts`;
  - `DonHangBanPage.tsx`;
  - `mua-hang/phieu-mua-hang/modals/{InvoiceDialog,DeliveryDialog}.tsx`;
  - `PurchaseDetailDrawer.tsx`;
  - `don-mua-chung/{NganDonMua,hanTra}`;
  - `ke-toan/cong-no-phai-tra/components/*`;
  - `SoChiTietDrawer.tsx`;
  - `SoiHoaHong.tsx`.

## 2. Luật phải giữ

- Nợ đi theo đơn, cọc cấn FIFO trong đơn: `accounting_service.py:415-448`. Bản sổ theo kỳ chép lại ở
  `bao_cao_cong_no.py:570-625`; hai nơi đổi cùng lúc.
- Cọc và tiền thu của hóa đơn đã huỷ là quỹ của đơn: `accounting_service.py:380-389`,
  `bao_cao_cong_no.py:558-560`.
- Tiền chờ trả lại: `ban_hang_cho_thu_chi.py:88-135`.
- CK/kê:
  - chỉ vào hàng chờ chi khi `remaining_amount == 0` (`chi_ck_ke.py:94, 132`);
  - kê trả sau khi trừ thuế TNDN (76-81);
  - đã có phiếu chi CK/kê thì chặn huỷ hóa đơn hay phiếu thu (`accounting_service.py:2232, 3310-3320`).
- Khoá kỳ chặn lập, sửa, huỷ chứng từ có ngày trong kỳ: `cong_no_khoa_ky.py:81-102`.
- Phân tuổi nợ tính lại theo `den_ngay`: `bao_cao_cong_no.py:570-625, 957-977`.
- Phải trả:
  - nợ sinh từ đợt giao;
  - cọc bù đợt trước trước;
  - tiền đợt do máy tính, không đọc `amount`: `purchase_service.py:423-510, 587-696`.

## 3. Mâu thuẫn hoặc thiếu

1. **Điều chỉnh âm làm mất tiền thu thừa.**
   - `receivable_rows` cắt `direct = min(phai_thu, direct_sums)` (445), nên phần thu vượt biến mất.
   - Xử lý: đưa `max(0, direct − phần_nợ)` vào quỹ đơn, đồng thời trừ khỏi `thua` của
     `hoan_khong_don` (`bao_cao_cong_no.py:620`).
   - `tien_cua_don` (`ban_hang_cho_thu_chi.py:120`) so với tổng đơn hiệu lực.
2. **"Bị thay thế" lệch giữa hai nơi.**
   - `thu_hoa_don_huy_theo_don` (1438) và `hoa_don_huy_da_thu` (1499) lọc `== CANCELLED`.
   - `tien_thu_hoa_don_va_coc` (1252) và `tien_thu_tu_phieu` dùng `!= ISSUED`.
   - Xử lý: thống nhất `!= ISSUED`, không viết lại dòng phiếu thu.
3. **Hoa hồng sai khi gộp đơn.** `_goc_hoa_don` lấy tổng và CK/kê của cả hóa đơn. Phải lấy phần của
   đơn. Số ngày lấy ngày chứng từ gốc.
4. **Ngày hóa đơn để trống làm sập và lọt khoá kỳ.**
   - `invoice_date` đang được sắp, so, cộng ở nhiều chỗ.
   - Xử lý: giữ ngày chứng từ NOT NULL cho mọi chỗ đó, thêm `ngay_hoa_don` nullable.
   - Ký hiệu và số lưu NULL, không lưu chuỗi rỗng, vì `uq_sales_invoice_symbol_number`.
5. **Thay thế/điều chỉnh trong kỳ khoá.**
   - Đổi trạng thái gốc đi qua `_chan_ky_khoa`.
   - Hóa đơn huỷ hiện biến mất khỏi mọi kỳ cũ, vì lọc `status == issued` không xét ngày.
   - Cần ngày hết hiệu lực, hoặc dòng âm ở ngày của chứng từ mới.
6. **CK/kê theo phần.** `phieu_chi_ck_ke` thêm `order_id`, `ck_ke_cho_chi` khoá theo phần. Điều chỉnh
   giảm làm `remaining_amount` về 0 sớm thì phải so với số đã thu thật.
7. **Nợ dịch vụ làm lệch nợ đợt.** `_can_theo_so_du` (`bao_cao_cong_no.py:661-692`) cân tổng khoản với
   dư sổ. Khoản dịch vụ phải vào cùng danh sách khoản. Phiếu chi dịch vụ chưa có trần.
8. **Hạn đợt lưu cứng** (`purchase_service.py:576-584`). Hóa đơn mua ghi, sửa, huỷ phải chốt lại hạn.
9. **Bán đã giao không thành nợ.** Ghi tay nên chỉ có hàng chờ nhắc.
10. **Phiếu thu cần kiểm cặp (đơn, chứng từ)** ở `create_receipt_gop` và thu lẻ.

## 4. Test bị ảnh hưởng (theo grep)

- **Hóa đơn bán:** `test_sales_invoices_api`, `test_accounting_migration`, `test_ban_hang_cho_thu_chi`,
  `test_bao_ban_hang_e2e2510`, `test_bao_gia_tien_e2e2510`, `test_coc_hai_tab`,
  `test_hoa_don_ngay_chot_gio_vn`, `test_phieu_gop_phan_bo`, `test_phieu_truoc_do`,
  `test_tra_lai_tien_hai_chieu`, `test_xuat_hang_don_ban`, `test_luot_xuat_thuong_mai`,
  `test_don_hang_san_xuat`, `test_broadcast_theo_doi_tuong`.
- **Báo cáo:** `test_bao_cao_cong_no`, `test_bao_cao_cong_no_doi_tuong`, `test_bao_cao_cong_no_loc_trang`,
  `test_bao_cao_kinh_doanh`, `test_so_chi_tiet_cong_no`, `test_cong_no_bang_du_cot`,
  `test_cong_no_duoi_1s`, `test_cong_no_tong_loc`, `test_ke_toan_cong_no_theo_ky`,
  `test_ke_toan_khong_n_cong_1`, `test_khoa_ky_cong_no_chan_chung_tu`, `test_hoa_hong_kinh_doanh`,
  `test_chi_ck_ke`.
- **Phải trả:** `test_payables_api`, `test_mg_0415_chot_cong_no_theo_ncc`, `test_phan_tuoi_cong_no`,
  `test_payables_gia_file_batch`, `test_seam_customer_finance`, `test_giao_hang_dinh_kem`.
