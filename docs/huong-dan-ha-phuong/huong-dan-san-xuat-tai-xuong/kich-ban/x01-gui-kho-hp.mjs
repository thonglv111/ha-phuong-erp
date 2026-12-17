// Cuốn Sản xuất tại xưởng: ảnh 01-danh-sach (mở Lọc > Cần lo), 04-dien-thoai-danh-sach, 07-gui-nhap-kho.
// Chụp 16/12/2026 sau khi Hà Phương bỏ KCS. Cần một lệnh đã kết thúc bước cuối, dùng khuôn, còn số chưa gửi kho
// (đổi LENH bằng biến môi trường CHUP_LENH = id lệnh). Chỉ mở và xem.
//   CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/x01-gui-kho-hp.mjs hinh
const LENH = process.env.CHUP_LENH || "17";
export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mo("san-xuat-xuong");
  await page.getByText("LSX26-0005").first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: /^Lọc/ }).first().click();
  await page.waitForTimeout(500);
  await page.getByText("Cần lo", { exact: true }).last().click();
  await page.waitForTimeout(700);
  const x = await page.locator("aside").first().boundingBox();
  const trai = x ? x.x + x.width : 244;
  const khung = { x: trai, y: 56, width: 1440 - trai, height: 780 };
  await chup("01-danh-sach", khung);

  await mo(`san-xuat-xuong&page=san-xuat-xuong&lsx=${LENH}`);
  await page.waitForTimeout(2500);
  const khoi = page.locator(".sxx-gn");
  const k = await khoi.boundingBox();
  await khoanh([
    { loc: page.locator(".sxx-khuon button"), so: 1, pad: 5 },
    { loc: page.locator(".sxx-nk:not(.sxx-khuon) button"), so: 2, pad: 5 },
  ]);
  await chup("07-gui-nhap-kho", { x: k.x, y: k.y + 2, width: k.width, height: k.height });

  await page.setViewportSize({ width: 375, height: 812 });
  await mo("san-xuat-xuong");
  await page.waitForTimeout(1500);
  await chup("04-dien-thoai-danh-sach");
};
