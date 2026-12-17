// Cuốn Sản xuất tại xưởng: ảnh 10-quet-ma-dien-thoai (màn mở ra từ mã QR trên phiếu, cỡ điện thoại).
// Chỉ đọc, chạy trên bản dữ liệu chép riêng. CHUP_LENH = id lệnh đang phát hành, CHUP_BUOC = công đoạn đang làm.
//   CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/x03-quet-ma.mjs hinh
// Ảnh 09-phieu-giay là trang 1 của phiếu in thật (nút In phiếu công nghệ), đổi sang PNG bằng pdftoppm rồi đánh số;
// in ảnh thì đặt FRONTEND_BASE_URL bằng một tên miền chung để mã QR không chứa địa chỉ máy chụp.
const LENH = process.env.CHUP_LENH || "6";
const BUOC = process.env.CHUP_BUOC || "Cán màng";
export default async ({ page, chup }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const goc = new URL(page.url()).origin;
  await page.goto(`${goc}/#lsx=${LENH}&pv=1`);
  await page.getByText(BUOC, { exact: true }).first().click({ timeout: 30000 });
  await page.locator(".sxx-gn__nhap .sxx-cot").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1200);
  await chup("10-quet-ma-dien-thoai");
};
