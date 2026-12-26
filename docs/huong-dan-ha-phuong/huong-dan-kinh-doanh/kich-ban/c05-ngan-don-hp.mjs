// Tài liệu Kinh doanh In Hà Phương: ảnh ngăn đơn hàng kd-30, kd-31, kd-32, kd-33, kd-34 (chặng Giao) và kd-40 (Theo dõi sản xuất).
// Chụp lại 26/12/2026 sau khi ngăn đơn dùng vỏ ngăn chung (nút lên xuống, mở rộng, đóng).
// Chạy: node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c05-ngan-don-hp.mjs ../hinh
// (CHUP_BASE, CHUP_USER, CHUP_MK đổi địa chỉ, tài khoản). Biến môi trường, bỏ trống thì không chụp ảnh đó:
//   DON_NHAP đơn nháp chưa có ngày giao. GHI DỮ LIỆU: chụp kd-31 rồi điền ngày giao, cọc 30%, Lưu, chụp kd-30. Chỉ chạy trên CSDL thử.
//   DON_COC đơn đang chờ cọc. DON_SX đơn có lệnh chưa xuống xưởng.
//   DON_TD đơn đã xuống xưởng, có 2 mặt hàng Hộp A, Hộp B. DON_GIAO đơn kho đủ hàng (tài khoản lập phiếu giao).
const { DON_NHAP, DON_COC, DON_SX, DON_TD, DON_GIAO } = process.env;

export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: DON_SX || DON_GIAO || DON_TD ? 1440 : 1240, height: 900 });
  page.setDefaultTimeout(10000);
  const chu = (t) => page.getByText(t).first();
  const chang = (t) => page.locator(".dhb__path [role=tab]").filter({ hasText: t });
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
    const tieuDeSua = page.getByRole("heading", { name: `Sửa đơn ${DON_NHAP}` });
    await tieuDeSua.waitFor();
    await page.waitForTimeout(800);
    const hop = await tieuDeSua.evaluate((el) => {
      let p = el.parentElement;
      while (p && getComputedStyle(p).backgroundColor === "rgba(0, 0, 0, 0)") p = p.parentElement;
      const r = p.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
    const hopThoai = tieuDeSua.locator("xpath=..");
    await khoanh([
      { nhan: "Số PO khách" },
      { nhan: "Cọc phải thu" },
      { nhan: "Ngày giao cam kết" },
      { nhan: "Lưu ý sản xuất" },
      { loc: page.getByText("Hàng gấp (ưu tiên sản xuất)") },
      { loc: hopThoai.getByRole("button", { name: "Lưu", exact: true }) },
    ]);
    await chup("kd-31-dh-sua", hop);

    const ngay = page.getByRole("textbox", { name: "Ngày giao cam kết" });
    await ngay.fill("15/01/2027");
    await ngay.press("Tab");
    await page.getByPlaceholder("vd 30").fill("30");
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await page.getByText("Đủ điều kiện chốt").waitFor();
    await moDon(DON_NHAP);
    await khoanh([
      { loc: page.getByRole("button", { name: "Sửa", exact: true }) },
      { loc: thanhChang },
      { loc: chu("Đủ điều kiện chốt"), pad: 6, ngoai: true },
      { loc: page.getByRole("button", { name: "Chốt đơn" }).last() },
    ]);
    await cat("kd-30-dh-nhap", 640);
  }
  const donCoc = DON_COC;
  if (donCoc) {
    await moDon(donCoc);
    await khoanh([
      { loc: thanhChang },
      { loc: page.locator(".dhb__viec-cau"), ngoai: true },
      { loc: page.getByText("Chờ kế toán thu cọc.", { exact: true }).last(), pad: 6, ngoai: true },
    ]);
    await cat("kd-32-dh-coc", 590);
  }
  if (DON_SX) {
    await moDon(DON_SX);
    await khoanh([
      { loc: page.locator(".dhb__the-bang tbody tr").first().locator("td").nth(1).getByText(/^LSX/).first() },
      { loc: page.locator(".dhb__viec-cau"), ngoai: true },
    ]);
    await cat("kd-33-dh-sx", 730);
  }
  if (DON_GIAO) {
    await moDon(DON_GIAO);
    await chang("Giao").click();
    await page.waitForTimeout(1200);
    await khoanh([{ loc: chang("Giao") }, { loc: page.getByRole("button", { name: "Lập phiếu giao hàng", exact: true }).last() }]);
    await cat("kd-34-dh-giao", 700);
  }
  if (DON_TD) {
    await mo("don-hang-ban");
    await page.getByText("Theo dõi sản xuất", { exact: true }).first().click();
    await page.waitForTimeout(3000);
    await page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip,[role=tooltip]{display:none!important}" });
    await page.locator("tbody tr").filter({ hasText: DON_TD }).first().locator("td").nth(1).click();
    const tieuDe = page.getByText("2 mặt hàng và 2 lệnh").first();
    await tieuDe.waitFor();
    const dong = page.getByRole("row").filter({ hasText: "Hộp A" }).last();
    await dong.click();
    await page.waitForTimeout(1500);
    await page.mouse.move(1400, 850);
    await page.getByText(/^LSX26-/).first().evaluate((el) => {
      let p = el;
      while (p.parentElement && p.getBoundingClientRect().width < 600) p = p.parentElement;
      p.setAttribute("data-chup", "lenh");
    });
    // Cột phải không bọc riêng từng mục: dựng khung vô hình từ tiêu đề mục tới dòng cuối của mục để khoanh.
    const khung = (ten, dau, cuoi) => page.getByText(dau, { exact: true }).last().evaluate((el, [ten, cuoi]) => {
      const r = el.getBoundingClientRect();
      const het = [...el.parentElement.parentElement.querySelectorAll("*")].filter((x) => x.textContent.trim() === cuoi).pop();
      const d = document.createElement("div");
      d.setAttribute("data-chup", ten);
      Object.assign(d.style, { position: "fixed", left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: "240px", height: `${het.getBoundingClientRect().bottom - r.top + 8}px`, pointerEvents: "none" });
      document.body.appendChild(d);
    }, [ten, cuoi]);
    const gioXuong = await page.getByText(/^\d{2}\/\d{2} \d{2}:\d{2}$/).last().innerText();
    await khung("don", "Đơn", gioXuong.trim());
    await khung("giao", "Giao hàng", "8.000 cái");
    await khoanh([
      { loc: dong },
      { loc: page.locator("[data-chup=lenh]"), ngoai: true },
      { loc: page.locator("[data-chup=don]") },
      { loc: page.locator("[data-chup=giao]") },
    ]);
    const x = await tieuDe.evaluate((el) => {
      let p = el;
      while (p.parentElement && p.getBoundingClientRect().height < innerHeight * 0.95) p = p.parentElement;
      return Math.max(0, Math.floor(p.getBoundingClientRect().left));
    });
    await chup("kd-40-theo-doi", { x, y: 0, width: 1440 - x, height: 600 });
  }
};
