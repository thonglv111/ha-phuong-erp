# Yêu cầu In Hà Phương đợt 30/11/2026

Chỉ áp cho In Hà Phương. Mỗi phần gác sau cờ phân hệ riêng, Sao Việt Nhật không đổi gì. Chưa code; làm một lượt khi chủ dự án bảo làm.

## 0. Đầu trang bản in báo giá

- Tên pháp nhân đúng, chủ dự án xác nhận 30/11/2026: **CÔNG TY TNHH THƯƠNG MẠI VÀ DỊCH VỤ HÀ PHƯƠNG**. Tên "CÔNG TY CỔ PHẦN IN HÀ PHƯƠNG" trên ảnh đầu trang cũ là sai.
- Đầu trang theo phương án C, mockup ở `docs/mockups/dau-trang-bao-gia-ha-phuong-3-phuong-an.html`.
- Một phiên khác đã sửa phần này trong repo HAPHUONG, chưa commit. Đầu trang đọc thông tin từ `COMPANY` trong `frontend/src/constants/company.ts`. MST và website chưa có số nên chưa in; điền vào `company.ts` thì tự hiện.
- Còn phải làm:
  - Xem bản in thật trên dev Hà Phương.
  - Rà các bản in khác của Hà Phương (đơn hàng, phiếu xuất, phiếu thu…) xem còn chỗ nào in tên cũ hoặc dùng ảnh `letterhead-ha-phuong.jpg`.
  - Xoá ảnh và `scripts/tao-letterhead.py` khi không còn chỗ nào dùng.

## 1. Chọn hàng của khách khác khi lập phiếu tính giá

Trạng thái: thiết kế đã chốt 30/11/2026, chưa code.

### Nhu cầu

Lập phiếu tính giá cho một khách, nhưng sản phẩm đó đã từng làm cho khách khác. Ví dụ: "phiếu gửi xe" cho Sở giáo dục, trong khi mã này đang thuộc khách khác.

Hiện ô "Tên sản phẩm" chỉ gợi ý hàng của chính khách đầu phiếu. Khách chưa đặt tên đó thì ô báo "đây là sản phẩm mới", và người lập phải khai lại từ đầu: giấy, khổ, kỹ thuật in, công đoạn.

Muốn: chọn sản phẩm của khách khác là thẻ tự điền đủ thông tin, giống chọn sản phẩm tái bản.

### Phạm vi

Chỉ In Hà Phương. Tính năng gác sau cờ phân hệ mới `chep_hang_khach_khac`, mặc định tắt. Phải khai trong:

- `CHI_BAT_KHI_KHAI` (`backend/app/phan_he.py`).
- `PHAN_HE_TAT_MAC_DINH` (`frontend/src/auth/permissions.tsx`).
- `PHAN_HE_BAT` trong `docker-compose.yml` và `backend/.env` của repo HAPHUONG.
- Danh sách kỳ vọng trong `backend/tests/test_phan_he_tat.py`.

Sao Việt Nhật không đổi gì.

### Cách làm đề xuất

#### Danh sách gợi ý

Ô tên sản phẩm (`frontend/src/components/SanPhamTaiBanGoiY.tsx`) có hai nhóm.

"Hàng khách đã đặt" giữ nguyên như hiện nay: chọn là tái bản, tức là gắn mã của khách và nạp cấu hình.

"Hàng của khách khác" là nhóm mới:

- Chỉ hiện khi đã gõ chữ, để danh sách không bày cả trăm dòng.
- Mỗi dòng có tên sản phẩm, mã, và tên khách đang giữ mã.
- Chỉ lấy khách nằm trong phạm vi Tính giá của người lập, cùng luật `_khach_trong_pham_vi`. Sale chỉ thấy hàng của khách mình phụ trách.
- Bỏ các mã chưa có cấu hình (`cau_hinh_tai_ban` rỗng), vì chọn những mã đó cũng không nạp được gì.

#### Khi bấm chọn một dòng của khách khác

Phần nạp giống tái bản:

- Nạp cấu hình kỹ thuật từ `cau_hinh_tai_ban`: giấy, sóng, khổ, kỹ thuật in, máy, công đoạn, vật tư bước, chi phí khác, phí giao hàng.
- Lấy tên sản phẩm từ mã nguồn.
- Thẻ giữ số lượng người lập đang gõ.
- Sản phẩm nhiều thành phần (ruột, bìa) thì thêm đủ thẻ.

Phần khác tái bản:

- KHÔNG gắn mã của khách kia vào thẻ: `tai_ban_thanh_pham_id` để trống.
- Với khách đầu phiếu, đây vẫn là sản phẩm mới. Chốt đơn thì tạo mã thành phẩm mới cho khách này theo luồng sản phẩm mới hiện có, để hàng, giá và tồn của hai khách không lẫn nhau.
- Thẻ hiện một dòng nhỏ "Chép cấu hình từ «mã» của «khách»" để người lập biết nguồn.

#### Backend

Hai route hiện có đã có sẵn cách nạp, chỉ nới điều kiện khách:

- `GET /api/phieu-tinh-gia/san-pham-tai-ban`, tức `san_pham_tai_ban_service.tim_kiem`: thêm tuỳ chọn tìm hàng của khách khác. Kết quả có thêm tên khách, và chỉ trả khi cờ bật.
- `GET /api/phieu-tinh-gia/san-pham-tai-ban/{id}`, tức `lay_chi_tiet`: cho đọc mã của khách khác khi cờ bật và khách nguồn trong phạm vi. Trả cấu hình nhưng phía FE không gắn mã.

Không thêm bảng hay cột. Dòng "Chép cấu hình từ…" chỉ là trạng thái lúc lập, không lưu.

### Đã chốt (30/11/2026)

1. Dòng "Chép cấu hình từ…" không lưu. Không đổi schema.
2. Đơn giá chép nguyên theo cấu hình lúc khách kia chốt đơn, giống tái bản.
3. Nhóm "Hàng của khách khác" lấy tối đa 20 dòng, mã chốt gần nhất xếp trước.
4. Sale chỉ thấy hàng của khách nằm trong phạm vi Tính giá của mình.

### Xác minh khi làm

- Test backend: tìm thấy hàng của khách khác khi cờ bật, không thấy khi cờ tắt hoặc khách ngoài phạm vi, và chi tiết không trả về khi cờ tắt.
- Test FE: chọn dòng của khách khác thì thẻ có cấu hình nhưng `tai_ban` rỗng.
- Bấm thử trên bản Hà Phương: lập phiếu cho Sở giáo dục, gõ "phiếu gửi xe", chọn dòng của khách khác, kiểm thẻ đã điền đủ, lưu, tính giá, chốt đơn ra mã mới cho Sở giáo dục.
- Cập nhật tài liệu Kinh doanh của Hà Phương (`docs/huong-dan-ha-phuong/huong-dan-kinh-doanh`), mục lập phiếu tính giá.

## 2. Lọc thông tin khách hàng theo người liên hệ

Trạng thái: thiết kế đã chốt 30/11/2026, chưa code.

### Nhu cầu

Ngăn chi tiết khách hàng có các tab Tổng quan (doanh số, số đơn, nhịp đặt, tỉ lệ chốt, biểu đồ), Lịch sử mua hàng và Lịch sử báo giá. Một khách có nhiều người liên hệ, ví dụ Đỗ Văn Hùng đặt hàng và Vũ Thị Mai làm kế toán. Muốn lọc các số liệu và danh sách đó theo từng người liên hệ.

### Hiện trạng dữ liệu (đã soi code HAPHUONG)

- Phiếu tính giá (`phieu_tinh_gia`) và báo giá (`quotes`) chỉ lưu người liên hệ dạng chữ chụp lại: `contact_name_snapshot`, phone, title, email. Không có cột trỏ về `customer_contacts.id`.
- Đơn hàng bán (`orders`) không lưu người liên hệ. Đơn có `quotation_id`, nên lần ngược được người liên hệ của báo giá. `delivery_contact_name` là người nhận lúc giao hàng, việc khác.
- Đơn thương mại và đơn nhập tay không qua báo giá thì không có người liên hệ nào.

Kết luận: muốn lọc đúng thì phải lưu `contact_id`. Lọc theo tên chụp là dò theo tên, trái luật dự án: hai người trùng tên, hoặc sửa tên trong danh bạ, là lệch.

### Cách làm đề xuất

1. Thêm cột `contact_id` (soft, trỏ `customer_contacts.id`, NULL được) vào `phieu_tinh_gia`, `quotes` và `orders`. Có migration và ghi vào `docs/DB_SCHEMA.md`. Cột tồn tại cả ở Sao Việt Nhật nhưng ở đó không ai dùng.
2. Ghi `contact_id` lúc chọn người liên hệ:
   - Ô "Người nhận" ở phiếu tính giá ghi `contact_id` cùng với bản chụp tên.
   - Báo giá lập từ phiếu chép `contact_id` theo, giống bốn ô chụp hiện nay.
   - Đơn chốt từ báo giá chép `contact_id` của báo giá. Báo giá thương mại (phần 3) cũng chọn người liên hệ và lưu `contact_id`, đơn thương mại tạo từ báo giá đó chép theo.
   - Đơn thương mại có thêm ô chọn người liên hệ của khách (xem câu hỏi 2).
3. Ngăn khách hàng có thêm một ô lọc "Người liên hệ" ở đầu: Tất cả, rồi từng người trong danh bạ của khách, rồi "Chưa ghi người liên hệ". Ô đặt cạnh dải chọn kỳ. Lọc áp cho:
   - Tổng quan: doanh số, số đơn, trung bình một đơn, nhịp đặt, tỉ lệ chốt báo giá, biểu đồ doanh số theo tháng.
   - Lịch sử mua hàng và Lịch sử báo giá.
   - Bảng số đếm trên tab cũng theo bộ lọc.

   Lọc chạy ở máy chủ, theo luật phân trang và lọc ở máy chủ.
4. Mọi thứ gác sau cờ phân hệ riêng của Hà Phương, ví dụ `loc_theo_lien_he`. Cờ tắt thì không hiện ô lọc và không hiện ô chọn người liên hệ ở đơn thương mại.

### Mã người liên hệ và sửa thông tin (chủ dự án yêu cầu 30/11/2026)

- Mỗi người liên hệ có mã riêng do máy cấp, chỉ đọc, không trùng. Đề xuất mã theo mã khách cộng số thứ tự, ví dụ `KH012-LH01`, `KH012-LH02`. Như vậy nhìn mã là biết người này thuộc khách nào. Mã hiện trên thẻ liên hệ, trong ô chọn người nhận ở phiếu tính giá và trong ô lọc. Cần cột mới `customer_contacts.code` kèm migration cấp mã cho người liên hệ đã có.
- Sửa tên, chức vụ, điện thoại hay email của người liên hệ thì chứng từ cũ không đổi: phiếu tính giá, báo giá và đơn vẫn in theo bản chụp lúc lập (các cột `contact_*_snapshot` đang có). Bộ lọc đi theo `contact_id` và mã, nên sau khi sửa tên, các chứng từ cũ vẫn được tính cho đúng người đó.
- Vì chứng từ cũ trỏ vào người liên hệ, nút xoá trên thẻ liên hệ đổi thành "Ngừng dùng" khi người đó đã có chứng từ. Người ngừng dùng không hiện trong ô chọn khi lập mới, nhưng vẫn còn trong ô lọc (ghi "đã ngừng") để xem lịch sử. Người chưa có chứng từ nào thì vẫn xoá hẳn được. Cần cột `customer_contacts.active`.

### Công nợ phải thu theo người liên hệ (chủ dự án yêu cầu và duyệt 30/11/2026, hiển thị bằng dòng con mở ra)

Mục tiêu: vẫn thấy công nợ chung của khách, đồng thời thấy công nợ của từng người liên hệ. Khi đi sâu vào một khách thì lọc được theo người liên hệ.

Cách tính: nợ của một người liên hệ là tổng còn nợ của các đơn và hoá đơn có `contact_id` của người đó. Phiếu thu đã trừ vào hoá đơn nào thì giảm nợ của người liên hệ của hoá đơn đó, nên không cần ghi người liên hệ lên phiếu thu. Tiền khách trả trước hoặc tiền đang để, tức là chưa trừ vào hoá đơn nào, thuộc phần chung của công ty, không chia cho ai. Hạn mức, số ngày cho nợ và người phụ trách vẫn khai theo khách.

Màn danh sách Công nợ phải thu (cả hai cách xem, Tuổi nợ và Trong kỳ và liên hệ):

- Mỗi khách vẫn là một dòng, số trên dòng là công nợ chung.
- Khách có từ hai người liên hệ có nợ trở lên thì đầu dòng có nút mở. Mở ra là các dòng con, mỗi người liên hệ một dòng, cùng các cột tiền: còn nợ, các mốc tuổi nợ, bán trong kỳ, thu trong kỳ. Các cột chỉ có nghĩa theo khách (hạn mức, cho nợ, phụ trách) để trống ở dòng con. Cột Người liên hệ và Điện thoại ở dòng con là của chính người đó.
- Phần đơn không ghi người liên hệ gom vào một dòng con "Chưa ghi người liên hệ".
- Tổng các dòng con bằng dòng khách. Phần tiền đang để không chia cho ai nên hiện riêng, giống chip "Đang để" hiện nay.
- Ô Lọc có thêm điều kiện "Người liên hệ" (gõ tìm tên hoặc mã). Lọc theo một người thì chỉ còn khách của người đó, và số trên dòng là nợ của người đó.

Ngăn công nợ của một khách (Còn nợ, Sao kê, Lịch sử):

- Trên hàng tab có ô chọn người liên hệ: Tất cả, rồi từng người kèm số còn nợ của người đó, rồi "Chưa ghi". Mặc định là Tất cả.
- Chọn một người thì tab Còn nợ chỉ còn đơn và hoá đơn của người đó, tổng ở cột phải đổi theo. Hạn mức vẫn hiện theo khách.
- Tab Sao kê lọc phát sinh theo người: dư đầu kỳ và dư cuối kỳ là của người đó. Dòng thu chỉ gồm phần tiền đã trừ vào hoá đơn của người đó.
- In sao kê in theo đúng người đang chọn, đầu bản in ghi tên người liên hệ.
- Cột phải "Người liên hệ" hiện người đang chọn. Chọn Tất cả thì hiện liên hệ chính như hiện nay.
- Bảng Còn nợ có thêm cột "Người liên hệ" khi đang xem Tất cả.

Lọc chạy ở máy chủ, gác cờ cùng phần lọc theo người liên hệ. Ai không có quyền xem tiền thì không thấy các số này, như dòng khách hiện nay.

### Đã chốt (30/11/2026)

1. Dữ liệu cũ: chạy một lần, gán `contact_id` theo tên chụp khi khớp đúng một người trong danh bạ của cùng khách. Không khớp, hoặc khớp nhiều người, thì để vào nhóm "Chưa ghi người liên hệ".
2. Đơn thương mại có ô chọn người liên hệ, được để trống.
3. Ba tab Chăm sóc, Ghi chú và Giao hàng không lọc theo người liên hệ.
4. Sửa người liên hệ trên báo giá đã gửi hay đơn đã chốt: theo luật sửa hiện có của từng chứng từ, không mở thêm.

### Chốt thêm khi rà chéo (30/11/2026)

1. Tiền đang để: các dòng con cộng lại bằng tổng nợ của các hoá đơn. Dòng khách bằng tổng đó trừ tiền đang để, khoản trừ hiện ở chip "Đang để" như bây giờ.

### Xác minh khi làm

- Test backend: lọc theo `contact_id` đúng cho tổng quan và hai danh sách, kể cả nhóm "Chưa ghi". Cờ tắt thì tham số lọc bị bỏ qua.
- Bấm thử trên bản Hà Phương với khách Thực phẩm Hương Quê: lập phiếu chọn Vũ Thị Mai, ra báo giá, chốt đơn, mở ngăn khách, lọc Vũ Thị Mai, kiểm số đơn và doanh số đổi đúng.
- Cập nhật tài liệu Kinh doanh của Hà Phương, phần Khách hàng.

## 3. Báo giá cho hàng thương mại rồi mới ra đơn thương mại

Trạng thái: thiết kế đã chốt 30/11/2026, chưa code.

### Nhu cầu

Bán hàng thương mại cũng muốn đi qua báo giá: lập báo giá gửi khách, khách đồng ý thì mới ra đơn hàng thương mại.

Đợt làm hàng thương mại trước (`docs/design-hang-thuong-mai-ha-phuong.md`) ghi rõ "Không có báo giá thương mại trong đợt này". Khi đó đơn thương mại được tạo thẳng tại quầy. Bản này mở phần đã gác lại.

### Hiện trạng (đã soi code)

- Báo giá (`quotes`, `quote_versions`, `quote_items`) hiện chỉ dành cho hàng in. Mỗi báo giá gắn một phiếu tính giá (`phieu_tinh_gia_id`). Dòng báo giá lấy giá vốn, biên lợi nhuận và mô tả kỹ thuật từ phiếu.
- Báo giá có sẵn luồng: nháp, gửi duyệt, gửi khách, khách đồng ý hoặc từ chối, có phiên bản và bản in. Đơn sản xuất chốt từ báo giá (`orders.quotation_id`).
- Đơn thương mại (`orders.source_type='thuong_mai'`) tạo ở trang Tạo đơn thương mại. Mỗi dòng trỏ một mặt hàng thương mại (`order_lines.hang_thuong_mai_id`), có giá, CK theo % hoặc số tiền, VAT và cọc.

### Cách làm đề xuất

1. **Lập báo giá thương mại.** Lập ở màn riêng "Báo giá thương mại" (phần 4), nút "Lập báo giá" trên màn đó. Màn chỉ có khi bật cờ `thuong_mai`.
   - Không cần phiếu tính giá.
   - Chọn khách và người liên hệ như báo giá thường.
   - Thêm dòng bằng cách chọn mặt hàng thương mại, dùng cùng ô chọn với trang Tạo đơn thương mại.
   - Giá mặc định lấy giá bán khai sẵn ở mặt hàng theo ĐVT đã chọn (`vat_tu_in_an.gia_ban_theo_dvt`), giống trang Tạo đơn thương mại. Người lập sửa được giá cho riêng khách này, sửa ở báo giá không đổi giá khai ở mặt hàng. CK theo % hoặc số tiền, VAT giống đơn thương mại.
2. **Lưu báo giá thương mại.**
   - Dùng chung bảng `quotes` với báo giá thường. Thêm cột phân loại `quotes.loai` (`in_an` mặc định, `thuong_mai`) và `quote_items.hang_thuong_mai_id`, có migration.
   - Báo giá thương mại không có `phieu_tinh_gia_id`.
   - Lý do dùng chung bảng: dùng lại được trọn luồng gửi khách, đồng ý, phiên bản, bản in, danh sách và lịch sử báo giá ở ngăn khách hàng, không phải dựng lại.
3. **Trạng thái và bản in.**
   - Giữ luồng trạng thái như báo giá thường.
   - Bản in dùng chung khuôn báo giá. Cột mô tả là tên mặt hàng kèm quy cách nếu có, không có các dòng kỹ thuật in.
4. **Ra đơn.**
   - Báo giá thương mại khách đã đồng ý có nút "Tạo đơn thương mại". Bấm vào thì mở trang Tạo đơn thương mại, điền sẵn khách, các dòng (mặt hàng, số lượng, giá, CK, VAT) và `quotation_id`.
   - Người bán còn sửa được rồi mới lưu, ghi cọc nếu có. Xuất hàng ngay hoặc xuất sau như hiện nay.
   - Một báo giá ra một đơn. Báo giá đã ra đơn thì nút đổi thành link tới đơn đó.
5. **Bán thẳng tại quầy vẫn giữ.** Báo giá là đường thêm vào, không bắt buộc với khách mua tại tiệm.
6. **Danh sách.** Báo giá thương mại nằm ở màn riêng "Báo giá thương mại" (phần 4), màn "Báo giá in ấn" không lẫn báo giá thương mại.
   - Tỉ lệ chốt báo giá ở ngăn khách hàng gộp các loại báo giá mà người xem có quyền (xem câu hỏi 4 và phần 4 mục 5).
   - Nút "Tạo đơn thương mại" chỉ hiện với người có quyền thêm ở "Đơn hàng thương mại". Người chỉ có quyền báo giá thương mại thì thấy báo giá đã đồng ý nhưng không ra đơn được.

### Điều khoản mặc định (chủ dự án chốt 30/11/2026)

Báo giá thương mại có bộ điều khoản mặc định riêng. Bộ này được điền sẵn khi lập báo giá, và sửa được trên từng báo giá giống báo giá sản xuất (ô `quotes.terms_text`).

Báo giá sản xuất đang lấy điều khoản mặc định từ hằng `DEFAULT_TERMS` (`backend/app/models/quotation.py`, chép y vào `frontend/src/pages/BaoGiaPage.tsx`). Báo giá thương mại thêm hằng `DEFAULT_TERMS_THUONG_MAI` theo cùng khuôn. Mỗi dòng là một điều khoản; bản in tự đánh số nên không gõ số vào nội dung:

```
Tình trạng CO/CQ: Còn mới chưa qua sử dụng
Thời gian giao hàng: 04-10 ngày
Thời gian bảo hành:
Phương thức thanh toán: chuyển khoản
Thuế GTGT, tổng giá trị hàng hóa:
Địa điểm giao hàng: Văn phòng công ty Xuân Thành
Thông tin người đàm phán: Lê Thị Phương - 0914370180
```

Dòng 3 và dòng 5 để trống phần sau dấu hai chấm. Người lập điền tuỳ từng báo giá.

### Đã chốt (30/11/2026, theo mục tiêu tách thương mại và sản xuất)

1. Báo giá thương mại không có bước duyệt.
2. Có hiện giá vốn và lãi. Giá vốn là giá nhập bình quân của mặt hàng, chỉ trả cho người có quyền xem tiền, gác ở máy chủ.
3. Hiệu lực dùng ô "hiệu lực tới" như báo giá sản xuất.
4. Tỉ lệ chốt ở ngăn khách hàng gộp các loại báo giá người xem có quyền.
5. Không trộn: một báo giá chỉ là in ấn hoặc chỉ là thương mại.

### Xác minh khi làm

- Test backend:
  - Tạo báo giá thương mại không cần phiếu tính giá.
  - Dòng báo giá trỏ mặt hàng thương mại.
  - Cờ tắt thì chặn.
  - Tạo đơn từ báo giá đã đồng ý ra đúng dòng, giá, CK và `quotation_id`.
  - Báo giá đã ra đơn thì không ra đơn thứ hai.
- Bấm thử trên bản Hà Phương: lập báo giá thương mại cho một khách, in, đánh dấu khách đồng ý, tạo đơn thương mại, thu cọc, xuất hàng.
- Cập nhật tài liệu Kinh doanh của Hà Phương, phần Báo giá và Đơn thương mại.

## 4. Phân quyền riêng cho báo giá và đơn hàng thương mại

Trạng thái: thiết kế đã chốt 30/11/2026, chưa code.

### Nhu cầu

Phân quyền Báo giá và Đơn hàng bán tách riêng hai loại. Một người có thể có quyền với hàng thương mại mà không có quyền với hàng sản xuất, và ngược lại.

Chủ dự án nói rõ:

- Tài khoản có quyền thương mại chỉ nhìn thấy và thao tác được với báo giá, đơn thương mại.
- Tài khoản có quyền sản xuất cũng tương tự, chỉ với báo giá, đơn sản xuất.
- Tài khoản được cấp cả hai thì làm được cả hai: thấy đủ bốn mục menu, và ở ngăn khách hàng thấy cả hai loại.

### Hiện trạng (đã soi code HAPHUONG)

- Quyền theo ô module × thao tác + phạm vi. Mỗi mục menu là một module (`backend/app/seed.py`).
- Báo giá là module `bao_gia`, nhãn "Báo giá in ấn".
- Đơn hàng bán là module `don_hang_ban`. Router đơn thương mại (`routers/thuong_mai.py`) cũng dùng `don_hang_ban`. Vì vậy hiện ai có quyền Đơn hàng bán là làm được cả hai loại đơn.
- Mục menu "Hàng thương mại" (danh mục mặt hàng) đã là module riêng `hang_thuong_mai`.

### Cách làm đề xuất

Theo luật một mục menu là một module, muốn tách quyền thì phải tách màn.

1. **Hai module mới**, chỉ có khi bật cờ `thuong_mai`. Cờ tắt thì máy chủ không trả module, mục menu tự ẩn. Sao Việt Nhật không đổi.
   - `bao_gia_thuong_mai`, mục menu "Báo giá thương mại": màn danh sách báo giá thương mại (phần 3).
   - `don_ban_thuong_mai`, mục menu "Đơn hàng thương mại": màn danh sách đơn thương mại, nút Tạo đơn thương mại, ngăn đơn thương mại.
   - Hai mục đặt trong nhóm Kinh doanh, ngay dưới "Báo giá in ấn" và "Đơn hàng bán".
2. **Màn cũ chỉ còn hàng sản xuất** khi bật cờ.
   - "Báo giá in ấn" chỉ có báo giá in ấn.
   - "Đơn hàng bán" chỉ có đơn sản xuất, xem câu hỏi 1 về tên màn.
3. **Thao tác và phạm vi** mỗi module mới có đủ bộ như module gốc: Xem, Thêm, Sửa, Xoá, các ô chi tiết đang có (duyệt, xem giá vốn…), phạm vi của tôi / nhóm / tất cả.
4. **Gác ở máy chủ, theo loại chứng từ.** Mọi route đụng tới một báo giá hay một đơn đều chọn module theo loại của chứng từ đó (`quotes.loai`, `orders.source_type`): xem, sửa, huỷ, xuất Excel, in, lập phiếu thu từ đơn, xuất hàng. Danh sách và số đếm lọc ở máy chủ. Người chỉ có quyền một loại gọi API loại kia thì nhận 403, không chỉ ẩn trên giao diện.
5. **Chỗ dùng chung với khách hàng.**
   - Ngăn khách hàng: tab Lịch sử mua hàng và Lịch sử báo giá chỉ hiện loại người đó có quyền xem.
   - Các số ở Tổng quan (doanh số, số đơn, tỉ lệ chốt) chỉ cộng loại người đó được xem.
   - Lập báo giá hay đơn từ ngăn khách chỉ hiện nút của loại có quyền.
6. **Màn khác giữ module của chính nó**, và vẫn thấy đơn thương mại như hiện nay: Công nợ phải thu, Phiếu thu, Hoá đơn bán, Giao hàng, Báo cáo kinh doanh.
7. **Thông báo real-time** của báo giá và đơn thương mại (duyệt, đủ tiền…) gửi tới người có quyền module mới. Thêm vào danh sách đối tượng nhận ở `doi_tuong_nhan.py`, và thêm nhãn nhật ký ở `audit_registry.py`.
8. **Migration cấp quyền ban đầu.** Vai nào đang có `bao_gia` hoặc `don_hang_ban` thì được cấp module thương mại tương ứng với đúng các ô và phạm vi đang có. Không ai mất quyền sau khi nâng cấp. Quản trị gỡ bớt ở ma trận quyền.

### Đã chốt (30/11/2026)

1. Ở Hà Phương, màn "Đơn hàng bán" đổi tên thành "Đơn hàng sản xuất". Sao Việt Nhật giữ tên cũ.
2. Nút "Tạo đơn thương mại" chuyển hẳn sang màn "Đơn hàng thương mại".
3. Migration cấp quyền thương mại y như quyền đang có, quản trị gỡ bớt sau.

### Xác minh khi làm

- Test backend:
  - Vai chỉ có `don_ban_thuong_mai` thì xem và tạo được đơn thương mại, gọi đơn sản xuất bị 403. Vai chỉ có `don_hang_ban` thì ngược lại. Báo giá cũng vậy.
  - Cờ tắt thì không có module mới, mọi thứ như cũ.
  - Migration cấp quyền đúng như vai đang có.
- Bấm thử trên bản Hà Phương với hai tài khoản: một người chỉ có quyền thương mại, một người chỉ có quyền sản xuất. Kiểm menu, danh sách, ngăn khách hàng, và mở đơn của loại kia bằng link trực tiếp.
- Cập nhật tài liệu Kinh doanh của Hà Phương: phần phân quyền và các màn mới.

## 5. Điều chuyển kho hai bước: kho đi xuất, kho nhận nhập

Từ 31/12/2026 thay bằng chuyển một lần bấm (cờ `kho_gon`), xem `docs/design-chuyen-kho-6-kho-ha-phuong.md`. Phần dưới giữ làm lịch sử.

Trạng thái: thiết kế đã chốt 30/11/2026, chưa code.

### Nhu cầu

Kho thành phẩm có một người quản lý, kho cửa hàng có một người quản lý khác. Khi điều chuyển, người của kho đi lập phiếu xuất, người của kho nhận lập phiếu nhập.

### Hiện trạng (đã soi code HAPHUONG)

- Điều chuyển hiện là một nhịp (`stock_voucher_service.dieu_chuyen`, chủ Sao Việt Nhật chốt 03/11/2026: "nhấn một phát là vật tư sang kho kia"). Một người bấm "Chuyển kho" ở Tồn kho. Máy chủ ghi sổ cùng lúc phiếu xuất kho đi và phiếu nhập kho nhận, nên kho nhận không phải làm gì.
- Trước đó code từng có mô hình hai bước (mg 0203), và các cột vẫn còn:
  - Cặp yêu cầu `dieu_chuyen=true`.
  - Yêu cầu nhập ở kho nhận mang `kho_nguon_id`, `xuat_voucher_id`, và đơn giá chốt theo giá vốn kho đi.
  - Có sẵn hàm huỷ điều chuyển (`huy_dieu_chuyen`).
- Kho (`kho_hang`) chưa có ô người quản lý. Quyền kho hiện là một ô chung cho mọi kho: ai có quyền lập phiếu kho thì lập được ở kho nào cũng được.
- Hà Phương đã bật cờ `chuyen_kho_tp` cho chuyển thành phẩm từ Kho thành phẩm sang kho khác, ví dụ Cửa hàng.

### Luồng chủ dự án chốt (30/11/2026)

Người kho đi nhấn "Điều chuyển". Hệ thống tự tạo hai thứ:

- Chứng từ xuất kho ở kho đi.
- Yêu cầu nhập kho gửi sang kho nhận.

Người kho nhận nhận được yêu cầu đó và tạo phiếu nhập. Chỉ kho đi khởi tạo; kho nhận không tự xin hàng trong đợt này.

### Cách làm đề xuất

Gác sau cờ mới `dieu_chuyen_hai_buoc`. Sao Việt Nhật giữ một nhịp.

1. **Người quản lý từng kho.**
   - Danh mục Kho có thêm ô "Người quản lý", chọn từ tài khoản, được chọn nhiều người. Lưu ở bảng mới `kho_hang_quan_ly` (`kho_id`, `user_id`).
   - Chỉ người quản lý của kho đó mới lập và ghi sổ phiếu xuất, phiếu nhập của kho đó. Chỉ quản trị làm được ở mọi kho.
   - Kho chưa khai người quản lý thì giữ như hiện nay: ai có quyền kho cũng làm được.
2. **Bước 1, kho đi xuất.**
   - Người quản lý kho đi bấm "Chuyển kho" (một hay nhiều mặt hàng), chọn kho nhận, ghi số lượng, rồi lập và ghi sổ phiếu xuất điều chuyển. Tồn kho đi bị trừ ngay.
   - Đồng thời sinh yêu cầu nhập "Điều chuyển từ «kho đi»" ở kho nhận. Yêu cầu này mang giá vốn từng lô của kho đi.
3. **Hàng đang chuyển.**
   - Trong lúc kho nhận chưa nhập, hàng không thuộc tồn kho nào.
   - Màn Tồn kho và Báo cáo kho có dòng hoặc chip "Đang chuyển" theo từng kho nhận, để tổng tồn không bị hụt khi đối chiếu.
4. **Bước 2, kho nhận nhập.**
   - Người quản lý kho nhận được báo ngay (badge và toast, theo luật real-time).
   - Mở "Chờ nhận", đếm hàng thực nhận, lập và ghi sổ phiếu nhập. Đơn giá khoá theo giá vốn kho đi, không sửa được. Tồn kho nhận được cộng.
5. **Từ chối hoặc huỷ.**
   - Kho nhận từ chối cả phiếu, hoặc kho đi huỷ khi kho nhận chưa nhập, thì hàng quay về kho đi. Dùng lại `huy_dieu_chuyen`.
   - Nhận rồi thì không huỷ. Chuyển nhầm thì chuyển ngược, như hiện nay.
6. **Lịch sử.** Lịch sử chuyển kho và Sổ kho hiện đủ hai bước: ai xuất, lúc nào; ai nhận, lúc nào. Tên người lấy từ tài khoản.

### Đã chốt (30/11/2026, theo đề xuất)

1. **Nhận thiếu.** Kho nhận chỉ nhập số thực nhận, kèm lý do bắt buộc. Phần chênh hiện là "Thiếu khi điều chuyển" ở cả hai kho để hai người quản lý đối chiếu. Phần chênh không tự cộng lại vào kho đi; muốn trả về thì kho nhận làm điều chuyển ngược.
2. **Người quản lý giữ mọi phiếu của kho mình**: nhập mua, xuất bán, xuất sản xuất, điều chuyển. Kho chưa khai người quản lý thì giữ như cũ.
3. **Áp cho mọi mặt hàng**, một luật chung.

### Chốt thêm khi rà chéo (30/11/2026, theo mục tiêu "kho nào người nấy giữ")

1. Bán tại quầy không được miễn. Nhân viên bán ở cửa hàng được khai là người quản lý kho Cửa hàng, nên "Xuất ngay" vẫn xuất luôn. Người bán không quản lý Cửa hàng thì "Xuất ngay" tạo yêu cầu xuất gửi người quản lý, theo đúng luật đang có ở trang Tạo đơn thương mại.
2. Chỉ quản trị làm được ở mọi kho. Người có quyền kho phạm vi "tất cả" cũng chỉ làm ở kho mình quản lý, trừ kho chưa khai người quản lý. Mục 1 của "Cách làm đề xuất" sửa theo dòng này.

### Xác minh khi làm

- Test backend:
  - Xuất điều chuyển trừ tồn kho đi, chưa cộng kho nhận. Nhập xong mới cộng, đơn giá đúng giá vốn kho đi.
  - Người không quản lý kho thì lập phiếu kho đó bị 403.
  - Huỷ khi chưa nhận thì tồn quay về. Cờ tắt thì vẫn một nhịp như cũ.
- Bấm thử trên bản Hà Phương với hai tài khoản, quản lý Kho thành phẩm và quản lý Cửa hàng:
  1. Tài khoản Kho thành phẩm chuyển hàng sang Cửa hàng, kiểm tồn và dòng "Đang chuyển".
  2. Tài khoản Cửa hàng nhận thông báo và nhập phiếu, kiểm tồn hai kho và lịch sử.
- Cập nhật tài liệu Hà Phương phần Kho.
