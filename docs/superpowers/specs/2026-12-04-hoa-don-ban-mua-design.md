# Hai module Hóa đơn bán và Hóa đơn mua (thiết kế, 04/12/2026)

Trạng thái: đã chốt, chuyển sang kế hoạch triển khai (chủ dự án giao quyền quyết định 04/12/2026).
Bàn trong phiên 30/11–04/12/2026. Quyết định sau hai bản rà soát code ở §11; phụ lục rà soát:
`2026-12-04-hoa-don-ra-soat-cong-no.md`, `2026-12-04-hoa-don-ra-soat-don-ban-mua.md`.

## 1. Vì sao

Phần mềm chỉ **ghi nhận** hóa đơn đã phát hành ở phần mềm hóa đơn điện tử khác, không phát hành.
Mục đích duy nhất là công nợ: biết khoản nào phải thu, phải trả, hạn khi nào, đã trả bao nhiêu.

Cách làm hiện nay:

- Hóa đơn bán là bảng `sales_invoices`:
  - một hóa đơn thuộc đúng một đơn và một lượt giao;
  - chỉ có một con số tổng tiền;
  - ghi ở ngăn Đơn hàng bán.
- Hóa đơn mua là ba ô trên đợt giao (`purchase_deliveries.invoice_symbol/number/date`) cộng ô
  `amount`.

Đối chiếu với dữ liệu MISA thật của công ty (hai file chi tiết công nợ tháng 01–11/2026), Odoo,
MISA và Nghị định 70/2025, cách làm hiện nay không theo kịp:

| Thực tế | Số liệu MISA | Hiện nay |
| --- | --- | --- |
| Một hóa đơn bán gộp nhiều đơn ("ĐH 216/03+22/04") | 643 / 3.437 hóa đơn, tối đa 8 đơn | Không làm được |
| Bán hàng không xuất hóa đơn nhưng vẫn là công nợ | 1.358 / 4.795 chứng từ bán, 26% tiền bán | Không thành nợ (chỉ hóa đơn sinh nợ) |
| Hóa đơn có dòng hàng, thuế từng dòng | mọi chứng từ | Chỉ có tổng |
| Trả lại, giảm giá (điều chỉnh) | 29 chứng từ | Không có |
| Từ 01/6/2025 không được hủy hóa đơn sai, phải thay thế hoặc điều chỉnh (NĐ 70/2025) | | Chỉ có "huỷ" |
| Một hóa đơn mua cho nhiều lần nhận hàng | 173 hóa đơn | Chỉ khi cùng một phiếu mua |
| Một lần nhận hàng có nhiều hóa đơn | 171 chứng từ | Không làm được |
| Mua dịch vụ không qua phiếu mua (xăng dầu, cước, thuê xe, sửa chữa…) | 1.620 chứng từ | Không có chỗ ghi |
| Lưu tổng tiền và tiền thuế của hóa đơn mua để đối chiếu | | Không lưu |

## 2. Mục tiêu, không làm, coi là hỏng

**Mục tiêu**

- Hai mục mới trên thanh bên: **Hóa đơn bán** và **Hóa đơn mua**.
- Bao được mọi dòng thực tế ở bảng §1.
- Là nguồn dữ liệu để sau này xuất sổ chi tiết công nợ sang MISA (docs/spec-dong-bo-misa.md §7.1).

**Không làm**

- Không phát hành hóa đơn điện tử, không ký số, không nối cơ quan thuế.
- Không hạch toán tài khoản. Cột tài khoản phục vụ xuất MISA là việc của spec đồng bộ MISA.
- Không làm nghiệp vụ hàng trả lại nhập lại kho. Hóa đơn điều chỉnh chỉ lo phần tiền.
- Không đụng thuê gia công ngoài:
  - Module đó cố ý không đi công nợ 331 (`services/thue_gia_cong/cho_tra_tien.py`).
  - Gia công đã đặt qua module Thuê gia công thì hóa đơn **không** ghi ở Hóa đơn mua, nếu không thì
    nợ sinh ra sẽ không có phiếu chi nào trừ.
  - Gia công thuê lẻ không qua module đó thì ghi như dòng dịch vụ.
- Không đụng phiếu chi cước giao Hà Phương (`phieu_chi_cuoc_giao`): không gắn nhà cung cấp, không
  thuộc 331.

**Coi là hỏng dù chạy được**

- Một khoản nợ bị tính hai lần: vừa từ đợt giao vừa từ hóa đơn mua.
- Một khoản bán đã giao mà không bao giờ thành công nợ.
- Hoa hồng, cọc, chiết khấu/kê của một đơn bị chia sai khi hóa đơn gộp nhiều đơn.
- Số tiền lọt ra cho người không có quyền xem tiền.

## 3. Cách làm đã chọn

Đã cân ba cách:

- **A. Dòng hóa đơn trỏ vào hàng đã giao/đã nhận.** Chủ dự án chọn cách này.
- **B. Dòng gõ tự do, chỉ gắn ở mức lượt giao kèm số tiền phân bổ.** Nhẹ hơn, nhưng dòng không nối
  dòng đơn. Hoa hồng và sổ chi tiết phải chia theo tỉ lệ tiền, nên lệch khi một hóa đơn gộp hàng
  khác thuế suất. Máy cũng không chặn được việc ghi vượt hàng đã giao.
- **C. Giữ bảng cũ, thêm bảng nối nhiều-nhiều.** Loại: gộp được nhiều đơn nhưng vẫn không có dòng
  hàng.

Chủ dự án chốt thêm (04/12/2026): **bán không xuất hóa đơn ghi thành chứng từ bán để trống số hóa
đơn**. Bản ghi của module Hóa đơn bán thực chất là chứng từ bán hàng như MISA; số hóa đơn là thông
tin đi kèm, điền sau được.

## 4. Hóa đơn bán

### 4.1 Bản ghi

Một **chứng từ bán** gồm:

- khách;
- ngày chứng từ;
- ký hiệu, số, ngày hóa đơn. Cả ba để trống được, khi đó là bán không hóa đơn. Có số thì cặp ký hiệu
  và số là duy nhất, như ràng buộc hiện nay;
- loại: gốc / thay thế / điều chỉnh;
- trạng thái: còn hiệu lực / bị thay thế / huỷ;
- ghi chú;
- người ghi, do máy chủ gán từ tài khoản.

Mỗi **dòng** là một trong hai kiểu:

- **Dòng hàng:** trỏ một dòng đơn (`order_lines.id`) và một lượt khách đã nhận. Lượt có thể là
  chuyến giao (`delivery_trips`) hoặc, với đơn thương mại Hà Phương, lượt xuất. Dòng hàng mang số
  lượng, đơn giá, VAT %, thành tiền trước thuế, tiền thuế.
- **Dòng khác:** khoản không trỏ hàng (cước, làm tròn…). Vẫn phải gắn một đơn của khách để tiền đi
  theo đơn. Mang diễn giải, số tiền, VAT %.

Mọi dòng của một chứng từ thuộc **cùng một khách**. Dòng được thuộc nhiều đơn khác nhau.

**Một chứng từ một hóa đơn.** Gộp nhiều đơn làm ở mức chứng từ. Chứng từ không số về sau điền số cho
**chính nó**, không gộp nhiều chứng từ dưới một số. Lý do từ dữ liệu MISA:

- không có hóa đơn nào dùng cho hơn một chứng từ bán;
- 1.358 chứng từ không số từ tháng 01 tới 11 chưa bao giờ được điền số.

Muốn xuất một hóa đơn cho mấy lần giao thì huỷ các chứng từ không số rồi ghi lại một chứng từ gộp.

### 4.2 Ghi một chứng từ

1. Chọn khách.
2. Máy bày các lượt khách đã nhận còn phần chưa ghi, của mọi đơn đã chốt của khách. Người ghi tích
   các lượt cần đưa vào.
3. Máy điền sẵn dòng hàng:
   - số lượng = số đã giao chưa ghi;
   - đơn giá và VAT lấy từ dòng đơn;
   - chiết khấu và kê của dòng đơn chia theo số lượng.

   Tái dùng công thức của `hoa_don_theo_giao.gia_tri_luot_giao` và `chi_ck_ke`, không chép.
4. Người ghi sửa được số lượng, đơn giá, thêm dòng khác. Tổng số lượng các dòng hàng trỏ cùng một cặp
   (dòng đơn, lượt) không được vượt số đã giao của cặp đó.
5. Trần tổng của mỗi đơn:
   - tổng dòng hàng (gốc, thay thế) của đơn không vượt **tổng đơn hiệu lực**;
   - tổng đơn hiệu lực = tổng đơn gồm VAT cộng các dòng điều chỉnh của đơn. Điều chỉnh giảm hạ cả
     phần đã ghi lẫn trần, nên không mở thêm chỗ ghi;
   - dòng khác (cước, làm tròn) không tính vào trần, chỉ cảnh báo khi tổng vượt tổng đơn.
   - cờ "ghi đủ" (dùng cho chiết khấu/kê) so với tổng đơn hiệu lực.

**Hàng chờ "đã giao chưa ghi chứng từ".** Chứng từ do người ghi tay, máy không tự sinh. Để khoản đã
giao không bị quên:

- máy bày danh sách lượt khách đã nhận còn phần chưa ghi, theo khách;
- có chấm trên mục menu; lượt giao xong thì đẩy SSE, theo luật real-time của dự án;
- ghi đủ thì lượt rụng khỏi hàng chờ.

Điều kiện giữ từ code hiện nay:

- đơn đã chốt;
- ngày hóa đơn không ở tương lai, không trước ngày chốt đơn;
- kỳ công nợ đã khoá thì không ghi được (`_chan_ky_khoa`).

### 4.3 Công nợ phải thu

- Chứng từ còn hiệu lực sinh nợ, **có số hay không có số đều sinh nợ**.
- Hạn trả = ngày hóa đơn, không có thì ngày chứng từ, cộng số ngày nợ của khách.
- Nợ vẫn **đi theo đơn** như luật 17/10/2026 (`receivable_rows`). Một chứng từ gộp ba đơn được tách
  thành ba phần theo dòng, mỗi phần cấn cọc và nhận tiền thu của đúng đơn đó.
- Dòng phiếu thu đã có cặp `order_id` + `sales_invoice_id` (`payment_receipt_lines`). Cặp đó tiếp tục
  trỏ đúng một phần (chứng từ, đơn).
- Hoa hồng (`hoa_hong_service._goc_hoa_don`) tính gốc trước VAT theo phần của đơn trên chứng từ,
  không theo tổng chứng từ.
- Chiết khấu/kê sinh khoản chờ chi theo phần của đơn, như hiện nay.

### 4.4 Thay thế, điều chỉnh, huỷ

- **Thay thế:**
  - chứng từ mới loại "thay thế" trỏ tới một hay nhiều chứng từ gốc cùng khách. NĐ 70/2025 cho một
    hóa đơn thay nhiều hóa đơn sai cùng tháng, cùng người mua;
  - gốc chuyển "bị thay thế", thôi sinh nợ; chứng từ mới sinh nợ;
  - tiền đã thu trên gốc chuyển sang chứng từ thay thế theo đơn.
- **Điều chỉnh:**
  - chứng từ loại "điều chỉnh" có dòng dương hoặc âm;
  - mỗi dòng trỏ một dòng của chứng từ gốc nên điều chỉnh được nhiều hóa đơn một lần;
  - nợ của đơn = gốc cộng điều chỉnh;
  - điều chỉnh âm làm nợ âm thì phần thừa thành tiền chờ trả lại khách, đúng luồng
    `tien_cho_tra_lai` hiện có.
- **Huỷ:** chỉ để gỡ bản ghi **nhập nhầm trong phần mềm**, bắt lý do. Giữ luật hiện nay:
  - đã thu tiền vẫn huỷ được, tiền về quỹ đơn;
  - đã chi chiết khấu/kê thì phải huỷ phiếu chi trước.

  Sai sót trên hóa đơn thật thì dùng thay thế hoặc điều chỉnh. Màn phải nói rõ hai đường này khác
  nhau.
- **Hai kiểu Sửa là cố ý (04/12/2026).** Sửa chứng từ bán chỉ sửa đầu chứng từ cùng số lượng và đơn giá
  của các dòng trong lượt đã ghi, nên đổi lượt phải dùng Thay thế. Sửa hóa đơn mua mở lại ngăn ghi vì
  người dùng có thể chọn lại dòng đợt của nhiều phiếu mua.
- Văn bản thỏa thuận với người mua: đính kèm, không bắt buộc. Không đẻ cột hay luồng duyệt.
- **Ngày và kỳ khoá:**
  - Chứng từ thay thế và điều chỉnh ghi ở kỳ đang mở, mang ngày của nó.
  - Chứng từ gốc nằm trong kỳ đã khoá thì không bị sửa. Việc gốc thôi sinh nợ, hay nợ đổi do điều
    chỉnh, tính từ ngày của chứng từ thay thế/điều chỉnh, nên báo cáo kỳ cũ in lại vẫn ra số cũ.
  - Hạn trả, tuổi nợ và số ngày tính hoa hồng của phần thay thế vẫn lấy **ngày của chứng từ gốc**,
    để thay hóa đơn không làm đổi phần trăm hoa hồng.
- **Điều chỉnh không dùng cho chiết khấu/kê.** Chủ dự án đã gỡ hóa đơn điều chỉnh giảm dùng cho
  chiết khấu ngày 20/10/2026 (mg 0427). Chiết khấu/kê chi bằng phiếu chi khi hóa đơn hết nợ (mg
  0428). Điều chỉnh chỉ dành cho trả lại hàng, giảm giá, và sai số lượng hay đơn giá trên hóa đơn
  thật.

### 4.5 Ngăn Đơn hàng bán

Chủ dự án chốt 04/12/2026: **bỏ hẳn hóa đơn khỏi ngăn Đơn hàng bán.**

- Dải tiến độ còn bốn chặng: Chốt, Cọc, Sản xuất, Giao. Chặng "Hóa đơn" bỏ.
- Khối "Hóa đơn" bỏ, gồm các dòng Tổng đơn, Đã giao, Đã giao chưa ghi, Đã ghi hóa đơn, Còn phải thu
  và câu chú thích.
- Không còn nút ghi hay xem hóa đơn trong ngăn. Hóa đơn chỉ ghi và xem ở module Hóa đơn bán.
- Các lối đang mở chặng "Hóa đơn" của ngăn đơn chuyển sang module Hóa đơn bán, lọc sẵn theo đơn:
  - nút "Xem hóa đơn" ở Tiến độ đơn;
  - `openOrderChang: "hoadon"` ở ngăn Công nợ phải thu;
  - ô "Ghi hóa đơn" ở Quy trình kinh doanh.

## 5. Hóa đơn mua

### 5.1 Bản ghi

Một **hóa đơn mua** gồm:

- nhà cung cấp;
- ký hiệu (viết hoa, như `_ky_hieu_hoa_don`), số, ngày hóa đơn. Bắt buộc, vì hóa đơn mua luôn có
  hóa đơn thật;
- ba con số **gõ theo hóa đơn**: tiền hàng trước thuế, tiền thuế, tổng thanh toán;
- trạng thái: còn hiệu lực / huỷ;
- ghi chú, đính kèm;
- người ghi, do máy chủ gán.

Cặp (nhà cung cấp, ký hiệu, số) là duy nhất.

Mỗi **dòng** là một trong hai kiểu:

- **Dòng hàng:** trỏ một dòng đợt giao (`purchase_delivery_lines.id`). Mang số lượng, VAT %, thành
  tiền, tiền thuế.
  - Được trỏ đợt giao của **nhiều phiếu mua** cùng nhà cung cấp.
  - Một dòng đợt giao được chia cho **nhiều hóa đơn**, tổng số lượng không vượt số đã nhận.
  - **Đơn giá khoá theo phiếu mua**, đúng quyết định 07/08/2026: tiền đợt do máy tính từ số lượng
    thực tế, không ai gõ tay. Phiếu đã mua không có đường sửa giá (rà soát 04/12), nên nhà cung cấp
    tính khác giá thì chỉ hiện lệch ở phần đối chiếu §5.2.
- **Dòng dịch vụ:** không trỏ đợt giao. Mang diễn giải, số lượng, đơn giá, VAT %, thành tiền, mục
  chi (`muc_thu_chi_id`, không bắt buộc).

### 5.2 Đối chiếu

- Máy cộng các dòng rồi so với ba con số gõ theo hóa đơn.
- Lệch thì **cảnh báo, không chặn**, cùng nếp hạn mức nhà cung cấp. Hóa đơn thật có thể gộp cước,
  làm tròn.
- Danh sách có bộ lọc "lệch so với dòng".

### 5.3 Công nợ phải trả, không tính hai lần

- **Hàng:** nợ vẫn sinh từ đợt giao như hiện nay, kể cả khi chưa có hóa đơn (hàng về trước, hóa đơn
  về sau). Hóa đơn mua không sinh thêm nợ cho dòng hàng.
- **Giá trị đợt giao** giữ nguyên cách tính hiện nay (`gia_tri_cac_dot`, máy tính từ số lượng và đơn
  giá phiếu mua). Hóa đơn mua không đổi tiền đợt. Cột `purchase_deliveries.amount` đã ngủ từ
  07/08/2026, không đọc lại.
- **Hạn trả đợt** (`tinh_han_dot`): tính từ ngày hóa đơn sớm nhất gắn với đợt; chưa có hóa đơn thì
  từ ngày nhận hàng. Mốc chốt tháng và số ngày nợ của nhà cung cấp giữ như cũ.
- **Dịch vụ:** dòng dịch vụ sinh nợ từ chính hóa đơn, hạn theo ngày hóa đơn và điều khoản nhà cung
  cấp. Phiếu chi trả hóa đơn dịch vụ ghi dòng phân bổ trỏ hóa đơn: thêm cột `purchase_invoice_id`
  vào `payment_voucher_lines`, bên cạnh `delivery_id` hiện có.
- Màn Công nợ phải trả và Báo cáo công nợ 331 cộng thêm nợ từ dòng dịch vụ.
- **Phiếu chi và dịch vụ:**
  - Phiếu chi gắn nhà cung cấp trỏ được vào một hay nhiều hóa đơn dịch vụ, không bắt buộc.
  - Lúc ghi hóa đơn dịch vụ đã trả ngay (xăng, cước trả tiền mặt), người ghi chọn được phiếu chi đã
    có để nối.
  - Phiếu chi gắn nhà cung cấp mà không trỏ gì vẫn được coi là trả trước cho nhà cung cấp. Báo cáo
    331 đã cộng loại này như hiện nay, nên số dư 331 không bị tính hai lần. Chỉ cột "còn nợ" của
    từng hóa đơn cần có liên kết mới trừ đúng.
- Bộ lọc "đợt giao còn nợ chưa ghi hóa đơn" giữ nguyên nghĩa: đợt còn phần số lượng chưa có dòng hóa
  đơn nào trỏ tới.

### 5.4 Phiếu mua

Chủ dự án chốt 04/12/2026: **bỏ toàn bộ phần nhập liệu hóa đơn khỏi Đơn hàng bán và Phiếu mua hàng.
Mọi thứ liên quan hóa đơn đi qua hai module Hóa đơn bán và Hóa đơn mua.** Bên mua cũng làm như bên bán
(§4.5):

- Bỏ ô ký hiệu, số, ngày hóa đơn trên đợt giao. Bỏ hộp gán hóa đơn (`InvoiceDialog`, `gan_hoa_don`).
- Bỏ chỗ đính file hóa đơn trên đợt giao. File hóa đơn đính ở hóa đơn mua.
- Đợt giao và ngăn phiếu mua không hiện danh sách hóa đơn, không có nút ghi hóa đơn.
- Người ghi hóa đơn mua là người có quyền module Hóa đơn mua (xem §6).
- Đơn hàng thương mại Hà Phương (`thuong_mai`) cũng bỏ khối ghi hóa đơn nếu có, giống đơn sản xuất.
- Các thông tin công nợ có nhắc tới hóa đơn vẫn ở chỗ cũ trong Kế toán, vì đó là nơi xem nợ, không
  phải chỗ nhập. Ví dụ: bộ lọc "đợt còn nợ chưa ghi hóa đơn" ở Công nợ phải trả, hàng chờ thu chi.

## 6. Quyền và tiền

- Hai module mới `hoa_don_ban` ("Hóa đơn bán") và `hoa_don_mua` ("Hóa đơn mua") thuộc phân hệ Kế
  toán.
- Khai ở `seed.MODULES` và `MODULE_GROUPS` (`PermissionMatrix.tsx`), mục menu ở `NAV` của
  `Sidebar.tsx`. Nhãn ô quyền trùng chữ mục menu.
- Hành động: đọc, tạo, sửa, huỷ (dùng lại bộ action có sẵn).
- Quyền ghi hóa đơn bán hiện gác bằng `phieu_thu:create`, hóa đơn mua bằng `thu_mua:update`. Seed
  cấp quyền mới cho đúng các vai đang có hai quyền đó, để không ai mất việc đang làm.
- Tiền là nội dung chính của hai module, nên có quyền đọc module là thấy tiền, không thêm
  `view_cost`. Không có quyền đọc thì router từ chối cả bản ghi.
- Khối hóa đơn trong ngăn Đơn hàng bán và trong đợt giao của phiếu mua giữ cách gác tiền như hiện
  nay của hai màn đó: số tiền xoá ở router theo quyền xem tiền đang áp, không chỉ ẩn cột.
- Mọi thao tác ghi, sửa, huỷ, thay thế, điều chỉnh ghi nhật ký. Mã action khai ở
  `audit_registry.py`.

## 7. Dữ liệu cũ

Dự án chưa có người dùng thật, nhưng vẫn phải có migration trong `db_migrations.py`.

- Mỗi `sales_invoices` cũ thành một chứng từ bán:
  - giữ ký hiệu, số, ngày, tiền, chiết khấu/kê, trạng thái;
  - dòng sinh từ lượt giao đã gắn (`delivery_trip_id`) theo cách tính cộng dồn hiện có;
  - hóa đơn cũ không gắn lượt thành một dòng khác trỏ đơn, số tiền bằng tiền cũ.
- Mỗi cụm đợt giao cùng (phiếu mua, ký hiệu, số) thành một hóa đơn mua:
  - dòng sinh từ dòng đợt giao;
  - ba con số gõ theo hóa đơn lấy từ tiền máy tính của các đợt (`gia_tri_cac_dot`), không đọc
    `amount`.
- Cột cũ trên `purchase_deliveries` gỡ sau khi đã chuyển dữ liệu.
- Bảng và cột mới khai trong `docs/DB_SCHEMA.md`.

## 8. Giao diện

Hai màn mới là màn danh sách chứng từ:

- lọc kỳ ở máy chủ theo khuôn `ThanhLoc`;
- lưới đặc;
- chân bảng `PhanTrangDayDu`;
- ngăn chi tiết có tab, tab Lịch sử.

Theo luật dự án, trước khi code phải dựng 3 phương án HTML ở `docs/mockups/` cho màn ghi chứng từ
bán, phần chọn lượt giao và sửa dòng. Màn hóa đơn mua theo cùng khuôn.

## 9. Để lại cho người làm

- Tên bảng và cột cụ thể. Gợi ý:
  - giữ `sales_invoices` làm bảng đầu và thêm `sales_invoice_lines`;
  - thêm `purchase_invoices` và `purchase_invoice_lines`.
- Cách chia số lẻ khi chia chiết khấu/kê và giá trị đợt theo số lượng. Dồn phần lẻ về dòng cuối như
  `gia_tri_luot_giao` đang làm.
- Thứ tự tách việc trong plan.

## 9b. Chiết khấu/kê khi trả lại hàng

Chủ dự án chốt 04/12/2026: **giảm theo tỷ lệ**.

- Dòng điều chỉnh giảm số lượng của một dòng hàng thì chiết khấu và kê của dòng đó giảm cùng tỷ lệ
  số lượng, tính lại bằng `chi_ck_ke`.
- Khoản chờ chi chưa chi thì hạ xuống số mới.
- **Đã chi rồi** (quyết định của người viết): phần đã chi thừa so với số mới được xử lý như sau.
  - Trước hết trừ vào tiền chờ trả lại khách của đơn đó.
  - Còn thiếu thì cộng vào còn nợ của đơn, thành khoản khách phải trả lại.
  - Không tự sửa phiếu chi cũ, và nhật ký ghi rõ khoản bù trừ này.

## 10. Tài liệu PDF

Ba cuốn có nhắc tới hóa đơn. Lúc code phải rà và sửa luôn phần mô tả ghi hóa đơn
(.agents/rules/pdf-docs.md):

- `docs/huong-dan-kinh-doanh/huong-dan-su-dung-kinh-doanh.tex`
- `docs/huong-dan-cau-hinh/cau-hinh-he-thong.tex`
- `docs/huong-dan-ke-hoach-sx/huong-dan-ke-hoach-san-xuat.tex`

## 11. Quyết định sau rà soát code (04/12/2026, người điều phối chốt theo quyền chủ dự án giao)

### 11.1 Dữ liệu hóa đơn bán

- `sales_invoices` là đầu chứng từ:
  - thêm `ngay_chung_tu` (Date, NOT NULL), `loai` (`goc` / `thay_the` / `dieu_chinh`),
    `ngay_tinh_han` (Date, NOT NULL), `thay_boi_id` (FK chính bảng, nullable), `het_hieu_luc_tu`
    (Date, nullable), `customer_id` (NOT NULL);
  - `invoice_symbol`, `invoice_number`, `invoice_date` nới thành nullable; chuỗi rỗng lưu NULL;
  - unique (ký hiệu, số) dựng lại, DROP cả INDEX lẫn CONSTRAINT cũ;
  - `amount_vnd` giữ làm tổng chứng từ gồm VAT, thêm `tien_truoc_thue`, `tien_thue`; máy chủ cộng
    từ dòng.
- Gỡ khỏi đầu chứng từ sau khi chuyển dữ liệu: `order_id`, `delivery_trip_id`, `luot_xuat_tm_id`,
  `chiet_khau`, `ke_gia`, `ke_thue_*`.
- Bảng mới `sales_invoice_lines`:
  - `kind` (`hang` / `khac`), `order_id` (NOT NULL), `order_line_id`;
  - `delivery_trip_id` / `luot_xuat_tm_id` (đúng một khi `kind=hang`);
  - `goc_line_id` (dòng gốc, cho chứng từ điều chỉnh), `dien_giai`;
  - `qty`, `don_gia`, `vat_pct`, `tien_truoc_thue`, `tien_thue`, `thanh_tien`, `chiet_khau`, `ke_gia`.

  Số âm chỉ được ở chứng từ điều chỉnh.
- Bảng mới `sales_invoice_parts` (phần chứng từ theo đơn):
  - cột: `sales_invoice_id`, `order_id`, `contact_id`, `amount_vnd`, `tien_truoc_thue`, `tien_thue`,
    `chiet_khau`, `ke_gia`, `ke_thue_tndn`;
  - UNIQUE (`sales_invoice_id`, `order_id`);
  - máy chủ dựng lại mỗi lần ghi hoặc sửa dòng, không ai gõ;
  - **mọi reader công nợ, hoa hồng, chiết khấu/kê, báo cáo đọc phần**, không đọc đầu chứng từ, không
    đọc `order_id` của hóa đơn.
- Số lẻ: thành tiền gồm VAT tính theo cộng dồn và dồn lẻ về dòng cuối; thuế là phần suy ra. Trần so
  với tổng đơn có dung sai 1 đ, như `_hoan_tat`.

### 11.2 Trạng thái, ngày và kỳ khoá

- Một hằng duy nhất "sinh nợ": `status == issued`. Bị thay thế (`replaced`) và huỷ (`cancelled`)
  không sinh nợ ở trạng thái hiện tại. Mọi chỗ đang lọc `== CANCELLED` để trả tiền về quỹ đơn đổi
  thành `!= ISSUED`.
  - Tiền đã thu trên gốc bị thay thế tự về quỹ đơn, rồi cấn vào phần của chứng từ thay thế theo FIFO
    như cọc.
  - Không viết lại dòng phiếu thu cũ.
- Báo cáo theo mốc ngày D coi `replaced` là còn sinh nợ khi `het_hieu_luc_tu > D`. Huỷ là gỡ nhập
  nhầm: chỉ huỷ được khi `ngay_chung_tu` ở kỳ mở, nên không cần mốc.
- Đổi gốc sang `replaced` không qua `_chan_ky_khoa`, vì gốc không bị sửa, chỉ gắn mốc hết hiệu lực.
  Chứng từ thay thế và điều chỉnh vẫn qua `_chan_ky_khoa` theo ngày của nó.
- `ngay_tinh_han` được tính một lần lúc ghi:
  - chứng từ gốc: ngày hóa đơn nếu có, không thì ngày chứng từ;
  - thay thế và điều chỉnh: `ngay_tinh_han` sớm nhất trong các gốc.

  Điền số và ngày hóa đơn sau **không** đổi hạn. `due_date` = `ngay_tinh_han` + số ngày nợ của khách.
  Hoa hồng đếm ngày từ `ngay_tinh_han`. Khoá kỳ và sổ theo kỳ dùng `ngay_chung_tu`.

### 11.3 Tiền thu, thu thừa, phiếu thu

- `receivable_rows` dựa trên phần. Phần thu vượt nợ của phần (do điều chỉnh âm) đi vào quỹ đơn và
  trừ khỏi `thua` ở `hoan_khong_don`, không mất.
- Phiếu thu lẻ và phiếu thu gộp kiểm cặp (đơn, chứng từ) có phần tương ứng. `_dong_thu_mac_dinh`
  bắt chọn đơn khi chứng từ có hơn một phần.
- Truy vấn join `hd.order_id` đổi sang `order_id` của dòng thu.

### 11.4 Chiết khấu/kê

- `phieu_chi_ck_ke` thêm `order_id`. Hàng chờ và trần chi khoá theo phần.
- Điều kiện "hết nợ" so tiền đã thu thật với nợ của phần.
- §9b dùng hàm mới trong `chi_ck_ke.py`, tái dùng hàm cộng dồn hiện có.

### 11.5 Hàng chờ "đã giao chưa ghi"

- Kênh thông báo mới `hoa_don_ban` ở `thong_bao_man.KENH`. Chấm không số, thấy bản ghi là đã xem.
- Đẩy SSE ở bốn điểm lượt thành "khách đã nhận":
  - `delivery_service` (hai chỗ);
  - `thuong_mai/luot_xuat`;
  - `thue_gia_cong/giao_thang`.
- Nguồn "đã giao" là `delivery_trip_lines` của chuyến `thanh_cong/giao_thieu` và
  `luot_xuat_thuong_mai_dong` của lượt `LXTM_DA_XUAT`. Không dùng `order_repo._da_giao_dong`.
- Giá trị theo cặp (dòng đơn, lượt): tách từ hàm cộng dồn của `hoa_don_theo_giao`, không chép công
  thức.

### 11.6 Hóa đơn mua

- Bảng `purchase_invoices`:
  - `supplier_id` (NOT NULL), `invoice_symbol` (viết hoa), `invoice_number`, `invoice_date` (NOT NULL);
  - ba số gõ: `tien_truoc_thue_go`, `tien_thue_go`, `tong_go`;
  - `status` (`issued` / `cancelled`), `due_date` (cho phần dịch vụ), `note`, `created_by_id`;
  - UNIQUE (`supplier_id`, `invoice_symbol`, `invoice_number`).
- Bảng `purchase_invoice_lines`:
  - `kind` (`hang` / `dich_vu`);
  - `purchase_delivery_line_id` và `purchase_request_id` (cho `hang`);
  - `dien_giai`, `qty`, `don_gia`, `vat_pct`, `tien_truoc_thue`, `tien_thue`, `thanh_tien`, `muc_thu_chi_id`.
- Dòng hàng:
  - số lượng không vượt `purchase_delivery_lines.quantity` trừ các dòng hóa đơn còn hiệu lực khác;
  - tiền do máy chủ tính = `thanh_tien` của dòng đợt × số lượng / số nhận, dồn lẻ về dòng cuối; tách
    thuế theo tỉ lệ của `_purchase_line_amounts`;
  - người ghi không gõ tiền dòng hàng.
- Phiếu mua không có nhà cung cấp thì không gắn được.
- Ghi, sửa, huỷ hóa đơn chạy lại `_chot_han_dot` cho mọi đợt bị chạm. `tinh_han_dot` lấy ngày hóa
  đơn sớm nhất còn hiệu lực gắn đợt, không có thì ngày nhận.
- Chặn sửa số đợt xuống dưới số đã ghi hóa đơn. Chặn xoá đợt, `undo_received`, huỷ phiếu khi đã có
  dòng hóa đơn còn hiệu lực trỏ vào. `dong_don` không chặn.
- File scan:
  - `purchase_attachments` thêm `purchase_invoice_id` nullable;
  - migration nối file `hoa_don` cũ của đợt sang hóa đơn chuyển sang;
  - tiền tố đọc file gác bằng `hoa_don_mua:read` ở `routers/files.py`.
- Công nợ dịch vụ:
  - `payment_voucher_lines.purchase_request_id` nới nullable, thêm `purchase_invoice_id`, CHECK đúng
    một trong hai;
  - nợ dịch vụ thành loại khoản mới ở `payables_summary`, màn Công nợ phải trả, hàng chờ chi, lập
    phiếu chi, `han_muc_ncc`, `_can_theo_so_du`, sổ 331 kèm Excel, snapshot khoá sổ;
  - trần phiếu chi dịch vụ = còn nợ của hóa đơn.
- Sổ 331 vẫn một dòng mỗi đợt; cột số hóa đơn ghép các số khác nhau bằng dấu chấm phẩy. Dịch vụ có
  một dòng mỗi hóa đơn.

### 11.7 Quyền

- `hoa_don_ban`, `hoa_don_mua` vào `MODULES` và `SCOPELESS_MODULES`.
- Migration chép quyền theo khuôn `_migrate_tach_module_bao_cao_cong_no`:
  - vai có `phieu_thu:create` được `hoa_don_ban` read/create/update;
  - vai có `phieu_thu:can_cancel` được `hoa_don_ban:cancel`;
  - vai có `thu_mua:update` được `hoa_don_mua` read/create/update/cancel.
- Ma trận quyền: bỏ hai ô "chung ô Phiếu thu" của Đơn hàng bán; hint `phieu_thu:can_cancel` bỏ chữ
  "hoá đơn bán".
- Nút "Ghi hóa đơn" ở ngăn đơn và đợt giao chỉ hiện với quyền `create` của module tương ứng.

### 11.8 Giao diện

Theo `.agents/rules/ui.md`:

- dựng 3 phương án HTML ở `docs/mockups/hoa-don-ban-mua.html` cho màn danh sách cùng ngăn ghi chứng
  từ bán;
- người điều phối chọn một phương án rồi mới code;
- màn hóa đơn mua theo cùng khuôn.

### 11.9 Đồng bộ MISA

`docs/spec-dong-bo-misa.md` sửa phần số hóa đơn (dòng 148–153) theo bảng mới, trong cùng lượt việc.

### 11.10 Hàng chờ "Đã nhận chưa có hóa đơn" (chốt 04/12/2026)

Chủ dự án đồng ý giữ nợ hàng mua sinh từ đợt giao (nguyên tắc TK 331), hóa đơn mua chỉ để đối chiếu,
dòng dịch vụ sinh nợ từ hóa đơn. Để thao tác giống bên bán, module Hóa đơn mua có hàng chờ:

- Nguồn: dòng đợt giao đã nhận (`purchase_delivery_lines`) còn số lượng chưa ghi hóa đơn, tức số nhận
  trừ tổng `qty` các dòng hóa đơn `hang` còn hiệu lực. Dùng lại `da_ghi_theo_dong_dot` /
  `dot_thieu_hoa_don`, không viết công thức mới.
- Gom theo nhà cung cấp: số đợt còn thiếu, giá trị chưa ghi, ngày nhận sớm nhất. Mỗi dòng có nút Ghi
  mở ngăn ghi hai bước với nhà cung cấp chọn sẵn và các dòng đợt đã tích sẵn.
- Ghi đủ thì đợt rụng khỏi hàng chờ. Huỷ hóa đơn thì đợt quay lại.
- Nút hàng chờ trên đầu màn Hóa đơn mua mang chấm không số theo kênh thông báo `hoa_don_mua` (thấy bản
  ghi là đã xem), đẩy SSE khi đợt giao được nhận và khi hóa đơn mua đổi.
- Không cảnh báo theo hạn, không so số kế hoạch.
