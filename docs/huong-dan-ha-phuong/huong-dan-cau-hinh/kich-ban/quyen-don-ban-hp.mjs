// Ảnh 73-quyen-don-ban: ma trận quyền của vai Trợ lý kinh doanh, dòng Đơn hàng sản xuất (nhãn mới của Đơn hàng bán) mở chi tiết
// (ba ô Xuất hàng; Sửa, hủy đơn đã chốt; Trả lại cọc).
// Bản Hà Phương, chụp lại 24/12/2026. Chạy trong thư mục này, dùng khung chụp của cuốn Kế hoạch SX:
//   node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quyen-don-ban-hp.mjs ../hinh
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
  // Vai Kinh doanh chỉ thao tác đơn nháp: tắt hai ô này (ô tích đầu dòng bật luôn cả hai).
  for (const t of ["Xuất hàng", "Sửa, hủy đơn đã chốt"]) await hop.getByText(t, { exact: true }).last().click();
  await page.waitForTimeout(400);

  const chip = hang.getByRole("button", { name: /chi tiết/ });
  await hang.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  const tra = page.getByText(/Trả lại cọc/).first();
  await khoanh([
    { loc: chip, so: 1 },
    { loc: hop.getByText("Xuất hàng", { exact: true }).last(), so: 2, pad: 4 },
    { loc: hop.getByText("Sửa, hủy đơn đã chốt", { exact: true }).last(), so: 3, pad: 4 },
    { loc: tra, so: 4, pad: 4 },
  ]);
  const tb = await tra.boundingBox();
  const ob2 = await hang.boundingBox();
  const d = await hop.boundingBox();
  const y0 = Math.max(0, Math.min(ob2.y, tb.y) - 14);
  const y1 = Math.min(950, Math.max(ob2.y + ob2.height, tb.y + tb.height) + 16);
  await chup("73-quyen-don-ban", { x: d.x, y: y0, width: d.width, height: y1 - y0 });
};
