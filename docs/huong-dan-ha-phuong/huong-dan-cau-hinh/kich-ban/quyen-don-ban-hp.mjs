// Ảnh 73-quyen-don-ban: ma trận quyền của vai Trợ lý kinh doanh, dòng Đơn hàng sản xuất (nhãn mới của Đơn hàng bán) mở chi tiết
// (chỉ còn Trả lại cọc, hai ô Thu cọc và ghi hóa đơn, Huỷ hóa đơn đã gỡ).
// Bản Hà Phương, chụp lại 05/12/2026 trên khung chụp Hà Phương.
//   node ../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quyen-don-ban-hp.mjs ../hinh (đường dẫn runner: ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs)
// Mở hộp Thêm vai trò rồi bỏ đi, không lưu gì. CHUP_BASE, CHUP_USER, CHUP_MK đổi địa chỉ và tài khoản.

export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await mo("phong-ban");
  await page.getByText(/^Vai trò & Quyền/).first().click();
  await page.getByText("Vai trò", { exact: true }).last().click();
  const hop = page.getByRole("dialog");
  await hop.waitFor();
  await hop.getByPlaceholder(/Trưởng phòng/).fill("Trợ lý kinh doanh");
  await hop.getByText("Kinh doanh", { exact: true }).first().click();
  const hang = hop.locator("div, tr, li").filter({ has: page.getByText("Đơn hàng sản xuất", { exact: true }) })
    .filter({ has: page.locator('input[type="checkbox"]') }).last();
  await hang.locator('input[type="checkbox"]').first().check();
  await hang.getByRole("button", { name: /chi tiết/ }).click();
  await page.waitForTimeout(800);

  const chip = hang.getByRole("button", { name: /chi tiết/ });
  await hang.evaluate((e) => e.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(500);
  const tra = page.getByText(/Trả lại cọc/).first();
  await khoanh([{ loc: chip, so: 1 }, { loc: tra, so: 2, pad: 14 }]);
  const ob2 = await hang.boundingBox();
  const d = await hop.boundingBox();
  const y0 = Math.max(0, ob2.y - 14);
  const tb = await tra.boundingBox();
  const y1 = Math.min(950, Math.max(ob2.y + ob2.height, tb.y + tb.height) + 150);
  await chup("73-quyen-don-ban", { x: d.x, y: y0, width: d.width, height: y1 - y0 });
};
