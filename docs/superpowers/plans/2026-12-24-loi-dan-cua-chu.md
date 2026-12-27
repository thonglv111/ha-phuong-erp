# Lời dặn của chủ dự án: Quy trình duyệt và Phiếu giao hàng

Điều phối đọc hết tệp này ở đầu mỗi nhịp và sau mỗi lần ngữ cảnh bị tóm tắt, cho tới khi mọi mục tiêu Đạt. Chủ dặn thêm điều gì thì ghi vào đây
ngay trong lượt đó, trước khi làm việc khác. Không xóa dòng nào; lời sau đổi lời trước thì ghi rõ dòng nào thay dòng nào.

Ba tệp đi cùng nhau: tệp này giữ lời dặn, [kế hoạch](2026-12-24-quy-trinh-duyet.md) giữ gói việc và cách làm,
[kế hoạch phiếu giao hàng](2026-12-24-phieu-giao-hang.md) giữ các bước G.

## Mục tiêu và mức đã đạt

Ô trống là chưa đạt. Chỉ ghi Đạt khi điều phối tự kiểm xong ở cả hai bản: đọc diff, chạy test, bấm thật trên trình duyệt, đặt ảnh cạnh ảnh qt-mold. Lời báo của
session không tính. Còn một dòng chưa Đạt thì chưa báo xong. Phân hệ một bản không cài thì ghi "không cài".

| # | Mục tiêu | Gói | SVN | HP |
| --- | --- | --- | --- | --- |
| 1 | Quy trình duyệt tự cấu hình trên màn, không còn viết cứng ai duyệt | A, B, D, E, F | Đạt. Rà mã 26/12: mọi nút và đường duyệt cũ đều chỉ cho người đang giữ việc theo luồng quyết; câu báo gửi báo giá cho khách đã thôi ghi cứng người duyệt; tên ô quyền Duyệt đã đổi | Đạt. Rà mã 26/12: phần duyệt giống hệt bản Sao Việt Nhật, chỗ lệch chỉ là thương hiệu và quyền xem đơn thương mại; đặt luồng rồi chạy chứng từ thật đã bấm ở dòng 1b, 2, 8, 10, 11 |
| 1b | Đặt điều kiện rẽ nhánh trên màn như qt-mold: chia theo mốc và tự đặt điều kiện, đủ phép so, rồi chứng từ thật đi đúng nhánh | A, B | Đạt. Tự bấm 25/12: tự đặt điều kiện, chia theo mốc, Thử với chứng từ | Đạt. Tự bấm 26/12: tự đặt điều kiện, chia theo mốc rồi gửi đơn mua thật đi đúng nhánh |
| 2 | Bước duyệt chọn được theo vai, và thiết lập được tổ trưởng chỉ duyệt tổ mình | A, B | Đạt. Tự bấm 25/12 | Đạt. Tự bấm 26/12: đặt vai Tổ trưởng SX, Đúng phòng mình; đơn của thợ Tổ In chỉ tới tổ trưởng In, tổ trưởng Bế không thấy |
| 3 | Hộp thư: một chỗ nhận mọi thông báo | C, A | CHƯA ĐẠT, hạ mức 27/12: tin thu hồi, khôi phục ngày công và tin công bố, thu hồi phiếu lương chỉ bật nổi rồi mất, không vào Hộp thư. A đã sửa ở `498104f9`, tự bấm: tin thu hồi công, phiếu lương nằm lại, mở đúng tháng và kỳ, không lộ tiền, số khớp. Trả lại ba chỗ: kho hủy phiếu giao ra hai dòng cho một việc, tin thu hồi công thiếu lý do, tiêu đề "Giao hàng" không nói việc gì; cả ba đã sửa ở `aa288b6f`: tự bấm 27/12 kho hủy thì người lập chỉ có một dòng, có lý do, mở đúng phiếu ở hai cỡ màn; tin thu hồi công có lý do. Trả lại một chỗ: trên điện thoại hai loại tin này thiếu nút Xem nội dung nên không xoá, không đánh dấu chưa đọc được. Phần còn lại đã tự bấm 26/12: số cạnh Hộp thư, trên chuông và tab Chưa đọc luôn khớp; kho xuất xong báo đúng một dòng, người không có quyền xem kho thì không có nút mở chứng từ | CHƯA ĐẠT, đã gộp `498104f9`, ba chỗ sửa đã gộp ở `38b76d12`, chờ sửa nút Xem nội dung trên điện thoại rồi bấm lại. Phần còn lại đã tự bấm 26/12: tin tới trong một giây, đọc và duyệt ngay trong Hộp thư, số luôn khớp, kho xuất xong báo đúng một dòng, điện thoại |
| 4 | Công việc, tab Duyệt: một chỗ duyệt mọi loại đơn | C | Đạt. Tự bấm 26/12: duyệt gộp hai đơn, Tôi đã gửi, Đã xong, điện thoại; các loại đơn khác bấm ở dòng 8, 10, 11 | Đạt. Tự bấm 26/12: duyệt gộp hai đơn, Tôi đã gửi, Đã xong, điện thoại |
| 5 | Công việc, Việc của tôi và việc theo vai làm cho xong hết, rồi ẩn phần Trưởng phòng chia việc | I, J | Đạt. Tự bấm tới 26/12: đủ mười khâu đạt, phần chia việc đã ẩn. Lỗi danh sách hiện hai lần đã sửa (`b6459171`). Đầu ngăn việc đã xong ghi đúng số đã làm (`c691fb42`, tự bấm lại). Tin của việc đã xong mở được bởi người khác cùng vai, chỉ xem (`c3be92ff`, tự bấm) | Đạt. Tự bấm 26/12: giao khâu Lập phiếu giao hàng cho Trợ lý, nhận việc, lập phiếu từ nút trên dòng, việc tự sang Đã xong; phần chia việc đã ẩn. Bấm tiếp trên `f4fe9bc3`: danh sách hết hiện hai lần; Lập phiếu kho, Lập hóa đơn bán, Lập phiếu thu, Đặt mua, Nhận hàng, Ghi hóa đơn mua, Lập phiếu chi, Lập đơn hàng bán đều làm trọn từ việc và việc tự đóng. Hai chỗ sửa như bên Sao Việt Nhật đã tự bấm lại trên `e220e565`, đạt. Lập lệnh sản xuất: bấm Làm tiếp, bấm Sẵn sàng lập kế hoạch, việc tự sang Đã xong (lệnh thử thiếu giấy và công đoạn nên máy thử tắt phần kiểm thiếu) |
| 6 | Tab Quy trình trong ngăn chứng từ | K | Đạt. Tự bấm 26/12 trên đơn mua, báo giá, phiếu giao hàng | Đạt. Tự bấm 26/12 trên đơn mua, báo giá (sơ đồ có nhánh), phiếu giao hàng: duyệt xong người lập thấy đổi ngay không tải lại, điện thoại |
| 7 | Không có tab Chứng từ và tab Bình luận | K, G | Đạt. Tự xem 26/12: ngăn đơn mua không có hai tab này, báo giá có hai tab Báo giá và Quy trình, phiếu giao hàng có Hàng giao, Sổ kho, Quy trình, Nhật ký; mã nguồn không dựng hai tab này của qt-mold. Tab tên "Chứng từ" có sẵn từ trước ở hóa đơn bán, yêu cầu kho, lượt giao là chỗ xem tệp đính kèm, giữ nguyên | Đạt. Tự xem 26/12: đơn mua, báo giá, phiếu giao hàng, đơn hàng sản xuất không có hai tab này; mã nguồn như bản Sao Việt Nhật |
| 8 | Báo giá và Đơn mua hàng đi qua quy trình duyệt, chủ dự án tự đặt luồng | D | Đạt. Tự bấm 26/12: Đơn mua đổi cách từ chối trên màn, từ chối, trả lại hai lần, gửi lại, duyệt; Báo giá gửi và duyệt có ý kiến, đều đạt. Đơn bị trả lại rồi hủy ghi đúng người trả lại, người hủy và lý do | Đạt. Tự bấm 26/12: Báo giá và Đơn mua hàng (bật duyệt trên màn) gửi, trả lại, gửi lại, duyệt, bấm mã đơn mua ở Công việc mở đúng ngăn, đều đạt |
| 9 | Bỏ màn Đơn mua hàng ở phân hệ Kế toán | D | Đạt. Tự bấm 26/12: thanh bên Kế toán không còn mục này; ma trận quyền cũng không còn dòng này | Đạt. Tự bấm 26/12: thanh bên Kế toán và ma trận quyền đều không còn |
| 10 | Nghỉ phép, xin hủy phép, tăng ca, đi muộn về sớm, chỉnh công, máy chấm công, hồ sơ, tạm ứng nối vào quy trình duyệt | E, F | Đạt. Tự bấm 25/12 và 26/12: tạm ứng, lương đợt 1, tăng ca, xin hủy tăng ca, đi muộn về sớm, nghỉ phép, xin hủy phép, cập nhật hồ sơ, máy chấm công, chỉnh công đều đạt | Đạt. Tự bấm 26/12: cập nhật hồ sơ, kể cả người được ủy quyền duyệt thay; đổi số tài khoản ngân hàng thì người duyệt thấy đúng số mới, duyệt xong hồ sơ đổi ngay; các đơn khác không cài |
| 11 | Phiếu giao hàng là module riêng, gộp nhiều đơn cùng khách | G | Đạt. Tự bấm tới 26/12: lập phiếu gộp hai đơn, lập từ đơn bán, kho xuất, khách trả, hủy, đi qua quy trình duyệt (gửi, trả lại, gửi lại, duyệt, rút) | Đạt. Đơn thương mại Xuất ngay giao tận nơi đã ra phiếu (`62ed43dd`, tự bấm 26/12): giao nội bộ, thuê vận chuyển, không cần giao; đổi khách thì địa chỉ đổi theo; lưu nháp mở lại còn đủ; điện thoại. Tự bấm trên bản gộp `e89c1386`: phiếu gộp hai đơn thuê vận chuyển, cước chờ chi ra đúng một dòng, kế toán lưu phiếu chi thì dòng đó rời danh sách, giao nội bộ có xe, kho xuất, khách trả rồi kho nhập lại, hủy phiếu, gửi duyệt và duyệt |
| 12 | Lập hóa đơn từ phiếu giao hàng | G | Đạt. Tự bấm 26/12, phần khách trả đang chờ kho nhập không lập được hóa đơn | Đạt. Tự bấm 26/12: kế toán lập từ phiếu, phiếu sang Hoàn thành; khách trả 7 thì chỉ còn lập được 93 |
| 13 | In từ phiếu giao hàng, chọn một trong hai mẫu | G | Đạt. Tự bấm và in thử hai mẫu 26/12 | Đạt. Tự bấm xem trước hai mẫu 26/12, có biển số xe và nhân viên bán hàng |
| 14 | Trợ lý bấm Xuất hàng bằng ô quyền riêng; Kinh doanh chỉ thao tác đơn nháp | G, H | Đạt. Tự bấm 26/12: Sale mở đơn đã chốt chỉ xem, đơn nháp thì sửa và hủy được; Trợ lý có nút Lập phiếu giao hàng; vai mẫu (chỉ có ở máy dùng dữ liệu mẫu) đã có Trợ lý kinh doanh với đủ ô; bản đang chạy thì quản trị tự tích. Soát ô quyền 27/12: trong vai mẫu chỉ Trợ lý kinh doanh và Giám đốc lập được phiếu giao hàng, chỉ Giám đốc sửa, hủy được đơn đã chốt | Đạt. Tự bấm 26/12: Trợ lý lập và xác nhận phiếu, Sale mở đơn đã chốt chỉ xem, không có nút lập phiếu; Sale sửa ngày giao đơn nháp, chốt xong thì nút Sửa và Hủy đơn mất. Đơn thương mại cũng vậy (`a748a504`, bấm trên `dd67f4ea`): quản trị bỏ tích ô "Sửa, hủy đơn đã chốt" thì Sale không còn nút, máy chủ trả 403, đơn nháp vẫn hủy được. Vai mẫu dùng chung mã với Sao Việt Nhật, đã soát 27/12; quản trị phải tự bỏ tích ô này ở vai kinh doanh đang chạy |
| 15 | In Hà Phương không cho tồn kho âm | G, H | không yêu cầu | Đạt. Tự bấm 26/12: đơn thương mại xuất quá tồn bị chặn; phiếu giao hàng lấy đơn thiếu tồn hiện "Tồn 0, thiếu 50" và khóa nút Xác nhận; hai người cùng xác nhận trên Postgres thì một phiếu bị chặn; đơn sản xuất đòi 100 trên tồn 30 bị khóa nút, giao 30 thì đơn ghi còn 70; hai bản khóa kho đã gộp sang (`e89c1386`), test kho ở Hà Phương xanh hết |
| 16 | Giao diện dễ dùng, dễ hiểu, sát qt-mold, module đặt đúng chỗ trên thanh bên | mọi gói | Đạt. Bốn màn chủ gửi ảnh, màn Quy trình duyệt và Phiếu giao hàng đã đặt cạnh ảnh gốc ở hai cỡ màn, các chỗ lệch đã sửa hoặc ghi lý do giữ. Nút Mở chứng từ ở Hộp thư đã hiện chữ (`d1737be2`). Soát lần cuối 27/12 trên `6dfbc7b5` ở máy tính và điện thoại: Công việc, Quy trình duyệt đủ bốn tab, Phiếu giao hàng; bấm lại mục Quy trình duyệt về danh sách, đang sửa dở thì hỏi trước; thẻ trên điện thoại một viền, chữ thường | Đạt. Như bên Sao Việt Nhật. Ngăn một lượt chạy có nút Mở chứng từ (`ab17accc`), chữ dưới sơ đồ bình khổ (`0440331a`): tự bấm 27/12 ở 1440 và 390, đạt. Hộp thư tự bấm ở ba cỡ màn, đạt. Soát lần cuối 27/12 các màn Công việc, Quy trình duyệt, Phiếu giao hàng ở máy tính và điện thoại; ba chỗ nhỏ cuối đã sửa (`6dfbc7b5`), tự bấm lại trên `a24846f0`, đạt |
| 17 | Kiểm và sửa lại ma trận phân quyền sau khi xong hết | H | Tới 26/12: đổi tên sáu ô, gỡ ô duyệt cũ, luật hủy đơn mua đều đạt; vai mẫu đã sửa (chỉ có ở máy dùng dữ liệu mẫu, bản đang chạy không đổi quyền ai); khối "Vai này đang duyệt" ở trang vai đã có. Công tắc Thao tác nay có ba kiểu tắt, một phần, đủ (`77c183e1`); tự bấm ở Hà Phương đúng, lưu không chạm thì quyền y nguyên. Kiểm cuối 26/12: đối chiếu ô quyền hai chiều và dò tiền 33 vai trên dữ liệu mẫu do phiên C chạy, không thấy lộ; tôi xem thanh bên một phần các vai ở hai bản, khớp bảng rà. Tệp đính kèm đã lọc theo phạm vi (`d12cbbd1`), người giữ việc duyệt mở được tệp của đúng báo giá, đơn mua đó (`9d62a501`, test xanh ở Hà Phương). Dò tiền bù cho đơn thương mại, phiếu giao, hóa đơn: phiên C không thấy lộ; tôi tự dò lại ở Hà Phương 26/12 bằng năm người trên 538 đường đọc (thủ kho, tổ trưởng, thợ in không thấy số tiền nào; mua hàng, trưởng phòng kinh doanh chỉ thấy tiền đúng việc của mình). Vai mẫu đã bổ sung (`9631acfc`). Người xem được lệnh sản xuất nay thấy sơ đồ bình khổ (`c59f88d3`, tự bấm bằng tổ trưởng in ở Hà Phương). Thuê gia công: hộp Nhận về từng gửi kèm đơn giá cho tổ trưởng không xem được màn, đã sửa (`804ff44b`, test xanh); đơn nhân sự và phiếu giao không lưu tệp nên không có gì để lộ. Lượt quét màn theo từng người của phiên A 27/12: 14 người ở Sao Việt Nhật, 10 người ở Hà Phương, lượt cuối không còn lời gọi bị từ chối; bảy lỗi tìm ra đã sửa. Năm màn tổ, Hồ sơ lệnh, Thuê gia công phiên A đã mở đủ ngăn bằng dữ liệu tạo thêm (`7f4307e6`): không lời gọi nào bị từ chối, không lộ tiền. Tổ trưởng mẫu của bộ phận có thêm ô Kế hoạch của chính bộ phận mình (`735901e7`; lịch sử Hà Phương còn một commit cùng nội dung tên nhầm là `c7d994c7`; chỉ có ở máy dùng dữ liệu mẫu). Tám màn mua hàng, kế toán, tăng ca, hồ sơ ở Sao Việt Nhật A đã quét xong (`9a14fc73`): không lời gọi nào bị từ chối, tiền chỉ kế toán, mua hàng, quản trị thấy; hai chỗ chữ bị cụt trên điện thoại đã sửa, tôi tự bấm lại, đạt. Hóa đơn mua xóa trắng số trên tờ hóa đơn nay báo tại ô và không ghi (`771b3642`), tôi tự bấm ở 1440 và 390, đạt. Số đơn trong hồ sơ lệnh chỉ bấm được khi có quyền xem đơn (`7ddaf101`). Còn chờ B quét xong Hà Phương rồi soát lần cuối | Đang làm. Màn Sản xuất tại xưởng (`260f4aa1`): nút Yêu cầu xuất khuôn, Trả khuôn theo đúng quyền Xin vật tư, thiếu quyền thì ghi rõ nhờ ai; sửa một lần ghi không còn làm lần giao kẹt chờ nhận; chú giải quyền bỏ chữ tạm dừng. Tôi tự bấm 27/12, đạt. B đã quét bốn trong chín màn còn thiếu (Báo giá thương mại, Sản xuất tại xưởng, Hồ sơ lệnh, Yêu cầu mua hàng): không lời gọi nào bị từ chối, không lộ tiền. Còn năm màn: Phiếu thu, Hóa đơn bán, Công nợ phải thu, Công nợ phải trả, Phiếu chi. Trả khuôn ở xưởng: tự bấm 27/12 ở hai cỡ màn, sinh yêu cầu nhập lại về kho, đạt. Nút Kết thúc ở xưởng chạy ngay không hỏi lại và không mở lại được, B đã thêm hộp hỏi nêu số đã ghi (`e5ed90af`), tự bấm ở hai cỡ màn, đạt. Hàng thương mại chưa có giá vốn nay ghi "Thiếu giá vốn", không tính Lãi (`8b24255d`), tự bấm ở hai cỡ màn, đúng; câu nhắc trên thẻ tổng chữ còn mờ, đã trả lại. Cột tiền ở Công nợ phải thu bị cắt số (`de94d6a7` mới đủ 99 triệu), trả lại để chứa được trăm triệu, hàng tỷ |
| 18 | Tài liệu hướng dẫn khớp với phần mềm mới | H | Tới 27/12: đã nhận Cấu hình hệ thống (`46dc3e89`), Kế hoạch sản xuất (`9e2b1706`, chữ "giữ hàng" đã đổi ở `51b05b93`, câu Nhả hàng ở `31acbcc1`; ảnh chữ cũ đã chụp lại ở `7f4307e6`, chữ Làm thiếu B đã bấm, khớp sách), Việc của tổ (`46315838`, ảnh trang 20 chụp lại ở `408e176b`; Nhận hàng gia công từ màn tổ B đã bấm bằng admin, khớp sách), Kinh doanh (`fdd6a26c`, hai câu ở mục 5.3 và 7.1 đã sửa ở `ea128480`). Còn: Nhân sự và lương (`1d72ade3` đã sửa chữ theo màn thật; ảnh trang 12 đã chụp lại ở `933eef39`; ảnh tạm ứng, đợt 1 ở `bdfe7b44`; câu về tin thu hồi công, phiếu lương đã đổi theo Hộp thư mới ở `028805fe`, tôi đã đọc và xem trang; mọi bước K đã đi, khớp sách). K đã rà lần cuối tám cuốn của cả hai bản: một câu lệch (quyền vai cài sẵn ở Việc của tổ), còn lại là thiếu, chủ yếu tin mới ở Hộp thư. Đã bổ sung ở Việc của tổ, Lệnh sản xuất (`b29b5cd6`) và Sản xuất tại xưởng Hà Phương (`8677ad51`); hai chỗ trả lại (chữ nhô lề, câu mất chủ ngữ) đã sửa ở `2631ab1a` và Hà Phương `f7e32391`, tôi đã xem trang. Kinh doanh, Nhân sự, Cấu hình đã thêm tin mới ở `42420f1f`. Còn K ghi nốt bốn chỗ theo mã sáng 27/12: Thiếu giá vốn, hộp hỏi Kết thúc, tin kho hủy phiếu giao, tin đóng lệnh | Tới 27/12: đã nhận Kinh doanh (`334c9f42`), Sản xuất tại xưởng (`53560292`, đọc đủ 11 trang; câu quyền khuôn ở `ec4097ff`). Cấu hình hệ thống (`60a4fab7`, mục quyền màn xưởng đã sửa ở `770b01bd`) |

## Lời dặn gốc của từng mục tiêu

| # | Lời chủ (24/12/2026) | Hiểu là | Mục tiêu số |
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
| 13 | "kỹ thuật sẽ bấm xuất hàng, và phải có cái quyền đó nữa", sửa lại tối 24/12: "cái này là trợ lý bấm" | **Trợ lý** bấm Xuất hàng, có ô quyền riêng; không phải Kỹ thuật | 14 |
| 14 | "kinh doanh chỉ thao tác bên đơn hàng bán lúc nó ở trạng thái nháp thôi" | Đơn hết nháp thì Kinh doanh chỉ xem | 14 |
| 15 | "bên in hà phương thì đừng có cho tồn kho âm ở thời điểm hiện tại" | Không cho xuất quá tồn ở Hà Phương | 15 |
| 17 | 25/12: "ủa, tôi đâu cần logic nhận , chia việc giống qt đâu ?" | Bỏ tự sinh việc theo vai, trưởng phòng chia, ai rảnh thì nhận, trả lại việc, tab Việc theo vai, tab Phân việc, dải việc trên phiếu. Đè lên cách hiểu ở dòng 5 | 5 |
| 18 | 25/12, ngay sau dòng 17: "mà thôi không phải gỡ, cứ làm hết đi rồi ẩn phần Trưởng phòng chia việc cũng được" | THAY dòng 17. Không gỡ gì, làm tiếp I và J tới đạt. Bước cuối của J: ẩn (không xóa mã) cách nhận "Trưởng phòng chia", nút Chọn người, giao từng món, dải số việc từng người; còn "Ai rảnh thì nhận" và "Luôn giao một người" | 5 |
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
- "cấm session để ra session hay phiên con. session triển khai thì dùng sonet 5.6 medium".
- "bạn có thể giao tối đa 4 phiên nhé" (24/12, 22:55): tối đa **bốn** phiên chạy cùng lúc, thay mức hai phiên trước đó. Hai phiên không được sửa chung một tệp.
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

- Hai người bấm cùng lúc trên Postgres: đã thử 26/12 trên một Postgres 18 tạm, mỗi ca ba tới bốn vòng. Gửi duyệt ba lần chỉ ra một lượt; hai người
  cùng duyệt, hay một duyệt một từ chối, thì một người được, người kia nhận câu báo ai đã quyết; nhận việc, lập đơn từ một báo giá, xác nhận
  phiếu giao cũng vậy; hai khách cùng lấy 5 trên tồn 7 chỉ một phiếu qua. Migration từ DB trắng chạy đủ, lượt hai không làm gì. LỖI THẬT: hai thủ kho
  cùng ghi sổ hai phiếu xuất trên một lô còn 10, mỗi phiếu 5, có vòng sổ còn 5 thay vì 0 (có từ trước đợt này). K đã sửa: khóa lô rồi đọc lại
  số mới. Thử lại trên Postgres: mười vòng đều đúng, người sau chờ rồi trừ từ số mới, thiếu thì báo không đủ. Đã commit `1701a44b`, đã sang Hà Phương (`bafe382d`).
  Cùng loại: hai phiếu của một yêu cầu kho ghi sổ cùng lúc mất một lần cộng số đã xuất. K sửa thêm khóa yêu cầu; thử trên Postgres bốn vòng đều đúng. Đã commit `54212542`, đã sang Hà Phương (`e89c1386`).
- Tin chuông hiện ngay trên màn thật, không phải tải lại trang: đạt ở cả hai bản 26/12 (Sao Việt Nhật: người duyệt đang đứng ở Đơn hàng bán, chuông nhảy sau 0,9 giây, bấm tin mở đúng đơn).
- Lượt test máy chủ Hà Phương 26/12 trên `e89c1386` (81 tệp và ba thư mục): 5308 đạt, 4 đỏ. Ba ca là test cũ chưa theo luật mới (người giữ việc mới duyệt được,
  đơn chờ duyệt phải rút rồi mới hủy), đỏ cả ở Sao Việt Nhật, đã sửa test ở `d5307d96` và chạy lại xanh; một ca chỉ đỏ vì bảng mã chữ Windows. Phải xanh hết trước khi đẩy lên.
- Lượt test máy chủ Sao Việt Nhật đêm 27/12 trên `8924ff11` (402 tệp): 7968 đạt, 1 đỏ do test cũ, đã sửa ở `4c2b35e8`. Phần đổi sau mốc đó chạy trên `4c2b35e8` (118 tệp):
  1939 đạt, 1 đỏ do test còn chờ chữ cũ "giữ chỗ", đã sửa ở `51aef244`. Phiên C đang chạy tiếp:
  toàn bộ máy chủ Hà Phương trên `f04a4e22`, rồi toàn bộ test giao diện hai bản. Tới 06:50 Hà Phương xong đủ 27 lát, 8997 đạt, 2 đỏ: một ca chờ chữ cũ, đã sửa ở `51aef244`; một ca do thứ tự chạy test
  (`test_don_hang_khong_n_cong_1`, ảnh dữ liệu nền chụp sau một test khác nên thiếu kho thành phẩm), đã sửa ở `3d3b4223`, C chạy lại lát đó ở hai bản: ca cũ đã đạt. Test giao diện Sao Việt Nhật trên `771b3642` xong đủ mười lát, 2379 đạt, không đỏ (tệp không đổi từ lượt trước thì không chạy lại); Hà Phương trên `bb176aa0` 3011 đạt, không đỏ; kiểm kiểu hai bản sạch. Các commit sau hai mốc đó phải chạy lại test liên quan trước khi báo xong. Phần hóa đơn mua `771b3642` tôi tự chạy trên bản đã commit: 131 đạt, không đỏ.
- Đèn vật tư của lệnh trong bài ghép (`b47cd1d1`) tính cả phần bài giữ, gồm hàng đang về; cột Đẩy được ở Xếp lịch chỉ tính hàng trong kho. Hai chỗ khác
  nhau khi hàng đang về là đúng luật chốt 07/10/2026, không phải lỗi.
- Tài khoản lập Phiếu giao hàng phải gắn hồ sơ nhân viên, chưa gắn thì xác nhận bị từ chối. Trước khi bàn giao phải kiểm tài khoản Trợ lý ở cả hai bản.
- Dữ liệu giả `frontend/src/pages/quy-trinh-duyet/__thu__/` và cờ `VITE_DUYET_THU`: đã gỡ, rà lại 26/12 không còn.
- Các gói D, E, F: mỗi loại chứng từ tự viết `doc_dong` không khóa, `khoa_nhieu` và `doc_nhieu` đọc theo lô, khai `trang_thai()` để tab Trạng thái không trống.
- Tài liệu hướng dẫn của cả hai bản sửa cùng lượt với chức năng.
- 25/12, chủ hỏi: "tài liệu phần chấm công sao không liên quan gì với khuôn mặt vậy hả". Cuốn Nhân sự và lương chỉ có hai câu, phần đủ nằm ở cuốn Cấu
  hình mục `nhan-su-anh-cham-cong`. Đã đề xuất thêm cho nhân viên (cách chụp) và cho Nhân sự (lọc, so ảnh, thu hồi) kèm ảnh; chủ bảo "chỉnh đi chứ",
  đã thêm mục 2.2 và 4.2 ngày 25/12.
- Chờ chủ cho phép: đẩy lên, kể cả bản sửa CI `dec7a228` của Hà Phương; bật ô Xuất hàng cho vai Trợ lý trên bản thử.
- 25/12, chủ dặn: "phần nhập PO không phải bắt buộc nữa nhé". Chốt đơn hàng bán không đòi số PO khách, cả hai bản; ngày giao cam kết vẫn bắt buộc.
- Trước khi đưa bản mới lên Hà Phương: chạy câu chỉ đọc `SELECT code FROM purchase_requests WHERE status='pending_approval'`; đơn mua nào còn chờ thì người mua phải vào bấm
  Chốt đơn, phần mềm không tự chốt.
- G8: hộp Xuất hàng của Hà Phương điền sẵn số quá tồn, không hiện tồn, bấm xuất thì sinh yêu cầu treo ở kho. Phiếu giao hàng thay hộp này phải hiện tồn và chặn trước khi
  tạo yêu cầu.
