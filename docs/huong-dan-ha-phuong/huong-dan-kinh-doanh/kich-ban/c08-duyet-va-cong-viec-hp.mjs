// Ảnh mục gửi duyệt báo giá và chương Hộp thư, Công việc (bản Hà Phương): kd-25..kd-29, kd-70..kd-73.
// Chạy trên dữ liệu thử, đăng nhập NV kinh doanh, mỗi lần một VAI, đúng thứ tự:
//   VAI=tra   báo giá BG đang "Bị trả lại" (luồng Báo giá đặt "Từ chối thì chuyển về: Người lập").
//   VAI=viec  cần bật phân việc "Lập đơn hàng bán" cho vai NV Sales (Quy trình duyệt > Phân việc) và có báo giá khách đã chốt.
//   VAI=gui   BG là một báo giá Nháp đang cần duyệt (chụp đường đi, rồi gửi).
//   VAI=khoa  báo giá BG đã bị từ chối hẳn (luồng đặt "Từ chối thì chuyển về: Kết thúc").

export default async ({ page, chup, khoanh, xoaKhoanh, mo }) => {
  const nghi = (ms = 2500) => page.waitForTimeout(ms);
  const m = page.locator("main").first();
  const vai = process.env.VAI;
  const so = process.env.BG || "BG26-0035";
  const rong = () => page.viewportSize().width;
  const day = async (loc) => { const b = await loc.boundingBox(); return b.y + b.height; };
  const moBaoGia = async () => {
    await page.getByText("Báo giá in ấn", { exact: true }).first().click();
    await nghi(4000);
    await m.getByText(so).first().click();
    await nghi(6000);
  };
  // Khung nội dung: bỏ thanh bên và thanh tên người dùng.
  const cat = async (ten, den) => {
    const b = await m.boundingBox();
    await chup(ten, { x: b.x, y: b.y, width: rong() - b.x, height: den - b.y });
  };

  if (vai === "tra") {
    await moBaoGia();
    const chip = m.getByText("Bị trả lại", { exact: true }).first();
    const gui = m.getByRole("button", { name: "Gửi duyệt" });
    await khoanh([
      { loc: chip, so: 1 },
      { loc: m.getByText(/(?<!Bị) trả lại$/).first().locator("xpath=../.."), so: 2 },
      { loc: gui, so: 3 },
    ]);
    await cat("kd-27-bg-tra-lai", (await day(m.getByText("Xem quy trình", { exact: true }).first())) + 36);
    await xoaKhoanh();
    const tab = m.getByText("Quy trình", { exact: true }).first();
    await tab.click();
    await nghi(3000);
    await khoanh([{ loc: tab, so: 1 }]);
    await cat("kd-28-bg-quy-trinh", page.viewportSize().height);
    await xoaKhoanh();

    await mo("hop-thu");
    await nghi(6000);
    const tat = page.getByText("Tất cả", { exact: true }).first();
    const canDuyet = page.getByText("Cần duyệt", { exact: true }).first();
    await khoanh([
      { loc: tat, so: 1 },
      { loc: canDuyet, so: 2 },
      { loc: page.getByText(`Báo giá ${so} bị trả lại`).first(), so: 3 },
    ]);
    const t = await tat.boundingBox();
    await chup("kd-70-hop-thu", { x: t.x - 16, y: 42, width: 400, height: 262 });
    await xoaKhoanh();

    await mo("cong-viec");
    await nghi(6000);
    await page.getByText("Duyệt", { exact: true }).first().click();
    await nghi(1500);
    const daGui = page.getByText("Tôi đã gửi", { exact: true }).first();
    await daGui.click();
    await nghi(3000);
    await khoanh([{ loc: daGui, so: 1 }, { loc: page.getByText("Bị trả lại", { exact: true }).first(), so: 2 }]);
    const h = await page.getByRole("heading", { name: "Công việc" }).first().boundingBox();
    await chup("kd-71-toi-da-gui", { x: h.x - 16, y: h.y - 14, width: rong() - h.x + 16, height: (await day(page.getByText(/^Trang/).first())) + 24 - h.y + 14 });
  }

  if (vai === "gui") {
    await moBaoGia();
    const gui = m.getByRole("button", { name: "Gửi duyệt" });
    const xem = m.getByText("Xem quy trình", { exact: true }).first();
    await khoanh([
      { loc: m.getByText("Còn lại", { exact: true }).first(), so: 1 },
      { loc: xem, so: 2 },
      { loc: gui, so: 3 },
    ]);
    await cat("kd-25-bg-gui-duyet", (await day(xem)) + 36);
    await xoaKhoanh();
    await gui.click();
    const rut = m.getByRole("button", { name: "Rút lại" });
    await rut.waitFor();
    await nghi(9000);
    const tab = m.getByText("Quy trình", { exact: true }).first();
    await khoanh([
      { loc: m.getByText(/^Chờ .* duyệt$/).first(), so: 1 },
      { loc: tab, so: 2 },
      { loc: rut, so: 3 },
    ]);
    await cat("kd-26-bg-cho-duyet", (await day(tab)) + 30);
  }

  if (vai === "khoa") {
    await moBaoGia();
    await khoanh([
      { loc: m.getByText("Bị từ chối", { exact: true }).first(), so: 1 },
      { loc: m.getByRole("button", { name: "Tạo phiên bản mới" }).first(), so: 2 },
    ]);
    await chup("kd-29-bg-tu-choi", await m.boundingBox().then((b) => ({ x: b.x, y: b.y, width: rong() - b.x, height: 420 })));
  }

  if (vai === "viec") {
    await mo("cong-viec");
    await nghi(8000);
    const h = await page.getByRole("heading", { name: "Công việc" }).first().boundingBox();
    const catBang = async (ten, den) => {
      const o = await den.boundingBox();
      await chup(ten, { x: h.x - 16, y: h.y - 14, width: rong() - h.x + 16, height: o.y + o.height + 30 - h.y + 14 });
    };
    const tabVai = page.getByText(/^Việc NV Sales/).first();
    await tabVai.click();
    await nghi(3000);
    const nhan = page.getByRole("button", { name: "Nhận việc" }).first();
    if (await nhan.isVisible()) {
      await khoanh([{ loc: tabVai, so: 1 }, { loc: nhan, so: 2 }]);
      await catBang("kd-72-viec-vai", page.getByRole("button", { name: "Nhận việc" }).last());
      await nhan.click();
      await nghi(4000);
      await xoaKhoanh();
    }
    const tabToi = page.getByText(/^Việc của tôi/).first();
    await tabToi.click();
    await nghi(3000);
    const lam = page.getByRole("button", { name: /^(Lập đơn|Làm tiếp)$/, exact: true }).last();
    await khoanh([{ loc: tabToi, so: 1 }, { loc: lam, so: 2 }]);
    await catBang("kd-73-viec-cua-toi", lam);
  }
};
