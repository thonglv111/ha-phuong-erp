// Cuốn Sản xuất tại xưởng: chụp lại 01, 02, 04, 06, 10 và phiếu in (28/12/2026, "con" thành "bát",
// "Tề giấy in" thành "Cắt giấy trước in"). Ảnh 02 có bấm nhận khuôn, bắt đầu: chỉ chạy trên bản dữ liệu chép riêng.
// CHUP_LENH = id lệnh đang phát hành có khuôn bế; BUOC = các ảnh cần chụp.
//   CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/x05-chup-lai-bat.mjs hinh
const LENH = process.env.CHUP_LENH || "18";
const BUOC = (process.env.BUOC || "01,02,04,06,10").split(",");
export default async ({ page, chup, khoanh, mo }) => {
  const co = (x) => BUOC.includes(x);
  const lenh = async () => {
    await mo(`san-xuat-xuong&page=san-xuat-xuong&lsx=${LENH}`);
    await page.locator(".sxx-gn").first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
  };
  const tuyen = (ten) => page.getByRole("button", { name: new RegExp(`^\\d?\\s*${ten}`) }).first();

  if (co("01")) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mo("san-xuat-xuong");
    await page.getByText("LSX26-0006").first().waitFor({ timeout: 30000 });
    const nut = page.getByRole("button", { name: /^Lọc/ }).first();
    await nut.click();
    await page.waitForTimeout(500);
    await page.getByText("Cần lo", { exact: true }).last().click();
    await page.waitForTimeout(800);
    const x = await page.locator("aside").first().boundingBox();
    const trai = x ? x.x + x.width : 244;
    await khoanh([
      { loc: page.getByRole("button", { name: /^Tất cả/ }).first().locator("xpath=.."), so: 1, pad: 3 },
      { loc: page.getByPlaceholder(/Tìm mã lệnh/), so: 2, pad: 6 },
      { loc: nut, so: 3, pad: 3 },
      { loc: page.getByRole("button", { name: "Cột" }).first(), so: 4, pad: 3 },
    ]);
    await chup("01-danh-sach", { x: trai, y: 56, width: 1440 - trai, height: 780 });
    await khoanh([]);
  }

  if (co("02")) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await lenh();
    await tuyen("Bế").click();
    await page.waitForTimeout(1500);
    // Bản chép riêng: nhận khuôn và bắt đầu công đoạn Bế để khối có đủ dòng khuôn và nút của quản đốc.
    for (const ten of [/^Đã nhận khuôn$/, /^Bắt đầu$/]) {
      const n = page.getByRole("button", { name: ten }).first();
      if ((await n.count()) && (await n.isEnabled())) {
        await n.click();
        await page.waitForTimeout(2500);
        const ok = page.getByRole("button", { name: /^(Đồng ý|Xác nhận)$/ }).first();
        if (await ok.count()) await ok.click();
        await page.waitForTimeout(3500);
      }
    }
    const x = await page.locator("aside").first().boundingBox();
    const trai = x ? x.x + x.width : 244;
    const dau = page.getByText("Danh sách lệnh").first()
      .locator("xpath=ancestor::*[contains(., 'In phiếu công nghệ')][1]");
    await khoanh([
      { loc: dau, so: 1, pad: 2 },
      { loc: tuyen("Cắt giấy trước in").locator("xpath=.."), so: 2, pad: 3 },
      { loc: tuyen("Bế"), so: 3, pad: 2 },
      { loc: page.locator(".sxx-gn").first(), so: 4, pad: 3 },
      { loc: page.locator(".sxx-khuon").first(), so: 5, pad: 2 },
    ]);
    await chup("02-chi-tiet", { x: trai, y: 0, width: 1440 - trai, height: 1000 });
    await khoanh([]);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  if (co("04")) {
    await mo("san-xuat-xuong");
    await page.getByText("LSX26-0001").first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    await chup("04-dien-thoai-danh-sach");
  }
  if (co("06")) {
    await lenh();
    await page.getByText("Xin vật tư cho").first().evaluate((el) => {
      const khoi = el.closest("section") ?? el.parentElement.parentElement;
      khoi.scrollIntoView({ block: "start" });
      let p = khoi.parentElement;
      while (p && !(p.scrollHeight > p.clientHeight + 4 && getComputedStyle(p).overflowY !== "visible")) p = p.parentElement;
      (p ?? document.scrollingElement).scrollTop -= 110;
    });
    await page.waitForTimeout(800);
    await chup("06-dien-thoai-vat-tu");
  }
  if (co("10")) {
    const goc = new URL(page.url()).origin;
    await page.goto(`${goc}/#lsx=${LENH}&pv=1`);
    await tuyen("In offset").click({ timeout: 30000 });
    await page.waitForTimeout(1800);
    await chup("10-quet-ma-dien-thoai");
  }
};
