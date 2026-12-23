// Chương Ghép nhiều lệnh thành một bài (23/12/2026).
//   BUOC=tick  hai lệnh rời, tick rồi khoanh nút Ghép (không bấm): khsx-25. LENH1, LENH2.
//   BUOC=bai   bài Nháp chưa khai số con. Gõ số con SO_CON ("LSX=8,LSX=12") rồi LƯU THẬT: khsx-26, 27, 28 (đặt CHUP_CAO=1500).
//   BUOC=lenh  lệnh LENH1 đang nằm trong bài, tab Công đoạn: khsx-29.
const { LENH1 = "LSX26-0022", LENH2 = "LSX26-0023", BAI = "GB26-0009", BUOC = "tick",
  SO_CON = "LSX26-0020=12,LSX26-0022=8,LSX26-0023=12" } = process.env;
export default async ({ page, chup, khoanh, xoaKhoanh, mo }) => {
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" }).catch(() => {});
  const main = page.locator("main").first();
  const dong = (ma) => page.locator("tbody tr").filter({ hasText: ma }).first();
  // Cắt từ mép trên của `tu` (mặc định đầu main) tới mép dưới của `den`.
  const cat = async (ten, tu, den) => {
    const b = await main.boundingBox();
    const y = tu ? Math.max((await tu.boundingBox()).y - 16, b.y) : b.y;
    const d = await den.boundingBox();
    await chup(ten, { x: b.x, y, width: b.width, height: Math.min(d.y + d.height + 16, page.viewportSize().height) - y });
    await xoaKhoanh();
  };
  const tabBai = async (ten) => { await page.getByRole("tab", { name: ten, exact: false }).first().click(); await page.waitForTimeout(1800); };
  const the = (ten) => page.locator(".khsx-spec__card").filter({ has: page.getByRole("heading", { name: ten }) }).first();

  await mo("ke-hoach-sx");
  const tabLenh = page.getByRole("tab", { name: /^Lệnh sản xuất/ });
  if (BUOC !== "tick" && await tabLenh.count()) await tabLenh.click();

  if (BUOC === "tick") {
    await page.getByRole("tab", { name: /Hàng chờ tiếp nhận/ }).click();
    await dong(LENH1).waitFor({ timeout: 20000 });
    await dong(LENH1).getByRole("checkbox").check();
    await dong(LENH2).getByRole("checkbox").check();
    await page.waitForTimeout(600);
    await khoanh([
      { loc: dong(LENH1).getByRole("checkbox"), so: 1 },
      { loc: dong(LENH2).getByRole("checkbox"), so: null },
      { loc: page.getByRole("region", { name: "Lệnh đã chọn" }).getByRole("button", { name: "Ghép" }), so: 2 },
    ]);
    const b = await main.boundingBox();
    await chup("khsx-25-ghep-tick", { x: b.x, y: b.y, width: b.width, height: 420 });
    return;
  }

  await dong(BUOC === "bai" ? BAI : LENH1).waitFor({ timeout: 20000 });
  await page.getByText(BUOC === "bai" ? BAI : LENH1, { exact: true }).first().click();
  await page.getByRole("tab", { name: "Công đoạn" }).waitFor({ timeout: 20000 });
  await page.waitForTimeout(2500);

  if (BUOC === "bai") {
    for (const cap of SO_CON.split(",")) {
      const [ma, con] = cap.split("=");
      await page.getByRole("textbox", { name: `Số con của ${ma} trên một tờ in` }).fill(con);
    }
    await page.getByRole("button", { name: "Lưu thay đổi" }).first().click();
    await page.getByText("Tính khi lưu").first().waitFor({ state: "detached", timeout: 20000 });
    await page.getByText(`Đã lưu ${BAI}`).first().waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(800);
    await khoanh([
      { loc: page.getByText(/Còn thiếu \d+ mục/).first() },
      { loc: page.getByRole("textbox", { name: /^Số con của/ }).first() },
      { loc: page.getByRole("columnheader", { name: "Dự kiến ra" }) },
      { loc: page.locator(".gb-tach").first() },
    ]);
    await cat("khsx-26-bai-chung", null, page.locator(".gb-tach").first());

    await tabBai("Quy cách");
    await page.locator("#gb-giay").evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(400);
    await khoanh([
      { loc: page.locator("#gb-giay") },
      { loc: page.getByLabel("Bù hao của bài").first().locator("xpath=..") },
      { loc: page.locator(".tg-imp__stage").first() },
    ]);
    await cat("khsx-27-bai-quy-cach", page.getByRole("tab", { name: "Quy cách" }).first(), page.locator(".tg-imp").first());

    await tabBai("Công đoạn");
    const chung = page.getByText("Làm chung", { exact: true }).first();
    await page.getByText("Công đoạn sản xuất", { exact: true }).first().evaluate((e) => e.scrollIntoView({ block: "start" }));
    await page.evaluate(() => { const m = document.querySelector("main"); let p = m; while (p && p.scrollHeight <= p.clientHeight) p = p.parentElement; (p ?? document.scrollingElement).scrollBy(0, -90); });
    await page.waitForTimeout(500);
    const lenh = page.locator("main").getByText(LENH1, { exact: true }).first();
    await khoanh([{ loc: chung }, { loc: lenh }]);
    const b = await main.boundingBox();
    const y = (await page.getByText("Công đoạn sản xuất", { exact: true }).first().boundingBox()).y - 24;
    await chup("khsx-28-bai-cong-doan", { x: b.x, y, width: b.width, height: Math.min(page.viewportSize().height - y, 880) });
    return;
  }

  await tabBai("Công đoạn");
  await page.getByRole("button", { name: "Bảng danh sách" }).first().click();
  await page.waitForTimeout(800);
  const bao = page.getByText(/làm chung ở/i).first();
  await khoanh([{ loc: bao }, { loc: page.getByText(new RegExp(`Làm chung ở ${BAI}`)).first() }]);
  const b = await main.boundingBox();
  await chup("khsx-29-lenh-trong-bai", { x: b.x, y: b.y, width: b.width, height: page.viewportSize().height - b.y });
};
