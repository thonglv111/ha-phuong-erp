// Tài liệu Kinh doanh In Hà Phương: hai ảnh khối 1 form sản phẩm (kd-12, kd-18) trên dữ liệu HP.
// Chụp lại 07/11/2026 sau khi gỡ hai ô Bleed (tràn lề) và Khe cắt giữa con.
// Chạy với runner của SVN (đổi BASE sang frontend HP, ví dụ CHUP_BASE=http://localhost:5273):
//   node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c02-form-san-pham-hp.mjs ../hinh
// Chỉ MỞ và XEM, không bấm Xong / Dùng: đóng thẻ có thay đổi là phiếu tự lưu.
const PHIEU = process.env.PHIEU || "PTG-2026-0002";
const SP = process.env.SP || "Ruột catalogue";

export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  const gop = async (...locs) => {
    const bs = [];
    for (const l of locs) bs.push(await l.first().boundingBox());
    const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    const r = Math.max(...bs.map((b) => b.x + b.width)), d = Math.max(...bs.map((b) => b.y + b.height));
    const box = { x, y, width: r - x, height: d - y };
    return { first: () => ({ boundingBox: async () => box }) };
  };

  await mo("tinh-gia");
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" }).catch(() => {});
  await page.getByText(PHIEU, { exact: true }).first().click();
  await page.getByText(SP, { exact: true }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.getByText(SP, { exact: true }).first().click();
  await page.getByRole("button", { name: "Xong", exact: true }).waitFor({ timeout: 20000 });
  await page.waitForTimeout(3000);

  // ---- kd-12: khối 1 + giấy + số tờ ----
  const giay = page.locator("section").filter({ has: page.locator(".rc-sec__title", { hasText: "Giấy nguyên" }) }).last();
  const soTo = page.locator(".tg-sheetbox").filter({ visible: true }).first();
  await khoanh([
    { nhan: "Tên sản phẩm" },
    { nhan: "Số lượng" },
    { nhan: "Dài chi tiết phẳng" },
    { nhan: "Rộng chi tiết phẳng" },
    { loc: await gop(page.getByText("Số bài in", { exact: true }), page.getByText("tính từ số trang")) },
    { loc: await gop(giay.getByText("Giấy", { exact: true }), giay.locator("select, button, input").first(), giay.getByText(/đ \/ kg/)) },
    { loc: soTo },
  ]);
  await chup("kd-12-sp-1");

  // ---- kd-18: hộp tính từ số trang (chỉ xem, không bấm Dùng) ----
  await page.getByText("tính từ số trang").first().click();
  await page.waitForTimeout(600);
  const hop = page.locator("div").filter({ has: page.getByText("Trang mỗi tay", { exact: true }) })
    .filter({ has: page.getByRole("button", { name: /^Dùng/ }) }).last();
  const oTrang = hop.locator("input").nth(0);
  await oTrang.fill("24");
  await hop.getByRole("button", { name: /^8 trang$/ }).click();
  await page.waitForTimeout(500);
  await khoanh([
    { loc: page.getByText("tính từ số trang").first() },
    { loc: await gop(hop.getByText("Số trang", { exact: true }), oTrang) },
    { loc: await gop(hop.getByText("Trang mỗi tay", { exact: true }), hop.locator("input").nth(1)) },
    { loc: await gop(hop.getByRole("button", { name: /^8 trang$/ }), hop.getByRole("button", { name: /^32 trang$/ }), hop.getByRole("button", { name: /^16 trang$/ })) },
    { loc: await gop(hop.getByText(/bài in/).first(), hop.getByText(/tay/).last()) },
    { loc: hop.getByRole("button", { name: /^Dùng/ }) },
  ]);
  await chup("kd-18-so-trang");
  await page.getByRole("button", { name: "Đóng", exact: true }).click().catch(() => {});
};
