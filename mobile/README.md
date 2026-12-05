# Sao Việt Nhật: sổ tay vận hành app Android và iPhone

App là một vỏ Capacitor nạp thẳng trang chủ ERP (hiện mặc định là STAGING, `https://stgsvn.superbai.io/`) và thêm hai plugin native: mã điện thoại (`ThietBi`) và vị trí có cờ GPS giả (`ViTriThat`). Không đóng gói giao diện web trong app, nên sửa web xong deploy là app có giao diện mới; chỉ khi đổi phần native (thư mục này) mới phải build lại app. Thiết kế đầy đủ: `docs/superpowers/specs/2026-12-05-app-cham-cong-design.md`.

Cấu trúc: `capacitor.config.ts` (địa chỉ ERP, `SVN_URL`), `www/offline.html` (trang báo mất mạng có nút Thử lại), `android/` và `ios/` (dự án native, có sẵn hai plugin), `src/plugins.d.ts` (kiểu TypeScript cho gói web). Plugin Android ở `android/app/src/main/java/vn/saovietnhat/erp/`, plugin iPhone ở `ios/App/App/`.

**Hiện app chỉ trỏ staging** (`https://stgsvn.superbai.io`), production chưa mở phần app. Khi chủ dự án mở cho production thì build lại với `svn_url=https://svn.superbai.io` (hoặc `SVN_URL=https://svn.superbai.io npx cap sync` khi chạy tay); app đã cài là bản cũ trỏ staging nên người dùng phải cài lại bản mới.

Máy dev Windows không build được app (không có JDK 21, Android SDK, Mac). Việc build chạy trên GitHub Actions bằng workflow `.github/workflows/app-build.yml`.

## Phát một bản mới (làm mỗi lần)

1. Quyết định số phiên bản `x.y.z` (ví dụ `1.0.1`) và số build nguyên dương. Số build PHẢI lớn hơn bản trước, nếu không Android không cho cập nhật đè và Apple từ chối bản tải lên. Nên dùng cùng một số cho cả hai nền tảng.
2. Trên GitHub: Actions, chọn "Build app Sao Việt Nhật", Run workflow, điền `version_name`, `version_code`, và `svn_url` (mặc định là staging; không có dấu `/` ở cuối).
3. Android: xong thì tải APK ở mục Artifacts của lần chạy (tên `sao-viet-nhat-<phiên bản>.apk`, giữ 30 ngày). Vào ERP, tab Máy chấm công, nút "Cài đặt app", khối "Bản Android", nhập phiên bản rồi bấm "Tải bản mới lên". Người dùng tải ở trang `#tai-app`.
4. iPhone: job tự ký và đẩy lên TestFlight. Vài phút đến vài chục phút sau Apple xử lý xong, bản hiện trong App Store Connect, mục TestFlight. Người dùng đã vào nhóm thì app tự báo có bản mới.
5. Chỉ muốn nâng "phiên bản app tối thiểu" để ép người dùng cập nhật thì làm sau khi cả hai bản đã phát, ở hộp Cài đặt app. Nâng trước khi phát bản mới sẽ chặn cả những người chưa kịp cài.

Nếu phiên bản app thay đổi ở file nào khác với những gì workflow truyền vào thì lấy workflow làm chuẩn: workflow truyền `-PversionName`/`-PversionCode` cho Gradle và `MARKETING_VERSION`/`CURRENT_PROJECT_VERSION` cho Xcode. Giá trị mặc định trong repo (`1.0.0`, build `1`) chỉ dùng khi mở bằng tay trong Android Studio hoặc Xcode.

## Android

### Tạo keystore (một lần duy nhất)

Chạy ở máy nào có JDK, ghi ra NGOÀI repo (ví dụ `D:\bi-mat\sao-viet-nhat.keystore`):

```powershell
keytool -genkeypair -v -keystore sao-viet-nhat.keystore -alias svn -keyalg RSA -keysize 2048 -validity 10000
```

Nhập một mật khẩu mạnh cho keystore và cho khoá (có thể dùng chung). Ghi lại bốn thứ: tệp, mật khẩu keystore, bí danh (`svn`), mật khẩu khoá. Sao lưu ít nhất hai nơi tách biệt (ví dụ ổ đĩa ngoài và kho mật khẩu của công ty).

Đưa vào GitHub, Settings, Secrets and variables, Actions, bốn secret:

- `ANDROID_KEYSTORE_B64`: nội dung tệp keystore mã hoá base64. Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("sao-viet-nhat.keystore")) | Set-Clipboard`, rồi dán.
- `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

Không commit keystore. `.gitignore` đã chặn `*.jks`, `*.keystore`, nhưng đừng để sát repo cho chắc.

### Mất keystore thì sao

Không ký lại được. Android chỉ cho cập nhật đè khi cùng khoá ký, nên mọi người dùng phải GỠ app cũ rồi cài bản mới ký bằng khoá mới. Mã điện thoại Android phụ thuộc khoá ký (ANDROID_ID tính theo khoá ký, người dùng, máy), nên sau đó mọi điện thoại đổi mã và phải được duyệt lại. Vì vậy sao lưu keystore là việc bắt buộc, không phải khuyến nghị.

### Cài APK cho người dùng

APK không qua Google Play nên người dùng phải bật "Cho phép cài ứng dụng không rõ nguồn" cho trình duyệt họ dùng để tải. Trang `#tai-app` hướng dẫn 3 bước. Cập nhật bản mới cũng là tải APK mới và cài đè (cùng khoá ký nên giữ nguyên dữ liệu).

## iPhone

### Tài khoản và ứng dụng

1. Đăng ký Apple Developer Program (99 USD/năm, tài khoản tổ chức cần mã D-U-N-S). Hết hạn thì không đẩy được bản mới và các bản TestFlight đang có ngừng chạy.
2. Trên App Store Connect, My Apps, tạo app mới: Bundle ID `vn.saovietnhat.erp` (đăng ký Bundle ID này ở Certificates, Identifiers & Profiles trước), tên "Sao Việt Nhật", ngôn ngữ chính Tiếng Việt.
3. Ở Certificates, Identifiers & Profiles:
   - Tạo chứng chỉ phân phối "Apple Distribution", xuất ra tệp `.p12` kèm mật khẩu (Keychain Access trên một máy Mac, hoặc tạo CSR bằng `openssl` rồi ghép p12).
   - Tạo hồ sơ cấp phép (Profile) loại "App Store Connect" cho Bundle ID trên, dùng đúng chứng chỉ vừa tạo, tải về tệp `.mobileprovision`.
4. Ở App Store Connect, Users and Access, Integrations, App Store Connect API: tạo khoá với quyền App Manager, tải tệp `.p8` (chỉ tải được một lần), ghi Key ID và Issuer ID.

### Secret cho GitHub Actions

`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_B64` (base64 của tệp `.p8`), `IOS_DIST_CERT_P12_B64` (base64 của `.p12`), `IOS_DIST_CERT_PASSWORD`, `IOS_PROFILE_B64` (base64 của `.mobileprovision`). Thiếu bất kỳ cái nào thì job iPhone tự bỏ qua kèm thông báo, job Android không bị ảnh hưởng.

Chứng chỉ phân phối và hồ sơ cấp phép có hạn (thường một năm); hết hạn thì tạo lại và cập nhật hai secret tương ứng.

### TestFlight cho người ngoài và link công khai

Nhân viên không nằm trong tài khoản Apple của công ty nên dùng nhóm thử nghiệm bên ngoài (External Testing):

1. Ở App Store Connect, app, TestFlight, thêm nhóm bên ngoài (External Group).
2. Chọn bản build (lần đầu cần điền thông tin thử nghiệm và gửi Beta App Review, Apple duyệt thường trong 1 đến 2 ngày; các bản sau thường được duyệt nhanh hơn).
3. Bật Public Link cho nhóm, đặt giới hạn số người (tối đa 10.000), copy link.
4. Dán link vào ô "Link iPhone" trong hộp Cài đặt app của ERP. Trang `#tai-app` sẽ hiện nút mở link cho người dùng iPhone.

Người dùng cài app TestFlight của Apple, mở link mời, bấm Cài đặt.

Nếu Apple loại bản vì "chỉ là trang web": app đã có phần native thật (mã máy, định vị có cờ giả, trang báo mất mạng đóng gói). Vẫn bị loại thì hai đường dự phòng: phát Ad Hoc (tối đa 100 máy mỗi năm, phải đăng ký UDID từng máy) hoặc đăng ký Apple Developer Enterprise Program.

### Bản TestFlight hết hạn sau 90 ngày

Mỗi bản build chỉ chạy được 90 ngày kể từ lúc tải lên. Phải build bản mới (tăng số build) và đẩy lên TestFlight TRƯỚC khi bản cũ hết hạn, nếu không app ngừng mở được trên iPhone. Đặt nhắc lịch ở mốc 75 ngày sau mỗi lần phát.

## Mã điện thoại và vị trí (cho người viết gói web)

Trang web gọi plugin bằng `registerPlugin` của `@capacitor/core`, kiểu ở `src/plugins.d.ts`:

- `ThietBi.layThongTin()` trả `{ maThietBi, heDieuHanh, phienBan }`. `maThietBi` là SHA-256 hex 64 ký tự. Android: `ANDROID_ID`. iPhone: UUID sinh lần đầu cất Keychain (còn khi gỡ cài lại app, mất khi xoá sạch máy).
- `ViTriThat.layViTri({ doChinhXacCao, hetGioMs })` trả `{ latitude, longitude, accuracy, gpsGia }`, tự xin quyền khi dùng. Lỗi có `code` là `TU_CHOI_QUYEN` hoặc `HET_GIO`.
- Mở trên trình duyệt thường thì `Capacitor.isNativePlatform()` là false, đừng gọi hai plugin.

## Thử tại chỗ

Trong thư mục `mobile/`:

```powershell
npm install
npm run typecheck
$env:SVN_URL = "https://svn.superbai.io"; npx cap sync
```

`cap sync` tạo lại cấu hình trỏ đúng `SVN_URL` (thư mục `android/app/src/main/assets` và `ios/App/App/capacitor.config.json` là tệp sinh ra, đã nằm trong `.gitignore`). Chạy thử trên máy: Android Studio mở `mobile/android` (JDK 21), Xcode mở `mobile/ios/App/App.xcodeproj`.

Đổi logo: thay `assets/icon-only.png` và `assets/logo.png` (1024 điểm ảnh vuông càng tốt) rồi chạy `npx capacitor-assets generate --iconBackgroundColor "#ffffff" --splashBackgroundColor "#ffffff"`.

## Việc phải làm trên máy thật (chưa kiểm được ở máy dev)

Build thật trên GitHub Actions lần đầu có thể lộ lỗi biên dịch Kotlin/Swift hoặc cấu hình ký, vì mã native ở đây mới được soát bằng mắt. Lần chạy đầu: chạy Android trước, đọc log nếu đỏ; sau đó mới lo iPhone. Các phép thử trên điện thoại thật nằm ở mục "Kế hoạch thử" của spec.
