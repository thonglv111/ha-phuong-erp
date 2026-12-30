// Ảnh mục "Tab Phân việc" và "Việc của tôi" (bản Hà Phương): pv-tab, pv-tab-luu, pv-nhan, pv-lam, pv-ngan, pv-viec.
// Chạy trên dữ liệu thử, đúng thứ tự: VAI=quan-tri (khai vai nhận rồi Lưu, rà ra việc từ chứng từ còn dở),
// sau đó VAI=mua (đăng nhập nhân viên mua hàng, cần ít nhất hai yêu cầu mua chưa vào đơn).

export default async ({ page, chup, khoanh, xoaKhoanh, mo }) => {
  const nghi = (ms = 2500) => page.waitForTimeout(ms);
  const m = page.locator("main").first();
  if (process.env.VAI === "quan-tri") {
    await page.setViewportSize({ width: 1200, height: 2200 });
    await mo("quy-trinh-duyet");
    await m.getByText("Phân việc", { exact: true }).waitFor({ timeout: 120000 });
    await m.getByText("Phân việc", { exact: true }).click();
    await nghi(5000);
    const chon = async (viec, vai) => {
      await m.getByLabel(`Vai nhận của ${viec}`, { exact: true }).click();
      await page.getByRole("option", { name: vai }).first().click();
      await nghi(500);
    };
    await chon("Lập đơn hàng bán", /^NV Sales/);
    await chon("Đặt mua", /^Nhân viên mua hàng/);
    await chon("Nhận hàng", /^Nhân viên mua hàng/);
    await chon("Lập phiếu chi", /^Kế toán tổng hợp/);
    await m.getByLabel("Cách nhận của Lập phiếu chi", { exact: true }).click();
    await page.getByRole("option", { name: "Luôn giao một người" }).click();
    await m.getByLabel("Người nhận của Lập phiếu chi", { exact: true }).click();
    await page.getByRole("option", { name: "Đỗ Thị Mai" }).click();
    await m.getByLabel("Hạn làm của Đặt mua, tính bằng giờ").fill("24");
    await m.getByLabel("Hạn làm của Nhận hàng, tính bằng giờ").fill("48");
    await nghi(1500);
    const dong = m.locator("tbody", { hasText: "Khi yêu cầu mua hàng" });
    await khoanh([
      { loc: dong.locator("td").nth(1), so: 1 },
      { loc: m.getByLabel("Hạn làm của Đặt mua, tính bằng giờ"), so: 2 },
      { loc: m.getByLabel("Vai nhận của Đặt mua", { exact: true }), so: 3 },
      { loc: m.getByLabel("Cách nhận của Đặt mua", { exact: true }), so: 4 },
    ]);
    const b = await m.boundingBox();
    const dau = await dong.boundingBox();
    const luu = await m.getByRole("button", { name: "Lưu", exact: true }).boundingBox();
    const rong = page.viewportSize().width - b.x;
    const cuoi = await m.locator("tbody", { hasText: "Khi đơn mua đã duyệt còn cọc" }).boundingBox();
    await chup("pv-tab", { x: b.x, y: dau.y - 14, width: rong, height: dau.height + 28 });
    await khoanh([
      { loc: m.getByLabel("Người nhận của Lập phiếu chi", { exact: true }), so: 5 },
      { loc: m.getByRole("button", { name: "Lưu", exact: true }), so: 6 },
    ]);
    await chup("pv-tab-luu", { x: b.x, y: cuoi.y - 14, width: rong, height: luu.y + luu.height + 30 - cuoi.y });
    await m.getByRole("button", { name: "Lưu", exact: true }).click();
    await page.getByText("Đã lưu phân việc.").waitFor({ timeout: 60000 });
  }
  if (process.env.VAI === "mua") {
    await mo("cong-viec");
    await nghi(8000);
    const tabVai = page.getByText(/^Việc nhân viên mua hàng/i).first();
    await tabVai.click();
    await nghi(3000);
    const nhan = page.locator("tr", { hasText: "Keo cán màng" }).getByRole("button", { name: "Nhận việc" }).first();
    await khoanh([{ loc: tabVai, so: 1 }, { loc: nhan, so: 2 }]);
    const catBang = async (ten, den) => {
      const tieuDe = await page.getByRole("heading", { name: "Công việc" }).first().boundingBox();
      const o = await den.boundingBox();
      await chup(ten, { x: tieuDe.x - 16, y: tieuDe.y - 14, width: page.viewportSize().width - tieuDe.x + 16, height: o.y + o.height + 70 - tieuDe.y });
    };
    await catBang("pv-nhan", page.getByRole("button", { name: "Nhận việc" }).last());
    await nhan.click();
    await nghi(3000);
    await xoaKhoanh();
    await page.getByText(/^Việc của tôi/).first().click();
    await nghi(3000);
    const dongViec = page.locator("tr", { hasText: "Keo cán màng" });
    const lam = dongViec.getByRole("button", { name: "Đặt mua", exact: true }).last();
    await khoanh([{ loc: lam, so: 1 }]);
    await catBang("pv-lam", lam);
    await xoaKhoanh();
    // Bấm vào chữ trên dòng: ngăn đường đi của việc.
    await dongViec.getByText("Keo cán màng").first().click();
    await nghi(4000);
    const tra = page.getByRole("button", { name: "Trả lại", exact: true });
    await khoanh([{ loc: tra, so: 1 }, { loc: page.getByRole("button", { name: "Đặt mua", exact: true }).last(), so: 2 }]);
    const tieuDe = await page.getByRole("button", { name: /Mở yêu cầu mua hàng/ }).or(page.getByRole("link", { name: /Mở yêu cầu mua hàng/ })).first().boundingBox();
    const v = page.viewportSize();
    await chup("pv-ngan", { x: tieuDe.x - 12, y: 0, width: v.width - tieuDe.x + 12, height: v.height });
    await xoaKhoanh();
    await page.getByRole("button", { name: "Đặt mua", exact: true }).last().click();
    await nghi(7000);
    await khoanh([
      { loc: page.getByRole("dialog").last().getByText("Lập yêu cầu mua hàng").locator("xpath=ancestor::*[contains(., 'Xem yêu cầu mua hàng')][1]"), so: 1 },
      { loc: page.getByRole("button", { name: "Trả lại việc" }), so: 2 },
      { loc: page.getByRole("button", { name: "Lưu đơn" }), so: 3 },
    ]);
    await chup("pv-viec");
  }
};
