// Tài liệu Kinh doanh In Hà Phương: ảnh form sản phẩm có sơ đồ bình khổ (kd-13, kd-15, kd-17).
// Chạy: node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c02d-so-do-binh-hp.mjs ../hinh
// (CHUP_BASE, CHUP_USER, CHUP_MK). Dữ liệu mẫu: phiếu PTG-2026-0002 (sản phẩm "Ruột catalogue") và PHIEU_HOP
// (sản phẩm "Hộp bánh trung thu 4 cái"). Chỉ MỞ và XEM, không bấm Xong: đóng thẻ có thay đổi là phiếu tự lưu.
const PHIEU = process.env.PHIEU || "PTG-2026-0002";
const SP = process.env.SP || "Ruột catalogue";
const PHIEU_HOP = process.env.PHIEU_HOP || "";
const SP_HOP = process.env.SP_HOP || "Hộp bánh trung thu 4 cái";

export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  page.setDefaultTimeout(20000);
  const gop = async (...locs) => {
    const bs = [];
    for (const l of locs) bs.push(await l.first().boundingBox());
    const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    const r = Math.max(...bs.map((b) => b.x + b.width)), d = Math.max(...bs.map((b) => b.y + b.height));
    const box = { x, y, width: r - x, height: d - y };
    return { first: () => ({ boundingBox: async () => box }) };
  };
  const moThe = async (phieu, sp) => {
    await mo("tinh-gia");
    await page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip,[role=tooltip]{display:none!important}" });
    await page.getByPlaceholder(/Tìm mã phiếu/).fill(phieu);
    await page.waitForTimeout(1500);
    await page.getByText(phieu, { exact: true }).first().click();
    await page.getByText(sp, { exact: true }).first().waitFor();
    await page.waitForTimeout(1500);
    await page.getByText(sp, { exact: true }).first().click();
    await page.getByRole("button", { name: "Xong", exact: true }).waitFor();
    await page.waitForTimeout(3000);
  };
  const sec = (ten) => page.locator("section").filter({ has: page.locator(".rc-sec__title", { hasText: ten }) }).last();
  const cuon = async (loc) => {
    await loc.first().evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
  };
  const lb = (nhan) => page.locator("label.tg-field, div.tg-field").filter({ has: page.getByText(nhan, { exact: true }) }).first();

  if (PHIEU_HOP) {
    await moThe(PHIEU_HOP, SP_HOP);
    await page.setViewportSize({ width: 1440, height: 1100 });
    await cuon(page.getByText("Phí khuôn & phim", { exact: false }));
    await khoanh([
      { loc: page.locator("label").filter({ hasText: "Có sẵn" }).first() },
      { loc: page.locator("label").filter({ hasText: "Làm mới" }).first() },
      { loc: page.getByText("Tổng phí chở hàng").first().locator("xpath=..") },
      { loc: page.getByText("+ Thêm khoản chi").first() },
      { loc: page.getByRole("button", { name: "Xong", exact: true }) },
    ]);
    await chup("kd-15-sp-3");
    return;
  }

  // ---- kd-13: khối 3 và 4 ----
  await moThe(PHIEU, SP);
  const in3 = sec("Kỹ thuật in");
  await cuon(in3.getByText("Máy in", { exact: true }));
  const muc = page.getByText("Mực in", { exact: true }).first().locator("xpath=../..");
  await khoanh([
    { loc: lb("Máy in") },
    { loc: lb("Quy cách in") },
    { loc: muc },
    { loc: await gop(page.getByText("01", { exact: true }), page.getByText("02", { exact: true }), page.getByText("Thêm công đoạn").first()) },
    { loc: page.getByText(/Thêm vật tư/).or(page.getByPlaceholder(/Thêm vật tư/)).first() },
  ]);
  await chup("kd-13-sp-2");

  // ---- kd-17: khối 3 ca sách ----
  await cuon(in3.getByText("Máy in", { exact: true }));
  await khoanh([
    { loc: page.getByText("sách in 2 mặt").first() },
    { loc: lb("Trang mỗi mặt") },
    { loc: await gop(page.getByText("Mặt A", { exact: true }).first().locator("xpath=.."), page.getByText("Mặt B", { exact: true }).first().locator("xpath=..")) },
    { loc: await gop(page.getByText("Số kẽm", { exact: true }).first(), muc.locator("input").first()) },
    { loc: page.getByText(/kẽm mỗi tay/).first() },
  ]);
  await chup("kd-17-sach-in");
};
