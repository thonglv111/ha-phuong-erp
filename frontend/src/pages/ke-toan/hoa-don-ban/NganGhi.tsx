/** Ngăn GHI chứng từ bán — phương án A "ngăn phải hai bước" (04/12/2026, chủ dự án chọn).
 *
 *  Bước 1: chọn khách, rồi tích các lượt khách đã nhận còn phần chưa ghi (gom theo đơn, mỗi lượt mang mã
 *  phiếu xuất kho, ngày nhận, giá trị chưa ghi). Bước 2: dòng hàng máy điền sẵn (sửa số lượng và đơn giá,
 *  thêm dòng khác), ký hiệu, số, ngày hóa đơn để trống được, tổng từng đơn và cả chứng từ.
 *
 *  "Quay lại" giữ nguyên các dòng đã sửa của lượt vẫn còn tích. Mở từ hàng chờ "Đã giao chưa ghi" thì vào
 *  thẳng Bước 1 với khách chọn sẵn và mọi lượt của khách đã tích. Tiền ở màn này là số tạm; máy chủ chốt
 *  khi lưu. Lỗi 409 và 422 của máy chủ hiện nguyên câu. */
import { CircleAlert, Trash2 } from "lucide-react";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";

import {
  ApiError, api, type HoaDonBan, type HoaDonBanLuot,
} from "../../../api/client";
import { useAuth } from "../../../auth/useAuth";
import { ChonNgay } from "../../../components/ChonNgay";
import { OChonKhach, type KhachDaChon } from "../../../components/ChonKhachHang";
import { OGoDinhDang } from "../../../components/OGoDinhDang";
import { soVN } from "../../../components/LuoiDs";
import { homNayVN } from "../../../utils/ky";
import { NHAN_TIEN, ngay, tien } from "../shared/dinhDang";
import { OF, idO, nhayToiLoi, type LoiForm } from "../shared/KhungFormPhieu";
import { NganPhai, useDongNgan } from "../shared/NganPhai";
import {
  dongGuiDi, dongKhacMoi, dongTuGoiY, khoaLuot, loiDong, soTuChu, tienDong, tongTheoDon, type DongGhi,
} from "./dongGhi";

const KHOA_LUOT_CUA = (d: DongGhi) => (d.kind === "hang" ? khoaLuot(d.kind_luot!, d.luot_id!) : null);

/** Chuỗi chữ số gõ vào → hiện có dấu chấm nghìn. */
const hienSo = (v: string) => (v === "" ? "" : soTuChu(v).toLocaleString("vi-VN"));
const chiSo = (v: string) => v.replace(/\D/g, "");

/** Nút Đóng ở chân ngăn: đi qua `useDongNgan` để gõ dở thì hỏi "Bỏ chứng từ đang ghi?" như Esc và nút ✕. */
function NutDong() {
  const dong = useDongNgan();
  return <button type="button" className="kt-btn kt-btn--tron" onClick={dong}>Đóng</button>;
}

export function NganGhi({
  khachSan, tichHet, onDong, onDaGhi,
}: {
  /** Mở từ hàng chờ: khách chọn sẵn. */
  khachSan?: KhachDaChon | null;
  /** Kèm `khachSan`: tích sẵn mọi lượt của khách. */
  tichHet?: boolean;
  onDong: () => void;
  onDaGhi: (hd: HoaDonBan) => void;
}) {
  const { token } = useAuth();
  const [buoc, setBuoc] = useState<1 | 2>(1);
  const [khach, setKhach] = useState<KhachDaChon | null>(khachSan ?? null);
  const [luot, setLuot] = useState<HoaDonBanLuot[] | null>(null);
  const [loiLuot, setLoiLuot] = useState<string | null>(null);
  const [tich, setTich] = useState<Set<string>>(new Set());
  const [dong, setDong] = useState<DongGhi[]>([]);
  const [ngayCt, setNgayCt] = useState(() => homNayVN());
  const [kyHieu, setKyHieu] = useState("");
  const [soHd, setSoHd] = useState("");
  const [ngayHd, setNgayHd] = useState("");
  const [ghiChu, setGhiChu] = useState("");
  const [thu, setThu] = useState(false);
  const [loiMayChu, setLoiMayChu] = useState<string | null>(null);
  const [dangGhi, setDangGhi] = useState(false);
  const demKhac = useRef(0);
  const tichSan = useRef(!!tichHet);
  const loiMayRef = useRef<HTMLParagraphElement>(null);
  // Lỗi máy chủ nằm đầu thân ngăn còn nút Ghi ở chân: cuộn tới để người ghi thấy ngay.
  useEffect(() => { if (loiMayChu) loiMayRef.current?.scrollIntoView?.({ block: "nearest" }); }, [loiMayChu]);

  // Nạp lượt của khách mỗi khi đổi khách.
  const khachId = khach?.id ?? null;
  useEffect(() => {
    if (!token || khachId == null) {
      setLuot(null);
      return;
    }
    let conHieuLuc = true;
    setLuot(null);
    setLoiLuot(null);
    api.hoaDonBan.luotChuaGhi(token, khachId)
      .then((r) => {
        if (!conHieuLuc) return;
        setLuot(r);
        if (tichSan.current) {
          setTich(new Set(r.map((l) => khoaLuot(l.kind_luot, l.luot_id))));
          tichSan.current = false;
        }
      })
      .catch((e) => conHieuLuc && setLoiLuot(e instanceof ApiError ? e.message : "Không tải được các lượt chưa ghi."));
    return () => {
      conHieuLuc = false;
    };
  }, [token, khachId]);

  const theoDon = useMemo(() => {
    const ra = new Map<number, { ma: string | null; ds: HoaDonBanLuot[] }>();
    for (const l of luot ?? []) {
      const x = ra.get(l.order_id) ?? { ma: l.order_code, ds: [] };
      x.ds.push(l);
      ra.set(l.order_id, x);
    }
    return [...ra.entries()];
  }, [luot]);

  const luotDaTich = (luot ?? []).filter((l) => tich.has(khoaLuot(l.kind_luot, l.luot_id)));
  const giaTriTich = luotDaTich.reduce((t, l) => t + l.gia_tri_con, 0);

  const doiKhach = (k: KhachDaChon) => {
    if (k.id === khachId) return;
    setKhach(k);
    setTich(new Set());
    setDong([]);
    setBuoc(1);
  };
  const bamLuot = (khoa: string) =>
    setTich((cu) => {
      const moi = new Set(cu);
      if (moi.has(khoa)) moi.delete(khoa);
      else moi.add(khoa);
      return moi;
    });

  function tiep() {
    // Dòng của lượt vẫn tích giữ nguyên chỗ đã sửa; lượt mới tích lấy gợi ý của máy chủ.
    const giu = new Map<string, DongGhi[]>();
    for (const d of dong) {
      const k = KHOA_LUOT_CUA(d);
      if (k && tich.has(k)) giu.set(k, [...(giu.get(k) ?? []), d]);
    }
    const hang: DongGhi[] = [];
    for (const l of luotDaTich) {
      const k = khoaLuot(l.kind_luot, l.luot_id);
      hang.push(...(giu.get(k) ?? l.dong.map((d) => dongTuGoiY(l, d))));
    }
    const donConTich = new Set(luotDaTich.map((l) => l.order_id));
    const khac = dong.filter((d) => d.kind === "khac" && donConTich.has(d.order_id));
    setDong([...hang, ...khac]);
    setLoiMayChu(null);
    setBuoc(2);
  }

  const sua = (khoa: string, ph: Partial<DongGhi>) =>
    setDong((cu) => cu.map((d) => (d.khoa === khoa ? { ...d, ...ph } : d)));
  const bo = (khoa: string) => setDong((cu) => cu.filter((d) => d.khoa !== khoa));

  const donTich = useMemo(() => {
    const ra = new Map<number, string | null>();
    for (const l of luotDaTich) ra.set(l.order_id, l.order_code);
    return [...ra.entries()];
  }, [luotDaTich]);

  function themKhac() {
    const [id, ma] = donTich[0] ?? [];
    if (id == null) return;
    demKhac.current += 1;
    setDong((cu) => [...cu, dongKhacMoi(id, ma ?? null, demKhac.current)]);
  }

  const loiTheoDong = (d: DongGhi) => (thu ? loiDong(d) : undefined);
  const coKy = !!kyHieu.trim();
  const coSo = !!soHd.trim();
  const loiCap = coKy !== coSo ? "Ký hiệu và số đi cùng nhau: điền đủ cả hai hoặc để trống cả hai." : undefined;
  const loiNgay = !ngayCt ? "Chọn ngày chứng từ." : ngayCt > homNayVN() ? "Ngày chứng từ không được sau hôm nay." : undefined;
  const tongDon = tongTheoDon(dong);
  const tongTruoc = tongDon.reduce((t, x) => t + x.truoc, 0);
  const tongThue = tongDon.reduce((t, x) => t + x.thue, 0);

  const idForm = useId();
  /** Bấm cả đơn: đủ lượt thì bỏ hết lượt của đơn, chưa đủ thì tích hết. */
  const bamDon = (ds: HoaDonBanLuot[]) =>
    setTich((cu) => {
      const moi = new Set(cu);
      const khoa = ds.map((l) => khoaLuot(l.kind_luot, l.luot_id));
      if (khoa.every((k) => moi.has(k))) khoa.forEach((k) => moi.delete(k));
      else khoa.forEach((k) => moi.add(k));
      return moi;
    });

  async function ghi(e?: FormEvent) {
    e?.preventDefault();
    setThu(true);
    setLoiMayChu(null);
    if (!token || !khach || dong.length === 0) return;
    // Lỗi gom theo ô, con trỏ nhảy tới ô sai đầu tiên theo thứ tự trên màn: dòng hàng, ngày chứng từ, ký hiệu.
    const loiO: LoiForm = {};
    for (const d of dong) { const l = loiDong(d); if (l) loiO[`dong-${d.khoa}`] = l; }
    if (loiNgay) loiO["hdb-ngayct"] = loiNgay;
    if (loiCap) loiO["hdb-kyhieu"] = loiCap;
    if (Object.keys(loiO).length > 0) {
      nhayToiLoi(loiO, [...dong.map((d) => `dong-${d.khoa}`), "hdb-ngayct", "hdb-kyhieu"]);
      return;
    }
    setDangGhi(true);
    try {
      const hd = await api.hoaDonBan.tao(token, {
        customer_id: khach.id,
        ngay_chung_tu: ngayCt,
        invoice_symbol: kyHieu.trim() || null,
        invoice_number: soHd.trim() || null,
        invoice_date: ngayHd || null,
        ghi_chu: ghiChu.trim() || null,
        lines: dong.map(dongGuiDi),
      });
      onDaGhi(hd);
    } catch (e) {
      setLoiMayChu(e instanceof ApiError ? e.message : "Không ghi được chứng từ bán.");
    } finally {
      setDangGhi(false);
    }
  }

  const codo = khachId != null && (tich.size > 0 || buoc === 2);

  return (
    <NganPhai
      duongDan="Hóa đơn bán"
      tieuDe="Ghi chứng từ bán"
      phuDe={
        <div className="hdb-buoc" aria-label="Các bước">
          {buoc === 1
            ? <span className="on" aria-current="step">1. Chọn khách và lượt</span>
            : <button type="button" onClick={() => setBuoc(1)} title="Quay lại chọn lượt">1. Chọn khách và lượt</button>}
          <span className={buoc === 2 ? "on" : undefined} aria-current={buoc === 2 ? "step" : undefined}>2. Kiểm dòng hàng và hóa đơn</span>
          {buoc === 2 && khach && <span className="lds-mu">{khach.name}</span>}
        </div>
      }
      onDong={onDong}
      chanDong={() => codo}
      cauHoiBo="Bỏ chứng từ đang ghi?"
      chan={buoc === 1 ? (
        <>
          <span className="hdb-chan-trai">
            <span>{`Đã tích ${tich.size} lượt`}</span>
            {tich.size > 0 && <span className="lds-tag">{`${soVN(giaTriTich)} chưa ghi`}</span>}
            {tich.size === 0 && (
              <span className="hdb-goi">{khachId == null ? "Chọn khách trước" : "Tích ít nhất một lượt để tiếp tục"}</span>
            )}
          </span>
          <span className="hdb-chan-phai">
            <NutDong />
            <button key="tiep" type="button" className="kt-btn kt-btn--chinh" disabled={tich.size === 0} onClick={tiep}>
              Tiếp: kiểm dòng hàng
            </button>
          </span>
        </>
      ) : (
        <>
          <span className="hdb-chan-trai">
            <button type="button" className="kt-btn" onClick={() => setBuoc(1)}>Quay lại chọn lượt</button>
            <span>{`${NHAN_TIEN.tong} ${soVN(tongTruoc + tongThue)}`}</span>
          </span>
          <span className="hdb-chan-phai">
            <NutDong />
            <button key="ghi" type="submit" form={idForm} className="kt-btn kt-btn--chinh" disabled={dangGhi || dong.length === 0}>
              {dangGhi ? "Đang ghi…" : "Ghi chứng từ"}
            </button>
          </span>
        </>
      )}
    >
      {buoc === 1 ? (
        <div className="hdb-b1">
          <div className="kt-o kt-o--rong">
            <label>Khách hàng <em className="kt-bb">*</em></label>
            <OChonKhach value={khach} onChange={doiKhach} />
          </div>
          {khach && luot === null && !loiLuot && <p className="lds-mu">Đang tìm các lượt chưa ghi…</p>}
          {loiLuot && <p className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loiLuot}</p>}
          {luot && luot.length === 0 && (
            <p className="lds-mu">Khách này không còn lượt nào đã nhận mà chưa ghi chứng từ.</p>
          )}
          {luot && luot.length > 0 && (
            <>
              <p className="hdb-dan">{`Khách này đã nhận và còn phần chưa ghi: ${luot.length} lượt của ${theoDon.length} đơn đã chốt`}</p>
              <div className="lds-bang hdb-bang">
                <table className="lds-g hdm-b1" aria-label="Lượt chưa ghi chứng từ" style={{ minWidth: 560 }}>
                  <thead>
                    <tr>
                      <th />
                      <th>Lượt</th>
                      <th>Ngày nhận</th>
                      <th>Món</th>
                      <th className="n">Giá trị chưa ghi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {theoDon.map(([orderId, nhom]) => {
                      const ma = nhom.ma ?? `#${orderId}`;
                      const du = nhom.ds.every((l) => tich.has(khoaLuot(l.kind_luot, l.luot_id)));
                      return (
                        <Fragment key={orderId}>
                          <tr className="hdm-dot">
                            <td>
                              <input type="checkbox" checked={du} onChange={() => bamDon(nhom.ds)} aria-label={`Cả đơn ${ma}`} />
                            </td>
                            <td colSpan={4} data-vai-the="dau"><span className="lds-tag">{ma}</span></td>
                          </tr>
                          {nhom.ds.map((l) => {
                            const k = khoaLuot(l.kind_luot, l.luot_id);
                            const mon = l.dong[0]?.mo_ta_hang ?? "";
                            const them = l.dong.length - 1;
                            return (
                              <tr key={k} className={`lds-dong${tich.has(k) ? " is-chon" : ""}`} onClick={() => bamLuot(k)}>
                                <td onClick={(e) => e.stopPropagation()}>
                                  <input type="checkbox" checked={tich.has(k)} onChange={() => bamLuot(k)} aria-label={`Lượt ${l.ma}`} />
                                </td>
                                <td><span className="lds-tag">{l.ma}</span></td>
                                <td>{l.ngay_giao ? ngay(l.ngay_giao) : null}</td>
                                <td title={mon}>
                                  {mon}
                                  {them > 0 && <span className="lds-tag">{`+${them} món`}</span>}
                                </td>
                                <td className="n">{soVN(l.gia_tri_con)}</td>
                              </tr>
                            );
                          })}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <form id={idForm} className="hdb-b2" noValidate onSubmit={(e) => void ghi(e)}>
          {loiMayChu && <p ref={loiMayRef} className="kt-o__loi hdb-loi-may" role="alert"><CircleAlert size={14} aria-hidden="true" />{loiMayChu}</p>}
          <p className="hdb-dan">Máy điền sẵn từ số đã giao chưa ghi. Sửa số lượng hoặc đơn giá khi hóa đơn thật khác. Tiền dưới đây là số tạm, máy chủ tính lại khi ghi.</p>
          <div className="lds-bang hdb-bang">
            <table className="lds-g" aria-label="Dòng hàng của chứng từ" style={{ minWidth: 900 }}>
              <thead>
                <tr>
                  <th>Đơn</th>
                  <th>Lượt</th>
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
                      {d.kind === "hang" ? (
                        <>
                          <td><span className="lds-tag">{d.order_code ?? `#${d.order_id}`}</span></td>
                          <td><span className="lds-tag">{d.luot_ma}</span></td>
                          <td title={d.mo_ta ?? undefined}>{d.mo_ta}</td>
                          <td className="n">
                            <OGoDinhDang id={idO(`dong-${d.khoa}`)} className="hdb-in n" inputMode="numeric" aria-label={`Số lượng ${d.mo_ta ?? ""} ${d.luot_ma}`}
                              aria-invalid={loi ? true : undefined}
                              value={hienSo(d.qty)}
                              onChange={(e) => sua(d.khoa, { qty: chiSo(e.target.value) })} />
                            {loi && <span className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loi}</span>}
                          </td>
                          <td className="n">
                            <OGoDinhDang className="hdb-in n" inputMode="numeric" aria-label={`Đơn giá ${d.mo_ta ?? ""} ${d.luot_ma}`}
                              value={hienSo(d.don_gia)}
                              onChange={(e) => sua(d.khoa, { don_gia: chiSo(e.target.value) })} />
                          </td>
                          <td className="n">{d.goc?.vat_pct ?? 0}</td>
                        </>
                      ) : (
                        <>
                          <td>
                            <select className="hdb-in" aria-label="Đơn của dòng khác" value={d.order_id}
                              onChange={(e) => {
                                const id = Number(e.target.value);
                                sua(d.khoa, { order_id: id, order_code: donTich.find(([o]) => o === id)?.[1] ?? null });
                              }}>
                              {donTich.map(([id, ma]) => <option key={id} value={id}>{ma ?? `#${id}`}</option>)}
                            </select>
                          </td>
                          <td><span className="lds-tag">Dòng khác</span></td>
                          <td>
                            <input id={idO(`dong-${d.khoa}`)} className="hdb-in" aria-label="Diễn giải dòng khác" placeholder="Cước giao hàng, làm tròn…"
                              maxLength={500} aria-invalid={loi ? true : undefined}
                              value={d.dien_giai ?? ""} onChange={(e) => sua(d.khoa, { dien_giai: e.target.value })} />
                            {loi && <span className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loi}</span>}
                          </td>
                          <td className="n" />
                          <td className="n" />
                          <td className="n">
                            <OGoDinhDang className="hdb-in n" inputMode="numeric" aria-label="VAT % của dòng khác"
                              value={d.vat_pct} onChange={(e) => sua(d.khoa, { vat_pct: chiSo(e.target.value) })} />
                          </td>
                        </>
                      )}
                      <td className="n">
                        {d.kind === "khac" ? (
                          <OGoDinhDang className="hdb-in n" inputMode="numeric" aria-label="Số tiền trước thuế của dòng khác"
                            value={hienSo(d.tien)} onChange={(e) => sua(d.khoa, { tien: chiSo(e.target.value) })} />
                        ) : soVN(t.truoc)}
                      </td>
                      <td className="n">{soVN(t.thue)}</td>
                      <td>
                        {d.kind === "khac" && (
                          <button type="button" className="kt-ic" aria-label="Bỏ dòng khác" title="Bỏ dòng này" onClick={() => bo(d.khoa)}>
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="hdb-them">
            <button type="button" className="kt-btn kt-btn--nho" onClick={themKhac} disabled={donTich.length === 0}>
              Thêm dòng khác
            </button>
            <span className="lds-mu">Dòng khác như cước hay làm tròn phải gắn một đơn của khách.</span>
          </div>

          <section className="hdb-khoi" aria-label="Hóa đơn">
            <h4>Hóa đơn</h4>
            <div className="hdb-luoi-o">
              <OF khoa="hdb-ngayct" nhan="Ngày chứng từ" batBuoc ngay loi={loiNgay}>
                <ChonNgay id="pcf-hdb-ngayct" aria-label="Ngày chứng từ" max={homNayVN()} value={ngayCt} onChange={setNgayCt} required />
              </OF>
              <OF khoa="hdb-kyhieu" nhan="Ký hiệu hóa đơn (để trống được)" loi={thu ? loiCap : undefined}>
                <input id="pcf-hdb-kyhieu" type="text" maxLength={64} value={kyHieu} onChange={(e) => setKyHieu(e.target.value)} />
              </OF>
              <OF khoa="hdb-so" nhan="Số hóa đơn (để trống được)">
                <input id="pcf-hdb-so" type="text" maxLength={64} value={soHd} onChange={(e) => setSoHd(e.target.value)} />
              </OF>
              <OF khoa="hdb-ngayhd" nhan="Ngày hóa đơn (để trống được)" ngay>
                <ChonNgay id="pcf-hdb-ngayhd" aria-label="Ngày hóa đơn" max={homNayVN()} value={ngayHd} onChange={setNgayHd} />
              </OF>
            </div>
            <OF khoa="hdb-ghichu" nhan="Ghi chú" rong>
              <input id="pcf-hdb-ghichu" type="text" maxLength={2000} placeholder="Không bắt buộc" value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)} />
            </OF>
            {!coKy && !coSo && (
              <p className="hdb-giai-ban" role="note">
                Để trống ký hiệu và số thì chứng từ này là bán không hóa đơn. Vẫn tính là công nợ phải thu, điền số sau được nhưng chỉ cho chính chứng từ này.
              </p>
            )}
          </section>

          <div className="lds-bang hdb-bang">
            <table className="lds-g" aria-label="Tổng theo đơn" style={{ minWidth: 560 }}>
              <thead>
                <tr>
                  <th>Phần theo đơn</th>
                  <th className="n">{NHAN_TIEN.truocThue}</th>
                  <th className="n">{NHAN_TIEN.thue}</th>
                  <th className="n">{NHAN_TIEN.tong}</th>
                </tr>
              </thead>
              <tbody>
                {tongDon.map((x) => (
                  <tr key={x.order_id}>
                    <td><span className="lds-tag">{x.order_code ?? `#${x.order_id}`}</span></td>
                    <td className="n">{soVN(x.truoc)}</td>
                    <td className="n">{soVN(x.thue)}</td>
                    <td className="n">{soVN(x.tong)}</td>
                  </tr>
                ))}
                <tr className="lds-cong">
                  <td>Cả chứng từ</td>
                  <td className="n">{soVN(tongTruoc)}</td>
                  <td className="n">{soVN(tongThue)}</td>
                  <td className="n" title={tien(tongTruoc + tongThue)}>{soVN(tongTruoc + tongThue)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </form>
      )}
    </NganPhai>
  );
}
