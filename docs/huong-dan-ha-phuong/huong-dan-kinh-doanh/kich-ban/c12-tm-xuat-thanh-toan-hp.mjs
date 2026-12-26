// Tài liệu Kinh doanh In Hà Phương: hai ảnh khối Xuất hàng và Thanh toán của trang Tạo đơn thương mại
// (kd-91-tm-xuat-hang, kd-92-tm-thanh-toan). Chỉ điền trang rồi chụp, không bấm Lưu.
// Chạy: node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c12-tm-xuat-thanh-toan-hp.mjs ../hinh
// (CHUP_BASE, CHUP_USER, CHUP_MK). Cần khách KHACH và mặt hàng thương mại HANG còn tồn ở kho Cửa hàng.
const KHACH = process.env.KHACH || "Phúc Long";
const HANG = process.env.HANG || "Sổ lò xo A5";

export default async ({ page, chup, khoanh }) => {
  await page.setViewportSize({ width: 1440, height: 2000 });
  page.setDefaultTimeout(15000);
  await page.goto(`${process.env.CHUP_BASE || "http://localhost:5173"}/?man=don-hang-thuong-mai`);
  await page.getByRole("button", { name: /Tạo đơn thương mại/ }).click();
  const trang = page.locator("main.tdtm");
  await trang.waitFor();
  await page.addStyleTag({ content: "[data-sonner-toaster],.hover-tip,[role=tooltip]{display:none!important}" });
  await trang.getByRole("button", { name: /Chọn khách hàng$/ }).click();
  await page.getByText(KHACH).last().click();
  const hang = trang.getByPlaceholder("Gõ mã hoặc tên để thêm hàng");
  await hang.click();
  await hang.fill(HANG);
  await page.waitForTimeout(1200);
  await page.getByText(HANG).last().click();
  await trang.getByRole("textbox", { name: "Số lượng" }).first().fill("20");
  await trang.getByText("Giao nội bộ", { exact: true }).click();
  await trang.locator("label.dtm__o", { hasText: "Địa chỉ giao" }).waitFor();
  await trang.locator("label.dtm__o", { hasText: "Địa chỉ giao" }).locator("textarea").fill("Lô 12, KCN Tân Bình, phường Tây Thạnh, TP. Hồ Chí Minh");
  await trang.getByRole("button", { name: "Người giao" }).click();
  await page.locator(".ocg__pop [role=option]").first().click();
  await trang.getByRole("radio", { name: "Khách trả ngay" }).click();
  await page.waitForTimeout(1500);
  await page.mouse.move(5, 5);

  const khung = async (o) => {
    const b = await o.boundingBox();
    return { x: b.x - 18, y: b.y - 18, width: b.width + 36, height: b.height + 36 };
  };

  const xuat = trang.locator("section[aria-label='Xuất hàng']");
  const oChu = (chu) => xuat.getByText(chu, { exact: false }).first().locator("xpath=..");
  await khoanh([
    { loc: xuat.locator(".tdtm__hai-chon").first(), ten: "xuất ngay hay sau" },
    { loc: oChu("Kho xuất"), ten: "kho xuất" },
    { loc: xuat.getByRole("radiogroup", { name: /Cách giao/ }), ten: "cách giao" },
    { loc: oChu("Người giao"), ten: "người giao" },
    { loc: xuat.locator("label.dtm__o", { hasText: "Địa chỉ giao" }), ten: "địa chỉ" },
  ]);
  await chup("kd-91-tm-xuat-hang", await khung(xuat));

  const tt = trang.locator("section[aria-label='Thanh toán']");
  await khoanh([
    { loc: tt.locator(".tdtm__hai-chon"), ten: "trả ngay hay sau" },
    { loc: tt.locator(".tdtm__nhan"), ten: "nhận bằng" },
    { loc: tt.locator("label.dtm__o").first(), ten: "tiền đưa" },
    { loc: tt.locator(".tdtm__tom"), ten: "tóm tắt" },
  ]);
  await chup("kd-92-tm-thanh-toan", await khung(tt));
};
