// Tài liệu Kinh doanh In Hà Phương: ảnh ngăn đơn hàng sản xuất kd-31-dh-sua, kd-32-dh-coc, kd-33-dh-sx, kd-50-xuat.
// Chụp lại 24/12/2026: đơn đã chốt thì vai Kinh doanh không còn nút Hủy đơn, bút chì. Mỗi ảnh chụp bằng đúng vai làm bước đó:
//   kd-31, kd-32, kd-33 bằng tài khoản sale phụ trách khách; kd-50 bằng tài khoản Trợ lý kinh doanh (Xem đơn phạm vi Tất cả, ô Xuất hàng).
// Chạy: node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c05-ngan-don-hp.mjs ../hinh (CHUP_BASE, CHUP_USER, CHUP_MK đổi địa chỉ, tài khoản)
// Chỉ MỞ và XEM. Biến môi trường (bỏ trống thì không chụp ảnh đó):
//   DON_NHAP đơn nháp, DON_COC đơn chờ cọc, DON_SX đơn có lệnh chưa xuống xưởng, DON_GIAO đơn đã xuất một phần.
const { DON_NHAP, DON_COC, DON_SX, DON_GIAO } = process.env;

export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: DON_SX || DON_GIAO ? 1440 : 1240, height: 900 });
  page.setDefaultTimeout(10000);
  const chu = (t) => page.getByText(t).first();
  const chang = (t) => page.locator(".dhb__path [role=tab]").filter({ hasText: t });
  const hop = (b) => ({ first: () => ({ boundingBox: async () => b }) });
  const gop = async (...ds) => {
    const bs = [];
    for (const d of ds) bs.push(await d.boundingBox());
    const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    return hop({ x, y, width: Math.max(...bs.map((b) => b.x + b.width)) - x, height: Math.max(...bs.map((b) => b.y + b.height)) - y });
  };
  const thanhChang = page.locator(".dhb__path");
  const moDon = async (ma) => {
    await mo("don-hang-ban");
    await page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip{display:none!important}" }).catch(() => {});
    await page.getByPlaceholder("Tìm mã đơn, khách, PO, hàng").fill(ma);
    await page.waitForTimeout(1500);
    await page.locator("tbody tr").filter({ hasText: ma }).first().locator("td").nth(1).click();
    await page.locator(".dhb__viec").waitFor({ timeout: 20000 });
    await page.waitForTimeout(1800);
  };
  // Cắt từ mép trái ngăn đơn tới hết màn, đáy ngay dưới khối nội dung cuối.
  const cat = async (ten, cao) => {
    const x = await page.locator(".dhb__viec").evaluate((el) => {
      let p = el;
      while (p.parentElement && p.getBoundingClientRect().height < innerHeight * 0.95) p = p.parentElement;
      return Math.max(0, Math.floor(p.getBoundingClientRect().left));
    });
    await chup(ten, { x, y: 0, width: page.viewportSize().width - x, height: cao });
  };

  if (DON_NHAP) {
    await moDon(DON_NHAP);
    await page.getByRole("button", { name: "Sửa", exact: true }).click();
    const form = page.locator(".dhb__modal-content").filter({ hasText: "Sửa đơn" }).last();
    await form.waitFor();
    await page.waitForTimeout(500);
    await khoanh([
      { loc: form.getByText("Số PO khách").locator("..").locator("input") },
      { loc: form.locator(".dhb__coc") },
      { loc: form.getByPlaceholder("dd/mm/yyyy").locator("..") },
      { loc: form.locator("textarea") },
      { loc: form.getByText(/^\s*Hàng gấp/) },
      { loc: form.getByRole("button", { name: "Lưu", exact: true }) },
    ]);
    const f = await form.boundingBox();
    await chup("kd-31-dh-sua", { x: f.x, y: f.y, width: f.width, height: f.height });
  }
  if (DON_COC) {
    await moDon(DON_COC);
    await khoanh([
      { loc: thanhChang },
      { loc: page.locator(".dhb__viec-cau") },
      { loc: page.getByText("Chờ kế toán thu cọc.", { exact: true }).last(), pad: 6 },
    ]);
    await cat("kd-32-dh-coc", 590);
  }
  if (DON_SX) {
    await moDon(DON_SX);
    await khoanh([
      { loc: page.locator(".dhb__the-bang tbody tr").first().locator("td").nth(1).getByText(/^LSX/).first() },
      { loc: page.locator(".dhb__viec-cau") },
    ]);
    await cat("kd-33-dh-sx", 730);
  }
  if (DON_GIAO) {
    await moDon(DON_GIAO);
    await chang("Giao").click();
    await page.waitForTimeout(1200);
    const bang = page.locator("table").filter({ hasText: "Xuất được ngay" }).first();
    const lan = page.locator("table").filter({ hasText: "Lần xuất" }).first();
    await khoanh([
      { loc: chang("Giao") },
      { loc: bang, pad: 6 },
      { loc: chu(/Xuất được tối đa/), pad: 6 },
      { loc: page.getByRole("button", { name: "Xuất hàng" }).last() },
      { loc: lan, pad: 6 },
    ]);
    await cat("kd-50-xuat", 700);
  }
};
