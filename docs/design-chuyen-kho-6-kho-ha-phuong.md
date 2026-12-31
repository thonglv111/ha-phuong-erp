# Chuyển kho giữa 6 kho và in kỹ thuật số ở văn phòng (chỉ In Hà Phương)

31/12/2026. Trạng thái: đã code sau cờ `kho_gon`, bấm thử 31/12/2026. Sao Việt Nhật không đổi gì.

## Yêu cầu của chủ dự án

- Văn phòng có 4 kho, dưới xưởng có 2 kho. Có chuyển hàng từ thành phẩm xưởng lên thành phẩm cửa hàng.
- Máy in kỹ thuật số ở văn phòng. Không gia công sau in thì giao khách luôn, có gia công thì hàng xuống xưởng.
- Mọi người trao đổi với nhau qua Zalo. Phần mềm phải gọn nhất có thể.

## Sáu kho và người giữ

| Nơi | Kho | Người giữ |
| --- | --- | --- |
| Xưởng | Vật tư xưởng | Quỳnh |
| Xưởng | Thành phẩm xưởng | Quỳnh |
| Văn phòng | Văn phòng phẩm | Hiền Linh |
| Văn phòng | Vật tư cửa hàng | Luyến, Huyền |
| Văn phòng | Thành phẩm cửa hàng | Luyến, Huyền |
| Văn phòng | Kỹ thuật số | Luyến |

Chủ xác nhận 31/12/2026, kể cả hai kho xưởng.

## Nguyên tắc

Zalo để nhắn nhau, phần mềm chỉ ghi việc đã xong. Vì vậy không có bước xin, chờ, từ chối hay xác nhận đã nhận.
Mỗi việc một người bấm một lần.

## Ba thao tác

### 1. Chuyển kho: bấm một lần là hàng sang kho kia

- Chọn kho đi, kho đến, mặt hàng, số lượng, bấm **Chuyển**. Kho đi trừ và kho đến cộng ngay.
- Người giữ kho đi hoặc người giữ kho đến đều bấm được. Ai cầm hàng thì người đó bấm.
- Chuyển nhầm hoặc tới nơi thiếu thì chuyển ngược lại phần sai.
- Thành phẩm chỉ chuyển qua lại giữa hai kho thành phẩm.

Bỏ luồng hai bước (Chờ nhận, Nhận hàng, Đang chuyển) đã chốt 30/11/2026.

### 2. Làm xong: bấm Nhập kho là vào kho luôn

- Bước cuối của lệnh bấm **Nhập kho**, hàng vào kho thành phẩm ngay, thủ kho không phải lập thêm phiếu nhập.
- Vào kho nào thì khai sẵn một lần ở máy, ô **Làm xong nhập kho**: máy in kỹ thuật số khai Thành phẩm cửa hàng. Máy
  không khai thì vào Thành phẩm xưởng. Người ghi sản lượng không phải chọn.
- In kỹ thuật số có gia công thì bước cuối nằm ở xưởng, nên tự vào Thành phẩm xưởng. Hàng mang từ văn phòng xuống không
  phải bấm gì: xưởng cứ ghi sản lượng bước của mình.

### 3. Giao khách: một phiếu giao hàng

- Phiếu giao tự lấy kho đang có hàng của đơn. Cả hai kho đều có thì mới phải chọn.
- Người lập phiếu mà cũng giữ kho đó thì bấm **Giao hàng** là xuất kho luôn, không gửi yêu cầu cho chính mình.
- In kỹ thuật số giao luôn cũng đi đường này: Nhập kho, rồi Giao hàng. Không làm nút riêng.

## Ví dụ

| Tình huống | Bấm trên phần mềm |
| --- | --- |
| In kỹ thuật số, khách lấy luôn | Thanh: ghi sản lượng, Nhập kho. Luyến: Giao hàng |
| In kỹ thuật số, còn gia công | Thanh: ghi sản lượng. Quỳnh: ghi sản lượng gia công, Nhập kho |
| Hàng xưởng, khách lấy ở văn phòng | Quỳnh hoặc Luyến: Chuyển. Luyến: Giao hàng |
| Văn phòng cần giấy dưới xưởng | Quỳnh hoặc Luyến: Chuyển |

## Kế hoạch vật tư

Chỉ thêm hai cột tồn ở xưởng và tồn ở văn phòng, để Luyến biết nên chuyển hay nên mua. Không thêm nút.

## Phần mềm phải sửa gì (đã đọc code HAPHUONG)

- Chuyển một bước đã có sẵn trong `stock_voucher_service.dieu_chuyen`, chạy khi cờ `dieu_chuyen_hai_buoc` tắt. Cờ này
  đang gánh luôn phần người giữ kho (`quan_ly_kho.bat`), nên phải tách hai phần ra rồi mới tắt được hai bước.
- `dieu_chuyen` chỉ cho người giữ kho đi, mở thêm cho người giữ kho đến.
- Trước khi đổi, phiếu nào đang chờ nhận phải nhận hoặc hủy cho xong.
- `san_xuat/kho.lap_yeu_cau_nhap_tp` gắn cứng một Kho thành phẩm và chỉ lập yêu cầu. Đổi sang đọc kho khai ở máy và ghi
  sổ luôn.
- `phieu_giao_hang._kho_cua_phieu` và `kho_thanh_pham.ton_o_kho_thanh_pham` chỉ biết một kho. Đổi sang hai kho có đánh
  dấu Kho thành phẩm ở Khai báo kho.
- Bước sau in tự coi là đã nhận hàng: giữ nguyên, đúng với cách làm này.
- Quyền ghi sản lượng: giữ một ô chung như hiện nay. Nhật ký vẫn ghi ai bấm.

## Đánh đổi

Phần mềm không giữ dấu ai đã đếm và nhận hàng. Mất hàng dọc đường thì tra tin nhắn Zalo và người bấm chuyển.

## Thứ tự làm

1. Hai kho thành phẩm và phiếu giao tự lấy kho.
2. Chuyển kho một lần bấm.
3. Nhập kho luôn, kèm ô khai ở máy.
4. Hai cột tồn ở Kế hoạch vật tư.

Tất cả gác sau cờ phân hệ của Hà Phương, kèm sửa cuốn Cấu hình và Kinh doanh của Hà Phương.

## Đã chốt (31/12/2026)

- Hai kho xưởng là Vật tư xưởng và Thành phẩm xưởng, đều do Quỳnh giữ.
- Khách lấy được hàng in ngay tại văn phòng. Chuyển kho không cần ai duyệt.
- Trao đổi qua Zalo, phần mềm chỉ ghi việc đã xong.

## Giả định, chờ chủ sửa nếu sai

- Hàng in kỹ thuật số vẫn có đơn hàng và lệnh sản xuất như hàng in thường.
- Bỏ được bước kho nhận đếm và bấm Nhận hàng.
