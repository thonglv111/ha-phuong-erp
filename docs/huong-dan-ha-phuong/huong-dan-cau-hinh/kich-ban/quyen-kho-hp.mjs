// Ảnh 79-quyen-kho: hai dòng Khai báo kho, Mục thu chi cuối nhóm danh mục của ma trận quyền.
// Chụp lại 16/12/2026 khi Hà Phương bỏ KCS (dòng Tiêu chí KCS không còn).
// Mở hộp Thêm vai trò rồi bỏ đi, không lưu gì.
export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 950 });
  await mo("phong-ban");
  await page.getByText(/^Vai trò & Quyền/).first().click();
  await page.getByText("Vai trò", { exact: true }).last().click();
  const hop = page.getByRole("dialog");
  await hop.waitFor();
  await hop.getByPlaceholder(/Trưởng phòng/).fill("Thủ kho");
  await hop.getByText("Cấu hình danh mục", { exact: true }).first().click();
  const dong = (ten) => hop.locator("div, tr, li").filter({ has: page.getByText(ten, { exact: true }) })
    .filter({ has: page.locator('input[type="checkbox"]') }).last();
  for (const t of ["Khuôn & phim", "Khai báo kho", "Mục thu chi"]) await dong(t).locator('input[type="checkbox"]').first().check();
  const kho = dong("Khai báo kho"), cuoi = dong("Mục thu chi"), dau = dong("Khuôn & phim");
  await kho.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(700);
  const o = (t) => hop.locator(`input[aria-label$="Khai báo kho"]`).nth(t).locator("xpath=..");
  await khoanh([{ loc: o(1), so: 1 }, { loc: o(2), so: 2 }]);
  const a = await dau.boundingBox(), b = await cuoi.boundingBox(), d = await hop.boundingBox();
  await chup("79-quyen-kho", { x: d.x, y: a.y - 10, width: d.width, height: b.y + b.height - a.y + 30 });
};
