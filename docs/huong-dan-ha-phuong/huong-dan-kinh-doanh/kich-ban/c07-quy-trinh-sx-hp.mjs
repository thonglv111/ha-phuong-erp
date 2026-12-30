// Tài liệu Kinh doanh In Hà Phương: ảnh kd-01-quy-trinh (sơ đồ Quy trình kinh doanh, nút Đơn sản xuất).
// Chụp lại 24/12/2026: bước 13 Xuất hàng do Trợ lý kinh doanh bấm, nằm ở cột Kinh doanh.
//   CHUP_BASE=http://localhost:5273 node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c07-quy-trinh-sx-hp.mjs ../hinh
// Chỉ mở và xem.
export default async ({ page, chup, mo }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await mo("quy-trinh-kinh-doanh");
  const sodo = page.locator(".qtkd__sodo");
  await sodo.waitFor({ timeout: 20000 });
  await sodo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await page.mouse.move(2, 2); // chuột đứng trên ô nào thì ô đó tô đậm
  await page.waitForTimeout(400);
  const b = await sodo.boundingBox();
  await chup("kd-01-quy-trinh", { x: b.x, y: b.y, width: b.width, height: b.height });
};
