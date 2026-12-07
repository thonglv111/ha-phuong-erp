// Tài liệu Kinh doanh In Hà Phương: bốn ảnh ngăn đơn hàng sản xuất kd-30-dh-nhap, kd-32-dh-coc, kd-33-dh-sx, kd-50-xuat.
// Chụp lại 07/12/2026: dải tiến độ theo đúng số chặng, Cách giao thành cột của bảng lần xuất.
// Cần bốn đơn: DH002 nháp đủ điều kiện chốt, DH003 chờ cọc, DH004 đang sản xuất, DH001 có lần xuất.
// Chạy: CHUP_BASE=http://localhost:5193 CHUP_USER=admin CHUP_MK=... node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c05-ngan-don-hp.mjs ../hinh
// Chỉ MỞ và XEM.
export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const moDon = async (ma) => {
    await mo("don-hang-ban");
    await page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip{display:none!important}" }).catch(() => {});
    await page.locator("tbody tr").filter({ hasText: ma }).first().locator("td").first().click();
    await page.getByText("Hủy đơn", { exact: true }).first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(1800);
  };
  const hopChu = (box) => ({ first: () => ({ boundingBox: async () => box }) });
  // Chọn nhãn chặng nằm trong thanh chặng: lấy các khớp có hộp, chọn khớp gần nhất theo hàng của "Chốt" đầu tiên có chữ "Cọc" cùng hàng.
  const nhanChang = async (t, yRef) => {
    const ds = await page.getByText(t, { exact: true }).all();
    let tot = null, kc = 1e9;
    for (const d of ds) {
      const b = await d.boundingBox();
      if (!b) continue;
      const k = yRef == null ? b.y : Math.abs(b.y - yRef);
      if (k < kc) { kc = k; tot = { d, b }; }
    }
    return tot;
  };
  const dai = async () => {
    const coc = await nhanChang("Cọc", null);
    const bs = [coc.b];
    for (const t of ["Chốt", "Sản xuất", "Giao"]) {
      const r = await nhanChang(t, coc.b.y);
      if (r) bs.push(r.b);
    }
    const x0 = Math.min(...bs.map((b) => b.x)) - 20, x1 = Math.max(...bs.map((b) => b.x + b.width)) + 20;
    const y0 = Math.min(...bs.map((b) => b.y)) - 16, y1 = Math.max(...bs.map((b) => b.y + b.height)) + 22;
    return hopChu({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 });
  };
  const chang = (t) => ({ first: () => ({}), __t: t });
  const changLoc = async (t) => { const c = await nhanChang("Cọc", null); const r = await nhanChang(t, c.b.y); return r.d; };

  // kd-30: đơn nháp
  await moDon("DH002");
  await khoanh([
    { loc: page.getByRole("button", { name: "Sửa", exact: true }), so: 1 },
    { loc: await dai(), so: 2 },
    { loc: page.getByText("Đủ điều kiện chốt").first(), so: 3, pad: 6 },
    { loc: page.getByRole("button", { name: /Chốt đơn/ }).last(), so: 4 },
  ]);
  await chup("kd-30-dh-nhap", "ngan");

  // kd-32: chờ cọc
  await moDon("DH003");
  await khoanh([
    { loc: (await changLoc("Cọc")).locator("xpath=.."), so: 1 },
    { loc: page.getByText(/Chờ kế toán thu cọc/).first(), so: 2, pad: 12 },
    { loc: page.getByText(/Thiếu cọc thì đơn chưa xuống sản xuất/).first(), so: 3, pad: 12 },
  ]);
  await chup("kd-32-dh-coc", "ngan");

  // kd-33: đang sản xuất
  await moDon("DH004");
  await khoanh([
    { loc: page.getByText(/LSX26-0005/).first(), so: 1 },
    { loc: page.getByText(/Xưởng đang chạy|Đang chuyển xuống|Chờ Kế hoạch/).first(), so: 2, pad: 7 },
  ]);
  await chup("kd-33-dh-sx", "ngan");

  // kd-50: xuất hàng
  await moDon("DH001");
  await (await changLoc("Giao")).click();
  await page.waitForTimeout(1200);
  await khoanh([
    { loc: (await changLoc("Giao")).locator("xpath=.."), so: 1 },
    { loc: page.locator("table.dhb__g").first(), so: 2, pad: 6 },
    { loc: page.getByText(/Xuất được tối đa/).first(), so: 3, pad: 8 },
    { loc: page.getByRole("button", { name: "Xuất hàng" }).last(), so: 4 },
  ]);
  await chup("kd-50-xuat", "ngan");
};
