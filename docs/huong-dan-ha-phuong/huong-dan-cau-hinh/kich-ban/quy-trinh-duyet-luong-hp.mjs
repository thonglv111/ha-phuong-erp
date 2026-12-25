// Ảnh chương Quy trình duyệt (cuốn Cấu hình bản Hà Phương), phần khai luồng: qt-quyen, qt-danh-sach, qt-luong,
// qt-buoc, qt-vai, qt-tu-choi, qt-dieu-kien, qt-moc, qt-luu.
// Chạy trong thư mục này, trên dữ liệu thử (kịch bản LƯU luồng Báo giá: dưới 50 triệu khỏi duyệt, còn lại Giám đốc):
//   CHUP_BASE=... CHUP_USER=... CHUP_MK=... CHUP_RONG=1200 CHUP_CAO=860 \
//   node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs quy-trinh-duyet-luong-hp.mjs ../hinh

export default async ({ page, chup, khoanh, mo }) => {
  const nghi = (ms = 800) => page.waitForTimeout(ms);
  const m = page.locator("main").first();
  const vung = async () => {
    const b = await m.boundingBox();
    const v = page.viewportSize();
    return { x: b.x, y: b.y, width: v.width - b.x, height: v.height - b.y };
  };
  const moLoai = async () => {
    await mo("quy-trinh-duyet");
    await m.getByText("Cập nhật hồ sơ", { exact: true }).waitFor({ timeout: 120000 });
  };
  const nutSo = (ten) => m.getByRole("button", { name: ten });

  // ---- Ô quyền trên ma trận ----
  await mo("phong-ban");
  await page.getByText(/^Vai trò & Quyền/).first().click();
  await page.getByText("Vai trò", { exact: true }).last().click();
  const hop = page.getByRole("dialog");
  await hop.waitFor();
  await hop.getByPlaceholder(/Trưởng phòng/).fill("Người khai luồng duyệt");
  await hop.getByText("Quản lý hệ thống", { exact: true }).click();
  const hang = hop.locator("div, tr, li").filter({ has: page.getByText("Quy trình duyệt", { exact: true }) })
    .filter({ has: page.locator('input[type="checkbox"]') }).last();
  await hang.evaluate((e) => e.scrollIntoView({ block: "center" }));
  await hang.locator('input[type="checkbox"]').first().check();
  await nghi();
  await khoanh([{ loc: hang, so: 1 }]);
  const o = await hang.boundingBox();
  const d = await hop.boundingBox();
  await chup("qt-quyen", { x: d.x, y: o.y - 90, width: d.width, height: o.height + 110 });

  // ---- Danh sách loại chứng từ ----
  await moLoai();
  await nghi(2500);
  await khoanh([
    { loc: m.getByText("Luồng duyệt", { exact: true }).first(), so: 1 },
    { loc: m.getByText("Ủy quyền", { exact: true }).first(), so: 2 },
    { loc: m.getByText("Lượt chạy", { exact: true }).first(), so: 3 },
    { loc: m.getByText("Báo giá", { exact: true }).last(), so: 4 },
  ]);
  const cuoi = await m.getByText("Cập nhật hồ sơ", { exact: true }).boundingBox();
  const v0 = await vung();
  await chup("qt-danh-sach", { ...v0, height: cuoi.y - v0.y + 48 });

  // ---- Sơ đồ luồng Báo giá đang có ----
  await m.getByText("Báo giá", { exact: true }).last().click();
  await m.getByText("Theo điều kiện", { exact: true }).first().waitFor({ timeout: 60000 });
  await nghi(2000);
  await khoanh([
    { loc: m.getByText("Cần duyệt", { exact: true }).first(), so: 1 },
    { loc: m.getByText("Theo điều kiện", { exact: true }).first(), so: 2 },
    { loc: m.getByText("Duyệt", { exact: true }).last(), so: 3 },
    { loc: nutSo("Thêm vào đây").last(), so: 4 },
    { loc: nutSo("Thử với chứng từ"), so: 5 },
    { loc: m.getByText(/lưu ý$/).first(), so: 6 },
  ]);
  const xong = await m.getByText("Khóa báo giá", { exact: true }).last().boundingBox();
  const v1 = await vung();
  await chup("qt-luong", { ...v1, height: xong.y - v1.y + 36 });

  // ---- Bấm bước: Ai duyệt ----
  await m.getByText("Duyệt", { exact: true }).last().click();
  await m.getByLabel("Người duyệt", { exact: true }).waitFor();
  await nghi();
  const ngan = async () => {
    const t = await m.getByText("Bước duyệt", { exact: true }).last().boundingBox();
    return { x: t.x - 16, y: t.y - 14, width: page.viewportSize().width - (t.x - 16) - 14 };
  };
  await khoanh([
    { loc: m.getByLabel("Người duyệt", { exact: true }), so: 1 },
    { loc: m.getByText("Cho duyệt chứng từ của chính mình"), so: 2 },
    { loc: m.getByRole("button", { name: "Thêm nguồn" }), so: 3 },
    { loc: m.getByLabel("Cách duyệt", { exact: true }), so: 4 },
    { loc: m.getByRole("button", { name: "Không cho gửi duyệt" }), so: 5 },
    { loc: m.getByLabel("Tên bước"), so: 6 },
  ]);
  let c = await ngan();
  const ten = await m.getByLabel("Tên bước").boundingBox();
  await chup("qt-buoc", { ...c, height: ten.y + ten.height + 14 - c.y });

  // ---- Người giữ vai trò, chỉ đúng phòng ----
  await m.getByLabel("Người duyệt", { exact: true }).click();
  await page.getByRole("option", { name: "Người giữ vai trò" }).click();
  await m.getByLabel("Vai trò", { exact: true }).click();
  await page.getByRole("option", { name: /^Giám đốc \(Ban giám đốc\)/ }).click();
  await m.getByText("Hôm nay:", { exact: false }).waitFor();
  await nghi();
  await khoanh([
    { loc: m.getByLabel("Người duyệt", { exact: true }), so: 1 },
    { loc: m.getByLabel("Vai trò", { exact: true }), so: 2 },
    { loc: m.getByText("Đúng phòng mình", { exact: true }), so: 3 },
    { loc: m.getByText("Hôm nay:", { exact: false }), so: 4 },
  ]);
  c = await ngan();
  const homNay = await m.getByText("Hôm nay:", { exact: false }).boundingBox();
  await chup("qt-vai", { ...c, height: homNay.y + homNay.height + 14 - c.y });
  await m.getByLabel("Tên bước").fill("Giám đốc duyệt");

  // ---- Từ chối và hạn ----
  await m.getByText("Từ chối và hạn", { exact: true }).click();
  await nghi();
  await page.setViewportSize({ width: 1200, height: 1100 }); // đủ cao để thanh Lưu không che công tắc cuối
  await nghi();
  await khoanh([
    { loc: m.getByLabel("Từ chối thì chuyển về"), so: 1 },
    { loc: m.getByText("Duyệt lại từ đầu", { exact: true }), so: 2 },
    { loc: m.getByLabel("Nhắc sau (giờ)"), so: 3 },
    { loc: m.getByLabel("Hạn duyệt (giờ)"), so: 4 },
    { loc: m.getByLabel("Quá hạn thì"), so: 5 },
    { loc: m.getByText("Bắt ghi ý kiến khi duyệt"), so: 6 },
  ]);
  c = await ngan();
  const dauTab = await m.getByText("Từ chối và hạn", { exact: true }).boundingBox();
  const yk = await m.getByText("Bắt ghi ý kiến khi duyệt").boundingBox();
  await chup("qt-tu-choi", { x: c.x, y: dauTab.y - 14, width: c.width, height: yk.y + yk.height + 30 - dauTab.y });

  // ---- Điều kiện: đổi ngưỡng 1 tỷ thành 50 triệu ----
  await page.setViewportSize({ width: 1200, height: 1300 }); // ngăn điều kiện dài, khung thường cắt mất nửa dưới
  await m.getByText("Theo điều kiện", { exact: true }).first().click();
  const tenNhanh = m.getByLabel("Tên nhánh").nth(1);
  await tenNhanh.waitFor();
  await tenNhanh.fill("Dưới 50 triệu, không dưới vốn, trong mức khách");
  await m.getByText("50 triệu", { exact: true }).first().click();
  await nghi();
  const the = m.locator("[data-nhanh]").nth(1);
  await the.evaluate((e) => e.scrollIntoView({ block: "start" }));
  await nghi();
  await khoanh([
    { loc: tenNhanh, so: 1 },
    { loc: the.getByLabel("Trường").first(), so: 2 },
    { loc: the.getByText("50 triệu", { exact: true }).first(), so: 3 },
    { loc: the.getByRole("button", { name: "Thêm điều kiện" }), so: 4 },
    { loc: the.getByLabel("Đi hết nhánh thì"), so: 5 },
  ]);
  const t = await the.boundingBox();
  const v2 = page.viewportSize();
  await chup("qt-dieu-kien", { x: t.x - 8, y: t.y - 8, width: v2.width - t.x, height: Math.min(t.height + 16, v2.height - t.y + 8) });

  // ---- Lưu ----
  await page.setViewportSize({ width: 1200, height: 760 });
  await m.getByRole("button", { name: "Đóng", exact: true }).click();
  await nghi();
  await khoanh([
    { loc: m.getByText(/^Đã sửa/), so: 1 },
    { loc: nutSo("Bỏ thay đổi"), so: 2 },
    { loc: nutSo("Lưu luồng"), so: 3 },
  ]);
  const thanh = await nutSo("Lưu luồng").boundingBox();
  const v3 = await vung();
  await chup("qt-luu", { x: v3.x, y: v3.y, width: v3.width, height: thanh.y + thanh.height + 14 - v3.y });
  await nutSo("Lưu luồng").click();
  await m.getByText(/Bản 2 dùng từ/).waitFor({ timeout: 30000 });

  // ---- Chia theo mốc (chỉ để chụp, không lưu) ----
  await moLoai();
  await m.getByText("Đơn mua hàng", { exact: true }).last().click();
  await nutSo("Thêm vào đây").first().click({ timeout: 60000 });
  await page.getByRole("menuitem", { name: /^Điều kiện/ }).or(page.getByRole("button", { name: /^Điều kiện/ })).first().click();
  await nghi(1500);
  await m.getByText("Khác", { exact: true }).last().click();
  await m.getByRole("button", { name: "Chuyển sang chia theo mốc" }).click();
  await m.getByLabel("Mốc", { exact: true }).first().fill("20000000");
  await page.setViewportSize({ width: 1200, height: 1300 });
  await m.getByRole("button", { name: "Thêm mốc" }).click();
  await nghi(1200);
  await khoanh([
    { loc: m.getByLabel("Chia theo trường"), so: 1 },
    { loc: m.getByLabel("Mốc", { exact: true }).first(), so: 2 },
    { loc: m.getByRole("button", { name: "Thêm mốc" }), so: 3 },
  ]);
  const truong = await m.getByLabel("Chia theo trường").boundingBox();
  const them = await m.getByRole("button", { name: "Thêm mốc" }).boundingBox();
  const v4 = page.viewportSize();
  await chup("qt-moc", { x: truong.x - 16, y: truong.y - 34, width: v4.width - truong.x, height: Math.min(them.y + them.height + 16, v4.height) - (truong.y - 34) });
};
