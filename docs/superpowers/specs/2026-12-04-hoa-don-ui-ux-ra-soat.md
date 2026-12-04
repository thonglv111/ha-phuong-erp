# Rà soát UI/UX màn Hóa đơn bán và Hóa đơn mua (04/12/2026)

Chỉ đọc code, không chạy trình duyệt. Mọi dòng trích đều lấy từ file hiện có. Đường dẫn rút gọn: `ban/` = `frontend/src/pages/ke-toan/hoa-don-ban/`, `mua/` = `frontend/src/pages/ke-toan/hoa-don-mua/`, `shared/` = `frontend/src/pages/ke-toan/shared/`. Số luật theo danh sách 15 điều chủ dự án đã chốt.

Mẫu so khuôn: `phieu-thu/PaymentReceiptsPage.tsx`, `phieu-thu/components/ReceiptsDrawer.tsx`, `phieu-thu/components/ReceiptsTable.tsx`, `shared/NganPhai.tsx`, `shared/NganPhieu.tsx`, `shared/KhungFormPhieu.tsx`, `shared/BangPhieu.tsx`.

Đã đạt, không cần sửa: lọc, đếm, phân trang ở máy chủ (`api.hoaDonBan.danhSach` với `page`/`size`/`facets`), `ThanhLoc` kèm kỳ và URL, `PhanTrangDayDu`, `useCauHinhLuoi` cho lưới chính, cột Ngày tạo, `ChonNgay` và `OGoDinhDang` ở ô ngày và tiền chính, chip trạng thái dùng `ChipTT` với bộ `--tt-*` (loại và trạng thái bán không trùng sắc), không có `font-weight` 600/700 trong 2 thư mục (chỉ 500), hover `--rule-hair`, ô chọn viền đủ bốn cạnh, trạng thái trống/đang tải/lỗi có đủ ở bảng chính, nút ghi hết quyền thì ẩn, Esc đóng ngăn (do `NganPhai`), xác nhận trước khi đóng ngăn ghi khi đã tích, "Quay lại" giữ dòng đã sửa (`NganGhi.tsx` hàm `tiep`).

## Mức CAO

### B1. Đóng ngăn chi tiết (Esc, mũi tên, bấm ra ngoài) làm mất sạch dữ liệu đang gõ ở hộp Sửa, Thay thế, Điều chỉnh
- File: `ban/NganChiTiet.tsx:212` và `:254-264`.
- Hiện trạng: `chanDong={() => huy.goDo()}` chỉ chặn khi đang gõ lý do huỷ. Ba hộp `KhungSuaChungTu`, `HopThayThe`, `HopDieuChinh` giữ state riêng (dòng, số hóa đơn, ngày, ghi chú) nhưng không báo lên `chanDong`.
- Vì sao sai: Phiếu thu và Phiếu chi hỏi "Bỏ phiếu đang nhập?" khi gõ dở (`shared/NganPhai.tsx` phần `chanDong`, `KhungFormPhieu.tsx`). Kế toán sửa 8 dòng, lỡ Esc là mất. Luật 14, đồng bộ với Phiếu thu.
- Cách sửa: giữ `hopDo` (boolean) trong `NganChiTiet`, mỗi hộp nhận `onDo(v: boolean)` và gọi khi giá trị khác ban đầu. `chanDong={() => huy.goDo() || hopDo}` và `cauHoiBo` đổi thành "Bỏ phần đang sửa?". Đặt lại `hopDo` khi đóng hộp hoặc đổi `id`.

### B2. Thay thế và Điều chỉnh bấm được trước khi chứng từ nạp xong, hộp mở ra với bảng dòng rỗng
- File: `ban/NganChiTiet.tsx:114` (`choSaiHoaDon` không xét `daNap`), `ban/HopSuaSai.tsx:236` và `:378` (state dòng khởi tạo một lần từ `hd.lines`).
- Hiện trạng: dòng của bảng danh sách có `lines: []`. Bấm Thay thế hay Điều chỉnh ngay lúc mở ngăn thì `useState(() => hd.lines.map(...))` ra mảng rỗng và không bao giờ cập nhật khi bản đầy đủ về. Kết quả là báo "Chứng từ thay thế phải có ít nhất một dòng." hoặc bảng điều chỉnh trống.
- So với: `mua/NganChiTiet.tsx:135` đã có `daNap` ở nút Sửa. Sửa bán thì được chặn gián tiếp qua `choSuaDong` (cần `lines.length > 0`), hai nút kia thì không.
- Cách sửa: thêm `daNap` vào `choSaiHoaDon` (cùng điều kiện nút Sửa), nút mờ kèm `title="Đang tải chứng từ"` khi chưa nạp. Mở hộp thì dùng `key={hd.id}` để khởi tạo lại.

### M1. Xoá file hóa đơn mua không hỏi lại
- File: `mua/NganChiTiet.tsx:343-345` và hàm `xoa` `:272`.
- Hiện trạng: bấm biểu tượng thùng rác là gọi `api.hoaDonMua.xoaDinhKem` ngay.
- Vì sao sai: file ảnh hoặc PDF hóa đơn gốc là chứng từ kế toán, xoá không khôi phục được. Màn mẫu dùng `ConfirmDialog` (xem `shared/NganPhai.tsx` phần `hoiBo`).
- Cách sửa: bọc bằng `ConfirmDialog` "Xoá file {tên}?" kèm nút đỏ, hoặc xoá mềm có "Hoàn tác" vài giây. Nhật ký phải ghi.

### B3. Ngăn chi tiết bán không cho xem lại nhiều thông tin kế toán đã nhập
- File: `ban/NganChiTiet.tsx:107` (`tieuDe`), `:149-161` (`phuDe`), toàn bộ thân ngăn.
- Hiện trạng: ghi chú `hd.ghi_chu` (nhập ở `NganGhi.tsx:383`, `HopSuaSai.tsx` sửa được) không hiện ở bất cứ chỗ nào trong ngăn (grep `ghi_chu` ở `NganChiTiet.tsx` không ra). Ngày hóa đơn, hạn trả (`due_date`, chỉ thấy lặp lại từng dòng ở tab Phần theo đơn `:363`), người lập và lúc lập (`created_by_name`, `created_at`) cũng không có. Tổng thanh toán chỉ là một câu nhỏ cuối tab Dòng hàng (`:336`). Tiêu đề ngăn là "Chứng từ bán ngày 02/12/2026".
- So với: Phiếu thu lấy số tiền làm tiêu đề lớn kèm chữ số tiền (`ReceiptsDrawer.tsx:237-239`) và có cột thuộc tính `RayThuocTinh` (người lập, ngày, ghi chú). Hóa đơn mua ít nhất có khối Hạn trả, Ghi chú, Người ghi (`mua/NganChiTiet.tsx:316-327`). Luật 14, luật 10.
- Cách sửa: tiêu đề ngăn là tổng thanh toán (`tien(hd.amount_vnd)`, class `kt-ngan__soLon`), dùng `ChuSoTien`. Thêm `cot={<RayThuocTinh ...>}` hoặc khối `hdb-kv` đầu tab Dòng hàng với các dòng: Ngày chứng từ, Ngày hóa đơn, Hạn trả, Ghi chú, Người lập. Dòng trống thì không hiện (dùng `Dong` của `NganPhieu.tsx`).

## Mức VỪA

### B4. Nút "Huỷ chứng từ" là nút phẳng đứng cạnh Sửa, Thay thế, Điều chỉnh
- File: `ban/NganChiTiet.tsx:164-199`.
- Hiện trạng: bốn nút `kt-btn` ngang hàng, Huỷ không có màu cảnh báo và không nói hệ quả.
- So với: Phiếu thu để Hủy trong `MenuThaoTac` ("⋯") kèm dòng phụ hệ quả `heQuaHuy` (`ReceiptsDrawer.tsx:259-273`). Luật 14.
- Cách sửa: gom Thay thế, Điều chỉnh, Huỷ vào `MenuThaoTac`, mỗi mục có `phu` là một câu hệ quả ngắn, Huỷ có `nguy: true`. Chỉ còn nút Sửa ngoài. Đồng thời mua cũng dùng menu này (xem M2).

### M2. Hai module sửa theo hai kiểu khác nhau
- File: `ban/NganChiTiet.tsx:254-262` (Sửa là khung nằm trong thân ngăn, `KhungSuaChungTu`), `mua/NganChiTiet.tsx:136-139` + `mua/HoaDonMuaPage.tsx:181` (Sửa mở nguyên ngăn ghi hai bước chồng lên, `tang=1`).
- Vì sao sai: luật 14, hai module phải đồng bộ ngăn ghi hai bước và ngăn chi tiết. Người dùng gặp một nơi sửa tại chỗ, một nơi bật ngăn thứ hai.
- Cách sửa: chọn một khuôn. Đề xuất giữ khuôn mua cho cả hai (ngăn ghi ở chế độ sửa, vào thẳng Bước 2) vì bán đã có `HopThayThe`, `HopDieuChinh` dạng khung trong ngăn nên thực tế chỉ nên đổi Sửa của bán, hoặc ngược lại thu mua về khung trong ngăn. Dù chọn khuôn nào cũng ghi vào spec §4.4 / §5.

### C1. Lỗi kiểm tra không dẫn người dùng tới ô sai, chưa có Enter để ghi
- File: `ban/NganGhi.tsx:161-183` (`ghi`), `mua/NganGhi.tsx:208-234`; `ban/HopSuaSai.tsx` ba hàm `luu`.
- Hiện trạng: bấm Ghi mà thiếu số hóa đơn, ngày sai, một dòng sai thì chỉ hiện chữ đỏ ở từng ô; ô nằm dưới nên người dùng đang ở đầu bảng không thấy gì. Không có `nhayToiLoi` (grep trong 2 thư mục không ra), không có `<form onSubmit>` nên Enter ở ô Số hóa đơn không làm gì.
- So với: `shared/KhungFormPhieu.tsx` đầu file ghi rõ "lỗi nằm TẠI Ô, con trỏ nhảy tới ô sai đầu tiên", dùng `nhayToiLoi` và `FormEvent`.
- Cách sửa: gom lỗi thành `LoiForm` theo khoá ô, gọi `nhayToiLoi(loi, thuTu)` sau khi bấm Ghi, `scrollIntoView` cho dòng bảng sai. Bọc các ô Hóa đơn trong `<form>` để Enter gửi đi. Giữ nút Ghi luôn bấm được như hiện nay.

### C2. Nhãn tiền không khớp mẫu chứng từ và không thống nhất giữa các chỗ
- File: `ban/BangHoaDonBan.tsx:27-29` ("Tiền trước thuế", "Thuế", "Tổng"); `ban/NganChiTiet.tsx:305-306,336`, `ban/NganGhi.tsx:284-285,400-401`, `ban/HopSuaSai.tsx:48-49` (cột "Thành tiền" thực ra là tiền trước thuế, "Tổng gồm thuế", "Thành tiền gốc" ở `:445`); `mua/NganChiTiet.tsx:201`, `mua/NganGhi.tsx:334` ("Trước thuế"); `mua/NganChiTiet.tsx:309` ("Tổng gồm thuế").
- Vì sao sai: luật 10, kế toán dùng đúng chữ trên mẫu: tiền trước thuế, tiền thuế GTGT, tổng thanh toán. Cùng một số có ba tên khác nhau (Tiền trước thuế, Thành tiền, Trước thuế).
- Cách sửa: thống nhất toàn bộ thành "Tiền trước thuế", "Tiền thuế GTGT" (cột hẹp dùng `title`), "Tổng thanh toán". Đổi "Thành tiền" thành "Tiền trước thuế" ở bán; "Trước thuế" thành "Tiền trước thuế" ở mua; "Tổng gồm thuế" thành "Tổng thanh toán". Một hằng chữ dùng chung ở `shared/dinhDang.ts` hoặc file nhãn riêng.

### C3. Một thông tin nói nhiều lần ở đầu ngăn và quanh nó
- File bán: `ban/NganChiTiet.tsx:141` (đường dẫn có mã/số) + `:149-161` (phụ đề lặp ký hiệu và số hóa đơn); chip loại và trạng thái ở `the` đã nói ở cột bảng ngay bên cạnh.
- File mua: `mua/NganChiTiet.tsx:117` (đường dẫn có ký hiệu và số) + `:125-131` (phụ đề lặp lại ký hiệu, số, kèm mã phiếu mua); "Lệch" nói tới bốn lần: chip `Lệch so với dòng` (`:122`), `canh_bao` từ máy chủ (`:163-167`), câu `hdm-lech` (`:313-315`), hàng Lệch của bảng Đối chiếu (`:307-309`), cộng cột Lệch ở danh sách.
- Vì sao sai: luật 2.
- Cách sửa: phụ đề chỉ còn tên khách / nhà cung cấp (số hóa đơn đã ở đường dẫn). Mã phiếu mua chuyển vào tab Dòng (đã có cột Phiếu mua). Bỏ chip Lệch ở `the` hoặc bỏ câu `hdm-lech`, giữ bảng Đối chiếu là nguồn duy nhất. Kiểm `canh_bao` máy chủ có trùng câu `hdm-lech` thì bỏ một.

### C4. Giải thích ba đường sửa sai lặp ba nơi
- File: `ban/NganChiTiet.tsx:272-287` (khối `hdb-giai` luôn hiện cuối mọi tab), `ban/HopSuaSai.tsx:314,424` (`kt-ghi` trong hộp), `ban/NganChiTiet.tsx:251-252` (`ghi` của khung huỷ, năm vế).
- Vì sao sai: luật 2 và `.agents/rules/ui.md` ("thứ phụ đưa vào `title` hoặc bong bóng, không thêm dòng"). Người dùng đọc cùng một ý Thay thế/Điều chỉnh/Huỷ khác nhau thế nào tới ba lần. Khối cuối còn in `<b>` (500).
- Cách sửa: chuyển ba câu của `hdb-giai` thành `phu` của mục trong `MenuThaoTac` (xem B4) hoặc `title` của nút, bỏ khối cuối. Rút câu `ghi` của khung huỷ còn một hai vế.

### C5. Dấu phẩy nối mẩu dữ liệu
- File: `ban/HopSuaSai.tsx:321` (`${ngay(...)}, ${tien(...)}`), `:332` (`${ngay(...)}, ${h.don_hang.join(" ")}`); `mua/NganGhi.tsx:294` ("còn N dòng chưa ghi hóa đơn, của M phiếu mua").
- Vì sao sai: luật 3.
- Cách sửa: tách ngày, tiền, mã đơn thành các thẻ nhỏ `TheNho`/`lds-tag` hoặc `Cum`; câu đếm thành hai nhãn: "N dòng chưa ghi" và "M phiếu mua" (hoặc một câu không chứa dấu phẩy: "Còn N dòng chưa ghi hóa đơn thuộc M phiếu mua").

### C6. Ô số vẫn là `<input>` trần
- File: `ban/HopSuaSai.tsx:456,462` (Số lượng ± và Tiền trước thuế ± dùng `inputMode="text"` và `chuSoCoDau`, không phân cách nghìn); `mua/NganGhi.tsx:353,378,386` (số lượng và VAT `inputMode="decimal"`), `:421-425` (ô số hóa đơn thì chữ nên đúng).
- Vì sao sai: luật 9 và `.agents/rules/ui.md` ("Ô tự định dạng theo từng phím dùng `OGoDinhDang`, bộ gõ tiếng Việt làm lệch số trên `<input>` trần"). Ô tiền điều chỉnh có dấu âm là chỗ dễ lệch nhất.
- Cách sửa: dùng `OGoDinhDang` hoặc `OSoLe` (đã dùng ở `shared/KhungFormPhieu.tsx` cho số lẻ) cho ô tiền ± (hiện dấu chấm nghìn, cho phép "-" đầu) và ô số lượng thập phân. Kiểm bằng CDP `Input.imeSetComposition` theo luật.

### C7. Tổng thanh toán nằm cuối cùng của Bước 2, phải cuộn mới thấy
- File: `ban/NganGhi.tsx:394-421` (bảng "Tổng theo đơn" sau cả khối Hóa đơn), `mua/NganGhi.tsx:403-408,437-462`.
- Vì sao sai: kế toán gõ xong số hóa đơn cần đối chiếu tổng với tờ hóa đơn thật nhưng tổng nằm dưới màn hình. Ngược với Bước 1 nơi chân ngăn luôn có "Đã tích N lượt ... chưa ghi" (`ban/NganGhi.tsx:203-206`).
- Cách sửa: ở chân ngăn Bước 2, bên trái hiện "Tổng thanh toán {số}" (cùng khuôn `hdb-chan-trai`), bên bán lấy từ `tongTruoc + tongThue`, bên mua từ `may.tong` kèm chip "Lệch" khi `coLech`.

### C8. Chân bảng thiếu dòng Cộng và lọc nhanh trạng thái như Phiếu thu
- File: `ban/BangHoaDonBan.tsx:125-166`, `mua/BangHoaDonMua.tsx:322-362` (không có dòng `lds-cong`), `ban/HoaDonBanPage.tsx:141-146` và `mua/HoaDonMuaPage.tsx:142-148` (không `LocNhanhTrangThai`, không `GoiYPhim`).
- So với: Phiếu thu có hàng lọc nhanh có chấm màu (`PaymentReceiptsPage.tsx:228`), dòng "Cộng N phiếu" theo tổng máy chủ (`ReceiptsTable.tsx:216-226`) và gợi ý phím (`GoiYPhim` ở `shared/BangPhieu.tsx:81`). Luật 14.
- Cách sửa: backend trả thêm `tong_tien` cho kỳ đang lọc (chỉ các chứng từ còn hiệu lực) rồi thêm hàng `lds-cong`; chuyển điều kiện "Trạng thái" (3 giá trị) sang `LocNhanhTrangThai` kèm chấm màu cùng `MAU_TT`; thêm `<GoiYPhim />` cuối trang. Phần backend cần báo chủ dự án nếu chưa muốn đổi API.

### B5. Chuyển sang chứng từ liên quan hiện đầu tạm sai trong lúc chờ nạp
- File: `ban/NganChiTiet.tsx:128-137`.
- Hiện trạng: `chuyenSang({...hd, id: l.id, ngay_chung_tu: ..., lines: [] ...})` giữ nguyên loại, trạng thái, số hóa đơn, tổng tiền của chứng từ đang xem. Chip "Gốc, Bị thay thế" và số hóa đơn cũ hiện cho chứng từ mới tới khi nạp xong.
- Vì sao sai: nhấp nháy dữ liệu sai trên chứng từ tài chính (luật "hiện đủ trạng thái đang tải").
- Cách sửa: dựng đầu tạm với `loai`/`status`/`invoice_number`/`amount_vnd` bằng giá trị rỗng và để ngăn hiện khung đang tải (`daNap=false`) thay vì vẽ chip; hoặc dùng `l.so`, `l.status` mà máy chủ đã trả trong `HoaDonBanLienKet`.

### B6. Hàng chờ bán không có cột ngày, so với hàng chờ mua
- File: `ban/HangCho.tsx:212-219` (Khách, Số lượt, Giá trị chưa ghi) so với `mua/HangCho.tsx:411-418` (có "Nhận sớm nhất"); `HoaDonBanHangCho` có `so_don` (trong `api/client.ts` `HoaDonBanHangCho`) nhưng bảng không dùng.
- Vì sao sai: luật 14, hai hàng chờ phải cùng khuôn; kế toán bán không biết lượt nào đã nhận lâu.
- Cách sửa: thêm cột "Số đơn" (có sẵn `so_don`) và cột "Nhận sớm nhất" (cần backend thêm `ngay_giao_som_nhat`; nếu chưa làm thì bỏ cột này khỏi mua cho đồng bộ hoặc ghi vào danh sách việc backend). Nhãn "Số lượt" nên là "Số lượt giao" cho cùng nghĩa "Số đợt" bên mua.

### M3. Giá trị tổng ở danh sách và ở tab Dòng của hóa đơn mua là hai con số cùng tên
- File: `mua/BangHoaDonMua.tsx:272-276` ("Tổng" = `tong_go`, số gõ theo hóa đơn), `mua/NganChiTiet.tsx:233` ("Tổng gồm thuế" = `doi_chieu.tong_dong`, số máy cộng).
- Hiện trạng: khi hóa đơn lệch, hai chỗ hiện hai tổng khác nhau với tên gần giống nhau. Ngăn không bao giờ nói rõ hóa đơn thật in tổng bao nhiêu ngoài tab Đối chiếu.
- Cách sửa: tiêu đề ngăn là tổng thanh toán theo hóa đơn (`tong_go`) như B3; tab Dòng ghi "Máy cộng từ dòng" làm nhãn của dòng tổng (đã có ở hàng cộng `:227`), bỏ câu "Tổng gồm thuế" cuối tab Dòng.

### M4. Hai danh sách lệch tên cột và cách chia cột
- File: `ban/BangHoaDonBan.tsx:22-26` ("Ngày chứng từ", "Ký hiệu và số", "Ngày hóa đơn", "Các đơn"), `mua/BangHoaDonMua.tsx:231-235` ("Ngày HĐ", "Ký hiệu", "Số", "Phiếu mua liên quan").
- Vì sao sai: luật 10 (không viết tắt "HĐ") và luật 14 (đồng bộ).
- Cách sửa: mua đổi "Ngày HĐ" thành "Ngày hóa đơn"; chọn một cách chia: hoặc cả hai "Ký hiệu" + "Số hóa đơn" hai cột (dễ lọc, dễ ghim), hoặc cả hai một cột "Ký hiệu và số". Cột bán "Các đơn" và mua "Phiếu mua liên quan" giữ vì khác nghiệp vụ, nhưng mua đang trộn thẻ "Dịch vụ" vào cột này (`:267`), nên tách thẻ đó sang cột "Loại dòng" hoặc để `title`.

### B7. Dải "lọc theo đơn" nói ba lần
- File: `ban/HoaDonBanPage.tsx:164-187`.
- Hiện trạng: một viên thuốc "Đơn DH-0412 ✕", nút "Bỏ lọc", và câu "Đang xem hóa đơn của riêng đơn này. Bỏ lọc để xem cả kỳ đang chọn."
- Vì sao sai: luật 2, và làm cao thêm khung. Nút ✕ và "Bỏ lọc" làm cùng việc.
- Cách sửa: giữ viên thuốc có ✕ (như chip của `ThanhLoc`), bỏ nút "Bỏ lọc" và câu giải thích (dời vào `title` của viên thuốc). Cân nhắc cho `don` thành một điều kiện của `ThanhLoc` để chung khuôn chip.

## Mức THẤP

### C9. Nút huỷ khác chữ giữa các hộp
- `ban/NganGhi.tsx:208,218`, `mua/NganGhi.tsx:261,273` dùng "Bỏ qua" (theo mockup đã chốt), còn `ban/HopSuaSai.tsx:215,362,498`, khung huỷ `shared/NganPhieu.tsx` và Phiếu thu (`KhungXacNhanDaThu.tsx:84`) dùng "Đóng".
- Cách sửa: thống nhất "Đóng" cho nút bỏ ngăn và hộp (Phiếu thu dùng "Đóng"); hoặc giữ "Bỏ qua" ở hai ngăn ghi và ghi quyết định vào spec.

### C10. Động từ nút lưu lệch nhau
- `mua/NganGhi.tsx:275` "Lưu hóa đơn" trong lúc tiêu đề là "Ghi hóa đơn mua" và nút trang là "Ghi hóa đơn mua"; bán là "Ghi chứng từ". Mockup mua ghi "Lưu hóa đơn mua".
- Cách sửa: ghi mới thì nút "Ghi hóa đơn mua", sửa thì "Lưu".

### B8. Nút "Tiếp" bị mờ mà không nói lý do
- `ban/NganGhi.tsx:209` (`disabled={tich.size === 0}`, không `title`); `mua/NganGhi.tsx:262-266` có `title` nhưng chỉ khi chưa tích, và `title` không hiện trên điện thoại.
- Cách sửa: dòng nhỏ cạnh số đã tích: "Tích ít nhất một lượt để tiếp tục" (bán) khi `tich.size === 0`; khi chưa chọn khách ghi "Chọn khách trước".

### C11. Số không có phân cách nghìn ở Bước 1 mua
- `mua/NganGhi.tsx:498-500` (`{`${d.so_nhan} ${d.unit}`}`, `d.da_ghi`, `d.con_lai`) và `:356` (`Còn lại ${d.goc.con_lai}`); dùng `vietSo` hoặc `soVN` như `mua/NganChiTiet.tsx:219`. Số nhận mẫu là 1000.

### B9. Số lượng bán chỉ nhận số nguyên
- `ban/NganGhi.tsx:33` (`chiSo` bỏ mọi ký tự không phải số), `ban/dongGhi.ts` hàm `so`. Mua thì cho thập phân (`locSoLuong`). Cần hỏi nghiệp vụ hàng bán có tính kg lẻ không, nếu có thì dùng `OSoLe`.

### C12. Thẻ lượt bán (`hdb-luot`) và bảng dòng mua khác kiểu
- `ban/hoa-don-ban.css:267-271` (thẻ có viền bo từng lượt, chữ "chưa ghi" lặp ở mỗi thẻ `NganGhi.tsx:260`) so với `mua/NganGhi.tsx:298-314` (bảng đặc có checkbox). Mockup A có cả hai kiểu nên chỉ ghi nhận. Nếu muốn đồng bộ theo luật 4 thì bán chuyển Bước 1 sang bảng đặc (cột Lượt, Ngày nhận, Món, Giá trị chưa ghi) và bỏ chữ "chưa ghi" lặp, vì cột đã nói.

### B10. Tab Phần theo đơn lặp "Hạn trả" ở mọi dòng
- `ban/NganChiTiet.tsx:363` dùng `hd.due_date` cho từng dòng (một hạn cho cả chứng từ). Chuyển lên khối thuộc tính của ngăn (B3) và bỏ cột.

### B11. Thẻ "Dòng khác" đặt ở hai chỗ
- `ban/NganChiTiet.tsx:317` (trong cột Nội dung), `ban/NganGhi.tsx:325` và `ban/HopSuaSai.tsx` (trong cột Lượt). Nên một chỗ: cột Lượt.

### C13. Chữ trạng thái "Huỷ"
- `ban/loc.ts:35`, `mua/loc.ts:29` ("Huỷ"). Phiếu dùng "Đã hủy" (`NganPhieu.tsx` BangDaHuy). Đổi thành "Đã huỷ"; và nên chốt một chính tả "Huỷ" hay "Hủy" cho cả nhóm Kế toán (nhóm phiếu đang dùng "Hủy", nhóm hóa đơn "Huỷ"; `KhungHuyPhieu` còn tách hai nhánh chữ).

### M5. Nút ngăn chi tiết mua chỉ ghi "Huỷ"
- `mua/NganChiTiet.tsx:144`, bán ghi "Huỷ chứng từ" (`ban/NganChiTiet.tsx:197`). Đổi thành "Huỷ hóa đơn" hoặc gom vào `MenuThaoTac` như B4.

### M6. Ba ô "Gõ theo hóa đơn" phải gõ tay cả ba
- `mua/NganGhi.tsx:451-453`. Thêm nút nhỏ "Lấy theo số máy cộng" ở đầu cột Gõ theo hóa đơn (người dùng chủ động bấm, không tính ngầm), giảm thao tác khi hóa đơn khớp.

### M7. Ô chọn nhà cung cấp tự viết, thiếu phím
- `mua/ChonNcc.tsx:498-509`: danh sách `role="listbox"` nhưng không điều khiển bằng mũi tên và Enter; `OChonKhach` của bán (`components/ChonKhachHang.tsx`) là khuôn. `mua/hoa-don-mua.css:524` dùng `justify-content: space-between` làm tên và mã nhà cung cấp dạt hai đầu ở điện thoại; thêm `flex-wrap: wrap`.

### B12. Mô tả bước ngăn ghi không bấm được
- `ban/NganGhi.tsx:192-196`, `mua/NganGhi.tsx:245-249`: chip bước chỉ để xem. Khi đang ở Bước 2, cho bấm chip "1." để quay lại (tương đương nút Quay lại chân ngăn).

### C14. `mua` nhập CSS của `ban`
- `mua/HoaDonMuaPage.tsx:29` import `../hoa-don-ban/hoa-don-ban.css`. Tách phần dùng chung (`hdb-*`) sang `shared/hoa-don-chung.css` để bỏ phụ thuộc chéo.

### M8. Câu và nhãn hàng chờ chưa khớp
- `mua/BangHoaDonMua.tsx:342` "đợt giao nhà cung cấp đã giao" nên là "đợt đã nhận"; nút trang bán "Đã giao chưa ghi" (`ban/HoaDonBanPage.tsx:186`) không nói ghi cái gì, mua "Đã nhận chưa có hóa đơn". Đề xuất "Đã giao chưa ghi chứng từ" (không dùng "chưa có hóa đơn" vì bán không số vẫn hợp lệ).

### C15. Chấm trên nút hàng chờ
- `ban/HoaDonBanPage.tsx:182-186` nút hàng chờ và `mua/HoaDonMuaPage.tsx:131` hiện chấm khi `hangCho.length > 0` (còn việc sống) trong khi chấm sidebar tắt khi mở màn (luật 11). Hai dấu hiệu cùng hình khác nghĩa; cần chủ dự án xác nhận ý đồ, nếu muốn nút chỉ báo "có việc mới" thì lấy từ cùng nguồn kênh `hoa_don_ban`/`hoa_don_mua`.

## Quyết định của người điều phối (04/12/2026)

Làm tất cả, trừ các điểm sau:

- **M2: giữ hai kiểu Sửa.** Sửa hóa đơn mua được chọn lại dòng đợt của nhiều phiếu mua, nên mở ngăn ghi. Sửa chứng từ bán chỉ sửa đầu chứng từ, số lượng và đơn giá trong các lượt đã ghi, nên dùng khung trong ngăn. Muốn đổi lượt thì dùng Thay thế. Ghi lý do này vào spec §4.4.
- **C9: thống nhất nút "Đóng"** ở cả ngăn ghi và hộp, như Phiếu thu.
- **C13: dùng "Hủy"** (dấu trên chữ u) như nhóm Phiếu thu/Phiếu chi, kể cả "Đã hủy", "Hủy chứng từ", "Hủy hóa đơn". Không sửa `shared/NganPhieu.tsx`.
- **M4: tách hai cột** "Ký hiệu" và "Số hóa đơn" ở cả hai danh sách.
- **B9: chỉ làm khi máy chủ** đã nhận số lượng thập phân cho dòng chứng từ bán. Nếu chưa thì bỏ qua, không đổi backend.
- **C8, B6: làm cả phần backend.** Thêm `tong_tien` theo kỳ đang lọc (chỉ chứng từ còn hiệu lực) cho hai danh sách, thêm `ngay_giao_som_nhat` cho hàng chờ bán. Gác tiền ở router như các trường tiền khác.
- **C12: Bước 1 bán chuyển sang bảng đặc**, mỗi lượt một dòng, gom theo đơn như Bước 1 mua.
- **C15: giữ chấm trên nút hàng chờ**, nghĩa là "còn việc sống", như mockup chủ dự án đã duyệt.
- **M8: tên nút** là "Đã giao chưa ghi chứng từ" (bán) và "Đã nhận chưa có hóa đơn" (mua).

## Danh sách file sẽ phải sửa

Bán: `ban/NganChiTiet.tsx`, `ban/HopSuaSai.tsx`, `ban/NganGhi.tsx`, `ban/BangHoaDonBan.tsx`, `ban/HoaDonBanPage.tsx`, `ban/HangCho.tsx`, `ban/loc.ts`, `ban/hoa-don-ban.css`, `ban/dongGhi.ts` (nếu B9), test `ban/NganChiTiet.test.tsx`, `ban/NganGhi.test.tsx`, `ban/HopSuaSai.test.tsx`, `ban/HoaDonBanPage.test.tsx`.

Mua: `mua/NganChiTiet.tsx`, `mua/NganGhi.tsx`, `mua/BangHoaDonMua.tsx`, `mua/HoaDonMuaPage.tsx`, `mua/HangCho.tsx`, `mua/ChonNcc.tsx`, `mua/loc.ts`, `mua/hoa-don-mua.css`, test `mua/NganGhi.test.tsx`, `mua/HoaDonMuaPage.test.tsx`.

Dùng chung: `shared/NganPhieu.tsx` (chính tả Huỷ/Hủy, nếu đổi), `shared/hoa-don-chung.css` (mới, nếu C14), `shared/dinhDang.ts` (hằng nhãn tiền, nếu C2).

Backend (chỉ khi chọn): `tong_tien` kỳ lọc cho hai danh sách (C8), `ngay_giao_som_nhat` cho hàng chờ bán (B6).

Tài liệu PDF: các ảnh chụp và chữ nhãn tiền, tên nút Huỷ, nút hàng chờ có trong tài liệu Kế toán sẽ phải cập nhật cùng lượt việc theo `.agents/rules/pdf-docs.md`.
