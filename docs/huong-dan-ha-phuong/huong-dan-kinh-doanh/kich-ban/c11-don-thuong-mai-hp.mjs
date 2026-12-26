// Tài liệu Kinh doanh In Hà Phương: ảnh kd-90-tm-tao-don (trang Tạo đơn thương mại có ô Địa chỉ giao).
// Chạy: node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs c11-don-thuong-mai-hp.mjs ../hinh
// (CHUP_BASE, CHUP_USER, CHUP_MK). Chỉ điền trang rồi chụp, không bấm Lưu.
// Cần khách KHACH (hồ sơ có địa chỉ) và mặt hàng thương mại HANG còn tồn ở kho Cửa hàng.
const KHACH = process.env.KHACH || "Phúc Long";
const HANG = process.env.HANG || "Sổ lò xo A5";

export default async ({ page, chup, khoanh }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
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
  const diaChi = trang.locator("label.dtm__o", { hasText: "Địa chỉ giao" });
  await diaChi.waitFor();
  await trang.getByText("Chọn người giao").click();
  await page.locator(".ocg__pop [role=option]").first().click();
  await page.waitForTimeout(1200);
  const nut = trang.getByRole("button", { name: /^Tạo, chốt/ });
  console.log("địa chỉ:", await diaChi.locator("textarea").inputValue(), "| nút:", await nut.innerText(), "| khoá:", await nut.isDisabled());
  await page.mouse.move(2, 2);
  await khoanh([
    { loc: trang.locator("label", { hasText: "Giao nội bộ" }).last(), ngoai: true },
    { loc: diaChi, ngoai: true },
    { loc: nut },
  ]);
  await chup("kd-90-tm-tao-don");
};
