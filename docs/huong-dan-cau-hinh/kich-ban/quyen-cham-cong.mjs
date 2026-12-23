// Ảnh 3d-quyen-cham-cong: ma trận quyền, dòng Chấm công mở chi tiết (11 ô, có Xem ảnh chấm công).
// Chụp lại 23/12/2026. Chạy trong thư mục này, dùng khung chụp của cuốn Kế hoạch SX:
//   node ../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quyen-cham-cong.mjs ../hinh
// Mở hộp Thêm vai trò rồi bỏ đi, không lưu gì. Bản chạy phải bật KHUON_MAT.

export default async ({ page, chup, khoanh, mo }) => {
  page.setDefaultTimeout(8000);
  await page.setViewportSize({ width: 1440, height: 950 });
  await mo("phong-ban");
  await page.getByText(/^Vai trò & Quyền/).first().click();
  await page.getByText("Vai trò", { exact: true }).last().click();
  const hop = page.getByRole("dialog");
  await hop.waitFor();
  await hop.getByPlaceholder(/Trưởng phòng/).fill("Trưởng phòng nhân sự");
  const hang = hop.locator("div, tr, li").filter({ has: page.getByText("Chấm công", { exact: true }) })
    .filter({ has: page.locator('input[type="checkbox"]') }).last();
  await hang.getByRole("button", { name: /chi tiết/ }).click();
  await page.waitForTimeout(800);
  // Phạm vi Tất cả: Điểm chấm công, Khai ca, Lịch & Ngày lễ, Chốt kỳ công đòi phạm vi này.
  const pv = hang.locator("xpath=ancestor-or-self::*[.//*[contains(@class,'rdx-perm__scope')]][1]//*[contains(@class,'rdx-perm__scope')]").first();
  if ((await pv.evaluate((e) => e.tagName)) === "SELECT") await pv.selectOption({ label: "Tất cả" });
  else {
    await pv.click();
    await page.getByText("Tất cả", { exact: true }).last().click();
  }
  await page.waitForTimeout(400);
  // Bật hết các ô chi tiết.
  const dau = page.getByText("Bảng công tháng", { exact: true }).last();
  const khoi = dau.locator("xpath=ancestor::*[.//*[text()='Chốt kỳ công / Mở lại kỳ']][1]");
  for (const o of await khoi.locator('input[type="checkbox"], [role="switch"]').all()) {
    const bat = (await o.getAttribute("aria-checked")) === "true" || (await o.isChecked().catch(() => false));
    if (!bat) await o.click({ force: true });
  }
  await khoi.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const chip = hang.getByRole("button", { name: /chi tiết/ });
  await khoanh([{ loc: chip, so: 1 }, { loc: khoi, so: 2, pad: 6 }]);
  const a = await chip.boundingBox();
  const k = await khoi.boundingBox();
  const d = await khoi.evaluate((el) => {
    let p = el;
    while (p.parentElement && p.parentElement.getAttribute("role") !== "dialog" && p.getBoundingClientRect().width < 640) p = p.parentElement;
    const r = p.getBoundingClientRect();
    return { x: r.x, width: r.width };
  });
  const y0 = Math.min((await hang.getByText("Chấm công", { exact: true }).first().boundingBox()).y, a.y) - 14;
  await chup("3d-quyen-cham-cong", { x: Math.min(d.x, k.x - 22), y: y0, width: Math.max(d.width, k.width + 34), height: k.y + k.height + 16 - y0 });
};
