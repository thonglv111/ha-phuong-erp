// Ảnh mục "Bật duyệt cho Đơn mua hàng" (bản Hà Phương): qt-mua-luong, qt-mua-don.
// Chạy trên dữ liệu thử, đúng thứ tự: VAI=quan-tri (thêm một bước vào luồng Đơn mua hàng rồi LƯU),
// sau đó VAI=mua (đăng nhập nhân viên mua hàng, cần một đơn mua còn Nháp, số ở biến DON).

export default async ({ page, chup, khoanh, mo }) => {
  const nghi = (ms = 2500) => page.waitForTimeout(ms);
  const m = page.locator("main").first();
  if (process.env.VAI === "quan-tri") {
    await page.setViewportSize({ width: 1200, height: 1150 }); // đủ cao để ngăn bước không phải cuộn
    await mo("quy-trinh-duyet");
    await m.getByText("Cập nhật hồ sơ", { exact: true }).waitFor({ timeout: 120000 });
    await m.getByText("Đơn mua hàng", { exact: true }).last().click();
    await m.getByRole("button", { name: "Thêm vào đây" }).first().click({ timeout: 60000 });
    await page.getByRole("menuitem", { name: /^Bước duyệt/ }).or(page.getByRole("button", { name: /^Bước duyệt/ })).first().click();
    await m.getByLabel("Người duyệt", { exact: true }).click();
    await page.getByRole("option", { name: "Người giữ vai trò" }).click();
    await m.getByLabel("Vai trò", { exact: true }).click();
    await page.getByRole("option", { name: /^Kế toán tổng hợp/ }).click();
    await m.getByLabel("Tên bước").fill("Kế toán duyệt");
    await nghi(1500);
    await khoanh([
      { loc: m.getByText("Kế toán duyệt", { exact: true }).first(), so: 1 },
      { loc: m.getByLabel("Người duyệt", { exact: true }), so: 2 },
      { loc: m.getByRole("button", { name: "Lưu luồng" }), so: 3 },
    ]);
    const b = await m.boundingBox();
    const luu = await m.getByRole("button", { name: "Lưu luồng" }).boundingBox();
    await chup("qt-mua-luong", { x: b.x, y: b.y, width: page.viewportSize().width - b.x, height: luu.y + luu.height + 14 - b.y });
    await m.getByRole("button", { name: "Lưu luồng" }).click();
    await m.getByText(/Bản 2 dùng từ/).waitFor({ timeout: 30000 });
  }
  if (process.env.VAI === "mua") {
    const so = process.env.DON;
    await page.getByText("Mua hàng", { exact: true }).first().click();
    await nghi(5000);
    await page.getByText("Đơn mua hàng", { exact: true }).last().click();
    await nghi(4000);
    await page.getByText(so).first().click();
    await nghi(5000);
    await page.getByRole("button", { name: "Gửi duyệt" }).first().click();
    const hoi = page.getByRole("dialog").last();
    await nghi(1500);
    const xacNhan = hoi.getByRole("button", { name: /^Gửi/ }).last();
    if (await xacNhan.isVisible()) await xacNhan.click();
    await nghi(8000);
    const tab = page.getByText("Quy trình", { exact: true }).last();
    await tab.click();
    await nghi(3000);
    await khoanh([{ loc: tab, so: 1 }]);
    const ten = await page.getByText(so).last().boundingBox();
    const v = page.viewportSize();
    await chup("qt-mua-don", { x: ten.x - 20, y: ten.y - 56, width: v.width - ten.x + 20, height: v.height - (ten.y - 56) });
  }
};
