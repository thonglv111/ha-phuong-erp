# Lời dặn của chủ dự án: Quy trình duyệt và Phiếu giao hàng

Điều phối đọc hết tệp này ở đầu mỗi nhịp và sau mỗi lần ngữ cảnh bị tóm tắt, cho tới khi mọi mục tiêu Đạt. Chủ dặn thêm điều gì thì ghi vào đây
ngay trong lượt đó, trước khi làm việc khác. Không xóa dòng nào; lời sau đổi lời trước thì ghi rõ dòng nào thay dòng nào.

Ba tệp đi cùng nhau: tệp này giữ lời dặn, [kế hoạch](2026-12-24-quy-trinh-duyet.md) giữ gói việc và bảng nghiệm thu,
[kế hoạch phiếu giao hàng](2026-12-24-phieu-giao-hang.md) giữ các bước G.

## Phải làm

| # | Lời chủ (24/12/2026) | Hiểu là | Dòng nghiệm thu |
| --- | --- | --- | --- |
| 1 | "cần có module quy trình duyệt chứ không phải harcode như này nữa" | Ai duyệt, mấy bước, khi nào cần duyệt đều đặt trên màn | 1 |
| 2 | "phần cấu hình quy trình duyệt bên qt-mold có cả cái sét điều kiện để rẽ nhánh đấy, nhớ là bám sát vào" | Chia theo mốc và tự đặt điều kiện, chứng từ thật đi đúng nhánh | 1b |
| 3 | "tổ trưởng chỉ duyệt tổ mình có thể thiết lập được trong quy trình duyệt theo vai trò mà" | Là một lựa chọn trong bước duyệt, không viết cứng | 2 |
| 4 | "cần chỗ để hội tụ duyệt và nhận thông báo" | Hộp thư và Công việc | 3, 4 |
| 5 | Gửi bốn ảnh qt-mold: "có lý do là muốn làm cả đấy" | Đủ bốn màn: Công việc › Duyệt, Công việc › Việc của tôi, Hộp thư, ngăn chứng từ có tab Quy trình | 3, 4, 5, 6 |
| 6 | "bạn không cần để ý đến tab chứng từ và bình luận, bỏ nó đi" | Không dựng hai tab này | 7 |
| 7 | "sẽ cấu hình luồng duyệt báo giá và đơn mua hàng sau" | Nối hai loại này vào, chủ tự đặt luồng; luồng ban đầu giữ như đang chạy | 8 |
| 8 | "lên được quy trình duyệt rồi thì bỏ luôn module đơn mua hàng ở phân hệ kế toán" | Gỡ màn đó sau khi Đơn mua đã đi qua quy trình duyệt | 9 |
| 9 | "nghỉ phép, tăng ca, tạm ứng và các đơn nhân sự khác nó phải đấu nối đến quy trình duyệt chứ" | Làm cùng đợt, không để sau | 10 |
| 10 | "tách phần giao hàng ở đơn hàng bán ra thành module phiếu giao hàng", "Gộp nhiều đơn" | Module riêng, một phiếu nhiều đơn cùng khách | 11 |
| 11 | "có thể lập hóa đơn từ phiếu giao hàng" | Nút lập hóa đơn trên phiếu | 12 |
| 12 | "in được phiếu xuất kho bán hàng và được chọn 1 trong 2 mẫu như hiện nay" | Hai mẫu đang có, in theo giá bán | 13 |
| 13 | "kỹ thuật sẽ bấm xuất hàng, và phải có cái quyền đó nữa" | Ô quyền riêng cho Kỹ thuật | 14 |
| 14 | "kinh doanh chỉ thao tác bên đơn hàng bán lúc nó ở trạng thái nháp thôi" | Đơn hết nháp thì Kinh doanh chỉ xem | 14 |
| 15 | "bên in hà phương thì đừng có cho tồn kho âm ở thời điểm hiện tại" | Không cho xuất quá tồn ở Hà Phương | 15 |
| 16 | "làm xong hết mục tiêu thì bạn check và sửa lại ma trận phân quyền lần nữa" | Bước cuối, cả hai bản | 17 |

Làm cho cả Sao Việt Nhật và In Hà Phương.

## Phải làm như thế nào

- "hãy bám sát dự án qt mold nhá", "nghiệm thu cho nó sát nhất với qt-mold". Chuẩn so: `.tham-khao-qt-mold/`. Chỗ nào khác phải nói rõ với chủ.
- "tôi là 1 người cực kì để ý đến ui/ux đấy nên là làm cho tử tế vào. nhớ là phải dễ dùng và dễ hiểu như qt-mold và nó module phải được đặt đúng chỗ".
- "tôi kêu bạn kĩ cơ mà, bạn thích sơ sài hay không hả": không tự cắt phần nào. Muốn bỏ gì thì nói ngay câu đầu và chờ chủ gật.
- "không cần 3 phương án": Phiếu giao hàng dựng một mẫu theo qt-mold.
- "bạn phải nghiệm thu cho đến khi nào đạt đấy, và tuyệt đối không được quên các mục tiêu tôi đưa ra".

## Cách điều phối

- Tôi điều phối và nghiệm thu, không tự viết code sản phẩm.
- "cấm session để ra session hay phiên con. session triển khai thì dùng sonet 5.6 medium". Tối đa hai phiên chạy cùng lúc.
- "liên tục có giữ liên kết với các phiên mà bạn điệu phối"; "bạn phải theo dõi liên tục chứ đừng để tôi nhắn rồi mới làm". Phiên dừng là nghiệm thu rồi giao tiếp ngay.
- Hạn chế hỏi, tự quyết. Trả lời ngắn, tiếng Việt, kết quả ở câu đầu.
- "sau mỗi lần phải nạp vào cho đến khi xong các mục tiêu": là lý do có tệp này.

## Rào chắn, nguyên văn

- "chỉ commit hunk của mình, đọc diff trước khi commit. Không đụng tệp đang sửa dở của session khác. Không reset hay checkout đè lên thay đổi người khác. Không push trừ khi tôi bảo."
- "không xoá hay reset database thật, không sửa migration đã chạy, không đổi quyền người dùng nếu bản giao việc không nói."
- "không in mật khẩu, không commit bí mật."
- "Tắt tiến trình theo đúng PID của mình, không kill theo pattern."
- "Báo đúng sự thật: test đỏ thì nói đỏ, bước nào bỏ qua thì nói bỏ qua."

## Việc phải nhớ kiểm trước khi báo xong

- Hai người bấm duyệt cùng lúc trên Postgres (pytest chạy SQLite nên chưa kiểm được).
- Tin chuông hiện ngay trên màn thật, không phải tải lại trang.
- Gỡ dữ liệu giả `frontend/src/pages/quy-trinh-duyet/__thu__/` và cờ `VITE_DUYET_THU`.
- Các gói D, E, F: mỗi loại chứng từ tự viết `doc_dong` không khóa, `khoa_nhieu` và `doc_nhieu` đọc theo lô, khai `trang_thai()` để tab Trạng thái không trống.
- Tài liệu hướng dẫn của cả hai bản sửa cùng lượt với chức năng.
- Chờ chủ cho phép: đẩy lên, kể cả bản sửa CI `dec7a228` của Hà Phương; bật ô Xuất hàng cho vai Kỹ thuật trên bản thử.
