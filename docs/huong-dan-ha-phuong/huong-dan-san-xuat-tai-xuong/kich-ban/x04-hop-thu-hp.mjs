// Cuốn Sản xuất tại xưởng: ảnh 11-hop-thu. Chụp bằng tài khoản quản đốc, sau khi thủ kho đã ghi sổ phiếu cho
// một yêu cầu quản đốc gửi và quản đốc CHƯA đọc tin. Chỉ mở và xem.
//   CHUP_BASE=... CHUP_USER=... CHUP_MK=... node D:/jobs/SVN/docs/huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs kich-ban/x04-hop-thu-hp.mjs hinh
export default async ({ page, chup, khoanh, mo }) => {
  await page.setViewportSize({ width: 1100, height: 520 });
  await mo("hop-thu");
  const tin = page.getByText("Yêu cầu đã hoàn tất").first();
  await tin.waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await khoanh([{ loc: tin.locator("xpath=.."), so: 1, pad: 2 }]);
  const x = await page.locator("aside").first().boundingBox();
  const trai = x ? x.x + x.width : 244;
  await chup("11-hop-thu", { x: trai, y: 0, width: 1100 - trai, height: 384 });
};
