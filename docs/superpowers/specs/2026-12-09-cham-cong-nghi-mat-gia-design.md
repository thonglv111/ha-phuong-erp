# Chấm công khuôn mặt: nghi mặt giả

Ngày 09/12/2026. Chủ dự án đồng ý hướng "gắn nhãn, không chặn" và bảo làm luôn; các điểm dưới đây tôi tự chốt.

## Vấn đề

Phiên bản 1 chỉ so "mặt trong ảnh có giống ảnh mẫu không". Người chấm hộ giơ ảnh in hoặc màn hình điện thoại có mặt chủ tài khoản trước camera thì ảnh vẫn giống, lượt được coi là đúng người.

## Cách làm

Tiến trình so mặt chấm thêm một điểm "mặt thật" cho mỗi ảnh có mặt rõ, bằng MiniFASNet (Silent-Face-Anti-Spoofing của Minivision, Apache 2.0). Hai mô hình V2 (cắt rộng 2,7 lần khung mặt) và V1SE (4,0 lần), ảnh vào 80×80, cộng xác suất hai mô hình rồi chia đôi như bản gốc. Điểm là xác suất lớp "thật", 0 tới 1. Chạy bằng `cv2.dnn` sẵn có, không thêm gói.

Nhân viên không thấy gì khác: vẫn bấm Chụp rồi Chấm công. Lời báo ngay lúc chụp (đúng mặt, chưa khớp, không rõ) vẫn chỉ nói về việc giống ảnh mẫu, không nói gì về mặt thật, để người gian lận không dùng lời báo đó mà chỉnh tới khi lọt.

## Nhãn

Điểm mặt thật dưới `NGUONG_MAT_GIA = 0,3` (hai lớp "giả" cộng lại từ 0,7) thì lượt mang nhãn mới **Nghi mặt giả**, màu đỏ, kể cả khi mặt giống ảnh mẫu. Lượt đã là "Không đúng mặt" thì giữ nhãn đó. Không thấy mặt, mặt nhỏ, mờ, tối thì vẫn là "Không rõ mặt", không chấm điểm.

Như mọi nhãn khác: không chặn chấm công, không chặn chốt công. Nhân sự lọc "Nghi mặt giả" ở Nhật ký, mở ảnh xem, đúng là gian lận thì thu hồi ngày công. Lượt nghi mặt giả không bao giờ được tự lấy làm ảnh mẫu. Ảnh của lượt này giữ 365 ngày như "Không đúng mặt".

## Dữ liệu

- `attendance_logs.mat_ket_qua` thêm giá trị `nghi_gia`.
- Cột mới `attendance_logs.mat_that_diem` (FLOAT, rỗng được): điểm mặt thật, ghi cả khi không gắn nhãn, để đo lại ngưỡng trên ảnh thật. Migration 0509.
- Hai tệp ONNX nằm cạnh mô hình cũ ở `backend/app/khuon_mat/mo_hinh_onnx/`, nguồn và SHA-256 ghi ở `NGUON.md`.

Mô hình chống giả hỏng hay thiếu tệp thì bỏ qua phần này, so mặt vẫn chạy như cũ.

## Giới hạn

Một tấm ảnh từ trình duyệt điện thoại không chống giả chắc chắn được. Ảnh in và màn hình thường bắt được; màn hình nét, góc khéo có thể lọt; chỗ thiếu sáng có thể nghi oan người thật. Ngưỡng 0,3 chưa đo trên ảnh thật của công ty: sau vài ngày chạy staging thì xem phân bố `mat_that_diem` rồi chỉnh ở `so_khop.py`.

## Không làm

Chớp mắt, quay đầu, nháy màu màn hình, quay video, dịch vụ thương mại.

## Kết quả đo 10/12/2026: tạm tắt nhãn

Chấm thử 5 ảnh chấm công thật trên staging: ba ảnh đủ sáng ra trên 0,99, nhưng hai selfie người thật trong phòng thiếu sáng, ảnh nhiễu hạt và ám xanh ra 0,044 và 0,0003. Cả hai mô hình đều nói "ảnh in" với độ chắc 92–100%, chụp ở cỡ 640 cũng vậy, nên không ngưỡng nào tách được. Gắn nhãn lúc này là nghi oan gần nửa số người.

Đã tắt nhãn (`so_khop.GAN_NHAN_MAT_GIA = False`). Máy vẫn chấm và ghi `mat_that_diem` cho mỗi lượt để đo tiếp; nhân sự không thấy gì mới. Muốn chống ảnh giả thật sự trên điện thoại thì cần bước chủ động lúc chụp (chớp mắt hoặc quay đầu), việc chủ dự án đã gạt ở phiên bản 1.
