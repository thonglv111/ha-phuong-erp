// Chương Đơn hàng và Xuất hàng: bốn ảnh ngăn đơn kd-30-dh-nhap, kd-32-dh-coc, kd-33-dh-sx, kd-50-giao.
// Chụp lại 24/12/2026: đơn đã chốt thì vai Kinh doanh không còn nút Hủy đơn, bút chì. Mỗi ảnh chụp bằng đúng vai làm bước đó:
//   kd-30, kd-32, kd-33 bằng tài khoản sale phụ trách khách; kd-50 bằng tài khoản Kỹ thuật (Xem đơn phạm vi Tất cả, ô Xuất hàng).
// Chạy: node ../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c05-ngan-don.mjs ../hinh
// Chỉ MỞ và XEM. Biến môi trường (bỏ trống thì không chụp ảnh đó):
//   DON_NHAP đơn nháp thiếu số PO và ngày giao, DON_COC đơn chờ cọc,
//   (hai ảnh đầu khung 1240, hai ảnh sau có bảng rộng nên khung 1440: chạy hai lượt)
//   DON_SX đơn có lệnh chưa xuống xưởng, DON_GIAO đơn đã xuất một phần.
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
    await khoanh([
      { loc: page.getByRole("button", { name: "Sửa", exact: true }) },
      { loc: thanhChang },
      { loc: await gop(chu("Thiếu số PO khách"), chu("Thiếu ngày giao cam kết")), pad: 6 },
      { loc: page.getByRole("button", { name: "Chốt đơn" }).last() },
    ]);
    await cat("kd-30-dh-nhap", 590);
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
    await cat("kd-50-giao", 700);
  }
};
