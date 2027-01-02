# Lỗi gặp khi chạy lại kịch bản thử vai Hà Phương

Bắt đầu 01/01/2027. Thử trên bản chép dữ liệu ihp-dev, mã dev `0e1bfe21`, đăng nhập đúng 12 người trong phân công.
Cách làm: ghi hết lỗi vào đây, chạy xong mọi kịch bản thì sửa một lượt rồi thử lại từng dòng.

Trạng thái: Chưa sửa, Đã sửa, Đã thử lại, Không phải lỗi.

## Lỗi

| Số | Bước | Người | Gặp gì | Nguyên nhân | Trạng thái |
|---|---|---|---|---|---|
| 1 | 2.1 | Huyền, Luyến | Hai người bấm Chốt đơn cùng lúc, một người nhận báo "Máy chủ gặp lỗi khi xử lý yêu cầu này". Đơn vẫn Nháp, bấm lại thì chốt được | Hai đơn cùng đọc một mã thành phẩm kế tiếp (`_khai_moi`), người sau vướng khóa trùng mã, không có lượt thử lại. Nay trùng thì lấy mã khác | Đã thử lại |
| 2 | 2.5 | Nghiên | Gõ bát rồi đổi ngay khổ giấy, bấm Lưu thì báo "Có người đang ghi cùng lúc" dù chỉ có một mình Nghiên sửa. Bấm Lưu lại thì được | Lượt tính thử số (POST `tinh-thu`) chạy chồng lượt lưu (PUT) của cùng bài, hai bên khóa dòng ngược thứ tự. Nay màn xếp hàng các lượt gọi, máy chủ khóa cùng một thứ tự | Đã thử lại |
| 3 | 1.13 | Quỳnh | Cương đã bấm Bắt đầu Cắt thành phẩm, màn Quỳnh ghi "Đang làm" nhưng không có ô ghi sản lượng trong 25 giây. Mở lại lệnh thì có. Gặp một lần trong sáu lần | Không dựng lại được đúng lần gặp. Có hai chỗ hở đã vá: câu trả lời cũ về sau đè câu mới; chi tiết công đoạn không nạp lại khi trạng thái bước ở danh sách đổi | Đã thử lại |
| 4 | 1.15 | Cương | Quỳnh vừa ghi xong, Cương bấm Kết thúc trong khoảng 3 giây đầu thì hộp hỏi vẫn ghi "Chưa ghi sản lượng". Gặp hai lần | Hộp Kết thúc dùng số đang có trên màn. Nay mở hộp thì đọc lại từ máy chủ, đang đọc thì khóa nút | Đã thử lại |
| 5 | 4.2 | Thanh | Đang mở một lệnh, bấm lại Lệnh sản xuất trên thanh bên thì vẫn ở lệnh đó, phải bấm Quay lại mới về danh sách | Bấm lại mục đang mở ở thanh bên chỉ đổi số lượt mở, màn Lệnh sản xuất không nghe để đóng trang chi tiết | Đã thử lại |
| 6 | Chuẩn bị | | Khoảng 41 tài khoản mẫu (sale1, thukho, gdkd…) tự mở lại trên ihp-dev sau mỗi lần đưa bản mới lên, dù đã khóa ngày 31/12 | Máy chủ dev đang bật nạp dữ liệu mẫu (`SEED_DEMO=true`) | Chờ chủ dự án cho phép đổi trên máy chủ |
| 7 | 8.20 | Hưng | Huyền thu đủ cọc, màn Xếp lịch đang mở của Hưng vẫn ghi "Chưa đủ cọc" và không có ô tích. Rời màn rồi vào lại mới thành Đẩy được | Lập, sửa, hủy phiếu thu cọc không phát sự kiện nào mà màn Xếp lịch nghe | Đã thử lại |
| 8 | 2.5, 8.6 | Nghiên, Tùng | Tự mình bấm Lưu hoặc Sẵn sàng xong, màn hiện nút vàng "Có thay đổi mới, làm mới" như thể người khác vừa sửa | Nút hiện theo mọi sự kiện đẩy, kể cả việc người khác làm ở màn khác; lưu trình tự công đoạn không đổi mốc sửa của lệnh, còn mở lệnh lại đổi mốc. Nay chỉ hiện khi mốc sửa trên máy chủ mới hơn trên màn | Đã thử lại |
| 9 | 8.16 đến 8.18 | Luyến | Lúc soạn phiếu giao, cột Thành tiền và Tiền hàng tính theo đơn giá đã làm tròn; lưu xong thì ra số khác. DH188: soạn 4.032.000, lưu 4.030.137. DH186: soạn 4.356.000, lưu 4.356.981. Gặp hai lần | Màn soạn nhân đơn giá đã làm tròn, máy chủ chia từ tiền cả dòng đơn. Nay một phép tính, làm tròn theo số cộng dồn nên giao nhiều lần cộng lại đúng tiền đơn | Đã thử lại |
| 10 | 5.2 | Hiền Linh | Bán hàng ở kho người khác giữ, nút vẫn ghi "Tạo, chốt, xuất hàng và thu tiền" trong khi bấm xong hàng mới chỉ chờ kho xuất | Chữ nút không xét người bấm có giữ kho hay không. Nay ghi "gửi kho" | Đã thử lại |
| 11 | Đơn đã hủy | Tùng | Đang mở LSX27-0008, Phương hủy đơn DH193 (lệnh bị gỡ). Bấm làm mới thì báo "Không tìm thấy lệnh sản xuất" nhưng đầu trang vẫn ghi Sẵn sàng, còn nút và nội dung cũ, không nói là đơn đã hủy | Màn giữ dữ liệu cũ khi máy chủ báo không còn lệnh; câu báo không nói lý do | Đã thử lại |
| 12 | 8.18 | Phương, Luyến | Khách trả 1.000 trong 3.000, ô Giao hàng trên phiếu PGH0029 vẫn ghi "Đủ 1 mặt hàng" | Ô này không xét hàng khách trả | Đã thử lại |
| 13 | 8.25 | Luyến, Phương | Đóng đơn mua DMH-270101-J8HL xong, bảng mặt hàng vẫn ghi Còn thiếu 24 và đầu ngăn không nói đơn đã đóng | Đóng đơn đưa đơn về đã nhận, ngăn không đọc lý do đóng trong lịch sử | Đã thử lại |
| 14 | Phiếu giao | | Bấm Xác nhận xong, ngăn phiếu ghi "Đang tải…" khoảng 6 đến 10 giây mới hiện phiếu. Chưa đo trên máy chủ thật | Ngăn đợi đủ ba lượt đọc mới hiện, và mỗi sự kiện đẩy do chính lần bấm lại bỏ lượt đang đọc để đọc từ đầu. Nay phần nào về trước hiện trước, mỗi thứ chỉ đọc một lượt một lúc (`useDocNoiTiep`, dùng cho cả đường duyệt và tóm tắt duyệt). Chưa đo lại thời gian trên bản thử Thử lại 02/01: vẫn chậm, từ lúc bấm Xác nhận tới khi phiếu hiện 8,9 đến 12,4 giây (năm lần), mở một phiếu cũ 3,6 giây. Phiếu đã hiện thì không chớp về Đang tải. Lúc mở ngăn, lượt đọc phiếu đầu bị bỏ (bản chạy thử gọi đôi), phải đợi lượt thứ hai xếp sau hơn chục lượt gọi khác; mỗi lượt máy chủ mất 1,5 đến 4,5 giây khi chạy cùng lúc Sửa lần hai: một lần xác nhận phát vài sự kiện, bảng và bộ lọc dưới ngăn đọc lại 5 lần nên phiếu phải xếp hàng. Nay bảng mỗi lúc đọc một lượt, và ngăn dùng luôn nội dung máy chủ trả lúc xác nhận. Đo trên bản đóng gói: 15,1 giây còn 2,7 giây | Đã thử lại |
| 15 | 4.2 | Thanh | Hộp thư, tin "Lệnh sản xuất LSX27-0005 được giao cho bạn", bấm Mở trang liên quan thì ra danh sách lệnh, không vào đúng lệnh. Làm hai lần (0005, 0004) | Máy chủ không gửi mã lệnh, bài cần mở cho tin giao lệnh (`chuong_thong_bao._dich`). Nay gửi; giao nhiều thứ một lượt thì tin ghi "và N lệnh khác" và mở ra danh sách | Đã thử lại |
| 16 | Đơn đã hủy | Cương | Phương hủy DH200 khi LSX27-0013 đang làm. Bắt đầu In offset đã bị chặn, nhưng Xin vật tư cho In offset và cho Cắt thành phẩm vẫn gửi được (DNX00492, DNX00493), Quỳnh thấy Chờ xử lý, có nút Lập phiếu | Đường xin vật tư (`vat_tu_de_nghi`) không gọi câu chặn đơn đã hủy. Nay công đoạn chưa bắt đầu bị chặn ở máy chủ và không mở nút, công đoạn đang làm vẫn xin được | Đã thử lại |
| 17 | Đơn đã hủy | Hưng | Màn Theo dõi sản xuất không còn dòng DH200 nào dù LSX27-0013 chưa xong | Màn chỉ đọc đơn đã chốt. Nay đơn đã hủy còn công đoạn đang chạy hoặc tạm dừng vẫn hiện, ghi Đơn đã hủy, làm xong hết thì rụng | Đã thử lại |
| 18 | Đơn đã hủy | Hưng | Hồ sơ lệnh ghi Đang sản xuất, không nói đơn đã hủy. Xếp lịch (Đã đẩy) có ghi Đơn đã hủy | Danh sách và hồ sơ lệnh không trả trạng thái đơn. Nay có chip Đơn đã hủy ở danh sách và đầu hồ sơ Thử lại 02/01: đầu hồ sơ và bản 375 px đúng. Danh sách trên máy tính (rộng 1500) ô Trạng thái rộng 139 trong khi hai thẻ cần 217, thẻ Đơn đã hủy bị cắt mất, chỉ thấy dấu ba chấm Sửa lần hai: thẻ xuống dòng dưới chip trạng thái | Đã thử lại |
| 19 | Kho ghi sổ | Luyến | Yêu cầu DNX00491 ghi Kho cấp Vật tư cửa hàng, bấm Lập phiếu thì ô Xuất từ kho chọn sẵn Vật tư xưởng (gợi ý theo kho nhiều hàng nhất), bấm Tạo và ghi sổ bị báo chỉ người quản lý Vật tư xưởng mới được. Làm hai lần; đổi kho bằng tay thì ghi được | Gợi ý chỉ nhìn kho nhiều hàng nhất, bỏ qua kho ghi trên yêu cầu. Nay lấy đúng kho đó khi còn hàng, hết hàng mới gợi ý kho khác | Đã thử lại |

## Cần xem thêm, chưa chắc là lỗi

| Bước | Gặp gì |
|---|---|
| 3.6 | Đã xem lại ngày 01/01, không phải lỗi: Quyên lập hai phiếu chi cho Phúc Lộc, dòng trong danh sách đổi ngay cả khi ngăn còn mở (1.015.500, 915.500, 715.000). Lần trước do đọc quá sớm |
| 1.15 | Kịch bản bấm Kết thúc khi lượt ghi của Quỳnh chưa về (cách vài phần nghìn giây) thì hộp ghi Chưa ghi sản lượng. Chờ Quỳnh ghi xong rồi bấm ngay thì đúng cả ba lần. Người bấm thật khó gặp |
| Đơn đã hủy, sửa đề nghị về 0 | Lưu được, nhưng hiện kèm câu Đơn đã hủy, không bắt đầu thêm công đoạn nữa trước câu Đã lưu. Bước chưa bắt đầu vẫn còn nút Sửa đề nghị, thêm vật tư mới rồi lưu thì bị chặn đúng |
| Hủy đơn | Một lần Phương thấy danh sách đơn báo Máy chủ phản hồi quá lâu, tải lại thì được. Chỉ gặp một lần |

## Đã bấm đợt này

Ngày 01/01/2027, trên bản chép dữ liệu, bấm giao diện bằng đúng người.

| Bước | Ai | Thấy gì | Kết quả |
|---|---|---|---|
| 8.2 | Huyền | Gửi duyệt BG27-0013 dưới giá vốn, Rút lại thì về Nháp, sửa giá rồi gửi lại được | Đạt |
| 8.9 | Hưng | LSX26-0403 báo sách gấp tay không ghép được. Ghép 0397 với 0387 thành GB27-0002, Rút thì hộp nói rõ mất số bát, công đoạn chung, vật tư, khuôn; bài tan | Đạt |
| 8.16 | Luyến | Gõ 5.000 khi còn 3.000: "Chỉ còn phải giao 3.000", nút xác nhận khóa | Đạt |
| 8.17 | Luyến | PGH0029 kho đã xuất: nút Hủy khóa kèm lý do. PGH0030, PGH0031 chờ kho: lý do trống bị nhắc, có lý do thì hủy, yêu cầu kho hủy theo, DH191 lại còn 400 | Đạt |
| 8.18 | Phương, Luyến | Trả 5.000 bị chặn "chỉ còn trả được 3.000". Trả 1.000, Luyến ghi sổ phiếu nhập, DH186 đã giao 2.000, còn 1.000 | Đạt |
| 8.19 | Huyền | HDB00004: gõ 3.000.000 thì nút khóa; thu 1.000.000, còn 1.332.800 | Đạt |
| 8.21 | Quyên | Phúc Lộc: chi 600.000 cho đợt còn 500.500 bị chặn; chi 200.000, còn 300.500 | Đạt |
| 8.23 | Luyến | Lập PGH0032 cho TM033 từ Văn phòng phẩm, phiếu Chờ kho xuất | Đạt |
| 8.24 | Hiền Linh | BG26-0210 bấm Khách từ chối: ghi Bị từ chối, không có nút tạo đơn | Đạt |
| 8.25 | Luyến, Phương | Luyến lập YCMH-270101-LPE3, Phương đặt 54 kg (kịch bản ghi tờ), ghi đợt 30, đóng đơn bắt buộc lý do; còn nợ 1.023.000 đúng phần đã nhận. Không chụp lại chữ Về một phần trước khi đóng | Đạt |
| 8.26 | Luyến | Hủy YCMH-270101-TF6W: lý do trống thì nút khóa, hủy xong ghi Đã huỷ | Đạt |
| Cùng sửa báo giá | Huyền, Admin | Huyền lưu chiết khấu 5%, Admin lưu sau được báo Huyền vừa lưu lúc 22:32; Tải lại thấy 5% rồi sửa tiếp được | Đạt |
| Cùng thu hóa đơn | Huyền, Phương | Cùng bấm thu 1.332.800 của HDB00004: Huyền lập được, Phương bị báo còn phải thu 0 đ | Đạt |
| Đơn đã hủy | Phương, Hưng, Luyến, Huyền | Hủy DH193: còn giữ cọc 1.298.043 có nút Trả lại cọc; lệnh LSX27-0008 bị gỡ khỏi Xếp lịch, Kế hoạch vật tư; Phiếu giao không chọn được DH193; báo giá không mở lại. Không thử đơn có lệnh đang làm ở xưởng | Đạt |
| 375 px | Quỳnh | Yêu cầu nhập xuất, Sản xuất tại xưởng (danh sách), Kho giấy: không tràn ngang | Đạt |
| 375 px | Cương | Sản xuất tại xưởng (chi tiết lệnh), Hộp thư: không tràn ngang | Đạt |
| 375 px | Huyền | Báo giá, Đơn hàng sản xuất, Phiếu thu, Công nợ phải thu: không tràn ngang | Đạt |


## Thử lại đợt hai

Ngày 02/01/2027, sau bản sửa, máy chủ đã khởi động lại, tải lại trang rồi bấm bằng đúng người.

| Lỗi | Đã bấm gì, thấy gì | Kết quả |
|---|---|---|
| 1 | Huyền, Luyến cùng bấm Chốt 3 lượt (DH195 đến DH200): cả 6 đơn chốt được, mã TP-00422 đến TP-00427 khác nhau | Đạt |
| 2 | Nghiên, GB27-0003: gõ bát, đổi khổ giấy, Lưu liền 4 lượt: không báo lỗi, tải lại đúng số | Đạt |
| 3 | Quỳnh mở sẵn, Cương Bắt đầu 6 bước (0012, 0007, 0013): ô ghi hiện sau 1,5 đến 3 giây | Đạt |
| 4 | Quỳnh ghi xong, Cương Kết thúc ngay, 3 lần: hộp ghi Đang đọc số đã ghi rồi ra đúng số | Đạt |
| 5 | Thanh bấm lại Lệnh sản xuất khi đang xem thì về danh sách; đang sửa dở thì hỏi, Ở lại và Bỏ thay đổi đúng. Nghiên thử trang bài ghép như vậy. Mở từ Hộp thư xem lỗi 15 | Đạt |
| 7 | Hưng để nguyên Xếp lịch: Phương hủy phiếu thu cọc thì đèn về Chưa đủ cọc sau 2 giây, Huyền thu lại thì Đẩy được sau 1 giây | Đạt |
| 8 | Tùng Sẵn sàng, Mở lại để sửa, Lưu; Nghiên Lưu bài: chờ 7 giây không hiện Có thay đổi mới. Hưng sửa cùng lệnh, cùng bài thì hiện | Đạt |
| 9 | DH197 giao 333 và 667 cái: soạn và lưu cùng 1.309.844 và 2.623.620, cộng đúng tiền đơn 3.933.464; bản in phiếu đầu khớp; Quyên ghi HDB00012 ra 4.326.810, đúng tiền đơn cộng thuế | Đạt |
| 10 | Hiền Linh chọn Vật tư cửa hàng: nút ghi Tạo, chốt, gửi kho và thu tiền; bấm xong TM034 chờ kho xuất | Đạt |
| 11 | Tùng đang mở LSX27-0011, Phương hủy DH198: màn tự đổi sang câu Lệnh không còn vì đơn DH198 đã hủy, có nút về danh sách | Đạt |
| 12 | PGH0029 ghi Khách trả 1.000. PGH0025 trả 100: trước khi kho ghi sổ và sau khi ghi sổ đều ghi Khách trả 100 | Đạt |
| 13 | DMH-270101-J8HL: đầu ngăn ghi Phương đã đóng đơn kèm lý do, cột Không giao 24 | Đạt |

Ca hủy đơn đang làm dở (DH200, LSX27-0013, Cương đã Bắt đầu, Quỳnh đã ghi 100): Phương hủy được và được báo lệnh còn ở xưởng. Màn của Quỳnh và Cương tự hiện Đơn đã hủy. Quỳnh vẫn ghi thêm được, Cương Kết thúc được bước đang làm, nút Bắt đầu bước sau bị khóa kèm lý do. Xin vật tư xem lỗi 16.

## Thử lại đợt ba

Ngày 02/01/2027, sau bản sửa lỗi 14 đến 18, tải lại trang rồi bấm bằng đúng người.

| Lỗi | Đã bấm gì, thấy gì | Kết quả |
|---|---|---|
| 14 | Luyến, Huyền, Phương xác nhận PGH0037 đến PGH0041: màn Đang tải tới 8,9 đến 12,4 giây mới hiện phiếu, hiện rồi không chớp lại. Hiền Linh mở sẵn PGH0036, Luyến ghi sổ DNX00491: ngăn tự đổi Chờ lập hóa đơn sau 4 giây. Phương in PGH0040 đúng 50 cái, 72.617 như trên ngăn; tích Đã lên xe (khổ điện thoại) số không đổi; hủy PGH0041 đang chờ kho thì phiếu và DNX00501 cùng Đã hủy | Đã thử lại |
| 15 | Hưng giao LSX27-0016 cho Thanh: chuông và Hộp thư (Mở chứng từ) vào đúng lệnh. Giao GB27-0004 cho Nghiên: cả hai chỗ vào đúng bài. Giao LSX27-0019 và 0020 một lượt: tin ghi và 1 lệnh khác, ra danh sách. Đang mở 0016 bấm tin 0006 thì sang 0006 | Đạt |
| 16 | DH205, LSX27-0019 đang Cắt giấy, Phương hủy: In offset và Cắt thành phẩm khóa Bắt đầu, không có nút xin vật tư, có câu giải thích. Bước đang làm xin thêm, trả 5 tờ, Quỳnh ghi thêm 10, Cương kết thúc đều được. DNX00495 gửi trước khi hủy sửa về 0 được, thành Đã hủy | Đạt |
| 17 | Hưng ở Theo dõi sản xuất thấy DH205 với thẻ Đơn đã hủy, mở được ngăn đơn; Cương kết thúc thì dòng tự rụng. DH198 hủy khi chưa chạy gì không hiện | Đạt |
| 18 | Hưng xem Hồ sơ lệnh LSX27-0019 và 0013: đầu hồ sơ và 375 px có thẻ, không tràn; danh sách máy tính bị cắt thẻ | Đã thử lại |
| 5 | Thanh đang xem lệnh bấm thanh bên thì về danh sách, đang sửa dở thì hỏi Ở lại hay Bỏ thay đổi | Đạt |
| 8 | Thanh Lưu LSX27-0016: 7 giây không hiện Có thay đổi mới; Hưng sửa thì Thanh thấy | Đạt |
| 9 | Phương soạn DH186 33 cái 47.926 đ, Lưu nháp (PGH0042) vẫn 47.926 đ | Đạt |
| 12 | PGH0029 ghi Khách trả 1.000, PGH0025 ghi Khách trả 100 | Đạt |

## Thử lại đợt bốn

Ngày 02/01/2027, sau bản sửa lần hai của lỗi 14, 18, 19, tải lại trang rồi bấm bằng đúng người.

| Lỗi | Đã bấm gì, thấy gì | Kết quả |
|---|---|---|
| 14 | Bản đóng gói: xác nhận tới lúc phiếu hiện 3,1 giây. Bản chạy thử: Luyến hai lần, Phương một lần, phiếu hiện 2,7, 2,7 và 1,6 giây, trong vòng 0,1 giây sau khi máy chủ trả lời, không lần nào thấy Đang tải. Danh sách phiếu: đổi tab, nút Đã hủy, tìm, kỳ Tháng này, sang trang, sắp Số và tiền đều ra đúng dòng; Phương lưu nháp PGH0049 rồi hủy, bảng và số trên tab đổi theo; Luyến lập PGH0050 thì bảng Phương tự đổi; mở lần lượt 4 phiếu không hiện nhầm phiếu cũ | Đạt |
| 18 | Hưng xem Hồ sơ lệnh rộng 1500: LSX27-0013, 0019 có Đơn đã hủy, LSX26-0008 có Đã đóng lệnh, thẻ nằm dưới chip, đủ chữ, dòng cao 56 đến 57 so với 43 của dòng thường | Đạt |
| 19 | Hiền Linh tạo đơn thương mại giấy A4 kho Vật tư cửa hàng (DNX00510), Luyến Lập phiếu: ô chọn sẵn Vật tư cửa hàng, ghi Theo kho ghi trên yêu cầu, ghi sổ được. DNX00509 (thành phẩm) ô khóa đúng Thành phẩm cửa hàng, không có dòng chú thích, ghi sổ được. Quỳnh mở DNX00496 không ghi kho: gợi ý Kho giấy theo kho nhiều hàng nhất | Đạt |
