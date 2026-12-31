// Ảnh kho gọn của Hà Phương (31/12/2026, cờ kho_gon). Chỉ mở và xem, không lưu gì.
//   Cuốn Cấu hình: 58-kho (thêm kho), 43-may-chung (máy có ô Làm xong nhập kho; CHUP_MAY = mã máy)
//   Cuốn Sản xuất tại xưởng: 07-gui-nhap-kho (CHUP_LENH = id lệnh, bước cuối còn số chưa nhập kho)
// CHUP_BASE=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/kho-gon-hp.mjs <thu-muc-ra>
const MAY = process.env.CHUP_MAY || "KTS-01";
const LENH = process.env.CHUP_LENH || "1";
export default async ({ page, chup, khoanh, xoaKhoanh, mo }) => {
  const ngan = () => page.locator(".rc-field").first().locator("xpath=ancestor::*[.//button[normalize-space()='Hủy']][1]");
  const o = (t) => page.locator(".rc-field", { hasText: t }).first();

  await mo("khai-bao-kho");
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Thêm kho hàng" }).click();
  await page.waitForTimeout(1200);
  let k = await ngan().boundingBox();
  await khoanh([
    { loc: o("Tên"), so: 1 },
    { loc: o("Vị trí kho"), so: 2 },
    { loc: o("Kho thành phẩm"), so: 3 },
    { loc: o("Nơi đặt kho"), so: 4 },
    { loc: page.getByRole("tab", { name: "Vị trí kho" }).or(page.getByRole("button", { name: "Vị trí kho" })), so: 5 },
  ]);
  const day = await o("Nơi đặt kho").boundingBox();
  await chup("58-kho", { x: k.x, y: 0, width: k.width, height: day.y + day.height + 32 });
  await xoaKhoanh();

  await mo("may-thiet-bi");
  await page.waitForTimeout(2500);
  await page.locator("td", { hasText: MAY }).first().click();
  await page.waitForTimeout(1500);
  k = await ngan().boundingBox();
  await khoanh([
    { loc: o("Nhóm máy"), so: 1 },
    { loc: o("Tổ đứng máy"), so: 2 },
    { loc: o("Làm xong nhập kho"), so: 3 },
  ]);
  const cuoi = await o("Ghi chú").boundingBox();
  await chup("43-may-chung", { x: k.x, y: 0, width: k.width, height: cuoi.y + cuoi.height + 24 });
  await xoaKhoanh();

  await mo(`san-xuat-xuong&lsx=${LENH}`);
  await page.waitForTimeout(3000);
  const khoi = page.locator(".sxx-gn");
  const g = await khoi.boundingBox();
  await khoanh([{ loc: page.locator(".sxx-nk:not(.sxx-khuon) button"), so: 1, pad: 5 }]);
  await chup("07-gui-nhap-kho", { x: g.x, y: g.y + 2, width: g.width, height: g.height });
};
