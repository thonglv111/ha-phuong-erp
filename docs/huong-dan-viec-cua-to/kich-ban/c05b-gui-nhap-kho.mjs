// Chương 5, mục Bước cuối: gửi nhập kho. Mở việc của bước cuối (TO, MA, mặc định Tổ Dán, LSX26-0012), tab Giao
// và nhận, khoanh số còn chưa gửi, nút, Đã gửi kho, Kho đã nhận. Cần việc đã gửi kho ít nhất một lần và còn
// hàng tốt chưa gửi. SL=<số>: ghi thêm một lần trước khi chụp (GHI dữ liệu). GHI=1: chụp xong thì bấm Gửi nhập kho.
import { moViec, moTab, clipNgan } from "./chung.mjs";

export default async ({ page, chup, khoanh }) => {
  const ngan = await moViec(page, `thuc-hien-sx:${process.env.TO ?? "13"}`, process.env.MA ?? "LSX26-0012");
  if (process.env.SL) {
    await moTab(page, "Sản lượng");
    await ngan.getByRole("button", { name: "Ghi sản lượng" }).first().click();
    const hop = page.locator("[role=dialog]").last();
    await hop.getByLabel(/Số lượng làm được/).fill(process.env.SL);
    await page.waitForTimeout(400);
    await hop.getByRole("button", { name: "Ghi sản lượng" }).last().click();
    await hop.waitFor({ state: "hidden" });
  }
  await moTab(page, "Giao và nhận");
  const nut = ngan.getByRole("button", { name: "Gửi nhập kho" });
  await nut.waitFor();
  await page.waitForTimeout(7000);
  await khoanh([
    { loc: ngan.getByText(/chưa gửi kho$/).first() },
    { loc: nut },
    { loc: ngan.getByText("Đã gửi kho", { exact: true }).locator("..") },
    { loc: ngan.getByText("Kho đã nhận", { exact: true }).locator("..") },
  ]);
  const b = await clipNgan(page);
  await chup("vtt-44-gui-nhap-kho", { ...b, height: Math.min(b.height, Number(process.env.CAO ?? 860)) });
  if (process.env.GHI === "1") { await nut.click(); await page.waitForTimeout(4000); }
};
