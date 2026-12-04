# Nhập / xuất qua lại với MISA (bản thiết kế, 30/11/2026)

Trạng thái: đang bàn, chưa code. Nguồn đối chiếu: 7 file kế toán gửi ở `Downloads/SVN_import`
(không đưa vào repo vì chứa tên và công nợ khách thật).

## 1. Mục tiêu

Hai chiều với MISA:

- Nhập file MISA xuất ra vào hệ thống mà không mất cột nào.
- Xuất từ hệ thống ra file MISA nhập được.

Từ đó ra luật: mỗi cột MISA có phải có chỗ chứa trong hệ thống. Hệ thống được thêm cột riêng của
mình, như sale phụ trách, chiết khấu hay định lượng giấy. Khi xuất sang MISA thì bỏ các cột riêng
đó đi.

## 2. Khuôn chuẩn

Chủ dự án chốt ngày 30/11/2026: **7 file này là khuôn nhập khẩu của MISA**. Chiều nhập đọc đúng
khuôn này. Chiều xuất in lại đúng khuôn này, gồm:

- dòng tiêu đề và dòng kỳ/tài khoản;
- tiêu đề cột hai tầng (Nợ/Có);
- dòng nhóm "Tên kho : …" và "Tên nhà cung cấp : …";
- dòng chân "Số dòng = N".

Tên cột, thứ tự cột, ô gộp và định dạng số giữ y như file gốc. Bản xuất tổng hợp công nợ hiện có
(`services/bao_cao_cong_no_excel.py`) đã làm theo cách này.

## 3. Luật chung khi đọc file MISA

- Bỏ các dòng tiêu đề trên đầu. Tìm dòng tiêu đề cột theo chữ ("Mã khách hàng"...), không theo số
  dòng.
- Bỏ dòng chân bắt đầu bằng "Số dòng =".
- Dòng nhóm như "Tên kho : …" hay "Tên nhà cung cấp : …" không phải dữ liệu. Chỉ đọc nhãn nhóm khi
  cần.
- Cắt khoảng trắng đầu và cuối mã: 136 mã khách và 91 mã nhà cung cấp có dấu cách ở đầu.
- Chuẩn hoá chữ về Unicode NFC. Đơn vị "Tờ" đang có cả dạng dựng sẵn lẫn dạng tổ hợp, không chuẩn
  hoá thì thành hai đơn vị.
- **Mã MISA là khoá nối.** Có mã thì sửa bản ghi đó, chưa có thì thêm mới. Không ghép theo tên.
- Một file một giao dịch: còn dòng lỗi thì không ghi gì. Có bước xem trước, giống nhập Excel khách
  hàng hiện nay (`services/customer_excel.py`).

## 4. Khách hàng: `Khach_hang.xlsx` ↔ `customers`

| Cột MISA | Cột hệ thống | Tình trạng |
| --- | --- | --- |
| Mã khách hàng | `customers.code` | Thiếu: `String(20)` mà file dài tới 40 ký tự (11 mã vượt). Mã hiện do hệ thống tự cấp, người dùng không gõ được |
| Tên khách hàng | `name` (255) | Đủ, tên dài nhất 164 |
| Địa chỉ | `address` (500) | Đủ |
| Nhóm KH, NCC | (chưa có) | Thiếu. File đang trống cả cột nhưng mẫu MISA có |
| Mã số thuế | `tax_code` (20) | Đủ, dài nhất 14 |
| Điện thoại | `phone` (30) | Thiếu: chữ tự do dài tới 50 |
| Ngừng theo dõi | `status` | Ánh xạ: True ⇔ `inactive`. `lead` và `active` xuất ra False |
| Chi nhánh | (chưa có) | Thiếu: "Văn phòng Tổng công ty" và "KHO THU DUC" |

Cần đổi:

- Nới `code` lên 50 ký tự.
- Đổi luật "mã hệ thống tự cấp": nhập từ MISA thì nhận mã MISA. Khách tạo mới trên hệ thống vẫn
  tự cấp mã, rồi mã đó được xuất sang MISA.
- Nới `phone` lên 100 ký tự.
- Thêm hai cột `nhom_misa` và `chi_nhanh_misa`, kiểu chuỗi, giữ nguyên chữ MISA.

Không tách số điện thoại nằm lẫn trong tên ("Anh Quốc 0908…") ra ô riêng, vì làm vậy là dò ngầm.
Giữ nguyên chữ như MISA.

## 5. Nhà cung cấp: `Nha_cung_cap.xlsx` ↔ `suppliers`

Cùng 8 cột như khách hàng.

| Cột MISA | Cột hệ thống | Tình trạng |
| --- | --- | --- |
| Mã nhà cung cấp | `suppliers.code` (32, cho phép trống) | Thiếu: file dài tới 50 ký tự (30 mã vượt) |
| Nhóm KH, NCC | `supplier_group` (32) | Có cột, nhưng đang dùng cho nhóm nội bộ. Phải chốt dùng chung hay tách riêng |
| Điện thoại | `phone` (30) | Thiếu như khách hàng |
| Ngừng theo dõi | `status` | True ⇔ `inactive` |
| Chi nhánh | (chưa có) | Thiếu |

Nhà cung cấp hiện chưa có nhập/xuất Excel cả danh mục, chỉ có mặt hàng của từng nhà cung cấp.

378 mã vừa là khách vừa là nhà cung cấp. MISA coi là một đối tượng hai vai, còn hệ thống tách hai
bảng. Cách xử lý: mỗi bảng giữ một bản ghi riêng, mang cùng mã.

## 6. Vật tư hàng hóa: `DANH MUC VÂT TU.xlsx` ↔ nhiều bảng

File này là báo cáo **Tổng hợp tồn kho từ 01/01/2026**, không phải danh mục đầy đủ. Mặt hàng không
phát sinh trong kỳ có thể không có mặt. Nên lấy bản danh sách *Vật tư hàng hóa* xuất từ MISA làm
nguồn chính.

Cột: Mã hàng, Tên hàng, ĐVT. Dòng nhóm "Tên kho" cho biết **kho đang có tồn**, không phải thuộc
tính của mặt hàng. 6 mã xuất hiện hai lần trong file đều là cùng một mặt hàng nằm ở hai kho, không
phải trùng mã thật.

MISA có một danh mục vật tư hàng hóa chung. Hệ thống tách nhiều bảng:

| Hàng MISA | Bảng hệ thống | Mã |
| --- | --- | --- |
| Giấy (Kg, Tấm, Ram/Ream, Tờ...) | `giay_nguyen` | `String(30)` |
| Vật tư khác (kẽm, cao su, mực...) | `vat_tu_in_an` | `String(30)` |
| Hàng hóa (`HH-…`) | hàng thương mại (`thuong_mai`) | `String(40)` |
| Công cụ dụng cụ (`CCDC-…`) | Tài sản & CCDC (`tai_san`) hoặc `vat_tu_in_an` | `String(32)` |
| Thành phẩm | `san_xuat` | `String(40)` |

Cần đổi:

- Nới mã ở các bảng này lên 50 ký tự. Hiện 261 mã MISA dài quá 30.
- Mã MISA không cho biết mặt hàng là giấy hay vật tư. Theo luật "không dò theo tên", file nhập có
  thêm cột **Loại hàng hệ thống** (Giấy / Vật tư khác / Hàng hóa / CCDC). Kế toán điền cột này;
  lọc theo ĐVT trong Excel cho nhanh. Ô trống thì dòng đó báo lỗi, không tự đoán.
- Giấy cần định lượng (gsm) mà MISA không có. Nhập vào thì để trống cho người khai. Khổ đang nằm
  trong tên, cũng không tách tự động.
- Đơn vị MISA được ghép với `don_vi_do` theo chữ đã chuẩn hoá. Đơn vị chưa có thì báo lỗi, người
  khai thêm, không tự tạo.
- Chiều xuất: gộp các bảng lại theo khuôn của file này (nhóm theo kho; Mã hàng, Tên hàng, ĐVT).
  Bảng Nhập-Xuất-Tồn hiện có đã nhóm theo kho và có ba cột này.

## 7. Công nợ

- **Tổng hợp 131 / 331.** Đã xuất đúng khuôn MISA (`services/bao_cao_cong_no_excel.py`), không phải
  làm.
- **Số dư đầu kỳ (chiều nhập).** Hệ thống chưa có chỗ ghi số dư công nợ đầu kỳ cho từng khách và
  từng nhà cung cấp. `cong_no_ky_chot` là ảnh chụp theo chứng từ, không dùng thay được. Cần thêm một
  bảng số dư đầu kỳ: phân hệ, đối tượng, ngày, Nợ, Có. Nguồn là cột "Số dư cuối kỳ" của file tổng
  hợp tại ngày chuyển sang hệ thống.
- **Chi tiết công nợ, chiều nhập.** Hai file chi tiết là lịch sử chứng từ MISA (BH, PT, NK, MDV,
  UNC...) khoá theo **tên** đối tượng. Nhập để lưu và đối chiếu, không biến thành phiếu. Tên trùng
  (2 khách, 10 nhà cung cấp) thì để người chọn.
- **Chi tiết công nợ, chiều xuất.** Đã kiểm ngày 30/11/2026, xem §7.1.

### 7.1 Kiểm khả năng xuất sổ chi tiết

Mỗi dòng sổ chi tiết MISA mang một tài khoản đối ứng. Hệ thống không hạch toán, nên phải suy tài
khoản từ dữ liệu sẵn có cộng với cấu hình. Đếm trên hai file gốc:

| Nhóm dòng | Phải thu (19.643) | Phải trả (19.218) |
| --- | --- | --- |
| A. Có nguồn trong hệ thống, cần thêm cấu hình tài khoản | 18.215 (92,7%) | 12.533 (65,2%) |
| B. Cần thêm dữ liệu nghiệp vụ | 163 gia công (0,8%) | 6.141 mua dịch vụ (32,0%) |
| C. Hàng hóa, phân hệ thương mại đang tắt ở SVN | 1.071 (5,5%) | 0 |
| D. Nghiệp vụ kế toán thuần, hệ thống không có | 194 (1,0%) | 544 (2,8%) |

Nhóm A, nguồn và cấu hình cần thêm:

- Bán hàng (BH):
  - Doanh thu 5112 lấy từ dòng đơn có `thanh_pham_id`.
  - Thuế 33311 tách theo `vat_pct_estimate` của dòng đơn.
  - Số, ký hiệu và ngày hóa đơn lấy từ chứng từ bán `sales_invoices` (module Hóa đơn bán). Chứng từ
    bán không số thì các ô này trống. Chỉ xuất chứng từ `status = issued`; chứng từ bị thay thế lấy
    theo `het_hieu_luc_tu`.
  - "Diễn giải chung" là số đơn ("ĐH 187/01-26"). Một chứng từ gộp nhiều đơn thì mỗi đơn là một phần
    (`sales_invoice_parts`), tách dòng theo phần.
  - Số lượng, đơn giá, tiền trước thuế, thuế suất và tiền thuế lấy thẳng từ dòng chứng từ
    `sales_invoice_lines`, không cần tách thuế từ dòng đơn.
- Nhập kho mua hàng (NK, NKGC, NKDC):
  - Số lượng và thuế suất có ở lượt nhận hàng. Số/ký hiệu/ngày hóa đơn lấy từ hóa đơn mua
    `purchase_invoices` qua `purchase_invoice_lines.purchase_delivery_line_id`; một đợt có thể gắn
    nhiều hóa đơn, chưa có hóa đơn thì trống.
  - Tài khoản 152 / 1531 / 1561 / 6273 / 6418... phụ thuộc mặt hàng. Đo trên file: 99% dòng lấy
    đúng nếu mỗi mặt hàng mang một tài khoản ngầm định.
  - Cần thêm cột tài khoản cho Giấy và Vật tư khác, điền sẵn từ lịch sử MISA.
- Thu chi tiền (PT, PC, UNC, NNTTK):
  - Tiền mặt là 1111.
  - Mỗi tài khoản ngân hàng một mã (11216, 1121MB, 1121MSB...). Cần thêm cột mã tài khoản kế toán
    cho `company_bank_accounts`.

Nhóm B:

- Gia công (5113) cần một dấu trên dòng đơn.
- Mua dịch vụ (MDV) gồm:
  - bảo hiểm, xăng dầu, thuê tài chính;
  - sửa chữa, đúc lô, dây curoa...

  Các khoản này chỉ xuất được nếu kế toán nhập vào hệ thống. Từ 04/12/2026 kế toán ghi chúng thành
  dòng `dich_vu` của hóa đơn mua (`purchase_invoice_lines`, có `muc_thu_chi_id`). Tài khoản theo diễn
  giải đúng 87–97%.

Nhóm D, không làm:

- trả lại hàng bán (BTL);
- bù trừ công nợ và hạch toán khác (BTCN, HTK, HTL);
- vay ngân hàng trả thẳng nhà cung cấp (UNC đối ứng 341x);
- thu khác vào chi phí (PT đối ứng 642x, 521x);
- bán máy (711).

## 8. Thứ tự làm đề xuất

1. Viết bộ đọc và bộ ghi chung cho khuôn MISA (§2, §3).
2. Nới độ dài cột và thêm các cột MISA còn thiếu (migration + `docs/DB_SCHEMA.md`).
3. Khách hàng và nhà cung cấp: nhập file danh sách MISA, xuất theo mẫu nhập khẩu MISA.
4. Vật tư hàng hóa có cột Loại hàng hệ thống.
5. Bảng số dư đầu kỳ công nợ và nhập từ file tổng hợp.

## 8a. Đã làm (30/11/2026): năm file chắc chắn

Chủ dự án chốt "làm 5 cái chắc chắn trước" và "Miễn, giữ nguyên MISA". Hai sổ chi tiết chưa làm.

- Code: `services/misa_excel.py` (khuôn), `services/misa_dong_bo.py` (nghiệp vụ), `repositories/misa_repo.py`,
  `routers/misa.py` (`/api/misa/...`). Xuất Tổng hợp công nợ dùng lại `/api/accounting/reports/receivables.xlsx`
  và `payables.xlsx`, sổ 131 thêm ba cột J–L như MISA.
- Dòng nhập từ MISA bỏ qua rào của form (NCC không bắt email, người liên hệ, nhóm, điện thoại 10 số, MST và tên
  không trùng; khách không bắt MST 10/13 số). Form tạo, sửa tay vẫn giữ rào cũ.
- Mã giữ nguyên văn, so đúng từng ký tự kể cả dấu cách đầu. Tên, địa chỉ, MST, điện thoại, ĐVT cũng giữ dấu cách
  hai đầu (bấm thử 30/11 bắt được 60 khách bị cắt). Chỉ khác một điểm: chữ đều chuẩn hoá về NFC, vì MISA lưu một số
  dấu tiếng Việt dạng tổ hợp ("La" + dấu ngã rời) mà ô tìm kiếm gõ dạng dựng sẵn không bắt được. Nhìn giống hệt,
  nhưng so từng byte thì lệch 5 khách, 8 NCC, 47 mã vật tư.
- `nhom_misa`, `chi_nhanh_misa` tách khỏi `supplier_group` (trả lời câu hỏi mở cũ): nhóm của phần mềm và nhóm MISA
  là hai thứ.
- Vật tư: mã mới bắt buộc cột "Loại hàng" (Giấy | Vật tư khác). ĐVT nguyên văn của MISA lưu ở `dvt_misa`; xuất ra
  dùng chữ đó khi nó vẫn khớp đơn vị đang gắn, ĐVT lạ (file thật: "Tấm" 847 mã) không mất.
- Số dư: bảng `cong_no_so_du`, nhập lại thì thay cả phân hệ. Mã có số dư mà chưa có đối tượng thì tạo theo mã + tên
  trên dòng, kèm cảnh báo (file thật: 1 khách, 2 NCC có số dư nhưng không nằm trong file Danh sách).
- Chạy thử 5 file thật trên SQLite: nhập rồi xuất ra khớp 100% với file gốc (1.209 khách, 1.421 NCC, 2.177 mã vật
  tư, 105 dư 131, 123 dư 331, tổng tiền khớp từng đồng); nhập lại lần hai báo không đổi. Bấm thử trên UI (SQLite,
  cùng 5 file) cho cùng kết quả, trừ điểm NFC ở trên.
- Số dư chưa chia vào các cột trễ hạn của báo cáo vì MISA không cho biết hạn: cột Còn nợ cuối kỳ có số, các cột
  Chưa tới hạn / Trễ … để trống.

## 9. Câu hỏi mở

- CCDC về module Tài sản & CCDC hay về Vật tư khác? Tạm thời nhập vào Vật tư khác nếu file ghi "Vật tư khác".
- 14 mã Hàng hóa (`HH-…`) để ở đâu? Bảng hàng thương mại chỉ bật cho Hà Phương; ở Sao Việt Nhật
  phân hệ này đang tắt.
