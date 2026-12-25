// Ảnh pv-01: tab Phân việc của màn Quy trình duyệt. Gõ thử hạn làm để hiện nút Lưu rồi bỏ, không lưu.
// Cần dữ liệu thử (không chạy trên DB thật, vì kịch bản bấm Nhận việc và ghi chứng từ). Chạy trong thư mục này:
//   CHUP_BASE=<địa chỉ bản thử> CHUP_USER=admin CHUP_MK=<mật khẩu thử> CHUP_CAO=1040 \
//     node ../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs <file này> ../hinh

const TRANG = (cao) => ({ x: 244, y: 56, width: 1196, height: cao });
const cho = async (page, ms = 1500) => { await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(ms); };
const nut = (page, ten) => page.getByRole("button", { name: ten, exact: true });

export default async ({ page, chup, khoanh, mo }) => {
  await mo("quy-trinh-duyet");
  await page.getByRole("tab", { name: /Phân việc/ }).click();
  await cho(page);
  await page.getByLabel("Hạn làm của Lập đơn hàng bán, tính bằng giờ").fill("24");
  await page.waitForTimeout(600);
  const dong = page.locator("tbody").filter({ hasText: "Lập lệnh sản xuất" });
  await khoanh([
    { loc: page.locator("tbody").first().locator("td").nth(1).locator("label, button, [role=switch]").first(), so: 1 },
    { loc: page.getByLabel("Hạn làm của Lập đơn hàng bán, tính bằng giờ"), so: 2 },
    { loc: dong.locator("td").nth(3), so: 3 },
    { loc: dong.locator("td").nth(4), so: 4 },
    { loc: dong.locator("td").nth(5), so: 5 },
    { loc: page.getByRole("button", { name: /^Lưu/ }).last(), so: 6 },
  ]);
  await chup("pv-01-phan-viec", { x: 244, y: 56, width: 1196, height: 984 });
};
