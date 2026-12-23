// Màn LỆNH SẢN XUẤT: danh sách và trang chi tiết, điều hướng bằng state (không react-router).
//
// Đơn xuống sản xuất thì mỗi dòng hàng tự có một lệnh ở Hàng chờ tiếp nhận (hiện ngay qua SSE). Người giao
// tick lệnh rồi Ghép, Giao; lệnh đã giao nằm ở tab Lệnh sản xuất của người phụ trách, mở ra sửa công đoạn
// và số lượng rồi đánh dấu "Sẵn sàng lập kế hoạch". Bài ghép mở ở cùng màn này.
import { useCallback, useEffect, useState } from "react";

import { X } from "lucide-react";

import { lsxGhepApi, type TabLenh } from "../api/lsxGhep";
import { useCan } from "../auth/permissions";
import { useAuth } from "../auth/useAuth";
import { BaiDetailView } from "./lenh-san-xuat/bai/BaiDetailView";
import { CHIP_MAC_DINH, DanhSachLenh, type XemTab } from "./lenh-san-xuat/DanhSachLenh";
import {
  LOC_KHSX_TRONG, locKhsxLenUrl, locKhsxTuUrl, useDieuKienChuaCoLenh, useDieuKienCho,
  useDieuKienLenhKhsx, type LocKhsx,
} from "./loc-san-xuat/dieu-kien-ke-hoach-sx";
import { LsxDetailView } from "./LsxDetailView";
import { useNapTenDonVi } from "./tenDonVi";
import { useLocMan } from "./thanh-loc/useLocMan";

import "./ke-hoach-sx.css";

type View = { mode: "list" } | { mode: "lenh"; id: number; buoc?: string } | { mode: "bai"; id: number };

const XEM_DAU: Record<TabLenh, XemTab> = {
  cho: { chip: CHIP_MAC_DINH.cho, q: "", trang: 1 },
  lenh: { chip: CHIP_MAC_DINH.lenh, q: "", trang: 1 },
};

export function KeHoachSXPage({
  navigate,
  openLsxId,
  openBaiGhepId,
  openSeq,
  eventTick = 0,
  dinhKemDem,
  onBadgeStale,
}: {
  navigate?: (id: string, params?: Record<string, unknown>) => void;
  /** Mở thẳng chi tiết MỘT lệnh. */
  openLsxId?: number | null;
  /** Mở thẳng MỘT bài ghép. */
  openBaiGhepId?: number | null;
  /** Tăng mỗi lượt điều hướng: bấm lại cùng một liên kết vẫn mở lại đúng lệnh, bài. */
  openSeq?: number | null;
  /** Tăng mỗi lần có sự kiện thời gian thực: nạp lại. */
  eventTick?: number;
  /** Số lần tệp đính kèm đổi, đếm theo id lệnh: chỉ màn chi tiết đúng lệnh nạp lại danh sách tệp. */
  dinhKemDem?: Record<number, number>;
  onBadgeStale?: () => void;
}) {
  const { token } = useAuth();
  const laNguoiGiao = useCan()("san_xuat", "reassign");
  useNapTenDonVi();

  const [view, setView] = useState<View>({ mode: "list" });
  const [tabChon, setTab] = useState<TabLenh>("cho");
  // Không có ô Giao thì không có tab Hàng chờ tiếp nhận.
  const tab: TabLenh = laNguoiGiao ? tabChon : "lenh";
  const [xem, setXem] = useState(XEM_DAU);
  const [size, setSize] = useState(25);
  const [cham, setCham] = useState({ cho: false, lenh: false });
  const [bao, setBao] = useState<string | null>(null);
  const [nguonTick, setNguonTick] = useState(0);
  const [loc, setLoc] = useLocMan<LocKhsx>("ke-hoach-sx", LOC_KHSX_TRONG, locKhsxTuUrl, locKhsxLenUrl);

  const tick = eventTick + nguonTick;
  const dkCho = useDieuKienCho(tick, !laNguoiGiao);
  const dkChuaCo = useDieuKienChuaCoLenh(tick, !laNguoiGiao);
  const dkLenh = useDieuKienLenhKhsx(tick, loc.lenh.loc);

  // Chấm của hai tab không theo bộ lọc: tab đang không mở vẫn biết có việc mới.
  useEffect(() => {
    if (token) lsxGhepApi.cham(token).then(setCham).catch(() => {});
  }, [token, tick, view.mode]);

  useEffect(() => {
    if (openLsxId) setView({ mode: "lenh", id: openLsxId });
  }, [openLsxId, openSeq]);
  useEffect(() => {
    if (openBaiGhepId) setView({ mode: "bai", id: openBaiGhepId });
  }, [openBaiGhepId, openSeq]);

  useEffect(() => {
    if (!bao) return;
    const t = setTimeout(() => setBao(null), 6000);
    return () => clearTimeout(t);
  }, [bao]);

  // Người phụ trách mở lệnh thì chấm tắt (máy chủ tự kiểm đúng người).
  const daMo = useCallback((lsxId: number) => {
    if (token) lsxGhepApi.daMo(token, lsxId).catch(() => {});
  }, [token]);
  const lenhMo = view.mode === "lenh" ? view.id : null;
  useEffect(() => {
    if (lenhMo != null) daMo(lenhMo);
  }, [lenhMo, daMo]);

  const doiDuLieu = useCallback(() => {
    setNguonTick((n) => n + 1);
    onBadgeStale?.();
  }, [onBadgeStale]);

  const veDanhSach = () => setView({ mode: "list" });
  const moBai = (id: number) => setView({ mode: "bai", id });

  // Báo xong là thẻ nổi, không chèn vào trang: lưới đứng yên nên bấm liên tiếp không trượt dòng.
  const theBao = bao && (
    <div className="gb-toast" role="status">
      <span>{bao}</span>
      <button type="button" aria-label="Đóng thông báo" onClick={() => setBao(null)}><X size={14} /></button>
    </div>
  );

  if (view.mode === "lenh") {
    return (
      <main className="khsx">
        <LsxDetailView
          key={view.id}
          lsxId={view.id}
          navigate={navigate}
          onBack={veDanhSach}
          onMoBai={moBai}
          moBuoc={view.buoc}
          onChanged={doiDuLieu}
          eventTick={eventTick}
          dinhKemTick={dinhKemDem?.[view.id] ?? 0}
        />
        {theBao}
      </main>
    );
  }
  if (view.mode === "bai") {
    return (
      <main className="khsx">
        <BaiDetailView
          key={view.id}
          baiId={view.id}
          navigate={navigate}
          onBack={veDanhSach}
          onTan={(chu) => {
            setBao(chu);
            veDanhSach();
          }}
          onMoLenh={(id, buoc) => setView({ mode: "lenh", id, buoc })}
          onDaMo={daMo}
          onChanged={doiDuLieu}
          eventTick={eventTick}
          dinhKemDem={dinhKemDem}
          onBao={setBao}
        />
        {theBao}
      </main>
    );
  }

  const nutTab = (key: TabLenh, nhan: string, chamTab: string | false) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      className={`khsx-tabman__btn${tab === key ? " is-active" : ""}`}
      onClick={() => {
        setTab(key);
        setBao(null);
      }}
    >
      {nhan}
      {chamTab && <span className="khsx-tabman__cham" aria-label={chamTab} />}
    </button>
  );

  return (
    <main className="khsx lds">
      <header className="lds-dau">
        <h1 className="lds-dau__ten">Lệnh sản xuất</h1>
        {/* Tab không mang số đếm: có việc mới thì một chấm nhỏ, số nằm ở chip và chân bảng. */}
        {laNguoiGiao && (
          <div className="khsx-tabman" role="tablist" aria-label="Khu vực làm việc">
            {nutTab("cho", "Hàng chờ tiếp nhận", cham.cho && "Còn lệnh chưa giao")}
            {nutTab("lenh", "Lệnh sản xuất", cham.lenh && "Có lệnh mới giao cho bạn")}
          </div>
        )}
      </header>

      <DanhSachLenh
        key={tab}
        tab={tab}
        dieuKien={{ chinh: tab === "cho" ? dkCho : dkLenh, chuaCo: dkChuaCo }}
        locTab={loc[tab]}
        onLocTab={(t) => setLoc({ ...loc, [tab]: t })}
        xem={xem[tab]}
        onXem={(x) => setXem((m) => ({ ...m, [tab]: x }))}
        size={size}
        onSize={(n) => {
          setSize(n);
          setXem((m) => ({ cho: { ...m.cho, trang: 1 }, lenh: { ...m.lenh, trang: 1 } }));
        }}
        tick={eventTick}
        onMo={(d) => setView({ mode: d.loai, id: d.id })}
        onDoi={doiDuLieu}
        onBao={setBao}
      />
      {theBao}
    </main>
  );
}
