// Cuốn Sản xuất tại xưởng: ảnh 02-chi-tiet, 03-ghi-tai-cho, 08-xem-lan-ghi, 05-dien-thoai-lenh.
// Chụp 17/12/2026 khi dải ghi đổi sang bố cục gọn (Sản lượng / Lỗi, Các lần ghi cạnh ô nhập). Kịch bản này GHI MỘT
// LẦN SẢN LƯỢNG THẬT, chỉ chạy trên bản dữ liệu chép riêng. Cần một lệnh có công đoạn In đang làm (đổi bằng biến môi
// trường CHUP_LENH = id lệnh).
//   CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/x02-ghi-tung-nguoi.mjs hinh
const LENH = process.env.CHUP_LENH || "18";
export default async ({ page, chup, khoanh, mo }) => {
  const tuyen = () => page.getByRole("button", { name: /^\d?\s*In offset/ }).first();
  const moLenh = async () => {
    await mo(`san-xuat-xuong&page=san-xuat-xuong&lsx=${LENH}`);
    // Tài khoản có quyền bắt đầu thì phần mềm tự chọn bước đã có hàng kế sau: bấm lại đúng công đoạn đang làm.
    await tuyen().click({ timeout: 30000 });
    await page.locator(".sxx-gn__nhap .sxx-cot").first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
  };
  await page.setViewportSize({ width: 1440, height: 1000 });
  await moLenh();
  const x = await page.locator("aside").first().boundingBox();
  const trai = x ? x.x + x.width : 244;
  await chup("02-chi-tiet", { x: trai, y: 0, width: 1440 - trai, height: 1000 });

  const o = (ten, cot) => page.getByRole("textbox", { name: `${cot} của ${ten}` });
  await o("Nguyễn Văn Hải", "Sản lượng").fill("120");
  await o("Nguyễn Văn Hải", "Lỗi").fill("2");
  await o("Bùi Văn Toàn", "Sản lượng").fill("100");
  if (await o("Lê Thị Hoa", "Sản lượng").count()) await o("Lê Thị Hoa", "Sản lượng").fill("80");
  if (await o("Lê Thị Hoa", "Sản lượng").count()) await o("Lê Thị Hoa", "Lỗi").fill("1");
  await page.getByRole("button", { name: "Ghi chú" }).click();
  await page.getByRole("textbox", { name: "Ghi chú" }).fill("ca chiều");
  await page.waitForTimeout(300);
  const gn = page.locator(".sxx-gn").first();
  const bt = await tuyen().boundingBox();
  const bg = await gn.boundingBox();
  await khoanh([
    { loc: tuyen(), so: 1, pad: 2 },
    { loc: page.locator(".sxx-gn__ngay"), so: 2, pad: 3 },
    { loc: page.locator(".sxx-gn__nhap .sxx-cot .sxx-h:not(.sxx-h--dau)").first(), so: 3, pad: 1 },
    { loc: page.locator(".sxx-gn__nhap button.sxx-nhe").first(), so: 4, pad: 3 },
    { loc: page.locator('[data-testid="sxx-tn-tong"]'), so: 5, pad: 2 },
    { loc: page.locator(".sxx-gn__ghi"), so: 6, pad: 3 },
  ]);
  await chup("03-ghi-tai-cho", { x: bg.x - 16, y: bt.y - 44, width: bg.width + 32, height: bg.y + bg.height - bt.y + 60 });

  await page.locator(".sxx-gn__ghi").click();
  await page.locator("button.sxx-ln__dong").last().waitFor({ timeout: 20000 });
  await page.waitForTimeout(4000); // chờ thông báo "Đã ghi sản lượng." tắt
  await page.locator("button.sxx-ln__dong").last().click();
  await page.waitForTimeout(500);
  await page.locator(".sxx-ln").scrollIntoViewIfNeeded();
  await khoanh([
    { loc: page.locator("button.sxx-ln__dong").last(), so: 1, pad: 3 },
    { loc: page.locator(".sxx-bung").getByRole("button", { name: "Sửa" }), so: 2, pad: 3 },
  ]);
  const b = await page.locator(".sxx-ln").boundingBox();
  await chup("08-xem-lan-ghi", { x: b.x - 16, y: b.y - 6, width: b.width + 32, height: b.height + 16 });

  await page.setViewportSize({ width: 375, height: 812 });
  await moLenh();
  await chup("05-dien-thoai-lenh");
};
