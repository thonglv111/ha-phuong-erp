// Tổ trưởng duyệt phiếu của tổ, máy tính 1440x900. GHI DỮ LIỆU THẬT.
// BUOC=nghi | tangca | vang | huy (sau khi nhân viên xin hủy đơn đã duyệt)
const B = process.env.BUOC;
export default async ({ page: p, chup, khoanh, mo }) => {
  const nut = (t) => p.getByRole("button", { name: t }).filter({ visible: true });
  const tab = (t) => p.locator("button,[role=tab]").filter({ hasText: t }).filter({ visible: true }).first();
  const dong = (t) => p.locator("table tbody tr").filter({ hasText: t }).first();
  const cho = (ms = 900) => p.waitForTimeout(ms);
  const chu = async (l) => (await l.innerText()).replace(/\s*\n+\s*|\t/g, " | ");
  // Cắt bỏ thanh bên và thanh trên, chỉ giữ phần nội dung cao `h`.
  const cat = (h) => ({ x: 244, y: 56, width: 1196, height: h });
  const hop = p.locator("[role=dialog]").first();
  const choBang = async () => { await p.waitForFunction(() => !/Đang tải/.test(document.body.innerText), null, { timeout: 7000 }).catch(() => {}); await cho(500); };
  if (B === "nghi") {
    await mo("nghi-phep"); await tab("Duyệt đơn").click(); await choBang();
    const d = dong("Hoàng Anh Tú"); const n = d.locator("button");
    await khoanh([{ loc: tab("Duyệt đơn") }, { loc: d.locator("input[type=checkbox]") }, { loc: n.first(), tren: true }, { loc: n.nth(1), tren: true }]);
    await chup("ns-20-duyet-nghi", { ...cat(355), width: p.viewportSize().width - 244 });
    await n.first().click(); await cho(1500);
    console.log("sau:", (await chu(p.locator("body"))).split("Nội quy công ty").pop().slice(0, 500));
  }
  if (B === "huy") {
    await mo("nghi-phep"); await tab("Duyệt đơn").click(); await choBang();
    await nut("Đồng ý hủy").scrollIntoViewIfNeeded(); await cho();
    const k = p.locator(".xh-hang-doi"); const b = await k.boundingBox();
    await khoanh([{ loc: nut("Giữ nguyên") }, { loc: nut("Đồng ý hủy") }]);
    await chup("ns-21-xin-huy", { x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 });
    await nut("Đồng ý hủy").click(); await cho(); console.log(await chu(p.locator("[role=dialog],[role=alertdialog]").last()));
    await p.locator("[role=dialog],[role=alertdialog]").last().getByRole("button", { name: /Đồng ý hủy|Hủy đơn/ }).click(); await cho(1500);
    console.log("sau:", (await chu(p.locator("body"))).split("Nội quy công ty").pop().slice(0, 300));
  }
  if (B === "tangca") {
    await mo("tang-ca"); await tab("Duyệt phiếu").click(); await choBang();
    for (const t of ["Hoàng Anh Tú", "Đặng Quốc Bảo"]) await dong(t).locator("input[type=checkbox]").check();
    await cho(400); console.log((await chu(p.locator("body"))).split("Nội quy công ty").pop().slice(0, 600));
    await khoanh([{ loc: dong("Hoàng Anh Tú").locator("input[type=checkbox]") }, { loc: nut("Duyệt tất cả") }, { loc: nut(/Tạo hộ thợ/) }]);
    await chup("ns-22-duyet-tang-ca", cat(380));
    await nut("Duyệt tất cả").click(); await cho(1500);
    if (await hop.count()) { console.log("hộp:", await chu(hop)); await hop.getByRole("button", { name: /Duyệt|Đồng ý|Xác nhận/ }).last().click(); await cho(1200); }
    console.log("sau:", (await chu(p.locator("body"))).split("Nội quy công ty").pop().slice(0, 500));
  }
  if (B === "vang") {
    await mo("cham-cong"); await tab(/Đi muộn/).click(); await choBang(); await tab(/Duyệt phiếu/).click(); await choBang();
    const d = dong("Hoàng Anh Tú");
    await khoanh([{ loc: tab(/Duyệt phiếu/) }, { loc: d.getByRole("button", { name: "Duyệt" }), tren: true }, { loc: nut(/Khai hộ thợ/) }]);
    await chup("ns-23-duyet-vang", cat(580));
    await d.getByRole("button", { name: "Duyệt" }).click(); await cho(1500);
    console.log("sau:", (await chu(p.locator("body"))).split("Nội quy công ty").pop().slice(0, 500));
  }
};
