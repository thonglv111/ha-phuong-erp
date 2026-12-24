# Kịch bản chụp ảnh cho Hướng dẫn Nhân sự và lương

Mỗi file `cNN-*.mjs` lái trình duyệt thật (Playwright, Chrome), bấm đúng luồng của một chương rồi chụp ảnh có ô đỏ
đánh số. Ảnh 24/12/2026 chụp trên một DB SQLite chạy thử có 13 nhân viên, công tháng 11 và 12/2026. Kịch bản GHI DỮ LIỆU
THẬT (gửi đơn, duyệt, chốt công, chốt lương, lập phiếu chi), chỉ chạy trên DB thử.

    CHUP_BASE=http://localhost:5186 CHUP_USER=... CHUP_MK=... BUOC=nghi node chup-ui.mjs c02-duyet.mjs ../hinh

`BUOC` chọn đoạn của kịch bản, đọc chú thích đầu từng file. Chương 2 chụp cỡ điện thoại: `CHUP_RONG=390 CHUP_CAO=844`.

| File | Đăng nhập bằng | Ảnh |
|---|---|---|
| c01-nhan-vien.mjs | Thợ in | ns-01 đến 14 |
| c02-duyet.mjs | Tổ trưởng | ns-20 đến 23 |
| c03-cong.mjs | Trưởng phòng HCNS | ns-30 đến 37 |
| c04-luong.mjs | Trưởng phòng HCNS, riêng `dachi` là kế toán | ns-40 đến 46 |
| c05-tam-ung.mjs | Trưởng phòng HCNS, riêng `phieuchi` là kế toán có thêm ô Duyệt tạm ứng | ns-50 đến 53 |
| c06-ho-so.mjs | Trưởng phòng HCNS | ns-60 đến 64 |

Thứ tự chạy: `c01` gửi phiếu, `c02` duyệt, `c01 huy` rồi `c02 huy`, `c03`, `c05`, `c04`, cuối cùng `c01 phieu`.

`kiem-lien-ket.py <thư mục docs>` kiểm mọi liên kết sang PDF Cấu hình trỏ tới mục có thật (cần `pip install pypdf`).
