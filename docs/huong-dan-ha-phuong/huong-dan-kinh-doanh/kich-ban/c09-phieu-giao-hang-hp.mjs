// Ảnh chương Phiếu giao hàng (bản Hà Phương): kd-80 (danh sách), kd-81 (ngăn phiếu), kd-82 (in), kd-83 (Cước chờ chi).
// Dữ liệu thử: một phiếu kho đã xuất (khách tự lấy), một phiếu thuê vận chuyển chờ kho gộp hai đơn,
// một phiếu giao nội bộ chờ kho; cả ba của cùng một khách thương mại. Đăng nhập Admin.
export default async ({ page, chup, khoanh, xoaKhoanh, mo }) => {
  page.setDefaultTimeout(20000);
  const doi = (ms = 2000) => page.waitForTimeout(ms);
  const an = () => page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip{display:none!important}" });
  const day = async (loc) => { const b = await loc.boundingBox(); return b.y + b.height; };
  const m = page.locator("main").first();
  const cat = async (ten, den) => {
    const b = await m.boundingBox();
    await chup(ten, { x: b.x, y: b.y, width: page.viewportSize().width - b.x, height: den - b.y });
  };
  await page.setViewportSize({ width: 1440, height: 900 });

  await mo("phieu-giao-hang"); await an(); await doi();
  await khoanh([
    { loc: page.getByRole("button", { name: "Phiếu mới" }) },
    { loc: m.locator("thead th", { hasText: "Cách giao" }) },
  ]);
  await cat("kd-80-pgh-ds", (await day(m.locator("tbody tr").last())) + 90);

  await m.locator("tbody tr", { hasText: "PGH0003" }).locator("td").nth(1).click();
  await doi(3000);
  const ngan = page.locator(".pgh-ngan").first();
  await khoanh([
    { loc: page.getByRole("button", { name: "In phiếu" }) },
    { loc: page.getByRole("button", { name: "Khách trả hàng" }) },
    { loc: ngan.getByRole("button", { name: "Lập hóa đơn" }) },
    { loc: page.getByRole("tab", { name: /Sổ kho/ }), so: 4 },
  ]);
  const nb = await ngan.boundingBox();
  await chup("kd-81-pgh-ngan", { x: nb.x, y: nb.y, width: nb.width, height: Math.min(nb.height, 620) });

  await page.getByRole("button", { name: "In phiếu" }).click();
  await doi(3000);
  const hop = page.getByText("Xem trước bản in").locator("xpath=ancestor::*[.//button[contains(.,'In / Lưu PDF')]][1]");
  const hb = await hop.boundingBox();
  await chup("kd-82-pgh-in", { x: hb.x, y: hb.y, width: hb.width, height: hb.height });

  await page.goto(process.env.CHUP_BASE); await an(); await doi(2500);
  await page.getByText("Phiếu chi", { exact: true }).first().click(); await doi(3000);
  const cuoc = m.getByText("Cước chờ chi").first();
  await cuoc.click().catch(() => {});
  await doi();
  await khoanh([{ loc: cuoc }]);
  await cat("kd-83-cuoc-cho-chi", 560);
};
