// Ảnh chương Quy trình duyệt (cuốn Cấu hình bản Hà Phương), phần khai luồng: qt-danh-sach, qt-luong, qt-buoc, qt-vai,
// qt-tu-choi, qt-dieu-kien, qt-luu, qt-thu, qt-moc, qt-mua-luong. Ảnh qt-quyen chụp riêng (màn Phòng ban).
// Chạy trong thư mục này, trên dữ liệu thử vừa cài mới (kịch bản LƯU luồng Báo giá: dưới 50 triệu khỏi duyệt,
// còn lại Giám đốc):
//   CHUP_BASE=... CHUP_USER=... CHUP_MK=... CHUP_RONG=1200 CHUP_CAO=860 \
//   node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quy-trinh-duyet-luong-hp.mjs ../hinh

export default async ({ page, chup, khoanh, mo }) => {
  const nghi = (ms = 700) => page.waitForTimeout(ms);
  const m = page.locator("main").first();
  const nut = (ten, exact = true) => m.getByRole("button", { name: ten, exact });
  const khung = async (rong, cao) => { await page.setViewportSize({ width: rong, height: cao }); await nghi(900); };
  const veDanhSach = async () => { await mo("quy-trinh-duyet"); await m.locator("tbody tr").first().waitFor({ timeout: 60000 }); await nghi(); };
  const moLuong = async (ten) => {
    await veDanhSach();
    await m.locator("tbody tr").filter({ hasText: ten }).first().click();
    await nghi(1800);
    await page.mouse.move(700, 20);
  };
  // Cả dòng nhãn và ô trong ngăn bên phải.
  const dong = (nhan) => m.locator(".qtl__bang .qtl__truong").filter({ has: page.getByText(nhan, { exact: true }) });
  const ngan = async (cuoi, duoi = 14) => {
    const b = await m.locator(".qtl__bang").last().boundingBox();
    const c = cuoi && await cuoi.boundingBox();
    return { x: b.x, y: b.y, width: b.width, height: c ? c.y + c.height + duoi - b.y : b.height };
  };
  const vung = async (den) => {
    const b = await m.boundingBox();
    return { x: b.x, y: b.y, width: page.viewportSize().width - b.x, height: den - b.y };
  };
  const day = async (loc, duoi) => { const b = await loc.boundingBox(); return b.y + b.height + duoi; };
  const chon = async (o, ten) => {
    await o.click();
    await nghi(300);
    await page.getByRole("option", { name: ten }).first().click();
    await nghi();
  };
  const themBuoc = async (loc, loai) => {
    await loc.click();
    await nghi(300);
    await page.getByRole("menuitem", { name: loai }).click();
    await nghi();
  };

  // ---- Danh sách loại chứng từ ----
  await veDanhSach();
  await khoanh([
    { loc: m.getByText("Luồng duyệt", { exact: true }).first(), so: 1 },
    { loc: m.getByText("Ủy quyền", { exact: true }).first(), so: 2 },
    { loc: m.locator(".qtd__segs").first(), so: 3, pad: 2 },
    { loc: m.locator("tbody tr").filter({ hasText: "Báo giá" }).first(), so: 4, pad: 0 },
  ]);
  await chup("qt-danh-sach", await vung(await day(m.locator("tbody tr").last(), 20)));

  // ---- Sơ đồ luồng Báo giá lúc mới cài ----
  await moLuong("Báo giá");
  await khoanh([
    { loc: m.locator(".qtl__dau").getByText("Cần duyệt", { exact: true }), so: 1 },
    { loc: m.locator(".qtl__the--re").first(), so: 2 },
    { loc: m.locator(".qtl__the:not(.qtl__the--re)").first(), so: 3 },
    { loc: m.locator(".qtl__them:not(.is-gon)").last(), so: 4 },
    { loc: nut("Thử"), so: 5 },
    { loc: m.getByText(/\d lưu ý$/).first(), so: 6 },
  ]);
  await chup("qt-luong", await vung(await day(m.getByText("Duyệt xong", { exact: true }).first(), 36)));

  // ---- Ngăn của bước: Người giữ vai trò ----
  await m.locator(".qtl__the:not(.qtl__the--re)").first().click();
  await nghi();
  await khoanh([
    { loc: dong("Người duyệt"), so: 1, pad: 2 },
    { loc: nut("Thêm người duyệt"), so: 2, pad: 2 },
    { loc: dong("Cách duyệt"), so: 3, pad: 2 },
    { loc: dong("Từ chối thì"), so: 4, pad: 2 },
    { loc: m.getByRole("button", { name: /Nhắc và hạn duyệt/ }), so: 5, pad: 2 },
    { loc: m.getByRole("button", { name: /Tùy chọn khác/ }), so: 6, pad: 2 },
  ]);
  await chup("qt-buoc", await ngan(m.getByRole("button", { name: /Tùy chọn khác/ })));

  await chon(m.getByLabel("Người duyệt", { exact: true }).first(), "Người giữ vai trò");
  await chon(m.getByLabel("Vai trò", { exact: true }).first(), /^Giám đốc \(Ban giám đốc\)/);
  const giu = m.getByText(/Đang giữ vai này/).first();
  await giu.waitFor();
  await khoanh([
    { loc: dong("Người duyệt"), so: 1, pad: 2 },
    { loc: dong("Duyệt đơn của"), so: 2, pad: 2 },
    { loc: giu, so: 3 },
  ]);
  await chup("qt-vai", await ngan(nut("Thêm người duyệt")));

  // ---- Từ chối, hạn, tùy chọn khác ----
  await khung(1200, 1400);
  await m.getByRole("button", { name: /Nhắc và hạn duyệt/ }).click();
  await m.getByRole("button", { name: /Tùy chọn khác/ }).click();
  await nghi();
  await khoanh([
    { loc: dong("Từ chối thì"), so: 1, pad: 2 },
    { loc: m.getByRole("button", { name: /Nhắc và hạn duyệt/ }), so: 2, pad: 2 },
    { loc: m.getByRole("button", { name: /Tùy chọn khác/ }), so: 3, pad: 2 },
  ]);
  const dau = await dong("Cách duyệt").boundingBox();
  const n = await ngan(m.getByText("Bắt ghi ý kiến khi duyệt"), 24);
  await chup("qt-tu-choi", { ...n, y: dau.y - 10, height: n.y + n.height - dau.y + 10 });

  // ---- Điều kiện: đổi ngưỡng 1 tỷ thành 50 triệu ----
  await khung(1200, 2200);
  await m.locator(".qtl__the--re").first().click();
  await nghi();
  await nut("50 triệu").first().click();
  await m.getByLabel("Tên nhánh").nth(1).fill("Dưới 50 triệu, không dưới vốn, trong mức khách");
  await page.keyboard.press("Tab");
  await nghi();
  const tenNhanh = dong("Tên nhánh").nth(1);
  const khi = dong("Khi").nth(1);
  await khoanh([
    { loc: tenNhanh, so: 1, pad: 2 },
    { loc: khi.getByLabel("Trường", { exact: true }).first(), so: 2, pad: 3 },
    { loc: nut("50 triệu").first(), so: 3, pad: 3 },
    { loc: khi.getByRole("button", { name: "Thêm điều kiện" }), so: 4, pad: 2 },
    { loc: dong("Đi hết nhánh thì").nth(1), so: 5, pad: 2 },
  ]);
  const d = await tenNhanh.boundingBox();
  const e = await ngan(m.getByText("Xóa nhánh", { exact: true }).nth(1), 14);
  await chup("qt-dieu-kien", { ...e, y: d.y - 54, height: e.y + e.height - d.y + 54 });

  // ---- Lưu ----
  await khung(1200, 700);
  await nut("Đóng").first().click();
  await nghi();
  await khoanh([
    { loc: m.getByText(/^(Đã sửa|\d+ chỗ)/).first(), so: 1 },
    { loc: nut("Bỏ thay đổi"), so: 2 },
    { loc: nut("Lưu luồng"), so: 3 },
  ]);
  await chup("qt-luu", await vung(await day(nut("Lưu luồng"), 14)));
  await nut("Lưu luồng").click();
  await m.getByText(/Bản 2 dùng từ/).waitFor({ timeout: 20000 });

  // ---- Thử 86 triệu ----
  await khung(1200, 1000);
  await nut("Thử").click();
  await nghi();
  const o = m.locator(".qtl__bang--thu").getByLabel("Giá trị trước VAT");
  await o.click();
  await page.keyboard.type("86000000");
  await nghi(2000);
  await page.mouse.move(700, 20);
  await khoanh([
    { loc: o, so: 1 },
    { loc: m.locator(".qtl__thu-ds").first(), so: 2, pad: 4 },
    { loc: m.getByText(/^Lấy một .* có sẵn để thử$/), so: 3, pad: 4 },
    { loc: m.getByText("Vì sao đi đường này").first(), so: 4, pad: 4 },
  ]);
  await chup("qt-thu", await ngan(m.locator(".qtl__ly-do").last(), 16));

  // ---- Đơn mua hàng: chia theo mức tiền (chỉ để chụp, không lưu) ----
  await khung(1200, 860);
  await moLuong("Đơn mua hàng");
  await m.getByRole("switch").or(m.locator(".qtl__dau input[type=checkbox]")).first().click();
  await nghi(900);
  await chon(m.getByLabel("Người duyệt", { exact: true }).first(), "Người giữ vai trò");
  await chon(m.getByLabel("Vai trò", { exact: true }).first(), /^Kế toán tổng hợp/);
  await khoanh([
    { loc: m.locator(".qtl__the").first(), so: 1 },
    { loc: dong("Người duyệt"), so: 2, pad: 2 },
    { loc: nut("Lưu luồng"), so: 3 },
  ]);
  await chup("qt-mua-luong", await vung(await day(nut("Lưu luồng"), 14)));
  await themBuoc(m.locator(".qtl__them:not(.is-gon)").first(), "Chia theo điều kiện");
  await m.getByLabel("Mức", { exact: true }).click();
  await page.keyboard.type("20000000");
  await page.keyboard.press("Tab");
  await nut("Thêm mức tiền").click();
  await nghi(900);
  await khoanh([
    { loc: dong("Chia theo"), so: 1, pad: 2 },
    { loc: m.getByLabel("Mức", { exact: true }).first(), so: 2, pad: 3 },
    { loc: nut("Thêm mức tiền"), so: 3, pad: 2 },
  ]);
  await chup("qt-moc", await ngan(m.getByRole("button", { name: /Tùy chọn khác/ }).last()));
};
