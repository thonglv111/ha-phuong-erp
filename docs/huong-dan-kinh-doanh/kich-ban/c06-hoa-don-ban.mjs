// Chương Hoá đơn, tiền về và hoa hồng: ảnh kd-52-hoa-don (Kế toán > Hóa đơn bán, lọc theo một đơn).
// Chụp lại 04/12/2026 khi hóa đơn ra khỏi ngăn đơn và có module Hóa đơn bán riêng.
// Chạy: node ../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c06-hoa-don-ban.mjs ../hinh
// Chỉ MỞ và XEM. Biến DON_ID là id đơn đã có chứng từ bán (mặc định 2); CHUP_BASE, CHUP_USER, CHUP_MK
// đổi địa chỉ và tài khoản của khung chụp. Cần còn ít nhất một khách trong hàng chờ để nút Đã giao chưa ghi chứng từ có chấm.
const DON_ID = process.env.DON_ID || "2";

export default async ({ page, chup, khoanh }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  const base = process.env.CHUP_BASE || "http://localhost:5173";
  await page.goto(`${base}/?man=ke-toan-hoa-don-ban&don=${DON_ID}`);
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" }).catch(() => {});
  await page.locator("tbody tr td").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);

  const bang = page.locator(".lds-sheet").first();
  // Nút có nhãn đọc màn hình "Lượt khách đã nhận mà chưa ghi chứng từ bán", chữ hiện là "Đã giao chưa ghi chứng từ".
  const nut = page.getByRole("button", { name: /Lượt khách đã nhận mà chưa ghi|Đã giao chưa ghi chứng từ/ });
  await khoanh([{ loc: bang, so: 1 }, { loc: nut, so: 2 }]);
  const main = await page.locator("main.kt-trang").boundingBox();
  const b = await bang.boundingBox();
  await chup("kd-52-hoa-don", {
    x: main.x, y: 0, width: 1440 - main.x, height: Math.min(b.y + b.height + 40, 950),
  });
};
