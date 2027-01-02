# Kịch bản thử vai, bản dev In Hà Phương

Trang thử: <https://ihp-dev.superbai.io>. Làm lần lượt từ kịch bản 1, vì bài sau dùng lại hàng của bài trước. Mỗi dòng làm xong thì so với cột "Phải thấy". Khác thì chụp màn hình, ghi số bước (ví dụ 1.7) và tên đăng nhập.

## Chuẩn bị

1. Đăng nhập `admin`, vào Nhân sự & Lương > Hồ sơ nhân sự, mở từng người, tab Tài khoản & Quyền, bấm Đặt lại mật khẩu.
2. Mỗi người một cửa sổ trình duyệt riêng (hồ sơ Chrome riêng hoặc máy riêng). Đăng nhập chung một cửa sổ thì người sau đẩy người trước ra.
3. Dùng giấy Couche 150, khổ 790x1090 cho các đơn thử. Kho giấy đang có hơn 7.000 tờ.

| Người | Đăng nhập | Việc |
| --- | --- | --- |
| Phương | `phuong` | Duyệt báo giá, mua hàng |
| Đinh Minh Huyền | `huyen` | Bán hàng sản xuất, phiếu thu, giữ kho cửa hàng |
| Luyến | `luyen` | Bán hàng sản xuất, kế hoạch vật tư, giữ kho cửa hàng và kho Kỹ thuật số |
| Hiền Linh | `hienlinh` | Bán hàng thương mại, thu, chi, hóa đơn, ghi sản lượng in kỹ thuật số |
| Nguyễn Thị Quyên | `quyen` | Phiếu chi, hóa đơn bán, hóa đơn mua |
| Hưng | `hung` | Giao lệnh, ghép bài, đẩy lệnh xuống xưởng |
| Tùng, Nghiên, Bùi Đức Linh | `tung`, `nghien`, `duclinh` | Làm lệnh được giao |
| Thanh | `thanh` | Làm lệnh được giao, ghi sản lượng in kỹ thuật số |
| Quỳnh | `quynh` | Thủ kho xưởng, nhập sản lượng |
| Cương | `cuong` | Bắt đầu và kết thúc công đoạn, xin vật tư |

## Kịch bản 1. Một đơn in offset, từ báo giá tới thu tiền

Hàng thử: Tờ rơi A4 210x297, 2.000 tờ, giấy Couche 150, công đoạn In offset rồi Cắt thành phẩm.

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 1.1 | Huyền | Kinh doanh > Tính giá, lập phiếu mới, chọn khách, bấm thêm sản phẩm và nhập hàng thử: khổ giấy nguyên 1090x790, máy OFF-4M, khổ tờ in 790x545, 4 màu 1 mặt, hai công đoạn In offset và Cắt thành phẩm. Bấm Xong | Phiếu tự lưu và tính, có giá vốn, có tiền giấy |
| 1.2 | Huyền | Bấm Báo giá, giữ lợi nhuận mặc định, bấm Gửi khách | Trạng thái Đã gửi khách, không phải chờ duyệt |
| 1.3 | Huyền | Bấm Khách chốt, rồi Tạo đơn hàng | Khách chốt là xong ngay, không hỏi lại. Có đơn ở trạng thái Nháp |
| 1.4 | Huyền | Bấm Sửa, điền ngày giao, để trống cọc, lưu, bấm Chốt đơn | Đơn Đã chốt, không còn nút sửa |
| 1.5 | Hưng | Sản xuất > Lệnh sản xuất, tab Hàng chờ tiếp nhận, tích lệnh của đơn, bấm Giao, chọn Tùng | Lệnh ghi người nhận là Tùng |
| 1.6 | Nghiên | Mở Lệnh sản xuất | Vào thẳng danh sách, không có tab Hàng chờ. Không thấy lệnh vừa giao cho Tùng |
| 1.7 | Tùng | Mở lệnh, xem lại công đoạn, bấm Sẵn sàng | Lệnh sang Sẵn sàng. Có thêm công đoạn Cắt giấy trước in do giấy nguyên lớn hơn tờ in, nên lệnh có ba công đoạn, cần 335 tờ nguyên. Còn thiếu gì thì đầu lệnh ghi số ô chưa điền |
| 1.8 | Hưng | Sản xuất > Xếp lịch, gõ mã lệnh vào ô tìm | Dòng ghi Chưa giữ hàng và không có ô tích, chưa đẩy được |
| 1.9 | Luyến | Sản xuất > Kế hoạch vật tư, gõ mã lệnh vào ô tìm, bấm Giữ hàng | Trước khi giữ ghi Cần mua dù kho còn giấy. Giữ xong ghi Có trong kho, nút đổi thành Nhả hàng |
| 1.10 | Hưng | Xếp lịch, tích lệnh, bấm nút đẩy, bấm Đẩy lần nữa trong hộp xác nhận | Lệnh sang phần đã đẩy, kho nhận yêu cầu xuất |
| 1.11 | Cương | Sản xuất tại xưởng, mở lệnh, bấm Bắt đầu ở công đoạn cần giấy | Bị chặn, báo đang chờ kho |
| 1.12 | Quỳnh | Kho hàng > Yêu cầu nhập xuất, tab Phiếu từ yêu cầu, bấm Lập phiếu ở dòng của lệnh, xem ô Xuất từ kho đúng là Kho giấy, bấm Tạo và ghi sổ, rồi Ghi sổ | Yêu cầu Hoàn tất, tồn Kho giấy giảm đúng số xuất. Nút Bắt đầu ở màn của Cương tự mở |
| 1.13 | Cương | Bấm Bắt đầu | Công đoạn đang chạy. Cương không có ô ghi sản lượng |
| 1.14 | Quỳnh | Mở lệnh đó, gõ số vào dòng tên thợ, có hàng hỏng thì gõ thêm ở cột Lỗi, bấm Ghi sản lượng | Có lần ghi mới. Quỳnh không có nút Bắt đầu, Kết thúc |
| 1.15 | Cương | Bấm Kết thúc rồi xác nhận. Bấm sang công đoạn sau, làm lại 1.13 đến 1.15 cho cả ba công đoạn | Kết thúc rồi thì không mở lại được. Mọi công đoạn ghi Xong |
| 1.16 | Quỳnh | Ở công đoạn cuối bấm Nhập kho 2.000 cái | Dưới nút ghi Vào Thành phẩm xưởng. Bấm xong hàng vào kho ngay |
| 1.17 | Huyền | Mở kho Thành phẩm xưởng, tích mặt hàng, bấm Điều chuyển, Chuyển hết tất cả, Chuyển kho | Kho xưởng trừ, kho Thành phẩm cửa hàng cộng ngay, không ai phải xác nhận |
| 1.18 | Huyền | Kinh doanh > Phiếu giao hàng, Phiếu mới, Lấy từ đơn bán, đổi Kho xuất sang Thành phẩm cửa hàng, sửa số thành 1.500, chọn Không cần giao, bấm Xác nhận và xuất kho | Phiếu sang Chờ lập hóa đơn, kho cửa hàng còn 500 |
| 1.19 | Luyến | Lập phiếu giao 500 còn lại | Cũng xuất kho ngay, đơn giao đủ |
| 1.20 | Quyên | Kế toán > Hóa đơn bán, mục Đã giao chưa ghi chứng từ, bấm Ghi ở dòng của khách, rồi Ghi chứng từ | Có chứng từ mới, phiếu giao sang Hoàn thành. Số và ký hiệu hóa đơn để trống được |
| 1.21 | Huyền | Kế toán > Công nợ phải thu, bấm dòng của khách, bấm Thu, sửa số tiền nếu thu một phần, bấm Lập phiếu thu | Ô tiền điền sẵn toàn bộ số nợ. Nợ của khách giảm đúng số vừa thu |

## Kịch bản 2. Ghép hai lệnh cùng giấy

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 2.1 | Huyền và Luyến | Mỗi người lập và chốt một đơn như 1.1 đến 1.4, cùng giấy Couche 150, khác số lượng | Hai lệnh ở Hàng chờ tiếp nhận |
| 2.2 | Hưng | Đọc hai dòng lệnh | Thấy giấy, số lượng đặt, hạn giao, màu in, khổ in và đơn |
| 2.3 | Hưng | Tích hai lệnh, bấm Ghép | Có một bài ghép mã GB, gồm hai lệnh. Bài mới đã được tích sẵn |
| 2.4 | Hưng | Bấm Giao luôn, đừng tích lại vì tích lại là bỏ chọn, chọn Nghiên | Báo đã giao 2 lệnh cho Nghiên |
| 2.5 | Nghiên | Mở bài, gõ Bát trên tờ cho từng lệnh, đổi khổ giấy lấy ở kho sang Tờ 790x1.090, bấm Lưu thay đổi, rồi Sẵn sàng | Ô Bát trên tờ để trống lúc đầu. Khổ giấy chọn sẵn là 545x790, khổ này kho đang hết |
| 2.6 | Luyến, Hưng | Luyến mở Kế hoạch vật tư, tìm mã GB, bấm Giữ hàng. Hưng mở Xếp lịch, tìm mã LSX của một lệnh trong bài, tích và đẩy | Hộp đẩy tự gồm cả hai lệnh. Kho nhận một yêu cầu xuất giấy cho cả bài. Ô tìm ở Xếp lịch không nhận mã GB |
| 2.7 | Quỳnh, Cương | Quỳnh xuất giấy cho bài. Mở một trong hai lệnh ở Sản xuất tại xưởng, làm Cắt giấy trước in và In offset như 1.13 đến 1.15 | Hai công đoạn này ghi một lần cho cả hai lệnh, mở lệnh kia cũng thấy Xong |
| 2.8 | Quỳnh, Cương | Mở từng lệnh, làm Cắt thành phẩm, bấm Nhập kho | Mỗi lệnh ghi và nhập kho riêng, đủ số đặt, vào Thành phẩm xưởng |

## Kịch bản 3. Thiếu giấy, phải mua

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 3.1 | Luyến | Kế hoạch vật tư, chọn món đang thiếu, bấm Đề nghị mua, chọn Ngày cần hàng, bấm Gửi yêu cầu | Có yêu cầu mua hàng mới |
| 3.2 | Luyến | Tìm màn Mua hàng trên thanh bên | Không có, Luyến chỉ gửi yêu cầu |
| 3.3 | Phương | Thu mua > Mua hàng, mở yêu cầu của Luyến, lập đơn mua, chọn nhà cung cấp, gõ lại số lượng, nhập giá, Lưu đơn, bấm Chốt đơn | Chọn nhà cung cấp xong đơn vị đổi từ tờ sang kg và ô số lượng bị trống. Gõ số kg, dưới ô có quy đổi ra tờ. Chốt xong đơn ghi Đã duyệt |
| 3.4 | Phương | Bấm Đã đặt hàng, Ghi đợt giao, Lưu đợt giao | Phần mềm tự tạo yêu cầu nhập kho |
| 3.5 | Quỳnh | Yêu cầu nhập xuất, tab Phiếu từ yêu cầu, bấm Lập phiếu, đổi Nhập về kho sang Kho giấy, Tạo và ghi sổ, Ghi sổ | Để nguyên Vật tư cửa hàng thì bị báo không phải người giữ kho. Đổi sang Kho giấy thì ghi được, tồn tăng |
| 3.6 | Quyên | Hóa đơn mua, mục Đã nhận chưa có hóa đơn, bấm Ghi, điền số và ngày hóa đơn. Sau đó mở Công nợ phải trả, bấm nhà cung cấp, tích đợt, Lập phiếu chi trả, Lập phiếu chi | Công nợ của nhà cung cấp tăng rồi về 0 |

## Kịch bản 4. In kỹ thuật số ở văn phòng

Hàng thử: Danh thiếp 90x55, chỉ chọn một công đoạn In kỹ thuật số. Giấy nguyên 790x1090 lớn hơn tờ in nên lệnh tự thêm công đoạn Cắt giấy trước in. Muốn lệnh có đúng một công đoạn thì khai khổ giấy nguyên bằng khổ tờ in.

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 4.1 | Luyến | Lập phiếu tính giá, báo giá, chốt đơn như 1.1 đến 1.4. Máy KTS, khổ tờ in 480x330 | Có lệnh ở Hàng chờ tiếp nhận |
| 4.2 | Hưng, Thanh, Luyến | Hưng giao Thanh, Thanh bấm Sẵn sàng, Luyến Giữ hàng, Hưng đẩy | Lệnh xuống xưởng |
| 4.3 | Quỳnh | Mở Kho giấy, tích giấy của lệnh, bấm Điều chuyển, chọn Kỹ thuật số, gõ số tờ, Chuyển kho | Kho Kỹ thuật số có giấy ngay, Luyến nhận tin báo |
| 4.4 | Luyến | Yêu cầu nhập xuất, tab Phiếu từ yêu cầu, bấm Lập phiếu, đổi Xuất từ kho sang Kỹ thuật số, Tạo và ghi sổ, Ghi sổ | Yêu cầu Hoàn tất. Để nguyên Kho giấy thì bị chặn vì Luyến không giữ kho đó |
| 4.5 | Thanh | Sản xuất tại xưởng, mở lệnh, Bắt đầu, gõ sản lượng, Ghi sản lượng, Kết thúc. Làm Cắt giấy trước in rồi tới In kỹ thuật số | Ở In kỹ thuật số có sẵn dòng Thanh. Ở Cắt giấy trước in chưa có, bấm Thêm người, gõ Thanh rồi kéo xuống cuối danh sách |
| 4.6 | Thanh | Bấm Nhập kho ở công đoạn In kỹ thuật số | Dưới nút ghi Vào Thành phẩm cửa hàng, hàng vào thẳng, không qua xưởng |
| 4.7 | Luyến | Lập phiếu giao hàng, Kho xuất là Thành phẩm cửa hàng, Không cần giao, Xác nhận và xuất kho | Giao được ngay, phiếu sang Chờ lập hóa đơn |

Làm lại 4.1 đến 4.6 với Hiền Linh thay Thanh ở bước 4.5 và 4.6. Hiền Linh không nhận lệnh, chỉ ghi ở Sản xuất tại xưởng.

Lần thứ ba, thêm công đoạn Cán màng sau in. Cương và Quỳnh làm công đoạn cán. Hàng xong phải vào Thành phẩm xưởng, rồi Huyền hoặc Luyến chuyển về cửa hàng.

## Kịch bản 5. Bán hàng thương mại

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 5.1 | Hiền Linh | Đơn hàng thương mại, tạo đơn, 1 ram Giấy A4 Paper One 70gsm, kho Văn phòng phẩm, khách trả ngay, bấm Tạo, chốt, xuất hàng và thu tiền | Một lần bấm: đơn chốt, kho trừ 1 ram, có phiếu thu |
| 5.2 | Hiền Linh | Đơn khác, Bút bi Thiên Long TL-027, kho Vật tư cửa hàng | Không tự xuất được, đơn gửi yêu cầu cho người giữ kho |
| 5.3 | Huyền hoặc Luyến | Yêu cầu nhập xuất, tab Phiếu từ yêu cầu, bấm Lập phiếu ở đơn 5.2, Tạo và ghi sổ, Ghi sổ | Yêu cầu Hoàn tất, kho Vật tư cửa hàng trừ đúng số |
| 5.4 | Hiền Linh | Báo giá thương mại, Báo giá mới, Lưu báo giá, Gửi khách, Khách đồng ý, Tạo đơn thương mại, chọn Thanh toán sau, bấm Tạo, chốt và xuất hàng | Đơn lấy đúng hàng và giá của báo giá |
| 5.5 | Quyên | Ghi chứng từ cho đơn 5.4 ở Hóa đơn bán | Khách có công nợ |

## Kịch bản 6. Báo giá phải duyệt

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 6.1 | Huyền | Lập báo giá, sửa giá bán thấp hơn giá vốn | Nút Gửi khách đổi thành Gửi duyệt |
| 6.2 | Huyền | Bấm Gửi duyệt | Báo giá chờ Phương hoặc Admin duyệt, Huyền chỉ có nút Rút lại |
| 6.3 | Phương | Tổng quan > Công việc, bấm Mở ở báo giá, ghi ý kiến (bắt buộc), bấm Duyệt | Việc rời danh sách chờ |
| 6.4 | Huyền | Mở lại báo giá, bấm Gửi khách | Gửi được |
| 6.5 | Luyến, Phương | Làm lại với một báo giá khác, lần này Phương bấm Từ chối và ghi vì sao (bắt buộc) | Luyến thấy lý do ở đầu báo giá và nút Tạo phiên bản mới |
| 6.6 | Huyền, Admin | Làm lại 6.1 đến 6.4, lần này Admin duyệt thay Phương | Một trong hai người duyệt là đủ |

## Kịch bản 6b. Ra kẽm, xin vật tư, kế toán của Hiền Linh

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 6b.1 | Hưng | Giao một lệnh offset cho Bùi Đức Linh hoặc Thanh | Lệnh hiện ở màn của người đó |
| 6b.2 | Người nhận lệnh | Ở bước 1 bấm nút ba chấm, Chèn công đoạn sau, ghi lý do. Bấm vào dòng mới, chọn Ra kẽm (CTP), bấm Xong, Lưu thay đổi, Sẵn sàng | Đơn vị tự điền bản kẽm, số lượng tự điền theo số màu, in 4 màu 1 mặt là 4 bản |
| 6b.3 | Luyến, Hưng | Giữ hàng rồi đẩy lệnh như 1.9 và 1.10 | Lệnh xuống xưởng, có công đoạn Ra kẽm |
| 6b.4 | Thanh hoặc Cương | Sản xuất tại xưởng, mở lệnh, chọn Ra kẽm, bấm Bắt đầu, Kết thúc. Thanh tự ghi số bản, lệnh Cương làm thì Quỳnh ghi | Không phải chờ kho xuất giấy. Xong ghi đủ 4 bản |
| 6b.5 | Cương | Ở công đoạn cần giấy bấm Xin vật tư, gõ số xin thêm, ghi lý do, bấm Gửi kho | Quỳnh thấy yêu cầu mới, người yêu cầu là Cương |
| 6b.6 | Hiền Linh | Hóa đơn mua, mục Đã nhận chưa có hóa đơn, Ghi, điền số và ngày. Công nợ phải trả, tích đợt đó, Lập phiếu chi | Nợ nhà cung cấp giảm đúng số chi |
| 6b.7 | Hiền Linh | Hóa đơn bán, ghi chứng từ cho lượt giao chưa ghi. Công nợ phải thu, mở một khách, bấm Thu, Lập phiếu thu | Có chứng từ mới, nợ của khách về 0 |
| 6b.8 | Luyến | Mở Công nợ phải thu, mở một khách | Xem được, không có nút Thu |
| 6b.9 | Luyến, Admin | Luyến gửi yêu cầu mua như 3.1. Admin mở Hộp thư rồi mở Mua hàng | Hộp thư của Admin và Phương có tin yêu cầu mua mới. Yêu cầu của Luyến ở đầu màn Mua hàng |

## Kịch bản 7. Những thứ không được thấy

Đăng nhập từng người, nhìn thanh bên và mở thử. Gõ thẳng địa chỉ của màn không có quyền thì phải hiện dòng Bạn không có quyền truy cập mục này. Thấy được thứ ở cột phải là sai quyền.

| Ai | Không được thấy hoặc không được làm |
| --- | --- |
| Huyền | Hóa đơn bán, Phiếu chi, tạo đơn thương mại, gửi yêu cầu mua hàng |
| Luyến | Phiếu thu, Phiếu chi, Hóa đơn bán, Hóa đơn mua, màn Mua hàng |
| Hiền Linh | Lập phiếu tính giá, lập đơn sản xuất, lập phiếu giao hàng, gửi yêu cầu mua hàng |
| Quyên | Phiếu thu, lập báo giá, lập phiếu giao hàng, các kho |
| Hưng | Khách hàng, Tính giá, Báo giá, Đơn hàng |
| Tùng, Nghiên, Bùi Đức Linh | Như Hưng, thêm: Hàng chờ tiếp nhận, lệnh của người khác, đẩy lệnh, Sản xuất tại xưởng |
| Thanh | Như Hưng, thêm: Hàng chờ tiếp nhận, lệnh của người khác, đẩy lệnh |
| Quỳnh | Khách hàng, Tính giá, Báo giá, Đơn hàng, nút Bắt đầu và Kết thúc |
| Cương | Khách hàng, Tính giá, Báo giá, Đơn hàng, Kế hoạch vật tư, ghi sản lượng, chuyển kho |

## Kịch bản 8. Làm sai, đổi ý, thiếu hàng

Các bước này không nối nhau, thử riêng từng dòng được. Dùng đơn thử, đừng dùng đơn thật.

| Bước | Ai | Làm | Phải thấy |
| --- | --- | --- | --- |
| 8.1 | Huyền | Lập đơn đặt cọc 30%, chốt đơn, thu cọc một phần | Đơn ghi chờ cọc và còn thiếu bao nhiêu. Hưng chưa thấy lệnh. Thu đủ cọc thì lệnh mới xuống Hàng chờ |
| 8.2 | Huyền | Gửi duyệt một báo giá dưới giá vốn rồi bấm Rút lại | Báo giá về Nháp, sửa và gửi lại được |
| 8.3 | Luyến | Báo giá đã gửi, bấm Khách từ chối, rồi Tạo phiên bản mới | Phải ghi lý do mới tạo được bản 2 |
| 8.4 | Luyến | Hủy một đơn còn Nháp | Bắt buộc ghi lý do. Đơn đã chốt thì chỉ Phương hoặc Admin hủy được |
| 8.5 | Hưng | Giao lại một lệnh từ người này sang người khác | Có hộp hỏi lại, người mới thấy lệnh |
| 8.6 | Tùng | Lệnh đã Sẵn sàng, bấm Mở lại để sửa | Lệnh về Nháp, bấm Sẵn sàng lại được |
| 8.7 | Luyến | Giữ hàng rồi bấm Nhả hàng | Có hộp hỏi lại. Hưng thấy Chưa giữ hàng, không đẩy được nữa |
| 8.8 | Hưng | Xếp lịch, tab Đã đẩy, mở lệnh, bấm Thu hồi, ghi lý do | Lệnh về Chờ đẩy, hàng vẫn giữ, yêu cầu xuất ở kho bị hủy |
| 8.9 | Hưng | Ghép hai lệnh rồi bấm Rút ở một lệnh | Bài chỉ có hai lệnh thì tan bài, hộp hỏi nói rõ những gì sẽ mất. Sách gấp tay không ghép được, có báo lý do |
| 8.10 | Quỳnh | Lập phiếu xuất ít hơn yêu cầu | Phải ghi lý do. Yêu cầu ghi Đã cấp một phần, bấm Lập phiếu tiếp để xuất nốt. Chưa đủ giấy thì Cương chưa bắt đầu được |
| 8.11 | Quỳnh | Ghi sản lượng nhiều hơn số còn ghi được | Báo vượt bao nhiêu, nút bị khóa |
| 8.12 | Quỳnh | Bấm Sửa ở một lần ghi, đổi số, Lưu | Tổng đổi theo |
| 8.13 | Cương | Bấm Kết thúc khi chưa ai ghi sản lượng | Hộp hỏi ghi Chưa ghi sản lượng, và nhắc kết thúc rồi không mở lại được |
| 8.14 | Cương, Quỳnh | Cương bấm Trả vật tư thừa, gõ số, Gửi kho. Quỳnh lập phiếu nhập | Tồn kho cộng lại. Gõ nhiều hơn số kho đã xuất cho lệnh thì không gửi được, form báo còn trả được bao nhiêu |
| 8.15 | Huyền | Chuyển kho nhiều hơn số đang có | Báo chỉ còn bao nhiêu, không chuyển |
| 8.16 | Luyến | Phiếu giao hàng, gõ số nhiều hơn số còn phải giao | Báo Chỉ còn phải giao, nút Xác nhận bị khóa |
| 8.17 | Luyến | Hủy phiếu giao khi kho chưa xuất, ghi lý do | Yêu cầu kho hủy theo, hàng trở lại đơn. Kho xuất rồi thì không hủy được |
| 8.18 | Phương, Luyến | Phương mở phiếu giao đã xuất, bấm Khách trả hàng, gõ số, Gửi kho nhập lại. Luyến lập phiếu nhập | Không trả quá số đã giao. Kho nhập xong số đã giao mới giảm |
| 8.19 | Huyền | Thu một phần một hóa đơn, rồi thử thu quá số còn nợ | Thu một phần thì nợ còn lại đúng. Thu quá thì nút bị khóa |
| 8.20 | Phương | Mở phiếu thu, bấm ba chấm, Hủy phiếu, ghi lý do | Phiếu ghi Đã hủy, nợ hoặc cọc còn thiếu tăng lại. Hủy phiếu cọc thì phiếu rời khối Cọc của đơn, lệnh chưa xuống xưởng hiện Chưa đủ cọc ở Xếp lịch cho tới khi thu đủ. Huyền, Hiền Linh, Quyên không có nút này |
| 8.21 | Quyên | Lập phiếu chi một phần, rồi thử chi quá số còn nợ | Chi một phần thì nợ còn lại đúng. Chi quá thì bị báo và không lập |
| 8.22 | Hiền Linh | Bán quá số tồn, chọn Xuất ngay | Báo kho thiếu bao nhiêu, không tạo đơn, không sinh phiếu thu |
| 8.23 | Hiền Linh, Luyến | Hiền Linh tạo đơn, chọn Xuất sau. Luyến lập phiếu giao cho đơn đó | Hiền Linh không có nút xuất ở đơn này, phải nhờ Huyền hoặc Luyến lập phiếu giao |
| 8.24 | Hiền Linh | Báo giá thương mại đã gửi, bấm Khách từ chối | Không còn nút tạo đơn |
| 8.25 | Phương | Đơn mua 54 tờ, ghi đợt giao 30, rồi bấm Đóng đơn, ghi lý do | Đơn ghi Về một phần. Đóng đơn thì chỉ nợ nhà cung cấp phần đã nhận |
| 8.26 | Luyến | Hủy yêu cầu mua chưa ai lập đơn | Bắt buộc ghi lý do, yêu cầu ghi Đã huỷ |

## Biết trước để khỏi tưởng là lỗi

- Trên bản dev, 29.323 tờ Bãi Bằng 60 và 9.538 tờ Couche 100 đang nằm ở kho Văn phòng phẩm. Kho này Hiền Linh giữ, Quỳnh không xuất được. Đơn dùng hai giấy đó thì Hiền Linh chuyển sang Kho giấy trước.
- Thanh và Hiền Linh mỗi người có hai hồ sơ nhân viên. NV132 và NV127 gắn với tài khoản đăng nhập. NV136 và NV137 nằm ở Tổ In Nhanh để có tên trong danh sách thợ, không có tài khoản. Đừng xóa hồ sơ nào.
- Lệnh in kỹ thuật số có thêm công đoạn Cắt thành phẩm thì hàng vào Thành phẩm xưởng, vì máy cắt chưa khai kho cửa hàng. Kịch bản 4 vì thế chỉ dùng một công đoạn.
- Bản dev còn nhiều lệnh và yêu cầu cũ: Hàng chờ tiếp nhận 86 lệnh, Xếp lịch 109 lệnh, Kế hoạch vật tư 662 dòng. Muốn thấy đơn thử thì gõ mã lệnh vào ô tìm.
- Yêu cầu xuất vừa sinh ra đã ghi Quá hạn, vì hạn đặt đúng lúc đẩy lệnh.
- Ô Xuất từ kho lấy theo kho ghi trên yêu cầu. Yêu cầu không ghi kho thì ô chọn kho đang có nhiều hàng nhất, có khi là kho mình không giữ: xem lại trước khi bấm Tạo và ghi sổ.

## Đã bấm thử

Ngày 31/12/2026 đã bấm hết các kịch bản bằng chuột và bàn phím trên trình duyệt, đăng nhập đúng từng người. Bấm trên một bản chép dữ liệu dev ở máy lập trình, cùng mã với ihp-dev. Chưa bấm trên chính ihp-dev.

- Các kịch bản đều đi hết được. Kịch bản 4 đã làm đủ ba vòng: Thanh, Hiền Linh và lệnh có Cán màng.
- Rà lại theo bảng phân công thì còn sót ra kẽm, Cương xin vật tư, Admin duyệt, chạy trọn bài ghép và phần kế toán của Hiền Linh. Đã bấm bù, thành các bước 2.7, 2.8, 6.6 và kịch bản 6b. Bước 6b.4 đã làm cả hai cách: Thanh tự ghi, và Cương làm rồi Quỳnh ghi.
- Bước 4.2 ở vòng hai và vòng ba do Phương bấm Giữ hàng thay Luyến. Ngày 01/01/2027 Luyến đã tự giữ hàng ở hai lệnh khác, đạt.

Ngày 01/01/2027 bấm thêm trên cùng bản chép đó:

- Kịch bản 7: gõ thẳng địa chỉ các màn không được xem, 76 lượt của 11 người, lượt nào cũng bị chặn.
- Kịch bản 8: đủ 26 bước, 24 bước đúng, hai bước lộ lỗi là 8.14 và 8.20, đã sửa cùng ngày và bấm lại đúng.
- Hủy chứng từ, hai người cùng làm một phiếu, bấm trên khổ điện thoại: đã thử, kết quả ở mục dưới.

Bốn lỗi tìm thấy khi bấm, đã sửa và bấm lại đạt:

1. Bài ghép tính số dư sai khi công đoạn sau in đổi từ tờ sang cái. Bài báo đủ hàng nhưng một lệnh ghi Dư -48. Nay ghi Dư 1.
2. Ở Lập phiếu xuất kho, gợi ý kho về muộn đè lên kho người dùng vừa chọn. Nay giữ nguyên kho đã chọn.
3. Cũng ô đó, danh sách kho tải chậm thì ô rơi về Vật tư cửa hàng và báo hết tồn. Nay danh sách về là ô nhảy đúng kho có hàng.
4. Thêm bước Ra kẽm mà quên chọn đơn vị thì lệnh vẫn đẩy được, nhưng xuống xưởng không ghi được số bản. Nay chọn công đoạn là đơn vị bản kẽm và số bản tự điền.

Lỗi tìm thấy ngày 01/01/2027, đã sửa trong ngày:

5. Trả vật tư thừa không so với số kho đã xuất. Lệnh được cấp 135 tờ mà trả 500 tờ vẫn ghi sổ được. Nay chỉ trả được tới số kho đã xuất cho lệnh, trừ các lần đã trả. Form ở màn Sản xuất tại xưởng ghi rõ lý do bị chặn.
6. Phiếu thu cọc đã hủy vẫn nằm trong khối Cọc của đơn. Nay khối Cọc chỉ còn phiếu đang có hiệu lực.
7. Hủy phiếu thu cọc sau khi lệnh đã sinh mà vẫn đẩy được lệnh xuống xưởng. Nay Xếp lịch ghi Chưa đủ cọc và số đơn, không cho đẩy tới khi thu đủ.

Phiếu trả 500 tờ đã ghi sổ trên bản thử không tự sửa, tồn kho vẫn dôi 365 tờ.

### Chạy lại từ đầu, ngày 01/01 và 02/01/2027

Chạy lại cả 8 kịch bản trên bản chép dữ liệu ihp-dev ở máy lập trình, đăng nhập đúng 12 người trong phân công. Các bước đều đạt, gồm những ca đã sửa ngày 01/01: trả vật tư, cọc, đơn đã hủy, báo giá và phiếu thu. Khổ điện thoại mới thử trên trình duyệt (375 px), chưa thử máy thật. Chưa bấm trên chính ihp-dev.

Đợt này ghi 19 lỗi. 18 lỗi đã sửa và bấm lại đạt. Lỗi còn lại là các tài khoản mẫu tự mở lại trên ihp-dev sau mỗi lần đưa bản mới lên, phải đổi cấu hình máy chủ nên còn chờ duyệt.

Những chỗ thao tác khác trước:

- Ô Xuất từ kho lấy đúng kho ghi trên yêu cầu. Kho đó hết hàng, hoặc yêu cầu không ghi kho, thì mới gợi ý kho nhiều hàng nhất.
- Đơn đã hủy mà xưởng đang làm dở: đơn vẫn nằm ở Theo dõi sản xuất với thẻ Đơn đã hủy tới khi xưởng kết thúc công đoạn đó. Công đoạn chưa bắt đầu không bắt đầu và không xin vật tư được nữa.
- Bấm tin giao lệnh trong Hộp thư thì mở thẳng lệnh hoặc bài ghép đó.
- Tiền trên phiếu giao lúc soạn bằng đúng tiền sau khi lưu. Giao nhiều lần thì cộng lại bằng tiền đơn.

### Ngoài kịch bản, thử ngày 01/01/2027

Bấm trên dữ liệu mẫu của bản Hà Phương ở máy lập trình, bằng tài khoản mẫu: Phương (Giám đốc), Admin, Thủ kho, Quản lý kho, Sales, Trưởng phòng kinh doanh. Chưa bấm trên ihp-dev.

Hủy chứng từ:

- Phương hủy đơn DH021 đã chốt: bỏ trống lý do thì nút khóa. Hủy xong phần mềm gỡ các lệnh chưa làm, kể tên ba lệnh còn nằm lại và lý do. Cọc 16.072.930 còn giữ, có nút Trả lại cọc.
- Trả cọc 20.000.000 bị chặn vì vượt số còn giữ. Trả đủ thì còn giữ về 0. Hủy phiếu chi đó thì còn giữ trở lại 16.072.930.
- Đơn mua đã đặt, chưa nhận hàng: hủy được. Đã nhận 720 trên 828 tờ: không còn nút Hủy phiếu, chỉ còn Đóng đơn.
- Hủy hóa đơn mua khi đã chi tiền: hủy được, nợ nhà cung cấp không lệch. Hủy tiếp phiếu chi thì nợ hiện lại 4.821.120.
- Đơn thương mại đã xuất hàng: hủy bị chặn, có ghi lý do.
- Hủy hóa đơn bán đã thu 300.000: hủy được. Ghi lại hóa đơn thì 300.000 tự trừ vào, còn nợ 200.000.
- Sales và Trưởng phòng kinh doanh không thấy nút Hủy đơn trên đơn đã chốt.

Hai người bấm cùng lúc:

- Cùng thu 200.000 còn nợ của một hóa đơn: một phiếu qua, người kia bị chặn.
- Cùng xuất kho một yêu cầu 720 tờ: kho trừ một lần. Người bị chặn để lại một phiếu xuất Chờ ghi sổ, trên phiếu có nút Hủy phiếu.
- Cùng hủy một phiếu thu: phiếu hủy một lần, nhật ký ghi hai dòng.

Khổ điện thoại 375 x 812: mở được báo giá, đơn hàng, sản xuất tại xưởng, yêu cầu nhập xuất, hộp thư, phiếu thu, đơn thương mại, không màn nào tràn ngang. Đã ghi sản lượng 150 tờ và ghi sổ một phiếu xuất kho ngay trên khổ này. Chưa cầm điện thoại thật.

Lỗi tìm thấy thêm, đã sửa và bấm lại:

8. Đơn đã hủy mà lệnh nằm lại vẫn đẩy xuống xưởng được, xưởng vẫn bấm Bắt đầu và ghi sản lượng được. Màn Xếp lịch và Sản xuất tại xưởng không báo đơn đã hủy. Nay hai màn đều ghi "Đơn đã hủy", lệnh không đẩy được và xưởng không bắt đầu thêm công đoạn. Công đoạn đang làm dở vẫn ghi sản lượng và kết thúc được.
9. Hai người cùng mở một báo giá nháp: người lưu sau đè mất phần của người lưu trước, không báo gì. Chiết khấu 5% vừa lưu bị trở về 0, nhật ký không ghi con số nào đổi. Nay người lưu sau được báo ai vừa lưu lúc mấy giờ, bấm Tải lại rồi sửa tiếp. Nhật ký ghi từng số đã đổi. Báo giá thương mại cũng vậy.
10. Trên điện thoại, màn Tạo đơn thương mại có thanh nút lơ lửng cách đáy, ô Số lượng, Đơn giá, VAT không có viền. Ở báo giá, dòng Lịch sử phiên bản bị chữ đè lên nhau. Cả ba chỗ đã chỉnh.
11. Hai kế toán bấm Lập phiếu thu cho cùng một hóa đơn đúng một khoảnh khắc thì phần mềm nhận cả hai phiếu, thu thừa tiền. Nay người bấm sau phải chờ người trước ghi xong rồi mới kiểm số còn nợ, nên phiếu thứ hai bị từ chối. Phiếu thu gộp nhiều hóa đơn cũng vậy.
