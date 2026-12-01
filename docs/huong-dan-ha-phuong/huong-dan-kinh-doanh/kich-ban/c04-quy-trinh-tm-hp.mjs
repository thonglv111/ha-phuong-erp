// Tài liệu Kinh doanh In Hà Phương: ảnh kd-tm-quy-trinh (sơ đồ Quy trình kinh doanh, nút Hàng thương mại).
// Chụp lại 01/12/2026 khi thêm bước 6 Báo giá thương mại trước Lập đơn thương mại (12 bước).
// Chạy với runner của SVN, đổi BASE sang frontend có bật phân hệ thương mại:
//   CHUP_BASE=http://localhost:5174 node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c04-quy-trinh-tm-hp.mjs ../hinh
// Chỉ mở và xem.
export default async ({ page, chup, mo }) => {
  await page.setViewportSize({ width: 1440, height: 1200 });
  await mo("quy-trinh-kinh-doanh");
  await page.getByRole("radio", { name: "Hàng thương mại" }).click();
  const sodo = page.locator(".qtkd__sodo");
  await sodo.waitFor({ timeout: 20000 });
  await sodo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const b = await sodo.boundingBox();
  await chup("kd-tm-quy-trinh", { x: b.x, y: b.y, width: b.width, height: b.height });
};
