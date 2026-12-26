// qt-danh-sach (mặc định) và qt-cho-duyet (ANH=cho, cần chứng từ đang chờ). Bản Hà Phương.
//   CHUP_BASE=<frontend thử> node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quy-trinh-danh-sach-hp.mjs ../hinh
export default async ({ page, chup, khoanh, mo }) => {
  const m = page.locator("main").first();
  const cat = async (ten, cuoi, duoi = 14) => {
    const b = await m.boundingBox(), c = await cuoi.boundingBox();
    await chup(ten, { x: b.x, y: b.y + 8, width: 1440 - b.x, height: c.y + c.height - b.y - 8 + duoi });
  };
  await page.setViewportSize({ width: 1200, height: 900 });
  if (process.env.ANH === "cho") {
    await mo("cong-viec");
    await page.waitForTimeout(6000);
    await page.locator("main").getByRole("tab", { name: /^Duyệt/ }).or(page.locator("main").getByRole("button", { name: /^Duyệt \s*\d*$/ })).first().click({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const dong = page.locator("tbody tr").last();
    await khoanh([
      { loc: page.getByRole("button", { name: /Chờ tôi duyệt/ }).or(page.getByRole("tab", { name: /Chờ tôi duyệt/ })).first(), so: 1 },
      { loc: dong.getByRole("button", { name: "Mở", exact: true }), so: 2 },
      { loc: dong.getByRole("button", { name: "Duyệt", exact: true }), so: 3 },
    ]);
    const c = await page.getByText(/dòng \/ tổng/).first().boundingBox();
    await chup("qt-cho-duyet", { x: 244, y: 70, width: 956, height: c.y + c.height + 26 - 70 });
  } else {
    await mo("quy-trinh-duyet");
    await page.waitForTimeout(6000);
    await khoanh([
      { loc: m.getByText("Luồng duyệt", { exact: true }), so: 1 },
      { loc: m.getByText("Ủy quyền", { exact: true }), so: 2 },
      { loc: m.getByText("Lượt chạy", { exact: true }), so: 3 },
      { loc: m.getByText("Báo giá", { exact: true }).first(), so: 4 },
    ]);
    await cat("qt-danh-sach", m.locator("tbody tr").last());
  }
};
