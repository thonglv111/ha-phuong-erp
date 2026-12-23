// Chương Rà một lệnh (màn 23/12/2026). Đoạn nhap chỉ xem, không lưu gì.
//   BUOC=nhap    lệnh Nháp LENH còn thiếu khuôn ở bước BUOC_KHUON: khsx-20, 21, 22, 23.
//   BUOC=sansang lệnh LENH không nằm trong bài, chưa giữ chỗ: khsx-24. Còn Nháp mà đủ dữ liệu thì BẤM Sẵn sàng thật.
const { LENH = "LSX26-0021", BUOC_KHUON = "Bế thành phẩm", BUOC = "nhap" } = process.env;
export const moLenh = async (page, mo, ma) => {
  await mo("ke-hoach-sx");
  await page.waitForTimeout(1500);
  const dong = page.locator("tbody").getByText(ma, { exact: true }).first();
  for (const tab of [/Hàng chờ tiếp nhận/, /^Lệnh sản xuất/]) {
    if (await dong.isVisible().catch(() => false)) break;
    const t = page.getByRole("tab", { name: tab });
    if (await t.count()) { await t.click(); await page.waitForTimeout(1500); }
  }
  await dong.click();
  await page.getByRole("tab", { name: "Thông tin chung" }).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1800);
};
export default async ({ page, chup, khoanh, xoaKhoanh, mo }) => {
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" }).catch(() => {});
  await moLenh(page, mo, LENH);
  const main = page.locator("main").first();
  const nut = (re) => page.locator("button:visible").filter({ hasText: re });
  const tab = (re) => page.getByRole("tab", { name: re }).first();
  const dauLenh = async (ten) => {
    const b = await main.boundingBox(); const t = await tab("Thông tin chung").boundingBox();
    await chup(ten, { x: b.x, y: b.y, width: b.width, height: t.y + t.height + 12 - b.y });
    await xoaKhoanh();
  };
  if (BUOC === "sansang") {
    const san = nut(/^Sẵn sàng lập kế hoạch$/);
    if (await san.count()) {
      console.log("cờ thiếu:", await page.getByText(/Còn thiếu \d+ mục/).allTextContents());
      await san.first().click({ timeout: 5000 });
      await nut(/Mở lại để sửa/).first().waitFor({ timeout: 15000 });
      await page.waitForTimeout(6000);
    }
    await khoanh([
      { loc: page.getByText(/^Sẵn sàng$/).first().locator("xpath=..") },
      { loc: page.getByText(/Chưa giữ chỗ vật tư/).first() },
      { loc: nut(/Mở lại để sửa/) },
    ]);
    return dauLenh("khsx-24-san-sang");
  }
  await khoanh([
    { loc: page.getByText(/Còn thiếu \d+ mục/).first() },
    { loc: nut(new RegExp(BUOC_KHUON)) },
    { loc: nut(/^Sẵn sàng lập kế hoạch$/) },
    { loc: page.getByText(/^Vào máy$/i).first().locator("xpath=..") },
    { loc: nut(/Thuê gia công trọn gói/) },
    { loc: nut(/Xoá lệnh/) },
  ]);
  await dauLenh("khsx-20-tong-quan");

  await tab("Thông tin chung").click();
  await page.waitForTimeout(800);
  await khoanh([{ loc: page.getByText(/^Hàng thường$/).first().locator("xpath=..") }, { nhan: "GHI CHÚ KẾ HOẠCH" }]);
  const b = await main.boundingBox(); const t2 = await tab("Thông tin chung").boundingBox();
  await chup("khsx-21-thong-tin", { x: b.x, y: t2.y - 10, width: b.width, height: Math.min(460, page.viewportSize().height - t2.y + 10) });
  await xoaKhoanh();

  await tab(/^Công đoạn/).click();
  await page.waitForTimeout(1200);
  await nut(/Bảng danh sách/).first().click();
  const kho = page.getByRole("button", { name: "Khổ giấy in lấy ở kho" }).first();
  await kho.waitFor({ timeout: 20000 });
  await page.waitForTimeout(1500);
  const dau = page.getByText(/^Chuỗi công đoạn/).first();
  await dau.evaluate((e) => e.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(600);
  await khoanh([
    { loc: kho },
    { loc: page.getByRole("columnheader", { name: "Tồn / cần" }).first() },
    { loc: page.getByRole("columnheader", { name: "Bộ phận làm" }).first() },
    { loc: page.getByRole("columnheader", { name: "Làm sau" }).first() },
  ]);
  const y = Math.max((await dau.boundingBox()).y - 12, b.y);
  await chup("khsx-22-cong-doan", { x: b.x, y, width: b.width, height: page.viewportSize().height - y });
  await xoaKhoanh();

  await page.locator("tbody").getByRole("button", { name: new RegExp(`^${BUOC_KHUON}`) }).first().click();
  const nhan = page.getByText("BỘ PHẬN NHẬN", { exact: true }).first();
  await nhan.waitFor();
  await page.waitForTimeout(1500);
  await khoanh([
    { loc: page.getByText("Cấu hình & Số lượng", { exact: true }).first().locator("xpath=..") },
    { loc: page.getByText("LOẠI BƯỚC THỰC HIỆN", { exact: true }).first().locator("xpath=..") },
    { loc: nhan.locator("xpath=..") },
    { loc: page.getByText(/^khuôn của bước/i).first().locator("xpath=../..") },
    { loc: page.getByText(/Sửa ở đây chưa ghi lại/).first() },
  ]);
  const n = await nhan.evaluate((e) => {
    let p = e; while (p && p.getBoundingClientRect().height < innerHeight * 0.9) p = p.parentElement;
    const r = p.getBoundingClientRect(); return { x: r.x, y: 0, width: Math.min(r.width, innerWidth - r.x), height: innerHeight };
  });
  await chup("khsx-23-ngan-buoc", n);
};
