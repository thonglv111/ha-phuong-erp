// Ảnh chương Quy trình duyệt (bản Hà Phương), phần ví dụ, thử, lượt chạy, ủy quyền.
// Chạy sau quy-trinh-duyet-luong-hp.mjs, mỗi vai một lượt (biến VAI), đúng thứ tự: gui, duyet, uyquyen, quan-tri.
//   VAI=gui      đăng nhập NV kinh doanh. Cần một báo giá trên 50 triệu đang Nháp (BG26-0035).
//   VAI=duyet    đăng nhập giám đốc. Cần một báo giá đang chờ giám đốc (BG26-0034).
//   VAI=uyquyen  đăng nhập giám đốc (đặt ủy quyền cho Trần Ngọc Lan).
//   VAI=quan-tri đăng nhập quản trị.
// Đổi số báo giá bằng BG_GUI, BG_DUYET.

export default async ({ page, chup, khoanh, mo }) => {
  const nghi = (ms = 2500) => page.waitForTimeout(ms);
  const m = page.locator("main").first();
  const vai = process.env.VAI;
  const gui = process.env.BG_GUI || "BG26-0035";
  const duyet = process.env.BG_DUYET || "BG26-0034";
  const menu = async (ten) => {
    await page.getByText(ten, { exact: true }).first().click();
    await nghi(4000);
  };
  const vungMain = async (den) => {
    const b = await m.boundingBox();
    const v = page.viewportSize();
    return { x: b.x, y: b.y, width: v.width - b.x, height: (den ?? v.height) - b.y };
  };
  const day = async (loc) => { const b = await loc.boundingBox(); return b.y + b.height; };

  if (vai === "gui") {
    await menu("Báo giá in ấn");
    await m.getByText(gui).first().click();
    await nghi(5000);
    const rutCu = m.getByRole("button", { name: "Rút lại" });
    if (await rutCu.isVisible()) { // chạy lại kịch bản: đưa báo giá về Nháp trước
      await rutCu.click();
      const hoi = page.getByRole("dialog").last();
      if (await hoi.isVisible()) await hoi.getByRole("button", { name: /Rút/ }).last().click();
      await nghi(12000); // chờ dòng báo "Đã rút lại" tắt, không thì che nút
    }
    const nut = m.getByRole("button", { name: "Gửi duyệt" });
    const the = m.getByRole("button", { name: "Xem quy trình" }).or(m.getByText("Xem quy trình", { exact: true })).first();
    await the.waitFor();
    await khoanh([
      { loc: m.getByText("Còn lại", { exact: true }).first(), so: 1 },
      { loc: the, so: 2 },
      { loc: nut, so: 3 },
    ]);
    await chup("qt-gui", await vungMain((await day(m.getByText("KHÁCH HÀNG", { exact: false }).first())) + 90));
    await nut.click();
    const rut = m.getByRole("button", { name: "Rút lại" });
    await rut.waitFor();
    await nghi();
    await khoanh([
      { loc: m.getByText(/^Chờ .* duyệt$/).first(), so: 1 },
      { loc: m.getByText("Quy trình", { exact: true }).first(), so: 2 },
      { loc: rut, so: 3 },
    ]);
    await chup("qt-da-gui", await vungMain((await day(m.getByText("Quy trình", { exact: true }).first())) + 24));
  }

  if (vai === "duyet") {
    await mo("cong-viec");
    await nghi(5000);
    const tab = page.getByText("Chờ tôi duyệt", { exact: false }).first();
    await tab.waitFor();
    const hang = page.locator("tr").filter({ hasText: duyet });
    await khoanh([
      { loc: tab, so: 1 },
      { loc: hang.getByRole("button", { name: "Mở" }), so: 2 },
      { loc: hang.getByRole("button", { name: "Duyệt" }), so: 3 },
    ]);
    await chup("qt-cho-duyet", { x: 244, y: 56, width: page.viewportSize().width - 244, height: (await day(page.getByText(/^Trang/).first())) + 20 - 56 });
    await hang.getByRole("button", { name: "Mở" }).click();
    await nghi(5000);
    const nutDuyet = page.getByRole("button", { name: "Duyệt", exact: true }).last();
    await nutDuyet.click();
    const hop = page.getByRole("dialog").last();
    const o = hop.getByPlaceholder(/Ghi ý kiến/);
    await o.fill("Đồng ý giá. Nhắc khách đặt cọc trước khi in.");
    await khoanh([
      { loc: o, so: 1 },
      { loc: hop.getByRole("button", { name: "Duyệt", exact: true }), so: 2 },
    ]);
    const h = await hop.boundingBox();
    await chup("qt-y-kien", { x: h.x, y: h.y, width: h.width, height: h.height });
    await hop.getByRole("button", { name: "Duyệt", exact: true }).click();
    await nghi(9000); // có 5 giây hoàn tác
  }

  if (vai === "uyquyen") {
    await mo("hop-thu");
    await nghi(5000);
    await page.getByRole("button", { name: /Ủy quyền của tôi|Thêm thao tác|Thao tác khác/ }).first().click();
    await nghi(800);
    const muc = page.getByText("Ủy quyền của tôi", { exact: true }).last();
    if (await muc.isVisible()) await muc.click();
    const uq = page.getByRole("dialog").first();
    await uq.waitFor();
    await uq.getByLabel("Tìm người duyệt thay").click();
    await uq.getByLabel("Tìm người duyệt thay").fill("Trần Ngọc");
    await nghi();
    await page.getByText("Trần Ngọc Lan").last().click();
    await nghi(800);
    for (const [nhan, ngay] of [["Từ ngày", "28/12/2026"], ["Đến hết ngày", "31/12/2026"]]) {
      const oNgay = page.locator(`input[aria-label="${nhan}"]`).first();
      await oNgay.fill(ngay);
      await oNgay.press("Tab");
      await page.getByText("Ủy quyền của tôi", { exact: true }).last().click(); // bấm tiêu đề để đóng lịch nổi
      await nghi(500);
    }
    await khoanh([
      { loc: uq.getByText("Trần Ngọc Lan").first(), so: 1 },
      { loc: uq.getByText("Từ ngày", { exact: true }).first(), so: 2 },
      { loc: uq.getByText("Đến hết ngày", { exact: true }).first(), so: 3 },
      { loc: uq.getByText("Chuyển cả việc đang chờ tôi"), so: 4 },
      { loc: uq.getByRole("button", { name: "Ủy quyền", exact: true }), so: 5 },
    ]);
    const u = await uq.boundingBox();
    await chup("qt-uy-quyen-toi", u);
    await uq.getByRole("button", { name: "Ủy quyền", exact: true }).click();
    await nghi(3000);
  }

  if (vai === "quan-tri") {
    // Thử với chứng từ
    await mo("quy-trinh-duyet");
    await m.getByText("Cập nhật hồ sơ", { exact: true }).waitFor({ timeout: 120000 });
    await m.getByText("Báo giá", { exact: true }).last().click();
    await m.getByRole("button", { name: "Thử với chứng từ" }).click();
    await nghi();
    const o = page.getByLabel("Giá trị trước VAT").last();
    await o.fill("86000000");
    await nghi();
    await page.setViewportSize({ width: 1200, height: 1100 });
    const tieu = page.getByText("Vì sao đi đường này").first();
    await tieu.waitFor();
    await khoanh([
      { loc: page.getByText("Chứng từ mẫu", { exact: true }).first(), so: 1 },
      { loc: o, so: 2 },
      { loc: tieu, so: 3 },
      { loc: page.getByText("Ai duyệt", { exact: true }).last(), so: 4 },
    ]);
    const tua = await page.getByText("Thử với chứng từ").last().boundingBox();
    const cuoi = await page.getByText("Ai duyệt", { exact: true }).last().boundingBox();
    const v = page.viewportSize();
    await chup("qt-thu", { x: tua.x - 16, y: tua.y - 16, width: v.width - tua.x + 4, height: Math.min(cuoi.y + 110, v.height) - tua.y + 16 });

    // Lượt chạy
    await page.setViewportSize({ width: 1200, height: 860 });
    await mo("quy-trinh-duyet");
    await m.getByText("Lượt chạy", { exact: true }).first().click();
    await nghi(4000);
    await m.getByText("Tất cả", { exact: true }).first().click();
    await nghi(3000);
    await khoanh([
      { loc: m.getByRole("group", { name: "Lọc theo tình trạng" }), so: 1 },
      { loc: m.getByLabel("Tìm số chứng từ hoặc người lập"), so: 2 },
      { loc: m.getByText(duyet, { exact: true }).first(), so: 3 },
    ]);
    await chup("qt-luot-chay", await vungMain((await day(m.locator("tbody tr").last())) + 40));
    await m.getByText(duyet, { exact: true }).first().click();
    const ngan = page.getByRole("dialog").last();
    await ngan.getByText("Đường đi", { exact: true }).waitFor();
    await nghi();
    await khoanh([
      { loc: ngan.getByText("Đường đi", { exact: true }), so: 1 },
      { loc: ngan.getByText("Nhật ký", { exact: true }), so: 2 },
      { loc: ngan.getByRole("button", { name: "Mở chứng từ" }), so: 3 },
    ]);
    const n = await ngan.boundingBox();
    await chup("qt-luot-ngan", n);

    // Ủy quyền hộ
    await mo("quy-trinh-duyet");
    await m.getByText("Ủy quyền", { exact: true }).first().click();
    await nghi(4000);
    await khoanh([
      { loc: m.getByRole("button", { name: "Đặt ủy quyền hộ" }).or(m.getByRole("button", { name: "Đặt ủy quyền" })).first(), so: 1 },
      { loc: m.getByRole("button", { name: "Thay hẳn một người" }), so: 2 },
      { loc: m.getByRole("button", { name: "Thu hồi" }).first(), so: 3 },
    ]);
    await chup("qt-uy-quyen", await vungMain((await day(m.locator("tbody tr").last())) + 40));
  }
};
