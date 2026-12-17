// Cuốn Sản xuất tại xưởng: ảnh 02-chi-tiet, 03-ghi-tai-cho, 08-xem-lan-ghi, 05-dien-thoai-lenh.
// Chụp 17/12/2026 khi dải ghi đổi sang ghi từng người. Kịch bản này GHI MỘT LẦN SẢN LƯỢNG THẬT, chỉ chạy trên
// bản dữ liệu chép riêng. Cần một lệnh có công đoạn In đang làm (đổi bằng biến môi trường CHUP_LENH = id lệnh).
//   CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/x02-ghi-tung-nguoi.mjs hinh
const LENH = process.env.CHUP_LENH || "18";
export default async ({ page, chup, khoanh, mo }) => {
  const moLenh = async () => {
    await mo(`san-xuat-xuong&page=san-xuat-xuong&lsx=${LENH}`);
    // Tài khoản có quyền bắt đầu thì phần mềm tự chọn bước đã có hàng kế sau: bấm lại đúng công đoạn đang làm.
    await page.getByText("In offset", { exact: true }).first().click({ timeout: 30000 });
    await page.locator(".sxx-tn__luoi").first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
  };
  await page.setViewportSize({ width: 1440, height: 1000 });
  await moLenh();
  const x = await page.locator("aside").first().boundingBox();
  const trai = x ? x.x + x.width : 244;
  await chup("02-chi-tiet", { x: trai, y: 0, width: 1440 - trai, height: 1000 });

  const o = (ten, cot) => page.getByRole("textbox", { name: `${cot} của ${ten}` });
  await o("Nguyễn Văn Hải", "Tốt").fill("300");
  await o("Nguyễn Văn Hải", "Hỏng").fill("2");
  await o("Bùi Văn Toàn", "Tốt").fill("250");
  await o("Lê Thị Hoa", "Tốt").fill("180");
  await o("Lê Thị Hoa", "Hỏng").fill("1");
  await page.getByRole("textbox", { name: "Ghi chú" }).fill("ca chiều");
  const the = page.locator(".sxx-pb").locator("xpath=..");
  await khoanh([
    { loc: the.getByRole("button", { name: /In offset/ }).first(), so: 1, pad: 2 },
    { loc: page.locator(".sxx-tn__ngay"), so: 2, pad: 3 },
    { loc: page.locator(".sxx-tn__luoi"), so: 3, pad: 4 },
    { loc: page.locator(".sxx-tn__them"), so: 4, pad: 3 },
    { loc: page.locator(".sxx-tn__tong"), so: 5, pad: 4 },
    { loc: page.locator(".sxx-tn__chan .sxx-ghi__nut"), so: 6, pad: 3 },
  ]);
  await chup("03-ghi-tai-cho", await the.boundingBox());

  await page.locator(".sxx-tn__chan .sxx-ghi__nut").click();
  await page.locator(".sxx-lan__bung").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(4000); // chờ thông báo "Đã ghi sản lượng." tắt
  await page.locator(".sxx-lan__bung").last().click();
  await page.waitForTimeout(500);
  await page.locator(".sxx-lan").scrollIntoViewIfNeeded();
  await khoanh([
    { loc: page.locator(".sxx-lan__bung").last(), so: 1, pad: 3 },
    { loc: page.locator(".sxx-lan__sua"), so: 2, pad: 3 },
  ]);
  const b = await page.locator(".sxx-lan").boundingBox();
  await chup("08-xem-lan-ghi", { x: b.x - 16, y: b.y - 6, width: b.width + 32, height: b.height + 16 });

  await page.setViewportSize({ width: 375, height: 812 });
  await moLenh();
  await chup("05-dien-thoai-lenh");
};
