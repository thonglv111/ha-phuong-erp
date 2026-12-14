/* Vẽ từng bước của một trường hợp. Dùng: buoc.html?c=a&b=1 (b từ 1 đến 5). */
const q = new URLSearchParams(location.search);
const maCa = q.get("c") || "a";
const buoc = Number(q.get("b") || 1);
const ca = CA[maCa];

function h(tag, attrs, ...con) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") e.className = v; else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of con.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}

const BUOC = [
  null,
  { ten: "Sổ Excel T08, ảnh chụp thật", the: ["tr-the--that", "Sổ thật"], cau: () => ca.gioiThieu || ca.mota },
  { ten: "Cấu hình ở tab Khoán của công đoạn", the: ["tr-the--moi", "Mockup, sau khi làm"], cau: () => "Quản lý khai một lần: công thức, các chip có giá trị, và các khối kíp, bù lỗ, giá theo khách nếu trường hợp cần." },
  { ten: "Tổ ghi sản lượng ở Việc của tổ", the: ["tr-the--cu", "Màn thật, thêm phần mới"], cau: () => "Thợ chỉ tick và gõ số lượng; tiền ra ngay theo công thức đã khai, tên người làm lấy từ tổ." },
  { ten: "Sổ sản lượng ở Khoán theo tổ", the: ["tr-the--cu", "Màn thật, thêm phần mới"], cau: () => "Dòng vừa ghi nằm trong Sổ sản lượng, cùng bộ cột với màn Khoán theo tổ hiện nay." },
  { ten: "Phần khoán trên phiếu lương cuối tháng", the: ["tr-the--cu", "Màn thật, thêm phần mới"], cau: () => "Phiếu lương lấy phần khoán từ Sổ sản lượng, so với bù lỗ, cộng tăng ca khoán." },
];

function tienCot(n) { return typeof n === "number" ? `${fmt(n)} đ` : n; }

function veBuoc1() {
  const khung = h("div", { class: "tr-anh-khung", style: "gap:var(--sp-2)" });
  const anhTo = (src, alt) => h("img", { class: "tr-anh", src, alt, style: "display:block;max-width:100%" });
  for (const e of ca.excel) {
    const loai = e.chi ? [e.chi] : ["f", "v"];
    const blk = h("div", {}, h("div", { class: "tr-anh-nhan" }, e.nhan));
    if (e.nhom) {
      for (let g = 1; g <= e.nhom; g++) for (const m of loai)
        blk.append(h("div", { class: "tr-anh-nhan", style: "margin:2px 0" }, (m === "f" ? "Ô công thức đang hiện" : "Giá trị ra tiền") + (e.nhom > 1 ? `, phần ${g} trên ${e.nhom}` : "")), anhTo(`anh-excel/${e.anh}_${g}${m}.png`, e.nhan));
    } else {
      const hang = h("div", { style: "display:flex;gap:var(--sp-3);align-items:flex-end" });
      for (const m of loai) {
        const img = h("img", { class: "tr-anh", src: `anh-excel/${e.anh}${m}.png`, alt: e.nhan, style: "width:100%" });
        img.onload = () => { img.style.maxWidth = img.naturalWidth + "px"; img.parentNode.style.flex = `${img.naturalWidth} 1 0`; };
        hang.append(h("div", { style: "min-width:0;flex:1 1 0" }, h("div", { class: "tr-anh-nhan", style: "margin:0" }, m === "f" ? "Ô công thức đang hiện" : "Giá trị ra tiền"), img));
      }
      blk.append(hang);
    }
    khung.append(blk);
  }
  return khung;
}

function veBang(head, rows) {
  return h("table", { class: "tr-bang" },
    h("thead", {}, h("tr", {}, head.map((x, i) => h("th", { class: i === head.length - 1 && /\d/.test(rows[0]?.[i] || "") ? "r" : "" }, x)))),
    h("tbody", {}, rows.map((r) => h("tr", {}, r.map((c, i) => h("td", { class: /^[\d.,%]+( đ)?$/.test(c) ? "r" : "" }, c))))));
}

function veBuoc2() {
  const c = ca.cauHinh;
  const goc = h("div", { class: "tr-khung" },
    h("div", { class: "tr-khung__dau" }, h("span", { class: "tr-khung__ten" }, `Công đoạn ${c.congDoan}`), h("span", { class: "tr-khung__phu" }, "Thông tin, Khoán, Công thức tính giá, Nhật ký. Đang mở tab Khoán.")),
    h("div", { class: "tr-khung__than" },
      h("div", {}, h("div", { class: "tr-nhan" }, "Công thức khoán"), h("div", { class: "tr-ct" }, c.congThuc)),
      h("div", {}, h("div", { class: "tr-nhan" }, "Chip có giá trị khai sẵn"),
        h("table", { class: "tr-bang" },
          h("thead", {}, h("tr", {}, ["Nhóm", "Chip", "Giá trị", "Ghi chú"].map((x) => h("th", {}, x)))),
          h("tbody", {}, c.chips.map((r) => h("tr", {}, r.map((x) => h("td", {}, x))))))),
      h("div", { class: "tr-luoi2" }, c.khoi.map((k) => h("div", {}, h("div", { class: "tr-nhan" }, k.ten), veBang(k.head, k.rows)))),
      h("div", { class: "tr-nut" }, h("button", { class: "tk-btn tk-btn--chinh" }, "Lưu"))));
  return goc;
}

function veHop(n) {
  const tickRows = n.ticks.map(([ten, gt, v]) => h("div", { class: "tr-tick" }, h("i", { class: "on" }), h("span", {}, `${ten}: ${gt}`), h("span", { class: "v" }, v)));
  const nguoi = n.nguoi.map(([ten, on]) => h("div", { class: "tr-tick" }, h("i", { class: on ? "on" : "" }), h("span", {}, ten)));
  return h("div", { class: "tr-khung tr-hop" },
    h("div", { class: "tr-khung__dau" }, h("span", { class: "tr-khung__ten" }, n.tieuDe), h("span", { class: "tr-khung__phu" }, n.phuDe)),
    h("div", { class: "tr-khung__than" },
      h("div", {}, h("div", { class: "tr-nhan" }, n.soNhan), h("span", { class: "tr-o tr-o--lon" }, n.so)),
      h("div", {}, h("div", { class: "tr-nhan" }, "Tuỳ chọn của công đoạn"), tickRows),
      h("div", {}, h("div", { class: "tr-nhan" }, "Người làm lần này"), nguoi),
      h("div", {}, n.ra.map(([a, b]) => h("div", { class: "tr-ra", style: "padding:2px 0;border:0" }, h("span", { class: "tr-phu" }, a), h("span", {}, b)))),
      h("div", { class: "tr-ra" }, h("span", {}, "Tiền ước tính"), h("span", { class: "tr-ra__so" }, tienCot(n.tien))),
      n.chia.length ? h("div", { class: "tr-phu" }, "Chia: " + n.chia.map(([a, b]) => `${a} ${fmt(b)} đ`).join(", ")) : null,
      n.vd ? h("div", { class: "tr-phu" }, "Ví dụ để so sánh, không ghi vào sổ") : h("div", { class: "tr-nut" }, h("button", { class: "tk-btn" }, "Huỷ"), h("button", { class: "tk-btn tk-btn--chinh" }, "Ghi sản lượng"))));
}

function veBuoc3() {
  return h("div", { class: ca.nhap.length > 1 ? "tr-luoi2" : "", style: ca.nhap.length > 2 ? `grid-template-columns:repeat(${ca.nhap.length > 3 ? 4 : 3},minmax(0,1fr))` : "" }, ca.nhap.map(veHop));
}

function veBuoc4() {
  const s = ca.so;
  const r = (v) => /^[\d.,]+$/.test(String(v));
  const hang = (rows, hl) => rows.map((x) => {
    const cells = x.slice(0, 7);
    const hlRow = x[7] === true;
    return h("tr", { class: hlRow ? "hl" : "" }, cells.map((c, i) => {
      if (c && typeof c === "object") return h("td", { class: "r" }, h("span", { class: "tr-gach" }, c.gach), " ", c.ra, h("div", { class: "tr-phu" }, c.ghi));
      if (i === 5) return h("td", { class: "r" }, tienCot(c));
      return h("td", { class: i === 4 ? "r" : "" }, c);
    }));
  });
  const phan = (ngay, rows) => [
    h("tr", { class: "ngay" }, h("td", { colspan: 7 }, ngay[0].nhan + (ngay[0].tong ? `    Tổng ngày ${fmt(ngay[0].tong)} đ` : ""))),
    ...hang(rows),
  ];
  const body = s.nhom ? s.nhom.flatMap((g) => phan([{ nhan: g.nhan, tong: g.tong }], g.rows)) : [...phan(s.ngay, s.rows)];
  if (s.ngay2) body.push(...phan(s.ngay2, s.rows2));
  if (s.chanTong) body.push(h("tr", { class: "tong" }, h("td", { colspan: 5 }, s.chanTong[0]), h("td", { class: "r" }, tienCot(s.chanTong[1])), h("td", {}, "")));
  return h("div", { class: "tr-khung" },
    h("div", { class: "tr-khung__dau" }, h("span", { class: "tr-khung__ten" }, "Sổ sản lượng"), h("span", { class: "tr-khung__phu" }, "Khoán theo tổ, tháng 08/2026")),
    h("table", { class: "tr-bang" }, h("thead", {}, h("tr", {}, s.cot.map((x, i) => h("th", { class: i === 4 || i === 5 ? "r" : "" }, x)))), h("tbody", {}, body)));
}

function veBuoc5() {
  const l = ca.luong;
  return h("div", { class: "tr-khung tr-hop--rong" },
    h("div", { class: "tr-khung__dau" }, h("span", { class: "tr-khung__ten" }, "PHIẾU LƯƠNG"), h("span", { class: "tr-khung__phu" }, `${l.ten}, ${l.chuc}, tháng 08/2026${l.ngayCong ? `, ngày công ${l.ngayCong}` : ""}`)),
    h("div", { class: "tr-khung__than" },
      h("table", { class: "tr-bang" },
        h("thead", {}, h("tr", {}, h("th", {}, "Các khoản thu từ khoán"), h("th", {}, "Cách tính"), h("th", { class: "r" }, "Số tiền"))),
        h("tbody", {}, l.rows.map(([a, b, c]) => h("tr", {}, h("td", {}, a), h("td", { class: "tr-phu" }, c), h("td", { class: "r" }, tienCot(b)))),
          h("tr", { class: "tong" }, h("td", { colspan: 2 }, l.tong[0]), h("td", { class: "r", style: "font-size:var(--fs-lg)" }, tienCot(l.tong[1]))))),
      h("div", { class: "tr-ghichu" }, l.ghi)));
}

const phan4 = [null, veBuoc1, veBuoc2, veBuoc3, veBuoc4, veBuoc5][buoc];
const b = BUOC[buoc];
const trang = h("div", { class: "tr-trang" },
  h("div", { class: "tr-dau" },
    h("div", {}, h("div", { class: "tr-dau__so" }, `Trường hợp ${maCa.toUpperCase()}`), h("div", { class: "tr-dau__ten" }, ca.ten)),
    h("div", { class: "tr-dau__buoc" }, `Hình ${buoc} trên 5: ${b.ten}`, " ", h("span", { class: `tr-the ${b.the[0]}` }, b.the[1]))),
  h("div", { class: "tr-than" }, phan4()),
  h("div", { class: "tr-chan" }, h("span", {}, b.cau()), buoc === 1 ? h("span", { class: "tr-chan__nguon" }, ca.nguon) : null));
document.body.append(trang);
