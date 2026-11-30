// Báo giá thương mại — chỉ In Hà Phương (docs/design-ha-phuong-30-11-2026.md phần 3).
// Danh sách dùng lại màn Báo giá (`BaoGiaPage loai="thuong_mai"`); file này là trang Soạn báo giá và trang
// Chi tiết. Khuôn trang theo trang Tạo đơn thương mại: trái là Mặt hàng, phải là Khách hàng + Hiệu lực +
// Điều khoản. Không có bước duyệt đặc thù; khách đồng ý thì lên MỘT đơn thương mại.
import { useEffect, useMemo, useState } from "react";
import { api, type EnumOption, type QuotationActivity, type QuotationDetail } from "../../api/client";
import { thuongMaiApi, type DongThuongMaiInput } from "../../api/thuongMai";
import { useAuth } from "../../auth/useAuth";
import { useCan } from "../../auth/permissions";
import { ChonNgay } from "../../components/ChonNgay";
import { OGoDinhDang } from "../../components/OGoDinhDang";
import { OChonKhach, OChonLienHe } from "../../components/ChonKhachHang";
import { soVN } from "../../components/LuoiDs";
import { ChipTrangThaiBaoGia, QuotationPrintModal } from "../BaoGiaPage";
import {
  ChonHang, chuSo, ckGui, ckQuaTien, ckTuDong, dongMoi, dvtCua, giaKhai, loi, OCk, thanhTienDong, tongGomVat,
  useTenDvt, type Dong, type KhachChon,
} from "./DonThuongMai";
import "./don-thuong-mai.css";
import "./tao-don-thuong-mai.css";

/** Điều khoản mặc định của báo giá thương mại — khớp `DEFAULT_TERMS_THUONG_MAI` ở máy chủ; sửa được. */
export const DIEU_KHOAN_TM = [
  "Tình trạng CO/CQ: Còn mới chưa qua sử dụng",
  "Thời gian giao hàng: 04-10 ngày",
  "Thời gian bảo hành:",
  "Phương thức thanh toán: chuyển khoản",
  "Thuế GTGT, tổng giá trị hàng hóa:",
  "Địa điểm giao hàng: Văn phòng công ty Xuân Thành",
  "Thông tin người đàm phán: Lê Thị Phương - 0914370180",
].join("\n");

const tienO = (s: string) => (s ? Number(s).toLocaleString("vi-VN") : "");
const ngayVN = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("vi-VN") : "—");

// --- Trang Soạn / Sửa nháp ------------------------------------------------------------------------

export function FormBaoGiaThuongMai({ quote, onClose, onSaved }: {
  /** Có = sửa báo giá còn nháp. */
  quote?: QuotationDetail;
  onClose: () => void;
  onSaved: (d: QuotationDetail) => void;
}) {
  const { token } = useAuth();
  const tenDvt = useTenDvt();
  const [khach, setKhach] = useState<KhachChon | null>(
    quote?.customer_id ? { id: quote.customer_id, name: quote.customer?.name ?? "" } : null);
  const [lienHe, setLienHe] = useState<number | null>(quote?.contact_id ?? null);
  const [dong, setDong] = useState<Dong[]>([dongMoi()]);
  const [hieuLuc, setHieuLuc] = useState<string>(quote?.valid_until ?? "");
  const [dieuKhoan, setDieuKhoan] = useState(quote?.terms_text ?? DIEU_KHOAN_TM);
  const [ghiKhach, setGhiKhach] = useState(quote?.customer_note ?? "");
  const [ghiNoiBo, setGhiNoiBo] = useState(quote?.internal_note ?? "");
  const [luu, setLuu] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Sửa nháp: nạp lại mặt hàng từng dòng từ danh mục (cần ĐVT + giá khai).
  useEffect(() => {
    if (!token || !quote) return;
    thuongMaiApi.hang(token, "").then((r) => {
      const theoId = new Map(r.items.map((h) => [h.id, h]));
      setDong(quote.items.map((it) => {
        const h = it.hang_thuong_mai_id != null ? theoId.get(it.hang_thuong_mai_id) ?? null : null;
        const ten = (it.unit ?? "").toLowerCase();
        const dvt = h ? (dvtCua(h).find((m) => m === ten || tenDvt(m).toLowerCase() === ten) ?? h.don_vi_gia) : "";
        const pct = it.discount_percent ?? 0;
        return { ...dongMoi(), hang: h, dvt, qty: String(it.quantity), gia: String(Math.round(it.unit_price)),
          vat: String(Math.round(it.vat_percent)),
          ...ckTuDong(pct > 0 ? { ck_pct: pct } : { ck_tien: Math.round(it.discount_amount) }) };
      }));
    }).catch((e) => setErr(loi(e, "Không tải được mặt hàng của báo giá.")));
  }, [token, quote, tenDvt]);

  const sua = (k: number, p: Partial<Dong>) => setDong((ds) => ds.map((d) => (d.khoa === k ? { ...d, ...p } : d)));
  // Luôn chừa một dòng trống cuối bảng để gõ món tiếp.
  useEffect(() => {
    if (dong.length === 0 || dong[dong.length - 1].hang) setDong((ds) => [...ds, dongMoi()]);
  }, [dong]);
  const giaDong = (d: Dong) => (d.gia !== "" ? Number(d.gia) : giaKhai(d));
  const tong = useMemo(() => tongGomVat(dong.filter((d) => d.hang).map((d) => ({
    g: d.gia !== "" ? Number(d.gia) : giaKhai(d), sl: Number(d.qty) || 0, ck: d.ck, ckKieu: d.ckKieu, vat: d.vat }))), [dong]);

  async function ghi() {
    if (!token || luu) return;
    if (!khach) { setErr("Chọn khách hàng cho báo giá."); return; }
    const lines: DongThuongMaiInput[] = [];
    for (const d of dong) {
      if (!d.hang) continue;
      const sl = Number(d.qty);
      if (!Number.isInteger(sl) || sl <= 0) { setErr(`Số lượng của «${d.hang.ten}» phải là số nguyên lớn hơn 0.`); return; }
      if (giaDong(d) == null) { setErr(`«${d.hang.ten}» chưa có giá bán theo đơn vị này, gõ đơn giá.`); return; }
      if (ckQuaTien(d, giaDong(d)!, sl)) { setErr(`Tiền CK của «${d.hang.ten}» lớn hơn thành tiền của dòng.`); return; }
      lines.push({ hang_id: d.hang.id, dvt: d.dvt, qty: sl, don_gia: giaDong(d)!, vat_pct: Number(d.vat) || 0, ...ckGui(d) });
    }
    if (lines.length === 0) { setErr("Chọn ít nhất một mặt hàng."); return; }
    setLuu(true);
    setErr(null);
    try {
      const body = { customer_id: khach.id, lines, valid_until: hieuLuc || null, terms_text: dieuKhoan.trim() || null,
        customer_note: ghiKhach.trim() || null, internal_note: ghiNoiBo.trim() || null, contact_id: lienHe };
      onSaved(quote ? await thuongMaiApi.suaBaoGia(token, quote.id, body) : await thuongMaiApi.taoBaoGia(token, body));
    } catch (e) {
      setErr(loi(e, "Không lưu được báo giá."));
    } finally {
      setLuu(false);
    }
  }

  return (
    <main className="tdtm" aria-label={quote ? `Sửa báo giá ${quote.code}` : "Tạo báo giá thương mại"}>
      <header className="tdtm__dau">
        <button type="button" className="tdtm__lui" onClick={onClose} disabled={luu}>← Báo giá thương mại</button>
        <h1 className="tdtm__ten">{quote ? `Sửa báo giá ${quote.code}` : "Tạo báo giá thương mại"}</h1>
      </header>

      <div className="tdtm__than">
        <div className="tdtm__cot">
          <section className="tdtm__the" aria-label="Mặt hàng">
            <h2 className="tdtm__tieu">Mặt hàng</h2>
            <div className="tdtm__cuon">
              <table className="dtm__bang tdtm__luoi">
                <thead>
                  <tr>
                    <th>Mặt hàng</th>
                    <th>Đơn vị</th>
                    <th className="dhb__text-right">Số lượng</th>
                    <th className="dhb__text-right">Đơn giá</th>
                    <th className="dhb__text-right" title="Chiết khấu theo % hoặc số tiền cả dòng, trừ thẳng vào thành tiền, VAT tính sau chiết khấu">CK</th>
                    <th className="dhb__text-right">VAT %</th>
                    <th className="dhb__text-right">Thành tiền</th>
                    <th aria-label="Xoá dòng" />
                  </tr>
                </thead>
                <tbody>
                  {dong.map((d) => {
                    if (!d.hang) {
                      return (
                        <tr key={d.khoa} className="tdtm__dong-moi">
                          <td className="dtm__c-hang" data-khong-goi-y="">
                            <ChonHang value={null} goiY="Gõ mã hoặc tên để thêm hàng"
                              onChange={(h, dvt) => sua(d.khoa, { hang: h, dvt, gia: "" })} />
                          </td>
                          <td colSpan={7} />
                        </tr>
                      );
                    }
                    const g = giaDong(d);
                    const sl = Number(d.qty) || 0;
                    return (
                      <tr key={d.khoa}>
                        <td className="dtm__c-hang" data-khong-goi-y="">
                          <ChonHang value={d.hang} onChange={(h, dvt) => sua(d.khoa, { hang: h, dvt, gia: "" })} />
                        </td>
                        <td>
                          <select className="dhb__input" aria-label="Đơn vị" value={d.dvt}
                            onChange={(e) => sua(d.khoa, { dvt: e.target.value, gia: "" })}>
                            {dvtCua(d.hang).map((m) => <option key={m} value={m}>{tenDvt(m)}</option>)}
                          </select>
                        </td>
                        <td>
                          <input className="dhb__input dhb__text-right" inputMode="numeric" aria-label="Số lượng" value={d.qty}
                            onChange={(e) => sua(d.khoa, { qty: chuSo(e.target.value) })} />
                        </td>
                        <td>
                          <OGoDinhDang className="dhb__input dhb__text-right" inputMode="numeric" aria-label="Đơn giá"
                            placeholder={giaKhai(d) != null ? soVN(giaKhai(d)!) : "Gõ giá"}
                            value={tienO(d.gia)} onChange={(e) => sua(d.khoa, { gia: chuSo(e.target.value) })} />
                        </td>
                        <td>
                          <OCk d={d} goc={g == null ? null : g * sl} onDoi={(p) => sua(d.khoa, p)} />
                        </td>
                        <td>
                          <input className="dhb__input dhb__text-right" inputMode="numeric" aria-label="VAT" value={d.vat}
                            onChange={(e) => sua(d.khoa, { vat: chuSo(e.target.value).slice(0, 3) })} />
                        </td>
                        <td className="tdtm__chu dhb__text-right tdtm__so">{g == null ? "—" : soVN(thanhTienDong(g, sl, d.ck, d.ckKieu))}</td>
                        <td className="tdtm__chu">
                          <button type="button" className="tdtm__xoa" aria-label="Xoá dòng" title="Xoá dòng"
                            onClick={() => setDong((ds) => ds.filter((x) => x.khoa !== d.khoa))}>×</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="tdtm__tong"><span>Tổng gồm VAT</span><span>{soVN(tong)}</span></div>
          </section>

          <section className="tdtm__the" aria-label="Điều khoản">
            <h2 className="tdtm__tieu">Điều khoản</h2>
            <textarea className="dhb__input tdtm__ghi-chu bgtm__dieu-khoan" maxLength={5000} aria-label="Điều khoản"
              value={dieuKhoan} onChange={(e) => setDieuKhoan(e.target.value)} />
            <p className="dtm__lead">Mỗi dòng là một điều khoản trên bản in.</p>
          </section>
        </div>

        <div className="tdtm__cot">
          <OChonKhach value={khach} onChange={(k) => { setKhach(k); setErr(null); }} />
          <OChonLienHe customerId={khach?.id ?? null} value={lienHe} onChange={setLienHe} giuNguyenLanDau={!!quote} />
          <section className="tdtm__the" aria-label="Hiệu lực">
            <h2 className="tdtm__tieu">Hiệu lực</h2>
            <label className="dtm__o">
              <span>Báo giá có hiệu lực đến</span>
              <ChonNgay value={hieuLuc} onChange={setHieuLuc} aria-label="Hiệu lực đến" />
            </label>
            {!quote && <p className="dtm__lead">Để trống thì hiệu lực 30 ngày kể từ hôm nay.</p>}
          </section>
          <section className="tdtm__the" aria-label="Ghi chú">
            <h2 className="tdtm__tieu">Ghi chú</h2>
            <label className="dtm__o">
              <span>Ghi chú gửi khách</span>
              <textarea className="dhb__input" maxLength={1000} value={ghiKhach} onChange={(e) => setGhiKhach(e.target.value)} />
            </label>
            <label className="dtm__o">
              <span>Ghi chú nội bộ</span>
              <textarea className="dhb__input" maxLength={1000} value={ghiNoiBo} onChange={(e) => setGhiNoiBo(e.target.value)} />
            </label>
          </section>
        </div>
      </div>

      <footer className="tdtm__chan">
        {err && <span className="tdtm__loi" role="alert">{err}</span>}
        <button type="button" className="btn btn--secondary" onClick={onClose} disabled={luu}>Hủy</button>
        <button type="button" className="btn btn--primary" onClick={() => void ghi()} disabled={luu}>
          {luu ? "Đang lưu…" : "Lưu báo giá"}
        </button>
      </footer>
    </main>
  );
}

// --- Trang Chi tiết --------------------------------------------------------------------------------

const NHAN_HOAT_DONG: Record<string, string> = {
  create_quote: "Tạo báo giá",
  update_quote: "Sửa báo giá",
  transition_sent: "Gửi khách",
  transition_accepted: "Khách đồng ý",
  transition_rejected: "Khách từ chối",
  transition_cancelled: "Huỷ báo giá",
  transition_converted_to_order: "Lên đơn",
};

export function ChiTietBaoGiaThuongMai({ quotationId, statuses, navigate, onClose, onChanged, eventTick = 0 }: {
  quotationId: number;
  statuses: EnumOption[];
  navigate?: (id: string, params?: Record<string, unknown>) => void;
  onClose: () => void;
  onChanged: () => void;
  eventTick?: number;
}) {
  const { token } = useAuth();
  const can = useCan();
  const suaDuoc = can("bao_gia_thuong_mai", "update");
  const lenDonDuoc = can("don_ban_thuong_mai", "create");
  const xemDon = can("don_ban_thuong_mai", "read");
  const [d, setD] = useState<QuotationDetail | null>(null);
  const [hd, setHd] = useState<QuotationActivity[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [dang, setDang] = useState(false);
  const [sua, setSua] = useState(false);
  const [in_, setIn] = useState(false);
  const [lyDoHuy, setLyDoHuy] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api.quotations.get(token, quotationId).then(setD).catch((e) => setErr(loi(e, "Không tải được báo giá.")));
    api.quotations.activity(token, quotationId).then((r) => setHd(r.items)).catch(() => setHd([]));
  }, [token, quotationId, eventTick]);

  if (sua && d) {
    return (
      <FormBaoGiaThuongMai quote={d} onClose={() => setSua(false)}
        onSaved={(x) => { setD(x); setSua(false); onChanged(); }} />
    );
  }

  async function chuyen(to: string, lyDo?: string) {
    if (!token || !d || dang) return;
    setDang(true);
    setErr(null);
    try {
      setD(await api.quotations.transition(token, d.id, { to_status: to, cancel_reason: lyDo ?? null }));
      setLyDoHuy(null);
      onChanged();
      api.quotations.activity(token, d.id).then((r) => setHd(r.items)).catch(() => undefined);
    } catch (e) {
      setErr(loi(e, "Không đổi được trạng thái báo giá."));
    } finally {
      setDang(false);
    }
  }

  if (!d) {
    return (
      <main className="tdtm">
        <header className="tdtm__dau">
          <button type="button" className="tdtm__lui" onClick={onClose}>← Báo giá thương mại</button>
        </header>
        {err ? <div className="banner banner--error" role="alert">{err}</div> : <p className="dtm__lead">Đang tải…</p>}
      </main>
    );
  }

  // Máy chủ trả null cho giá vốn khi người xem thiếu ô Xem giá vốn của Báo giá thương mại.
  const tongVon = d.total_cost as number | null;
  const coVon = tongVon != null;
  const tongTruocVat = d.subtotal_amount;
  const lai = tongVon != null ? tongTruocVat - tongVon : null;
  const di = d.allowed_transitions ?? [];
  const dieuKhoan = (d.terms_text ?? "").split("\n").map((s) => s.trim()).filter(Boolean);

  return (
    <main className="tdtm" aria-label={`Báo giá ${d.code}`}>
      <header className="tdtm__dau">
        <button type="button" className="tdtm__lui" onClick={onClose}>← Báo giá thương mại</button>
        <h1 className="tdtm__ten">Báo giá {d.code}</h1>
        <ChipTrangThaiBaoGia status={d.status} statuses={statuses} />
      </header>

      <div className="tdtm__than">
        <div className="tdtm__cot">
          <section className="tdtm__the" aria-label="Mặt hàng">
            <h2 className="tdtm__tieu">Mặt hàng</h2>
            <div className="tdtm__cuon">
              <table className="dtm__bang tdtm__luoi">
                <thead>
                  <tr>
                    <th>Mặt hàng</th>
                    <th>Đơn vị</th>
                    <th className="dhb__text-right">Số lượng</th>
                    <th className="dhb__text-right">Đơn giá</th>
                    <th className="dhb__text-right">CK</th>
                    <th className="dhb__text-right">VAT %</th>
                    <th className="dhb__text-right">Thành tiền</th>
                    {coVon && <th className="dhb__text-right" title="Giá nhập bình quân các lô × số lượng">Giá vốn</th>}
                    {coVon && <th className="dhb__text-right">Lãi</th>}
                  </tr>
                </thead>
                <tbody>
                  {d.items.map((it) => {
                    const pct = it.discount_percent ?? 0;
                    const von = it.total_cost_snapshot as number | null;
                    return (
                      <tr key={it.id}>
                        <td>{it.product_name}</td>
                        <td>{it.unit}</td>
                        <td className="dhb__text-right">{soVN(it.quantity)}</td>
                        <td className="dhb__text-right">{soVN(it.unit_price)}</td>
                        <td className="dhb__text-right">
                          {pct > 0 ? `${pct.toLocaleString("vi-VN")}%` : it.discount_amount > 0 ? soVN(it.discount_amount) : "—"}
                        </td>
                        <td className="dhb__text-right">{soVN(it.vat_percent)}</td>
                        <td className="dhb__text-right">{soVN(it.selling_price)}</td>
                        {coVon && <td className="dhb__text-right">{von ? soVN(von) : "Chưa có giá nhập"}</td>}
                        {coVon && <td className="dhb__text-right">{von ? soVN(it.selling_price - von) : "—"}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="tdtm__tom">
              <div><span>Tổng trước VAT</span><span>{soVN(tongTruocVat)}</span></div>
              <div><span>VAT</span><span>{soVN(d.vat_amount)}</span></div>
              {lai != null && <div><span>Lãi trước VAT</span><span>{soVN(lai)}</span></div>}
              <div className="is-tong"><span>Tổng gồm VAT</span><span>{soVN(d.total)}</span></div>
            </div>
          </section>

          <section className="tdtm__the" aria-label="Điều khoản">
            <h2 className="tdtm__tieu">Điều khoản</h2>
            {dieuKhoan.length ? (
              <ol className="bgtm__ds">{dieuKhoan.map((t, i) => <li key={i}>{t}</li>)}</ol>
            ) : <p className="dtm__lead">Không có điều khoản.</p>}
          </section>
        </div>

        <div className="tdtm__cot">
          <section className="tdtm__the" aria-label="Khách hàng">
            <h2 className="tdtm__tieu">Khách hàng</h2>
            <dl className="bgtm__tt">
              <dt>Khách hàng</dt><dd>{d.customer?.name ?? "—"}</dd>
              <dt>Người liên hệ</dt><dd>{d.contact_name_snapshot || "—"}</dd>
              <dt>Điện thoại</dt><dd>{d.contact_phone_snapshot || "—"}</dd>
              <dt>Địa chỉ giao</dt><dd>{d.delivery_address || "—"}</dd>
            </dl>
          </section>
          <section className="tdtm__the" aria-label="Báo giá">
            <h2 className="tdtm__tieu">Báo giá</h2>
            <dl className="bgtm__tt">
              <dt>Hiệu lực đến</dt><dd>{ngayVN(d.valid_until)}</dd>
              <dt>NV phụ trách</dt><dd>{d.salesperson_name ?? "—"}</dd>
              <dt>Đơn hàng</dt>
              <dd>
                {d.order_id && d.order_no ? (
                  xemDon && navigate ? (
                    <button type="button" className="lds-lk"
                      onClick={() => navigate("don-hang-thuong-mai", { openOrderId: d.order_id })}>{d.order_no}</button>
                  ) : d.order_no
                ) : "—"}
              </dd>
              {d.cancel_reason && (<><dt>Lý do huỷ</dt><dd>{d.cancel_reason}</dd></>)}
            </dl>
          </section>
          {(d.customer_note || d.internal_note) && (
            <section className="tdtm__the" aria-label="Ghi chú">
              <h2 className="tdtm__tieu">Ghi chú</h2>
              <dl className="bgtm__tt">
                {d.customer_note && (<><dt>Gửi khách</dt><dd>{d.customer_note}</dd></>)}
                {d.internal_note && (<><dt>Nội bộ</dt><dd>{d.internal_note}</dd></>)}
              </dl>
            </section>
          )}
          <section className="tdtm__the" aria-label="Lịch sử">
            <h2 className="tdtm__tieu">Lịch sử</h2>
            {hd.length === 0 ? <p className="dtm__lead">Chưa có thao tác.</p> : (
              <ul className="bgtm__ls">
                {hd.map((a, i) => (
                  <li key={i}>
                    <span>{NHAN_HOAT_DONG[a.action] ?? a.detail}</span>
                    <small>{a.actor_name ?? ""} {new Date(a.at).toLocaleString("vi-VN")}</small>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <footer className="tdtm__chan">
        {err && <span className="tdtm__loi" role="alert">{err}</span>}
        {lyDoHuy != null ? (
          <>
            <input className="dhb__input bgtm__ly-do" autoFocus maxLength={500} placeholder="Lý do huỷ" aria-label="Lý do huỷ"
              value={lyDoHuy} onChange={(e) => setLyDoHuy(e.target.value)} />
            <button type="button" className="btn btn--secondary" onClick={() => setLyDoHuy(null)} disabled={dang}>Thôi</button>
            <button type="button" className="btn btn--danger" disabled={dang || !lyDoHuy.trim()}
              onClick={() => void chuyen("cancelled", lyDoHuy.trim())}>Huỷ báo giá</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--secondary" onClick={() => setIn(true)}>Xem bản in</button>
            {suaDuoc && di.includes("cancelled") && (
              <button type="button" className="btn btn--secondary" onClick={() => setLyDoHuy("")} disabled={dang}>Huỷ báo giá</button>
            )}
            {suaDuoc && d.status === "draft" && (
              <button type="button" className="btn btn--secondary" onClick={() => setSua(true)} disabled={dang}>Sửa</button>
            )}
            {suaDuoc && di.includes("rejected") && (
              <button type="button" className="btn btn--secondary" onClick={() => void chuyen("rejected")} disabled={dang}>Khách từ chối</button>
            )}
            {suaDuoc && di.includes("accepted") && (
              <button type="button" className="btn btn--secondary" onClick={() => void chuyen("accepted")} disabled={dang}>Khách đồng ý</button>
            )}
            {suaDuoc && di.includes("sent") && (
              <button type="button" className="btn btn--primary" onClick={() => void chuyen("sent")} disabled={dang}>Gửi khách</button>
            )}
            {lenDonDuoc && navigate && d.status === "accepted" && !d.order_id && (
              <button type="button" className="btn btn--primary" disabled={dang}
                onClick={() => navigate("don-hang-thuong-mai", { taoTuBaoGia: d.id })}>Tạo đơn thương mại</button>
            )}
          </>
        )}
      </footer>
      {in_ && <QuotationPrintModal d={d} canDownload={suaDuoc} onClose={() => setIn(false)} />}
    </main>
  );
}
