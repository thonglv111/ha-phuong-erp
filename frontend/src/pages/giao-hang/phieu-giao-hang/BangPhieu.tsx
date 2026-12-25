/** Bảng danh sách phiếu giao hàng — lưới đặc `lds-*`. Phiếu nhiều đơn hiện số đơn đầu và "+2 đơn",
 *  rê chuột hay bấm thấy đủ, mỗi số đơn bấm được. Không có Xem tiền thì không có cột tiền. */
import { useState, type ReactNode } from "react";

import type { DonCuaPhieuGiao, PhieuGiaoDong } from "../../../api/phieuGiaoHang";
import { EmptyRow } from "../../../components/EmptyState";
import {
  CuonLuoi, ngayVN, rongLuoi, soCotGhim, soVN, type CauHinhLuoi, type CotLuoi,
} from "../../../components/LuoiDs";
import { PhanTrangDayDu } from "../../../components/PhanTrangDayDu";
import { PopoverO } from "../../../components/PopoverO";
import { diChuyen } from "../../ke-toan/shared/BangPhieu";
import { TrangThaiPhieuGiao } from "./TrangThaiPhieuGiao";

/** Mở màn đơn: đơn sản xuất và đơn thương mại là hai màn, hai ô quyền. */
export interface MoDon {
  duoc: (o: DonCuaPhieuGiao) => boolean;
  mo: (o: DonCuaPhieuGiao) => void;
}

export interface CotPGH extends CotLuoi {
  w?: number;
  n?: boolean;
  /** Cột tiền: ẩn với người không có Xem tiền. */
  tien?: boolean;
}

export const COT_PGH: CotPGH[] = [
  { key: "ma", label: "Số", coDinh: true, w: 96 },
  { key: "khach", label: "Khách hàng" },
  { key: "tam_tinh", label: "Tạm tính chưa thuế", n: true, tien: true, w: 148 },
  { key: "trang_thai", label: "Trạng thái", w: 212 },
  { key: "ngay_giao", label: "Ngày giao", w: 100 },
  { key: "kho", label: "Kho xuất", w: 140 },
  { key: "don", label: "Đơn bán", w: 156 },
  { key: "nguoi_lap", label: "Người lập", w: 116 },
];

/** Số đơn đầu bấm được; còn đơn nữa thì nút "+n đơn" mở đủ danh sách. */
export function DonCuaPhieu({ orders, onMoDon }: {
  orders: DonCuaPhieuGiao[];
  /** Vắng = chỗ dùng không điều hướng được; trả false cho đơn vai này không mở được. */
  onMoDon?: MoDon;
}) {
  const [neo, setNeo] = useState<HTMLElement | null>(null);
  const soDon = (o: DonCuaPhieuGiao) =>
    onMoDon?.duoc(o) ? (
      <button type="button" className="lds-lk" onClick={(e) => { e.stopPropagation(); onMoDon.mo(o); }}>{o.no}</button>
    ) : (
      <span>{o.no}</span>
    );
  if (!orders.length) return null;
  const con = orders.length - 1;
  return (
    <span className="pgh-don" title={orders.length > 1 ? orders.map((o) => o.no).join("\n") : undefined}>
      {soDon(orders[0])}
      {con > 0 && (
        <button type="button" className="pgh-don__them" aria-expanded={neo != null}
          onClick={(e) => { e.stopPropagation(); setNeo(neo ? null : e.currentTarget); }}>
          {`+${con} đơn`}
        </button>
      )}
      {neo && (
        // Bấm trong hộp không được lọt xuống dòng bảng (hộp treo ở body nhưng sự kiện React vẫn nổi lên).
        <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <PopoverO anchor={neo} onDong={() => setNeo(null)} width={220} label="Các đơn của phiếu">
            <span className="pgh-don__ds">{orders.map((o) => <span key={o.id}>{soDon(o)}</span>)}</span>
          </PopoverO>
        </span>
      )}
    </span>
  );
}

function O({ cot, p, onMoDon }: { cot: string; p: PhieuGiaoDong; onMoDon?: MoDon }): ReactNode {
  switch (cot) {
    case "ma":
      return <td>{p.ma}</td>;
    case "khach":
      return <td title={p.khach_ten ?? undefined}>{p.khach_ten}</td>;
    case "tam_tinh":
      return <td className="n">{soVN(p.tam_tinh)}</td>;
    case "trang_thai":
      return <td className="pgh-o-tt"><TrangThaiPhieuGiao p={p} /></td>;
    case "ngay_giao":
      return <td>{ngayVN(p.ngay_giao)}</td>;
    case "kho":
      return <td title={p.kho_ten ?? undefined}>{p.kho_ten}</td>;
    case "don":
      return <td><DonCuaPhieu orders={p.orders} onMoDon={onMoDon} /></td>;
    case "nguoi_lap":
      return <td title={p.nguoi_lap_ten ?? undefined}>{p.nguoi_lap_ten}</td>;
    default:
      return <td />;
  }
}

export function BangPhieu({
  cot, luoi, rows, loading, loi, onTaiLai, dangXem, onMo, onMoDon, coLoc, onBoLoc,
  trang, size, tong, onTrang, onSize,
}: {
  cot: CotPGH[];
  luoi?: CauHinhLuoi;
  rows: PhieuGiaoDong[];
  loading: boolean;
  loi: string | null;
  onTaiLai: () => void;
  dangXem: number | null;
  onMo: (id: number) => void;
  onMoDon?: MoDon;
  coLoc: boolean;
  onBoLoc: () => void;
  trang: number;
  size: number;
  tong: number;
  onTrang: (n: number) => void;
  onSize: (n: number) => void;
}) {
  return (
    <div className="lds-sheet" aria-busy={loading || undefined}>
      <CuonLuoi ghim={soCotGhim(cot, luoi?.ghim)}>
        <table className="lds-g pgh-bang" style={{ minWidth: rongLuoi(cot) }}>
          <colgroup>
            {cot.map((c) => <col key={c.key} style={c.w ? { width: c.w } : undefined} />)}
          </colgroup>
          <thead>
            <tr>{cot.map((c) => <th key={c.key} className={c.n ? "n" : undefined}>{c.label}{luoi?.keo(c.key)}</th>)}</tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <EmptyRow colSpan={cot.length} trangThai="dang-tai" />
            ) : loi && rows.length === 0 ? (
              <tr>
                <td colSpan={cot.length} className="lds-trong">
                  <span className="lds-do" role="alert">{loi}</span>{" "}
                  <button type="button" className="lds-lk" onClick={onTaiLai}>Thử lại</button>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={cot.length} className="lds-trong">
                  {coLoc ? (
                    <>
                      Không có phiếu nào khớp điều kiện đang lọc.{" "}
                      <button type="button" className="lds-lk" onClick={onBoLoc}>Xoá bộ lọc</button>
                    </>
                  ) : "Chưa có phiếu giao hàng nào."}
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id}
                  className={`lds-dong${p.id === dangXem ? " is-chon" : ""}${p.trang_thai_hien === "da_huy" ? " kt-da-huy" : ""}`}
                  tabIndex={0} onClick={() => onMo(p.id)}
                  onKeyDown={(e) => { if (e.target === e.currentTarget) diChuyen(e, () => onMo(p.id)); }}>
                  {cot.map((c) => <O key={c.key} cot={c.key} p={p} onMoDon={onMoDon} />)}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CuonLuoi>
      {!loi && tong > 0 && (
        <PhanTrangDayDu trang={trang} size={size} tong={tong} soDong={rows.length} onTrang={onTrang} onSize={onSize}
          loading={loading} donVi="phiếu" ariaLabel="Phân trang phiếu giao hàng" />
      )}
    </div>
  );
}
