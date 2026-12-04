# Số trang và Số kẽm sửa tay ở phiếu tính giá — kế hoạch triển khai

**Mục tiêu:** ca "ruột 100 trang, in 1 mặt, 1 màu, 1.000 cuốn, 8 con/tờ" ra đúng 12.500 tờ và 1 kẽm gợi ý; Số kẽm sửa tay được ở phiếu tính giá và đi xuyên xuống tiền chế bản, báo giá, lệnh SX, phiếu công nghệ, Việc của tổ.

**Nguồn:** hai báo cáo rà soát (engine/form và phần dưới) ngày 04/12/2026; form thật đã mở trên bản SQLite.

## Quyết định đã chốt (không hỏi lại)

1. **Số mặt in = passes**: `mot_mat` = 1; `hai_mat`, `tu_tro`, `tro_nhip` = 2. Không thêm ô riêng.
2. **Tờ rời** (`trang_moi_tay == 1`): tờ mỗi sản phẩm `k = ceil(so_trang / passes)`, làm tròn lên theo từng cuốn. Giấy `to_net = ceil(SL × k / con)`. So_trang=1 (mọi phiếu name card, tờ rơi cũ) ra y như cũ. **Sách** (`trang_moi_tay > 1`) giữ nguyên công thức tay.
3. `so_to_per_sp`: sách = số tay; tờ rời = `k`. Nhãn hiển thị: "Số tay mỗi cuốn" / "Số tờ mỗi sản phẩm".
4. **Kẽm gợi ý** = `kem_moi_tay × (so_tay nếu sách, 1 nếu tờ rời)`. Tờ rời mặc định coi mọi trang cùng nội dung (sổ tay ruột kẻ, giấy note…); trang khác nhau thì người sửa số.
5. **Cột mới** `phieu_thanh_phan.so_kem_tay INTEGER NULL`. NULL = dùng số gợi ý; có số (kể cả 0: khách cấp kẽm) = dùng số đó. Không có dấu/cờ hiển thị "người đã sửa".
6. **Điền lại**: đổi một trong `{muc_a, muc_b, quy_cach_in, so_trang, trang_moi_tay}` thì số kẽm về gợi ý (FE đặt `so_kem_tay = null`; lệnh SX `ap_quy_cach` tính lại). Đổi bất cứ ô nào khác thì giữ số đang có. Tập khoá này là hằng dùng chung ở engine.
7. **Bài ghép** giữ tự tính kẽm theo bài (một bài = một tay in, đúng nghiệp vụ). Thêm chặn: tờ rời có `k > 1` không được ghép (giống chặn sách gấp tay).
8. Bước "Ghi kẽm CTP" khai tay ở drawer bước lệnh giữ riêng, không nối (ngoài phạm vi).
9. Dữ liệu cũ: dự án chưa có người dùng thật; phiếu tờ rời lỡ có so_trang>1 sẽ đổi giá khi lưu lại — chấp nhận, không backfill.
10. Tính tờ bằng số nguyên (hoặc ceil/floor có dung sai `1e-9`) để tránh lệch 1 tờ do phân số `con/k`.
11. Chưa push; commit lên `dev` sau khi xác minh.

## Giao diện (bắt buộc đúng như mô tả)

**Mục ① Sản phẩm & khổ chi tiết** — thay ô "Số bài in" chỉ đọc + popover "tính từ số trang" (bỏ `KhuonCalc` và đoạn chú thích dài "Mấy bài in khác nhau?…"):
- Ô **Số trang** gõ thẳng (số nguyên ≥1).
- Cạnh đó **Đóng thành**: dải nút hai lựa chọn `Tờ rời | Gấp tay`. Chọn Gấp tay hiện thêm **Trang mỗi tay** với chip `8 | 16 | 32` và ô gõ số khác (mặc định 16 khi chuyển sang). Tờ rời đặt `trang_moi_tay = 1`.
- Một dòng kết quả nhỏ dưới hai ô: tờ rời "= 100 tờ mỗi cuốn (in 1 mặt)" / "= 50 tờ mỗi cuốn (in 2 mặt)"; sách "= 5 tay, mỗi tay 32 trang". Không câu giải thích nào khác.

**Mục ③ Kỹ thuật in & Màu in, khung Mực in** — chữ đậm "10 kẽm" ở góc phải đầu khung thành ô sửa:
- Nhãn "Số kẽm" + ô số nhỏ (rộng ~64px, căn phải) hiển thị `so_kem_tay ?? gợi ý`. Gõ vào thì lưu `so_kem_tay`.
- Khi `so_kem_tay != null` và khác gợi ý: hiện nút nhỏ `↺ tự tính (N)` cùng kiểu `tg-revert` của ô Số con; bấm thì `so_kem_tay = null`. Không tô màu ô, không chữ "đang đè".
- Dòng chân khung (thay "1 + 1 = 2 kẽm mỗi tay"): sách "1 + 1 = 2 kẽm mỗi tay × 5 tay = 10"; tờ rời "1 kẽm mỗi tay, mọi trang dùng chung. Trang khác nhau thì sửa số kẽm."
- Đổi mực, quy cách in, số trang, trang mỗi tay → `so_kem_tay = null`.

**Cột phải "Số tờ máy tự tính"**: dòng phụ của "Tờ in cần (chưa hao)" ghi đúng phép tính — tờ rời "1.000 cuốn × 100 tờ ÷ 8 con", sách giữ "1.000 cuốn × 5 tay". Chân khối: "N kẽm" (sách giữ thêm "16 trang/mặt"). Dòng diễn giải công thức (~3916-3935) khớp công thức mới, có số mặt.

**Màn lệnh SX** (`LsxDetailView.tsx`): nhãn so_to_per_sp như quyết định 3; đoạn giải thích giấy (~726-731, 1466-1481) hiểu tờ rời nhiều tờ; dòng "Số trang / Trang mỗi tay" chỉ hiện "Trang mỗi tay" khi sách. Phiếu công nghệ PDF (`phieu_cong_nghe.py:436-464`) cùng luật.

## Task 1 — Backend (agent A)

Files chính: `models/phieu_tinh_gia.py`, `db_migrations.py`, `docs/DB_SCHEMA.md`, `schemas/phieu_tinh_gia.py`, `services/tinh_gia_service.py` (`_TP_SCALAR_FIELDS`), `services/thanh_phan_engine.py`, `services/lsx_service.py`, `services/bai_ghep_service.py`, `services/bai_ghep_2_service.py`, `services/san_pham_tai_ban_service.py`, `services/bien_cong_thuc.py` (mô tả chip so_trang, trang_moi_tay, so_kem), `services/lenh_sx/phieu_cong_nghe.py`.

Giao diện tạo ra (Task 2 dùng):
- `ThanhPhanIn.so_kem_tay: int | None = None` (ge=0), `ThanhPhanOut.so_kem_tay: int | None`.
- Meta thành phần của kết quả: `so_kem` (số dùng thật), `so_kem_goi_y` (mới), `so_to_per_sp` (nghĩa mới), giữ `kem_moi_tay`, `so_luot`.
- Engine: `so_mat_in(quy_cach_in) -> int`, `so_to_moi_sp(so_trang, trang_moi_tay, quy_cach_in) -> int`, `so_kem_goi_y(muc_a, muc_b, quy_cach_in, so_trang, trang_moi_tay) -> int`, hằng `KHOA_DIEN_LAI_KEM`. `cau_to_sang_cai` thêm tham số `quy_cach_in`, ba nơi gọi (engine ~1000, `lsx_service` ~2179, `bai_ghep_service` ~1203) truyền cùng commit.
- `so_luot = to_dau_vao × passes` giữ nguyên định nghĩa.
- `ap_quy_cach`: chỉ tính lại `kem_moi_tay`, `so_kem` (và xoá `so_kem_tay` trong qc) khi `set(doi) & KHOA_DIEN_LAI_KEM`.

Test (thêm vào `tests/test_thanh_phan_engine.py`, `tests/test_lsx_service.py`):
- 1.000 SL, 100 trang, tờ rời, mot_mat, con 8 → to_net 12.500, so_kem gợi ý = kem_moi_tay (1 với mực K).
- Cùng ca hai_mat và tu_tro → 50 tờ/cuốn, to_net 6.250.
- so_trang=1 với mọi quy_cach_in → to_net và so_kem như trước.
- so_kem_tay=13 → meta.so_kem=13, so_kem_goi_y=1, tiền bước có công thức `so_kem × giá` đổi theo.
- Lệnh: tạo từ PTG có so_kem_tay → quy_cach_json.so_kem = 13; ap_quy_cach đổi khổ giữ 13; đổi muc_a tính lại.
- Sửa kỳ vọng các test cũ theo luật mới (danh sách trong báo cáo rà soát: `test_lsx_service.py` 324-344, 921-988, 1553-1575; `test_thanh_phan_engine.py` 470-479, 823-861; `test_san_pham_tai_ban.py` 372-398; `test_bien_cong_thuc.py`; `test_dong_giay.py`; `test_bai_ghep_*`).
- Chạy nhắm file: các file trên + `test_schema_documented`, `test_phieu_tinh_gia.py`, `test_ke_hoach_vat_tu.py`, `test_san_xuat_buoc_ngoai_dong.py`, `test_the_quy_cach_muc_in.py`, `test_xep_lich_lenh_api.py`, `test_chuoi_dut_don_vi.py`.

## Task 2 — Frontend (agent B, song song Task 1)

Files: `frontend/src/api/client.ts` (ThanhPhanIn/Out, TinhGiaComponentMeta), `frontend/src/pages/PhieuTinhGiaDetailView.tsx`, `frontend/src/pages/LsxDetailView.tsx`, `frontend/src/pages/OGiaySong.test.tsx` (round-trip `so_kem_tay`, `so_trang`, `trang_moi_tay`).
- Thêm `so_kem_tay` vào EditableComponent, khởi tạo, fromComponent, toThanhPhanIn (luôn gửi), fromThanhPhanIn, previewSig.
- Gợi ý phía FE trước khi preview về: `soKemMoiTay × (laSach ? soBaiIn : 1)`; khi có `liveMeta.so_kem_goi_y` thì dùng số server.
- Luật điền lại viết một chỗ (bọc trong patchComp hoặc hàm `patchCoDienLaiKem`), không rải.
- UI đúng mục "Giao diện". Chữ tiếng Việt, không chữ đậm cho mã/tiêu đề, theo `docs/UI_DESIGN.md` và `.agents/rules/ui.md`.
- Xác minh: `npx tsc --noEmit`, `npx vitest run src/pages/OGiaySong.test.tsx`.

## Task 3 — Tài liệu PDF (agent, sau khi Task 1+2 đã bấm thử đạt)

- `docs/huong-dan-kinh-doanh/huong-dan-su-dung-kinh-doanh.tex`: 255-273, 306-339, 406-407 viết lại theo ô Số trang + Đóng thành, ô Số kẽm sửa tay, công thức tờ rời; chụp lại `kd-12-sp-1.png`, `kd-13-sp-2.png`, `kd-17-sach-in.png`, `kd-18-so-trang.png` bằng kịch bản `kich-ban/c02-form-san-pham.mjs` (sửa kịch bản theo UI mới).
- `docs/huong-dan-cau-hinh/cau-hinh-he-thong.tex` 1280-1293; `docs/huong-dan-ke-hoach-sx/huong-dan-ke-hoach-san-xuat.tex` 319, 341.
- Biên dịch XeLaTeX hai lần, chạy `kich-ban/kiem-lien-ket.py` nơi có, theo `.agents/rules/pdf-docs.md`.

## Điều phối viên tự làm

- Review diff từng task, chạy lại test nhắm file và tsc.
- Bật lại backend SQLite (migration chạy lúc khởi động), bấm thử thật: tạo sản phẩm ruột 100 trang, tờ rời, 1 mặt, K, 8 con → thấy 12.500 tờ, 1 kẽm; sửa kẽm 13 → tiền Ghi kẽm CTP đổi; đổi giấy → vẫn 13; đổi mực → về gợi ý; lưu, mở lại → giữ 13; tạo lệnh → "Kẽm cần ra" 13.
- Commit `dev` từng phần đúng file, không push.

## Rủi ro cần canh

- Float ở hệ số `con/k`: kiểm ca con=9, k=125, sl=1062 và sl=1728.
- `_ghi_de_thanh_phan` đặt cột vắng về default: FE phải luôn gửi `so_kem_tay`.
- Chuỗi bù hao tờ rời kết ở "con" giờ hệ số <1: chạy đủ `test_dong_giay.py`.
- Lệnh đã phát hành chỉ nhận số kẽm mới qua "Cập nhật phát hành" (giữ như hiện).
