// Cuốn Cấu hình: 53-cong-doan-don-vi (đơn vị đầu ra "Bát") và 52, 46, 48 (tab công thức, chip "Số bát/tờ in").
// Chỉ mở và xem, không lưu. CD = mã công đoạn (mặc định BE).
//   CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/don-vi-bat-hp.mjs hinh
export default async ({ page, chup, khoanh }) => {
  const base = process.env.CHUP_BASE || "http://localhost:5173";
  const ma = process.env.CD || "BE";
  const dr = page.locator(".rc-drawer");
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto(`${base}/?man=cong-doan`);
  await page.locator("tbody tr td").first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(800);
  await page.locator("td").filter({ hasText: new RegExp(`^${ma}$`) }).first().click();
  await dr.waitFor();
  await page.waitForTimeout(1500);
  const b = await dr.boundingBox();
  await page.getByText("Đơn vị đầu vào", { exact: false }).first().evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    const body = document.querySelector(".rc-drawer__body");
    if (body) body.scrollTop -= 60;
  });
  await page.waitForTimeout(600);
  await khoanh([{ nhan: "Đơn vị đầu vào", so: 1 }, { nhan: "Đơn vị đầu ra", so: 2 }, { nhan: "Bù hao", so: 3 }]);
  const h = await dr.getByText("Đơn vị", { exact: true }).first().boundingBox();
  await chup("53-cong-doan-don-vi", { x: b.x, y: h.y - 24, width: b.width, height: 890 - h.y });
  await khoanh([]);

  await dr.getByText("Công thức tính giá", { exact: true }).first().click();
  await page.waitForTimeout(1500);
  const moc = () => khoanh([
    { loc: page.locator(".rc-formula__op-label").first().locator("xpath=../.."), so: 1, pad: 2 },
    { loc: page.locator(".rc-formula__all-vars").first(), so: 2, pad: 2 },
  ]);
  await moc();
  await chup("52-cong-doan-cong-thuc", { x: b.x, y: 0, width: b.width, height: 640 });
  await khoanh([]);

  // 46 (Giấy) và 48 (Vật tư khác): cũng có chip "Số bát/tờ in".
  for (const [man, ten, tab, anh] of [
    ["giay", "Bìa xanh dương 160", "Công thức tính giá", "46-giay-cong-thuc"],
    ["vat-tu-in-an", "Keo vào gáy", "Công thức định mức", "48-vat-tu-dinh-muc"],
  ]) {
    await page.goto(`${base}/?man=${man}`);
    await page.locator("tbody tr td").first().waitFor({ timeout: 30000 });
    const tim = page.getByPlaceholder(/Tìm/).first();
    await tim.pressSequentially(ten, { delay: 60 });
    await page.waitForTimeout(1500);
    await page.locator("tbody td").filter({ hasText: ten }).first().click();
    await dr.waitFor();
    await dr.getByText(tab, { exact: true }).first().click();
    await page.waitForTimeout(1500);
    await moc();
    const d = await dr.boundingBox();
    await chup(anh, { x: d.x, y: 0, width: d.width, height: 640 });
    await khoanh([]);
  }
};
