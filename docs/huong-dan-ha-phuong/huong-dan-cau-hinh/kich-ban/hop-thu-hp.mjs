// ht-01, ht-02 (người duyệt) và cv-02 (ANH=gui, người gửi). Cần hai báo giá đang chờ duyệt.
//   CHUP_BASE=<frontend thử> node ../../../huong-dan-ke-hoach-sx/kich-ban/chup-ui.mjs hop-thu-hp.mjs ../hinh
export default async ({ page, chup, khoanh, mo }) => {
  const cat = { x: 244, y: 66, width: 1280 - 244 };
  await page.setViewportSize({ width: 1280, height: 620 });
  if (process.env.ANH === "gui") {
    await mo("cong-viec"); await page.waitForTimeout(5000);
    await page.getByText("Duyệt", { exact: true }).first().click().catch(() => {});
    const t = page.getByRole("button", { name: /Tôi đã gửi/ }).or(page.getByRole("tab", { name: /Tôi đã gửi/ })).first();
    await t.click(); await page.waitForTimeout(4000);
    await khoanh([{ loc: t, so: 1 }]);
    await chup("cv-02-toi-gui", { ...cat, height: 620 - 66 });
  } else {
    await mo("hop-thu"); await page.waitForTimeout(6000);
    const tab = page.getByText("Tất cả", { exact: true }).first(), xl = page.getByText("Đã xử lý", { exact: true }).first();
    const a = await tab.boundingBox(), b = await xl.boundingBox();
    await page.evaluate(([x, y, w, h]) => { const d = document.createElement("div"); d.id = "__tab"; Object.assign(d.style, { position: "fixed", left: x + "px", top: y + "px", width: w + "px", height: h + "px" }); document.body.appendChild(d); }, [a.x - 8, a.y - 6, b.x + b.width - a.x + 16, a.height + 12]);
    const nut = await page.getByText("Đã xử lý", { exact: true }).first().boundingBox();
    await page.evaluate(([y]) => { const d = document.createElement("div"); d.id = "__cc"; Object.assign(d.style, { position: "fixed", left: "455px", top: y + "px", width: "0px" }); document.body.appendChild(d); }, [nut.y - 40]);
    await page.evaluate(() => { const e = document.getElementById("__cc"); Object.assign(e.style, { left: (document.getElementById("__tab").getBoundingClientRect().right - 134) + "px", width: "134px", height: "26px" }); });
    await khoanh([{ loc: page.locator("#__tab"), so: 1, pad: 0 }, { loc: page.locator("#__cc"), so: 2, pad: 0 }]);
    await chup("ht-01-hop-thu", { ...cat, y: 52, height: 620 - 52 });
    await page.getByText("BG26-0014").first().click();
    await page.waitForTimeout(4000);
    await khoanh([
      { loc: page.getByText("Báo giá BG26-0014 chờ bạn duyệt").first(), so: 1 },
      { loc: page.getByPlaceholder(/Ghi ý kiến/), so: 2 },
      { loc: page.getByRole("button", { name: /Trả lại|Từ chối/ }).last(), so: null },
      { loc: page.getByRole("button", { name: /^Duyệt$/ }).last(), so: 3 },
    ]);
    await chup("ht-02-doc", { ...cat, height: 620 - 66 });
  }
};
