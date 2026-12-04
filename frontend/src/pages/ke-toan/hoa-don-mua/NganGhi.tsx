/** Ngăn GHI hóa đơn mua — "ngăn phải hai bước" như Hóa đơn bán (04/12/2026).
 *
 *  Bước 1: chọn nhà cung cấp, rồi tích các dòng đợt giao còn phần chưa ghi hóa đơn (gom theo phiếu mua rồi
 *  tới đợt; cột Số nhận, Đã ghi, Còn lại). Bước 2: dòng hàng (sửa số lượng không quá Còn lại, đơn giá khoá
 *  theo phiếu mua, tiền do máy gợi ý), thêm dòng dịch vụ, ký hiệu, số và ngày hóa đơn, ba ô gõ theo hóa đơn
 *  đặt cạnh số máy cộng, dải đối chiếu lệch. Lệch chỉ là CẢNH BÁO: nút Lưu vẫn bấm được.
 *
 *  Truyền `sua` thì sửa hóa đơn đó: vào thẳng Bước 2 với dòng và số đã ghi; Bước 1 vẫn mở lại được để tích
 *  thêm hoặc bỏ dòng. Tiền ở màn này là số tạm; máy chủ chốt khi lưu. Lỗi 409 và 422 hiện nguyên câu. */
import { CircleAlert, Trash2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";

import {
  ApiError, api, type HoaDonMua, type HoaDonMuaDongChuaGhi, type HoaDonMuaDong,
} from "../../../api/client";
import { useAuth } from "../../../auth/useAuth";
import { ChonNgay } from "../../../components/ChonNgay";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { OGoDinhDang } from "../../../components/OGoDinhDang";
import { OSoLe } from "../../../components/OSoLe";
import { ChipTT, soVN } from "../../../components/LuoiDs";
import { homNayVN } from "../../../utils/ky";
import { NHAN_TIEN, ngay, vietSo } from "../shared/dinhDang";
import { OF, idO, nhayToiLoi, type LoiForm } from "../shared/KhungFormPhieu";
import { NganPhai } from "../shared/NganPhai";
import { useMucThuChi } from "../shared/OChonMuc";
import {
  dongDichVuMoi, dongGuiDi, dongTuGoiY, loiDong, soNguyen, tienDong, tongDong, type DongMua,
} from "./dongGhi";
import { ChonNcc, type NccDaChon } from "./ChonNcc";

/** Chuỗi chữ số gõ vào → hiện có dấu chấm nghìn. */
const hienSo = (v: string) => (v === "" ? "" : soNguyen(v).toLocaleString("vi-VN"));
const chiSo = (v: string) => v.replace(/\D/g, "");

/** Dòng đã ghi của hóa đơn → dòng sửa được. Dòng hàng nguồn lấy từ danh sách còn ghi được (đã bỏ phần của
 *  chính hóa đơn này); không thấy thì dựng tạm từ dòng đã ghi. */
function dongTuHoaDon(l: HoaDonMuaDong, ds: HoaDonMuaDongChuaGhi[]): DongMua {
  if (l.kind === "hang") {
    const g = ds.find((x) => x.purchase_delivery_line_id === l.purchase_delivery_line_id) ?? {
      purchase_delivery_line_id: l.purchase_delivery_line_id ?? 0,
      purchase_request_id: l.purchase_request_id ?? 0,
      phieu_ma: l.phieu_ma ?? "",
      delivery_id: l.delivery_id ?? 0,
      dot_seq: l.dot_seq ?? 0,
      delivery_date: l.delivery_date ?? "",
      item_name: l.item_name ?? "",
      unit: l.unit ?? "",
      so_nhan: l.so_nhan ?? l.qty,
      da_ghi: 0,
      con_lai: l.qty,
      don_gia: l.don_gia,
      vat_pct: l.vat_pct,
      tien_truoc_thue_goi_y: l.tien_truoc_thue,
      tien_thue_goi_y: l.tien_thue,
      thanh_tien_goi_y: l.thanh_tien,
    };
    return dongTuGoiY(g, l.qty);
  }
  return {
    khoa: `dv-${l.id}`,
    kind: "dich_vu",
    qty: String(l.qty),
    dien_giai: l.dien_giai ?? "",
    don_gia: String(l.don_gia),
    vat_pct: String(l.vat_pct),
    muc_thu_chi_id: l.muc_thu_chi_id,
  };
}

export function NganGhi({
  sua = null, nccSan = null, tichHet = false, onDong, onDaGhi,
}: {
  /** Hóa đơn đang sửa (đã nạp đủ dòng). Trống = ghi mới. */
  sua?: HoaDonMua | null;
  /** Ghi mới với nhà cung cấp chọn sẵn. */
  nccSan?: NccDaChon | null;
  /** Mở từ hàng chờ: lần nạp đầu tích sẵn mọi dòng đợt còn chưa ghi của nhà cung cấp. */
  tichHet?: boolean;
  onDong: () => void;
  onDaGhi: (hd: HoaDonMua) => void;
}) {
  const { token } = useAuth();
  const suaId = sua?.id ?? null;
  const [buoc, setBuoc] = useState<1 | 2>(sua ? 2 : 1);
  const [ncc, setNcc] = useState<NccDaChon | null>(
    sua ? { id: sua.supplier_id, name: sua.supplier_name ?? "" } : nccSan,
  );
  const [ds, setDs] = useState<HoaDonMuaDongChuaGhi[] | null>(null);
  const [loiDs, setLoiDs] = useState<string | null>(null);
  const [tich, setTich] = useState<Set<number>>(
    () => new Set((sua?.lines ?? []).filter((l) => l.kind === "hang" && l.purchase_delivery_line_id).map((l) => l.purchase_delivery_line_id!)),
  );
  const [dong, setDong] = useState<DongMua[]>([]);
  const [kyHieu, setKyHieu] = useState(sua?.invoice_symbol ?? "");
  const [soHd, setSoHd] = useState(sua?.invoice_number ?? "");
  const [ngayHd, setNgayHd] = useState(sua?.invoice_date ?? "");
  const [ghiChu, setGhiChu] = useState(sua?.note ?? "");
  const [goTruoc, setGoTruoc] = useState(sua ? String(sua.tien_truoc_thue_go) : "");
  const [goThue, setGoThue] = useState(sua ? String(sua.tien_thue_go) : "");
  const [goTong, setGoTong] = useState(sua ? String(sua.tong_go) : "");
  const [thu, setThu] = useState(false);
  const [loiMayChu, setLoiMayChu] = useState<string | null>(null);
  const [dangGhi, setDangGhi] = useState(false);
  const demDv = useRef(0);
  const muc = useMucThuChi("chi");
  const mucChon = muc.ds.filter((m) => !m.co_dinh);

  // Nạp dòng còn ghi được mỗi khi đổi nhà cung cấp. Đang sửa thì bỏ phần của chính hóa đơn này ra khỏi số
  // đã ghi, và lần nạp đầu dựng luôn dòng sửa được từ dòng đã ghi.
  const nccId = ncc?.id ?? null;
  const daDungDong = useRef(false);
  const tichSan = useRef(tichHet && !sua);
  useEffect(() => {
    if (!token || nccId == null) {
      setDs(null);
      return;
    }
    let conHieuLuc = true;
    setDs(null);
    setLoiDs(null);
    api.hoaDonMua.dongChuaGhi(token, { supplier_id: nccId, bo_qua_hoa_don_id: suaId })
      .then((r) => {
        if (!conHieuLuc) return;
        setDs(r);
        if (tichSan.current) {
          setTich(new Set(r.map((d) => d.purchase_delivery_line_id)));
          tichSan.current = false;
        }
        if (sua && !daDungDong.current) {
          daDungDong.current = true;
          setDong((sua.lines ?? []).map((l) => dongTuHoaDon(l, r)));
        }
      })
      .catch((e) => conHieuLuc && setLoiDs(e instanceof ApiError ? e.message : "Không tải được các dòng đợt giao chưa ghi."));
    return () => {
      conHieuLuc = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, nccId, suaId]);

  // Gom theo phiếu mua rồi tới đợt (giữ thứ tự máy chủ trả).
  const theoPhieu = useMemo(() => {
    const ra = new Map<number, { ma: string; dot: Map<number, { seq: number; ngay: string; ds: HoaDonMuaDongChuaGhi[] }> }>();
    for (const d of ds ?? []) {
      const p = ra.get(d.purchase_request_id) ?? { ma: d.phieu_ma, dot: new Map() };
      const dot = p.dot.get(d.delivery_id) ?? { seq: d.dot_seq, ngay: d.delivery_date, ds: [] };
      dot.ds.push(d);
      p.dot.set(d.delivery_id, dot);
      ra.set(d.purchase_request_id, p);
    }
    return [...ra.entries()];
  }, [ds]);

  const dongDaTich = (ds ?? []).filter((d) => tich.has(d.purchase_delivery_line_id));
  const giaTriTich = dongDaTich.reduce((t, d) => t + d.thanh_tien_goi_y, 0);

  const doiNcc = (k: NccDaChon) => {
    if (k.id === nccId) return;
    setNcc(k);
    setTich(new Set());
    setDong([]);
    setBuoc(1);
  };
  const bamDong = (id: number) =>
    setTich((cu) => {
      const moi = new Set(cu);
      if (moi.has(id)) moi.delete(id);
      else moi.add(id);
      return moi;
    });
  const bamDot = (dsDot: HoaDonMuaDongChuaGhi[]) =>
    setTich((cu) => {
      const moi = new Set(cu);
      const du = dsDot.every((d) => moi.has(d.purchase_delivery_line_id));
      for (const d of dsDot) {
        if (du) moi.delete(d.purchase_delivery_line_id);
        else moi.add(d.purchase_delivery_line_id);
      }
      return moi;
    });

  function tiep() {
    // Dòng hàng còn tích giữ nguyên chỗ đã sửa; dòng mới tích lấy đủ phần còn lại. Dòng dịch vụ giữ hết.
    const giu = new Map<number, DongMua>();
    for (const d of dong) if (d.kind === "hang" && d.goc) giu.set(d.goc.purchase_delivery_line_id, d);
    const hang = dongDaTich.map((g) => giu.get(g.purchase_delivery_line_id) ?? dongTuGoiY(g));
    setDong([...hang, ...dong.filter((d) => d.kind === "dich_vu")]);
    setLoiMayChu(null);
    setBuoc(2);
  }

  const suaDong = (khoa: string, ph: Partial<DongMua>) =>
    setDong((cu) => cu.map((d) => (d.khoa === khoa ? { ...d, ...ph } : d)));
  const bo = (khoa: string) => setDong((cu) => cu.filter((d) => d.khoa !== khoa));
  function themDichVu() {
    demDv.current += 1;
    setDong((cu) => [...cu, dongDichVuMoi(demDv.current)]);
  }

  const loiTheoDong = (d: DongMua) => (thu ? loiDong(d) : undefined);
  const loiSo = !soHd.trim() ? "Nhập số hóa đơn." : undefined;
  const loiNgay = !ngayHd ? "Chọn ngày hóa đơn." : ngayHd > homNayVN() ? "Ngày hóa đơn không được sau hôm nay." : undefined;

  const may = tongDong(dong);
  const go = { truoc: soNguyen(goTruoc), thue: soNguyen(goThue), tong: soNguyen(goTong) };
  const lech = { truoc: go.truoc - may.truoc, thue: go.thue - may.thue, tong: go.tong - may.tong };
  const coLech = lech.truoc !== 0 || lech.thue !== 0 || lech.tong !== 0;

  const idForm = useId();
  /** Điền ba ô "Gõ theo hóa đơn" bằng đúng số máy cộng (người dùng chủ động bấm, máy không tự điền). */
  const layTheoMay = () => {
    setGoTruoc(String(may.truoc));
    setGoThue(String(may.thue));
    setGoTong(String(may.tong));
  };

  async function ghi(e?: FormEvent) {
    e?.preventDefault();
    setThu(true);
    setLoiMayChu(null);
    if (!token || !ncc || dong.length === 0) return;
    // Lỗi gom theo ô, con trỏ nhảy tới ô sai đầu tiên theo thứ tự trên màn: dòng hàng, số hóa đơn, ngày hóa đơn.
    const loiO: LoiForm = {};
    for (const d of dong) { const l = loiDong(d); if (l) loiO[`dong-${d.khoa}`] = l; }
    if (loiSo) loiO["hdm-so"] = loiSo;
    if (loiNgay) loiO["hdm-ngayhd"] = loiNgay;
    if (Object.keys(loiO).length > 0) {
      nhayToiLoi(loiO, [...dong.map((d) => `dong-${d.khoa}`), "hdm-so", "hdm-ngayhd"]);
      return;
    }
    setDangGhi(true);
    try {
      const chung = {
        invoice_symbol: kyHieu.trim() || null,
        invoice_number: soHd.trim(),
        invoice_date: ngayHd,
        tien_truoc_thue_go: go.truoc,
        tien_thue_go: go.thue,
        tong_go: go.tong,
        note: ghiChu.trim() || null,
        lines: dong.map(dongGuiDi),
      };
      const hd = suaId != null
        ? await api.hoaDonMua.sua(token, suaId, chung)
        : await api.hoaDonMua.tao(token, { supplier_id: ncc.id, ...chung });
      onDaGhi(hd);
    } catch (e) {
      setLoiMayChu(e instanceof ApiError ? e.message : "Không ghi được hóa đơn mua.");
    } finally {
      setDangGhi(false);
    }
  }

  const codo = nccId != null && (tich.size > 0 || buoc === 2);
  const dangNap = nccId != null && ds === null && !loiDs;
  // Nút Đóng ở chân ngăn đi qua cùng chốt hỏi như nút X và phím Esc của NganPhai.
  const [hoiDong, setHoiDong] = useState(false);
  const bamDongChan = () => { if (codo) setHoiDong(true); else onDong(); };

  return (
    <NganPhai
      tang={sua ? 1 : 0}
      duongDan="Hóa đơn mua"
      tieuDe={sua ? `Sửa hóa đơn ${sua.invoice_number}` : "Ghi hóa đơn mua"}
      phuDe={
        <div className="hdb-buoc" aria-label="Các bước">
          {buoc === 1
            ? <span className="on" aria-current="step">1. Chọn nhà cung cấp và dòng đợt giao</span>
            : <button type="button" onClick={() => setBuoc(1)} title="Quay lại chọn dòng">1. Chọn nhà cung cấp và dòng đợt giao</button>}
          <span className={buoc === 2 ? "on" : undefined} aria-current={buoc === 2 ? "step" : undefined}>2. Kiểm dòng hàng và hóa đơn</span>
          {buoc === 2 && ncc && <span className="lds-mu">{ncc.name}</span>}
        </div>
      }
      onDong={onDong}
      chanDong={() => codo}
      cauHoiBo="Bỏ hóa đơn đang ghi?"
      chan={buoc === 1 ? (
        <>
          <span className="hdb-chan-trai">
            <span>{`Đã tích ${tich.size} dòng`}</span>
            {tich.size > 0 && <span className="lds-tag">{`${soVN(giaTriTich)} chưa ghi`}</span>}
            {nccId == null && <span className="hdb-goi">Chọn nhà cung cấp trước</span>}
          </span>
          <span className="hdb-chan-phai">
            <button type="button" className="kt-btn kt-btn--tron" onClick={bamDongChan}>Đóng</button>
            <button key="tiep" type="button" className="kt-btn kt-btn--chinh"
              disabled={nccId == null} onClick={tiep}
              title={tich.size === 0 ? "Không tích dòng nào thì hóa đơn chỉ có dòng dịch vụ" : undefined}>
              Tiếp: kiểm dòng hàng
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="hdb-chan-trai">
            <button type="button" className="kt-btn" onClick={() => setBuoc(1)}>Quay lại chọn dòng</button>
            <span>{`${NHAN_TIEN.tong} ${soVN(may.tong)}`}</span>
            {coLech && <ChipTT mau="cam">Lệch</ChipTT>}
          </span>
          <span className="hdb-chan-phai">
            <button type="button" className="kt-btn kt-btn--tron" onClick={bamDongChan}>Đóng</button>
            <button key="ghi" type="submit" form={idForm} className="kt-btn kt-btn--chinh" disabled={dangGhi || dong.length === 0}>
              {dangGhi ? "Đang lưu…" : sua ? "Lưu" : "Ghi hóa đơn mua"}
            </button>
          </span>
        </>
      )}
    >
      {buoc === 1 ? (
        <div className="hdb-b1">
          <div className="kt-o kt-o--rong">
            <label>Nhà cung cấp <em className="kt-bb">*</em></label>
            <ChonNcc value={ncc} onChange={doiNcc} khoa={sua != null} />
          </div>
          {dangNap && <p className="lds-mu">Đang tìm các dòng đợt giao chưa ghi…</p>}
          {loiDs && <p className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loiDs}</p>}
          {ds && ds.length === 0 && (
            <p className="lds-mu">Nhà cung cấp này không còn dòng đợt giao nào chưa ghi hóa đơn. Vẫn ghi được hóa đơn chỉ có dòng dịch vụ.</p>
          )}
          {ds && ds.length > 0 && (
            <>
              <p className="hdb-dan">{`Còn ${ds.length} dòng chưa ghi hóa đơn thuộc ${theoPhieu.length} phiếu mua`}</p>
              {theoPhieu.map(([phieuId, p]) => (
                <div key={phieuId} className="hdb-nhom">
                  <div className="hdb-nhom__dau"><span className="lds-tag">{p.ma}</span></div>
                  <div className="lds-bang">
                    <table className="lds-g hdm-b1" aria-label={`Dòng chưa ghi của ${p.ma}`} style={{ minWidth: 520 }}>
                      <thead>
                        <tr>
                          <th />
                          <th>Nội dung</th>
                          <th className="n">Số nhận</th>
                          <th className="n">Đã ghi</th>
                          <th className="n">Còn lại</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...p.dot.entries()].map(([dotId, dot]) => (
                          <DotNhom key={dotId} dot={dot} phieu={p.ma} tich={tich} onDot={bamDot} onDong={bamDong} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      ) : (
        <form id={idForm} className="hdb-b2" noValidate onSubmit={(e) => void ghi(e)}>
          {loiMayChu && <p className="kt-o__loi hdb-loi-may" role="alert"><CircleAlert size={14} aria-hidden="true" />{loiMayChu}</p>}
          <p className="hdb-dan">Máy điền sẵn từ số nhận chưa ghi hóa đơn. Sửa số lượng khi hóa đơn thật ghi ít hơn; đơn giá lấy theo phiếu mua nên không sửa ở đây. Tiền dưới đây là số tạm, máy chủ tính lại khi lưu.</p>
          <div className="lds-bang">
            <table className="lds-g" aria-label="Dòng của hóa đơn" style={{ minWidth: 920 }}>
              <thead>
                <tr>
                  <th>Phiếu mua</th>
                  <th>Nội dung</th>
                  <th className="n">Số lượng</th>
                  <th className="n">Đơn giá</th>
                  <th className="n">VAT %</th>
                  <th className="n">{NHAN_TIEN.truocThue}</th>
                  <th className="n">{NHAN_TIEN.thue}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {dong.map((d) => {
                  const t = tienDong(d);
                  const loi = loiTheoDong(d);
                  return (
                    <tr key={d.khoa} className={loi ? "hdb-dong-loi" : undefined}>
                      {d.kind === "hang" && d.goc ? (
                        <>
                          <td>
                            <span className="lds-tag">{d.goc.phieu_ma}</span>
                            <span className="lds-tag">{`Đợt ${d.goc.dot_seq}`}</span>
                          </td>
                          <td title={d.goc.item_name}>{d.goc.item_name}</td>
                          <td className="n">
                            <OSoLe id={idO(`dong-${d.khoa}`)} className="hdb-in n" aria-label={`Số lượng ${d.goc.item_name} đợt ${d.goc.dot_seq}`}
                              aria-invalid={loi ? true : undefined} value={Number(d.qty) || 0}
                              onChange={(v) => suaDong(d.khoa, { qty: String(v) })} />
                            <small className="lds-mu">{`Còn lại ${vietSo(d.goc.con_lai)} ${d.goc.unit}`}</small>
                            {loi && <span className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loi}</span>}
                          </td>
                          <td className="n" title="Đơn giá theo phiếu mua, không sửa ở đây">{soVN(d.goc.don_gia)}</td>
                          <td className="n">{d.goc.vat_pct}</td>
                        </>
                      ) : (
                        <>
                          <td><span className="lds-tag">Dịch vụ</span></td>
                          <td>
                            <input id={idO(`dong-${d.khoa}`)} className="hdb-in" aria-label="Diễn giải dòng dịch vụ" placeholder="Cước vận chuyển, gia công…"
                              maxLength={500} aria-invalid={loi ? true : undefined}
                              value={d.dien_giai} onChange={(e) => suaDong(d.khoa, { dien_giai: e.target.value })} />
                            <select className="hdb-in hdm-muc" aria-label="Mục chi của dòng dịch vụ" value={d.muc_thu_chi_id ?? ""}
                              disabled={muc.dangTai || mucChon.length === 0}
                              onChange={(e) => suaDong(d.khoa, { muc_thu_chi_id: e.target.value ? Number(e.target.value) : null })}>
                              <option value="">Không chọn mục chi</option>
                              {mucChon.map((m) => <option key={m.id} value={m.id}>{m.ten}</option>)}
                            </select>
                            {loi && <span className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loi}</span>}
                          </td>
                          <td className="n">
                            <OSoLe className="hdb-in n" aria-label="Số lượng dòng dịch vụ" value={Number(d.qty) || 0}
                              onChange={(v) => suaDong(d.khoa, { qty: String(v) })} />
                          </td>
                          <td className="n">
                            <OGoDinhDang className="hdb-in n" inputMode="numeric" aria-label="Đơn giá dòng dịch vụ"
                              value={hienSo(d.don_gia)} onChange={(e) => suaDong(d.khoa, { don_gia: chiSo(e.target.value) })} />
                          </td>
                          <td className="n">
                            <OSoLe className="hdb-in n" aria-label="VAT % dòng dịch vụ" hienSo0 value={Number(d.vat_pct) || 0}
                              onChange={(v) => suaDong(d.khoa, { vat_pct: String(v) })} />
                          </td>
                        </>
                      )}
                      <td className="n">{soVN(t.truoc)}</td>
                      <td className="n">{soVN(t.thue)}</td>
                      <td>
                        {d.kind === "dich_vu" && (
                          <button type="button" className="kt-ic" aria-label="Bỏ dòng dịch vụ" title="Bỏ dòng này" onClick={() => bo(d.khoa)}>
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                <tr className="lds-cong">
                  <td colSpan={5}>Máy cộng từ dòng</td>
                  <td className="n">{soVN(may.truoc)}</td>
                  <td className="n">{soVN(may.thue)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <div className="hdb-them">
            <button type="button" className="kt-btn kt-btn--nho" onClick={themDichVu}>Thêm dòng dịch vụ</button>
            <span className="lds-mu">Dòng dịch vụ như cước vận chuyển, gia công không thuộc đợt giao nào, sinh nợ phải trả riêng.</span>
          </div>

          <section className="hdb-khoi" aria-label="Hóa đơn">
            <h4>Hóa đơn của nhà cung cấp</h4>
            <div className="hdb-luoi-o">
              <OF khoa="hdm-kyhieu" nhan="Ký hiệu hóa đơn (để trống được)">
                <input id="pcf-hdm-kyhieu" type="text" maxLength={64} value={kyHieu} onChange={(e) => setKyHieu(e.target.value)} />
              </OF>
              <OF khoa="hdm-so" nhan="Số hóa đơn" batBuoc loi={thu ? loiSo : undefined}>
                <input id="pcf-hdm-so" type="text" maxLength={64} value={soHd} aria-invalid={thu && loiSo ? true : undefined}
                  onChange={(e) => setSoHd(e.target.value)} />
              </OF>
              <OF khoa="hdm-ngayhd" nhan="Ngày hóa đơn" batBuoc ngay loi={thu ? loiNgay : undefined}>
                <ChonNgay id="pcf-hdm-ngayhd" aria-label="Ngày hóa đơn" max={homNayVN()} value={ngayHd} onChange={setNgayHd} required />
              </OF>
            </div>
            <OF khoa="hdm-ghichu" nhan="Ghi chú" rong>
              <input id="pcf-hdm-ghichu" type="text" maxLength={500} placeholder="Không bắt buộc" value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)} />
            </OF>
          </section>

          <section className="hdb-khoi" aria-label="Đối chiếu với hóa đơn thật">
            <h4>Đối chiếu với hóa đơn thật</h4>
            <p className="lds-mu">
              Gõ ba số in trên hóa đơn của nhà cung cấp để đối chiếu với số máy cộng từ dòng.{" "}
              <button type="button" className="lds-lk" onClick={layTheoMay}
                title="Điền ba ô bên dưới bằng đúng số máy cộng từ dòng">
                Lấy theo số máy cộng
              </button>
            </p>
            <div className="lds-bang">
              <table className="lds-g" aria-label="Đối chiếu tiền" style={{ minWidth: 600 }}>
                <thead>
                  <tr>
                    <th />
                    <th className="n">Máy cộng từ dòng</th>
                    <th className="n">Gõ theo hóa đơn</th>
                    <th className="n">Lệch</th>
                  </tr>
                </thead>
                <tbody>
                  <HangDoiChieu nhan={NHAN_TIEN.truocThue} may={may.truoc} go={goTruoc} lech={lech.truoc} onGo={setGoTruoc} />
                  <HangDoiChieu nhan={NHAN_TIEN.thue} may={may.thue} go={goThue} lech={lech.thue} onGo={setGoThue} />
                  <HangDoiChieu nhan={NHAN_TIEN.tong} may={may.tong} go={goTong} lech={lech.tong} onGo={setGoTong} />
                </tbody>
              </table>
            </div>
            {coLech && (
              <p className="hdm-lech" role="status">
                Số gõ khác số máy cộng từ dòng. Đây chỉ là cảnh báo: vẫn lưu được, hóa đơn sẽ đánh dấu Lệch để kế toán soát lại.
              </p>
            )}
          </section>
        </form>
      )}
      <ConfirmDialog open={hoiDong} title="Bỏ hóa đơn đang ghi?" message="Những gì đã gõ sẽ mất."
        cancelLabel="Nhập tiếp" confirmLabel="Bỏ" danger
        onCancel={() => setHoiDong(false)}
        onConfirm={() => { setHoiDong(false); onDong(); }} />
    </NganPhai>
  );
}

function DotNhom({ dot, phieu, tich, onDot, onDong }: {
  dot: { seq: number; ngay: string; ds: HoaDonMuaDongChuaGhi[] };
  phieu: string;
  tich: Set<number>;
  onDot: (ds: HoaDonMuaDongChuaGhi[]) => void;
  onDong: (id: number) => void;
}) {
  const du = dot.ds.every((d) => tich.has(d.purchase_delivery_line_id));
  return (
    <>
      <tr className="hdm-dot">
        <td>
          <input type="checkbox" checked={du} onChange={() => onDot(dot.ds)} aria-label={`Cả đợt ${dot.seq} của ${phieu}`} />
        </td>
        <td colSpan={4} data-vai-the="dau">
          <span className="lds-tag">{`Đợt ${dot.seq}`}</span>
          <span className="lds-mu">{`Nhận ${ngay(dot.ngay)}`}</span>
        </td>
      </tr>
      {dot.ds.map((d) => (
        <tr key={d.purchase_delivery_line_id}
          className={`lds-dong${tich.has(d.purchase_delivery_line_id) ? " is-chon" : ""}`}
          onClick={() => onDong(d.purchase_delivery_line_id)}>
          <td onClick={(e) => e.stopPropagation()}>
            <input type="checkbox" checked={tich.has(d.purchase_delivery_line_id)}
              onChange={() => onDong(d.purchase_delivery_line_id)}
              aria-label={`${d.item_name} đợt ${d.dot_seq} của ${phieu}`} />
          </td>
          <td title={d.item_name}>{d.item_name}</td>
          <td className="n">{`${vietSo(d.so_nhan)} ${d.unit}`}</td>
          <td className="n">{d.da_ghi > 0 ? vietSo(d.da_ghi) : <span className="lds-mu">0</span>}</td>
          <td className="n">{vietSo(d.con_lai)}</td>
        </tr>
      ))}
    </>
  );
}

function HangDoiChieu({ nhan, may, go, lech, onGo }: {
  nhan: string; may: number; go: string; lech: number; onGo: (v: string) => void;
}) {
  return (
    <tr>
      <td>{nhan}</td>
      <td className="n">{soVN(may)}</td>
      <td className="n">
        <OGoDinhDang className="hdb-in n" inputMode="numeric" aria-label={`${nhan} theo hóa đơn`}
          value={hienSo(go)} onChange={(e) => onGo(chiSo(e.target.value))} />
      </td>
      <td className={`n${lech !== 0 ? " lds-do" : " lds-mu"}`}>{lech === 0 ? "khớp" : soVN(lech)}</td>
    </tr>
  );
}
