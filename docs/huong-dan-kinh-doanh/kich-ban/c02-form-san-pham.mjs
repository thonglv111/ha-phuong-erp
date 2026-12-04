// Chương Tính giá: ảnh form sản phẩm kd-12 (khối 1, tờ rời), kd-13 (khối 3, Số kẽm), kd-17 (khối 3, sách),
// kd-18 (khối 1, Số trang + Đóng thành, gấp tay). Chụp lại 04/12/2026 sau khi gỡ ô Số bài in, thêm ô Số trang,
// Đóng thành và Số kẽm sửa tay.
// Chạy: node ../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c02-form-san-pham.mjs ../hinh
// Bản chạy thử dùng CHUP_BASE (vd http://localhost:5185). Dữ liệu mẫu: phiếu PTG-2026-0006 sản phẩm
// "Ruột sách 160 trang" (1.000 cuốn, gấp tay 32 trang, in AB, mực K).
// Chỉ đổi trên màn hình rồi chụp, KHÔNG bấm Xong / Đóng: thẻ chỉ tự lưu khi đóng, chạy xong trình duyệt tắt là bỏ.
// kd-12 và kd-13 là ca ruột sổ 100 trang tờ rời: đoạn dựng ca đổi sản phẩm "Thẻ nhân viên" (tờ rời) thành ruột sổ ngay trên màn hình.
// BUOC=khuon chụp kd-15 (phí khuôn) trên PHIEU_HOP / SP_HOP của dữ liệu cũ, không chụp bốn ảnh trên.
const PHIEU = process.env.PHIEU || "PTG-2026-0006";
const SP = process.env.SP || "Ruột sách 160 trang";
const SP_SO = process.env.SP_SO || "Thẻ nhân viên 54×86mm";
const PHIEU_HOP = process.env.PHIEU_HOP || "PTG-2026-0011";
const SP_HOP = process.env.SP_HOP || "Hộp mỹ phẩm ghép metalize UV";

export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });

  // Hộp khoanh bao trọn nhiều phần tử: đưa vào `khoanh` như một locator giả.
  const gop = async (...locs) => {
    const bs = [];
    for (const l of locs) bs.push(await l.first().boundingBox());
    const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    const r = Math.max(...bs.map((b) => b.x + b.width)), d = Math.max(...bs.map((b) => b.y + b.height));
    const box = { x, y, width: r - x, height: d - y };
    return { first: () => ({ boundingBox: async () => box }) };
  };

  const moThe = async (phieu, sp) => {
    await mo("tinh-gia");
    await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" }).catch(() => {});
    await page.getByText(phieu, { exact: true }).first().click();
    await page.getByText(sp, { exact: true }).first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(1500);
    await page.getByText(sp, { exact: true }).first().click();
    await page.getByRole("button", { name: "Xong", exact: true }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(3000);
  };
  // Cuộn thân thẻ để tiêu đề khối nằm sát mép trên vùng cuộn.
  const cuonToi = async (chu, du = 24) => {
    await page.evaluate(({ chu, du }) => {
      const t = [...document.querySelectorAll(".rc-sec__title")].find((e) => e.textContent.includes(chu));
      const sec = t.closest("section");
      let p = sec.parentElement;
      while (p && !(p.scrollHeight > p.clientHeight + 4 && getComputedStyle(p).overflowY !== "visible")) p = p.parentElement;
      p.scrollTop += sec.getBoundingClientRect().top - p.getBoundingClientRect().top - du;
    }, { chu, du });
    await page.waitForTimeout(600);
  };
  // Vùng cắt ảnh: cột trái của thẻ (vùng cuộn), đến hết khối `chuCuoi` nếu có.
  const vung = (chuCuoi) => page.evaluate((chuCuoi) => {
    const t = [...document.querySelectorAll(".rc-sec__title")].find((e) => e.textContent.includes(chuCuoi || "Kỹ thuật in"));
    const sec = t.closest("section");
    let p = sec.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 4 && getComputedStyle(p).overflowY !== "visible")) p = p.parentElement;
    const r = p.getBoundingClientRect(), s = sec.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: chuCuoi ? Math.min(r.height, s.bottom - r.y + 14) : r.height };
  }, chuCuoi);
  const o = (nhan) => page.locator(".tg-field, div").filter({ has: page.getByText(nhan, { exact: true }) }).last();
  const oNhap = (nhan) => page.getByText(nhan, { exact: true }).first().locator("xpath=..").locator("input").first();

  if (process.env.BUOC === "khuon") {
    await moThe(PHIEU_HOP, SP_HOP);
    await cuonToi("Giao hàng", 380);
    await khoanh([
      { loc: page.getByText("Có sẵn", { exact: true }).last() },
      { loc: page.getByText("Làm mới", { exact: true }).last() },
      { loc: await gop(page.getByText("Tổng phí chở hàng").last(), page.getByText("Tổng phí chở hàng").last().locator("xpath=../..").locator("input").first()) },
      { loc: page.getByRole("button", { name: /Thêm khoản chi/ }).last() },
      { loc: page.getByRole("button", { name: "Xong", exact: true }) },
    ]);
    await chup("kd-15-sp-3");
    return;
  }

  await moThe(PHIEU, SP);

  // ---- kd-18: khối 1, Số trang + Đóng thành + Trang mỗi tay (sách 160 trang, tay 32) ----
  await cuonToi("Sản phẩm", 18);
  await khoanh([
    { loc: await gop(page.getByText("Số trang", { exact: true }).first(), oNhap("Số trang")) },
    { loc: await gop(page.getByText("Đóng thành", { exact: true }).first(), page.getByRole("button", { name: "Gấp tay", exact: true })) },
    { loc: await gop(page.getByRole("button", { name: "8", exact: true }), page.getByRole("button", { name: "32", exact: true })) },
    { loc: page.getByLabel("Trang mỗi tay, số khác") },
    { loc: page.getByText(/^= \d+ tay, mỗi tay \d+ trang/) },
  ]);
  await chup("kd-18-so-trang", await vung("Sản phẩm"));

  // ---- kd-17: khối 3 kiểu in sách (Số kẽm 10 = 2 kẽm mỗi tay × 5 tay) ----
  await cuonToi("Kỹ thuật in", 12);
  await khoanh([
    { nhan: "Quy cách in" },
    { loc: await gop(page.getByText("Trang mỗi mặt", { exact: true }), page.getByText(/tay \d+ ÷ \d+ mặt/)) },
    { loc: await gop(page.getByText("Mặt A", { exact: true }), page.getByText("Mặt B", { exact: true }), page.getByText(/^\d+ mực$/).last()) },
    { loc: page.locator(".tg-muc__kemlbl").first() },
    { loc: page.getByText(/kẽm mỗi tay × \d+ tay/) },
  ]);
  await chup("kd-17-sach-in", await vung("Kỹ thuật in"));

  // ---- dựng ca ruột sổ 100 trang tờ rời, 1 mặt, mực K, 1.000 cuốn, 8 con (chỉ trên màn hình) ----
  // Lấy sản phẩm Thẻ nhân viên (tờ rời, máy IN-04, chuỗi Ghi kẽm CTP, In offset, Cán màng, Bế, Đóng gói).
  await moThe(PHIEU, SP_SO);
  await cuonToi("Sản phẩm", 12);
  await page.getByLabel("Tên sản phẩm").fill("Ruột sổ 100 trang");
  await page.getByRole("button", { name: "Đơn vị tính", exact: true }).click();
  await page.getByText("cuốn", { exact: true }).last().click();
  await oNhap("Số trang").fill("100");
  await oNhap("Số trang").press("Tab");
  await oNhap("Dài chi tiết phẳng").fill("210");
  await oNhap("Dài chi tiết phẳng").press("Tab");
  await oNhap("Rộng chi tiết phẳng").fill("297");
  await oNhap("Rộng chi tiết phẳng").press("Tab");
  await page.getByRole("button", { name: "1 mặt", exact: true }).click();
  await page.waitForTimeout(800);
  for (const m of ["C", "M", "Y"]) await page.getByRole("button", { name: `Mực ${m} Mặt A`, exact: true }).click();
  await page.waitForTimeout(1500);
  const veAuto = page.getByRole("button", { name: /về auto/ });
  if (await veAuto.count()) { await veAuto.first().click(); await page.waitForTimeout(800); }
  const tuBinhBai = page.getByRole("button", { name: /tự bình bài/ });
  if (await tuBinhBai.count()) { await tuBinhBai.first().click(); await page.waitForTimeout(800); }
  await page.waitForTimeout(1500);
  // Bỏ Cán màng mờ, giữ Ghi kẽm CTP. Bỏ cả Bế thì chuỗi báo đứt đơn vị nên giữ Bế.
  await cuonToi("Chuỗi công đoạn", 12);
  for (const ten of (process.env.BO_BUOC || "Cán màng mờ").split(",")) {
    await page.locator(".tg-cdv__muc", { hasText: ten }).first().click();
    await page.getByRole("button", { name: `Xóa công đoạn ${ten}` }).click();
    await page.waitForTimeout(1200);
  }

  // ---- kd-12: khối 1 + giấy + số tờ (cột phải cuộn để thấy cả chân khối Số tờ máy tự tính) ----
  await cuonToi("Sản phẩm", 30);
  await page.getByText(/Số tờ máy tự tính/i).last().evaluate((t) => {
    let p = t.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 4 && getComputedStyle(p).overflowY !== "visible")) p = p.parentElement;
    p.scrollTop += t.getBoundingClientRect().top - p.getBoundingClientRect().top - 20;
  });
  await page.waitForTimeout(600);
  await khoanh([
    { nhan: "Tên sản phẩm" },
    { nhan: "Số lượng" },
    { nhan: "Dài chi tiết phẳng" },
    { nhan: "Rộng chi tiết phẳng" },
    { loc: await gop(page.getByText("Số trang", { exact: true }).first(), page.getByRole("button", { name: "Gấp tay", exact: true }), page.getByText(/^= \d+ tờ mỗi/)) },
    { loc: await (async () => {
      const giay = page.locator("section").filter({ has: page.locator(".rc-sec__title", { hasText: "Giấy nguyên" }) }).last();
      return gop(giay.getByText("Giấy", { exact: true }), giay.locator("select, button, input").first(), giay.getByText(/đ \/ kg/));
    })() },
    { loc: page.getByText(/Số tờ máy tự tính/i).last() },
  ]);
  await chup("kd-12-sp-1");

  // ---- kd-13: khối 3 kỹ thuật in, Số kẽm ----
  await cuonToi("Kỹ thuật in", 12);
  const chuoi = page.locator(".rc-sec__title").filter({ hasText: "Chuỗi công đoạn" }).first();
  await khoanh([
    { nhan: "Máy in" },
    { nhan: "Quy cách in" },
    { loc: page.locator(".tg-muc").first() },
    { loc: page.locator(".tg-muc__kemlbl").first() },
    { loc: await gop(chuoi, page.getByText(/\d+ công đoạn/).first()) },
    { loc: page.getByText(/Thêm vật tư/).first() },
  ]);
  await chup("kd-13-sp-2", await vung());

  // ---- thử gõ 0 vào Số kẽm (không chụp, chỉ in ra để biết ô có nhận 0) ----
  if (process.env.THU_0) {
    const o0 = page.locator(".tg-muc__kemin").first();
    await o0.fill("0");
    await o0.press("Tab");
    await page.waitForTimeout(2500);
    console.log("O_KEM=", await o0.inputValue());
    console.log("CHAN_KHOI=", (await page.getByText(/kẽm$/).allInnerTexts()).join(" | "));
    const gv = page.getByText(/GIÁ VỐN SẢN PHẨM NÀY/i).last().locator("xpath=..");
    console.log("GIA_VON=", (await gv.innerText()).split(String.fromCharCode(10)).join(" | "));
  }
};
