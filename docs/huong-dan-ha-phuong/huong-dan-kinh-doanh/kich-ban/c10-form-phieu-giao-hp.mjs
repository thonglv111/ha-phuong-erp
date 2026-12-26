// Ảnh form lập phiếu giao (bản Hà Phương): kd-84 (lấy từ đơn bán), kd-85 (form gộp hai đơn, có thiếu tồn).
// Cần hai đơn thương mại đã chốt của cùng khách còn hàng chưa giao, một mặt hàng kho không đủ.
// Đăng nhập Admin. Chỉ mở form và chọn, KHÔNG lưu phiếu.
export default async ({ page, chup, khoanh, xoaKhoanh: xoa, mo }) => {
  page.setDefaultTimeout(20000);
  const doi = (ms = 2000) => page.waitForTimeout(ms);
  const don = (process.env.DON || "TM005,TM006").split(",");
  await page.setViewportSize({ width: 1440, height: 900 });
  await mo("phieu-giao-hang");
  await page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip{display:none!important}" });
  await doi();
  await page.getByRole("button", { name: "Phiếu mới" }).click();
  await doi();
  await page.getByRole("button", { name: "Lấy từ đơn bán" }).click();
  await doi();
  for (const d of don) await page.getByLabel(`Chọn đơn ${d}`).click();
  const lay = page.getByRole("button", { name: `Lấy ${don.length} đơn bán` });
  await khoanh([{ loc: page.getByLabel(`Chọn đơn ${don[0]}`) }, { loc: lay }]);
  const tieu = page.getByText("Một phiếu chỉ giao cho một khách");
  const db = await page.getByText("Lấy từ đơn bán").last().boundingBox();
  const nb = await lay.boundingBox();
  await chup("kd-84-pgh-lay-don", { x: db.x - 22, y: db.y - 26, width: nb.x + nb.width + 24 - (db.x - 22), height: nb.y + nb.height + 24 - (db.y - 26) });
  await lay.click();
  await doi(2500);
  await page.setViewportSize({ width: 1440, height: 1180 });
  await doi();
  const o = (nhan) => page.locator(".pgh-nhap-ds label, .pgh-nhap-ds > div").filter({ hasText: nhan }).locator("input, textarea").first();
  await o("Người nhận").fill("Chị Ngọc");
  await o("Điện thoại").fill("0908 123 456");
  await o("Địa chỉ giao").fill("Lô 12, KCN Tân Bình, phường Tây Thạnh, TP. Hồ Chí Minh");
  await page.locator(".ccg__the", { hasText: "Không cần giao" }).click();
  await doi();
  await khoanh([
    { loc: page.getByRole("button", { name: "Lấy từ đơn bán" }) },
    { loc: page.getByRole("button", { name: /^Giao .* còn .* giao sau$/ }) },
    { loc: page.locator(".ccg__loai") },
    { loc: page.getByRole("button", { name: "Xác nhận" }) },
  ]);
  await page.evaluate(() => document.querySelectorAll(".pgh-ngan *").forEach((e) => { e.scrollTop = 0; }));
  await page.mouse.move(2, 2);
  await page.waitForTimeout(500);
  await xoa();
  await khoanh([
    { loc: page.getByRole("button", { name: "Lấy từ đơn bán" }) },
    { loc: page.getByRole("button", { name: /^Giao .* còn .* giao sau$/ }) },
    { loc: page.locator(".ccg__loai") },
    { loc: page.getByRole("button", { name: "Xác nhận" }) },
  ]);
  const hb = await page.locator(".pgh-ngan").first().boundingBox();
  await chup("kd-85-pgh-form", { x: hb.x, y: 0, width: hb.width, height: 1180 });
};
