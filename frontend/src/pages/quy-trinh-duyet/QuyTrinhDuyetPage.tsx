// Màn Quy trình duyệt (Quản lý hệ thống): ba tab Luồng duyệt, Ủy quyền, Lượt chạy; bấm một loại chứng từ
// thì mở trang luồng riêng của nó. Tab, loại và lượt đang mở ghi lên URL để tải lại hay gửi link vẫn đúng chỗ.
import { useState } from "react";

import { useCan } from "../../auth/permissions";
import { docThamSoMan, useDongBoUrl } from "../ke-toan/shared/urlMan";
import { BangLuong } from "./BangLuong";
import { DaiTab } from "./chung";
import { TrangLuong } from "./luong/TrangLuong";
import "./qtd.css";

const MAN = "quy-trinh-duyet";

export type TabChinh = "luong" | "uy-quyen" | "luot-chay";
export type MucLuong = "so-do" | "trang-thai" | "nhat-ky";

const TABS: { id: TabChinh; ten: string }[] = [
  { id: "luong", ten: "Luồng duyệt" },
  { id: "uy-quyen", ten: "Ủy quyền" },
  { id: "luot-chay", ten: "Lượt chạy" },
];

export function QuyTrinhDuyetPage() {
  const can = useCan();
  const suaDuoc = can("quy_trinh_duyet", "update");
  const [dau] = useState(() => docThamSoMan(MAN));
  const [tab, setTab] = useState<TabChinh>(() => {
    const t = dau?.get("tab");
    return t === "uy-quyen" || t === "luot-chay" ? t : "luong";
  });
  const [loai, setLoai] = useState<string | null>(() => dau?.get("loai") ?? null);
  const [muc, setMuc] = useState<MucLuong>(() => {
    const m = dau?.get("muc");
    return m === "trang-thai" || m === "nhat-ky" ? m : "so-do";
  });
  const [luot, setLuot] = useState<string | null>(() => dau?.get("luot") ?? null);
  useDongBoUrl(MAN, {
    tab: tab === "luong" ? undefined : tab,
    loai: loai ?? undefined,
    muc: loai && muc !== "so-do" ? muc : undefined,
    luot: tab === "luot-chay" ? luot ?? undefined : undefined,
  });

  if (loai) {
    return <TrangLuong key={loai} loai={loai} suaDuoc={suaDuoc} muc={muc} onMuc={setMuc} onVe={() => setLoai(null)} />;
  }

  return (
    <main className="qtd">
      <header className="qtd__dau">
        <h1 className="qtd__tieu-de">Quy trình duyệt</h1>
        <DaiTab ds={TABS} chon={tab} onChon={setTab} nhan="Mục của Quy trình duyệt" />
      </header>
      {tab === "luong" && <BangLuong onMo={(t) => { setMuc("so-do"); setLoai(t); }} />}
      {tab === "uy-quyen" && <div className="qtd__trong">Đang dựng ({suaDuoc ? "sửa" : "xem"}).</div>}
      {tab === "luot-chay" && <div className="qtd__trong">Đang dựng {luot}<button type="button" onClick={() => setLuot(null)}>x</button></div>}
    </main>
  );
}
