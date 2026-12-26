// Ảnh ma trận quyền bản Hà Phương: 20, 21, 21c, 30, 31, 40, 70, 71, 72, 73, 79, qt-quyen. Không lưu gì.
//   CHUP_BASE=<frontend thử> node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quyen-hp.mjs ../hinh
// 79-quyen-kho chỉ giữ khi đổi dòng cuối nhóm danh mục; kịch bản này khoanh dòng Khuôn & phim.
export default async ({ page, chup, khoanh, mo }) => {
  const nghi = (ms = 900) => page.waitForTimeout(ms);
  const hang = (goc, ten) => goc.locator(".rdx-perm__row").filter({ has: page.locator(".rdx-perm__mod", { hasText: new RegExp(`^${ten}`) }) }).first();
  const chiTiet = (goc, ten) => goc.locator(`.rdx-perm__fine[aria-label="Quyền chi tiết — ${ten}"]`);
  const vai = async (phong, tenVai) => {
    await mo("phong-ban");
    await page.locator("main").getByText(phong, { exact: true }).first().click();
    await nghi();
    await page.getByText(/^Vai trò & Quyền/).first().click();
    await nghi();
    await page.getByRole("button", { name: new RegExp(`^${tenVai}`) }).first().click();
    await nghi(2000);
    while (await page.locator(".rdx-perm__group:not(.is-open) .rdx-perm__ghead").count()) await page.locator(".rdx-perm__group:not(.is-open) .rdx-perm__ghead").first().click();
    await nghi();
  };
  // Cắt từ trên dòng đầu tới dưới phần cuối, rộng bằng nhóm quyền chứa nó.
  const cat = async (ten, dau, cuoi, tren = 26, duoi = 22) => {
    await dau.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(400);
    const g = await dau.locator("xpath=ancestor::section[contains(@class,'rdx-perm__group')][1]").boundingBox();
    const a = await dau.boundingBox(), b = await cuoi.boundingBox();
    await chup(ten, { x: g.x - 10, y: a.y - tren, width: g.width + 20, height: b.y + b.height - a.y + tren + duoi });
  };
  const moChip = async (goc, ten) => { await hang(goc, ten).locator(".rdx-perm__finechip").click(); await nghi(600); };
  const motDong = async (anh, ten, dauTren = 26) => {
    await moChip(page, ten);
    await hang(page, ten).evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(400);
    await khoanh([{ loc: hang(page, ten).locator(".rdx-perm__finechip"), so: 1 }, { loc: chiTiet(page, ten), so: 2 }]);
    await cat(anh, hang(page, ten), chiTiet(page, ten), dauTren);
    await moChip(page, ten);
  };
  await page.setViewportSize({ width: 1440, height: 1000 });

  await vai("Ban giám đốc", "Giám đốc");
  await motDong("30-quyen-phong-ban", "Phòng ban", 62);
  await motDong("31-quyen-nhan-su", "Hồ sơ nhân sự");
  {
    await moChip(page, "Giấy");
    await hang(page, "Giấy").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(500);
    await khoanh([
      { loc: hang(page, "Đơn vị & quy đổi").locator(".rdx-perm__cell--act").nth(1).locator(".switch"), so: 1 },
      { loc: hang(page, "Giấy").locator(".rdx-perm__finechip"), so: 2 },
      { loc: chiTiet(page, "Giấy"), so: 3 },
    ]);
    const g = await page.locator(".rdx-perm__group", { has: hang(page, "Giấy") }).first().boundingBox();
    const a = await hang(page, "Đơn vị & quy đổi").boundingBox();
    const y0 = Math.max(0, a.y - 130), y1 = Math.min(1000, a.y + 330);
    await chup("40-quyen-danh-muc", { x: g.x - 10, y: y0, width: g.width + 20, height: y1 - y0 });
    await moChip(page, "Giấy");
  }
  {
    const kho = hang(page, "Khai báo kho");
    await kho.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(400);
    await khoanh([{ loc: kho.locator(".rdx-perm__cell--act").nth(0), so: 1, pad: 0 }, { loc: kho.locator(".rdx-perm__cell--act").nth(1), so: 2, pad: 0 }]);
    await cat("79-quyen-kho", hang(page, "Khuôn"), hang(page, "Mục thu chi"), 6, 10);
    const qt = page.locator(".rdx-perm__group", { has: hang(page, "Quy trình duyệt") }).first();
    await qt.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(400);
    await khoanh([{ loc: hang(page, "Quy trình duyệt").locator(".rdx-perm__cell--mod"), so: 1 }]);
    const b = await qt.boundingBox(), h = await hang(page, "Quy trình duyệt").boundingBox();
    await chup("qt-quyen", { x: b.x - 6, y: b.y - 6, width: b.width + 12, height: h.y + h.height - b.y + 12 });
  }

  await vai("Kinh doanh", "Trưởng phòng KD");
  await motDong("70-quyen-khach", "Khách hàng");
  await motDong("71-quyen-tinh-gia", "Tính giá");
  await motDong("72-quyen-bao-gia", "Báo giá in ấn");

  await vai("Kinh doanh", "NV Sales");
  {
    await page.setViewportSize({ width: 1440, height: 1350 });
    const tab = page.getByText(/^Vai trò & Quyền/).first();
    await page.evaluate(() => { document.querySelectorAll("*").forEach((e) => { e.scrollTop = 0; }); window.scrollTo(0, 0); });
    await nghi(600);
    await nghi(500);
    await khoanh([
      { loc: tab, so: 1, pad: 8 },
      { loc: page.getByRole("button", { name: /^NV Sales/ }).first(), so: 2 },
      { loc: page.getByRole("button", { name: /Vai trò$/ }).last(), so: 3 },
      { loc: page.getByRole("button", { name: "Lưu thay đổi" }), so: 4 },
    ]);
    const a = await page.locator("main").getByRole("heading", { name: "Kinh doanh" }).last().boundingBox();
    const l = await page.getByRole("button", { name: "Lưu thay đổi" }).boundingBox();
    const x = (await page.getByRole("button", { name: "Xóa vai trò" }).boundingBox()).x - 40;
    await chup("20-vai-tro", { x, y: a.y - 50, width: 1440 - x - 20, height: l.y + l.height + 16 - a.y + 50 });

    // Ba kiểu của công tắc Thao tác trên ba dòng liền nhau. Vai NV Sales trong CSDL thử để dòng Khách hàng
    // bật Thêm mà tắt Sửa (công tắc bật một phần).
    await page.evaluate(() => document.querySelectorAll(".__khoanh").forEach((e) => e.remove()));
    await hang(page, "Đơn hàng sản xuất").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(500);
    const ct = (t) => hang(page, t).locator(".rdx-perm__cell--act").nth(1).locator(".switch");
    await khoanh([{ loc: ct("Đơn hàng sản xuất"), so: 1 }, { loc: ct("Phiếu giao hàng"), so: 2 }, { loc: ct("Khách hàng"), so: 3 }]);
    await cat("21c-ba-kieu-cong-tac", hang(page, "Đơn hàng sản xuất"), hang(page, "Khách hàng"), 14, 14);
    await page.evaluate(() => document.querySelectorAll(".__khoanh").forEach((e) => e.remove()));

    await moChip(page, "Tính giá");
    const r = hang(page, "Tính giá");
    await r.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await nghi(400);
    await khoanh([
      { loc: r.locator('input[type="checkbox"]').first(), so: 1 },
      { loc: r.locator(".rdx-perm__cell--act").nth(0).locator(".switch"), so: 2 },
      { loc: r.locator(".rdx-perm__cell--act").nth(1).locator(".switch"), so: 3 },
      { loc: r.locator(".rdx-perm__scope"), so: 4 },
      { loc: r.locator(".rdx-perm__finechip"), so: 5 },
      { loc: chiTiet(page, "Tính giá").locator(".rdx-perm__fine-item").first(), so: 6 },
    ]);
    await cat("21-dong-quyen", r, chiTiet(page, "Tính giá"), 56);
  }

  // Vai Trợ lý kinh doanh khai trong hộp Thêm vai trò rồi bỏ đi, không lưu.
  await mo("phong-ban");
  await page.getByText(/^Vai trò & Quyền/).first().click().catch(() => {});
  await page.locator("main").getByText("Kinh doanh", { exact: true }).first().click();
  await nghi();
  await page.getByText(/^Vai trò & Quyền/).first().click();
  await page.getByRole("button", { name: /Vai trò$/ }).last().click();
  await nghi(1500);
  const hop = page.getByRole("dialog");
  const goc = (await hop.count()) ? hop : page;
  if (await goc.getByPlaceholder(/Trưởng phòng/).count()) await goc.getByPlaceholder(/Trưởng phòng/).fill("Trợ lý kinh doanh");
  while (await goc.locator(".rdx-perm__group:not(.is-open) .rdx-perm__ghead").count()) await goc.locator(".rdx-perm__group:not(.is-open) .rdx-perm__ghead").first().click();
  for (const t of ["Đơn hàng sản xuất", "Phiếu giao hàng"]) await hang(goc, t).locator('input[type="checkbox"]').first().check();
  await moChip(goc, "Đơn hàng sản xuất");
  await moChip(goc, "Phiếu giao hàng");
  await chiTiet(goc, "Đơn hàng sản xuất").getByText("Sửa, hủy đơn đã chốt", { exact: true }).click();
  await nghi(600);
  await hang(goc, "Đơn hàng sản xuất").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await nghi(500);
  const o = (t, c) => chiTiet(goc, t).locator(".rdx-perm__fine-item", { hasText: c }).first();
  await khoanh([
    { loc: hang(goc, "Đơn hàng sản xuất").locator(".rdx-perm__finechip"), so: 1 },
    { loc: o("Đơn hàng sản xuất", "Sửa, hủy đơn đã chốt"), so: 2 },
    { loc: o("Đơn hàng sản xuất", "Trả lại cọc"), so: 3 },
    { loc: o("Phiếu giao hàng", "Khách trả hàng"), so: 4 },
    { loc: o("Phiếu giao hàng", "Xem tiền"), so: 5 },
  ]);
  await cat("73-quyen-don-ban", hang(goc, "Đơn hàng sản xuất"), chiTiet(goc, "Phiếu giao hàng"), 10, 16);
};
