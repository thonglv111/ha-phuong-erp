// Ô chọn khách hàng dùng chung: danh sách tìm khách của dải Khách hàng ở Phiếu tính giá
// (DaiKhachHang) tách ra để màn khác dùng lại cùng cách bày. Tìm ở MÁY CHỦ, đúng phạm vi Khách hàng
// của người dùng.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Building2, Check, ChevronDown, Plus, User } from "lucide-react";
import { api, type CustomerContact, type CustomerRow } from "../api/client";
import { useAuth } from "../auth/useAuth";
import "./dai-khach-hang.css";

const phuMst = (k: CustomerRow) => (k.tax_code ? <span>MST {k.tax_code}</span> : null);

/** Ô tìm + danh sách khách, nằm trong khung `.dkh__pop`. */
export function DsTimKhach({
  chonId,
  onChon,
  goiY = "Gõ tên, mã hoặc mã số thuế",
  phu = phuMst,
}: {
  chonId: number | null;
  onChon: (k: CustomerRow) => void;
  goiY?: string;
  /** Mẩu phụ sau mã khách ở từng dòng; mặc định MST. */
  phu?: (k: CustomerRow) => ReactNode;
}) {
  const { token } = useAuth();
  const [tim, setTim] = useState("");
  const [khachs, setKhachs] = useState<CustomerRow[]>([]);
  const [dangTim, setDangTim] = useState(true);

  useEffect(() => {
    if (!token) return;
    setDangTim(true);
    const h = window.setTimeout(() => {
      api.customers
        .list(token, { q: tim.trim() || undefined, size: 20, sort: "name" })
        .then((r) => setKhachs(r.items))
        .catch(() => setKhachs([]))
        .finally(() => setDangTim(false));
    }, 200);
    return () => window.clearTimeout(h);
  }, [tim, token]);

  return (
    <>
      <input
        autoFocus
        className="dkh__search"
        placeholder={goiY}
        value={tim}
        onChange={(e) => setTim(e.target.value)}
        aria-label="Tìm khách hàng"
      />
      {khachs.map((k) => (
        <button
          type="button"
          key={k.id}
          className={`dkh__opt${k.id === chonId ? " is-sel" : ""}`}
          onClick={() => onChon(k)}
        >
          <span>
            <span className="dkh__opt-t">{k.name}</span>
            <span className="dkh__opt-d">
              <span className="dkh__tag">{k.code}</span>
              {phu(k)}
            </span>
          </span>
          <Check size={14} className="dkh__ck" aria-hidden="true" />
        </button>
      ))}
      {!dangTim && khachs.length === 0 && (
        <div className="dkh__none">Không tìm thấy khách trong phạm vi bạn được xem.</div>
      )}
    </>
  );
}

export type KhachDaChon = { id: number; name: string; code?: string | null; phone?: string | null };

const phuSdt = (k: CustomerRow) => (k.phone ? <span>{k.phone}</span> : null);

/** Một ô Khách hàng đứng riêng (cùng khuôn ô đầu của dải ở Phiếu tính giá): bấm mở danh sách tìm. */
export function OChonKhach({
  value,
  onChange,
  khoa,
}: {
  value: KhachDaChon | null;
  onChange: (k: KhachDaChon) => void;
  khoa?: boolean;
}) {
  const [mo, setMo] = useState(false);
  const goc = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mo) return;
    const dong = (e: MouseEvent) => {
      if (goc.current && !goc.current.contains(e.target as Node)) setMo(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMo(false);
    document.addEventListener("mousedown", dong);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", dong);
      document.removeEventListener("keydown", esc);
    };
  }, [mo]);

  return (
    <div className="dkh dkh--sua dkh--mot" ref={goc}>
      <button
        type="button"
        className={`dkh__o${mo ? " is-open" : ""}`}
        disabled={khoa}
        aria-expanded={mo}
        onClick={() => setMo((v) => !v)}
      >
        <div className="dkh__k">
          <Building2 size={13} aria-hidden="true" />
          Khách hàng
          <ChevronDown size={13} className="dkh__chev" aria-hidden="true" />
        </div>
        {value ? (
          <>
            <div className="dkh__v">{value.name}</div>
            {(value.code || value.phone) && (
              <div className="dkh__s dkh__s--manh">
                {value.code && <span>{value.code}</span>}
                {value.phone && <span>{value.phone}</span>}
              </div>
            )}
          </>
        ) : (
          <span className="dkh__empty">
            <Plus size={13} aria-hidden="true" />
            Chọn khách hàng
          </span>
        )}
      </button>
      {mo && (
        <div className="dkh__pop dkh__pop--kh" role="listbox">
          <DsTimKhach
            chonId={value?.id ?? null}
            goiY="Gõ tên, số điện thoại hoặc mã số thuế"
            phu={phuSdt}
            onChon={(k) => {
              setMo(false);
              if (k.id !== value?.id) onChange({ id: k.id, name: k.name, code: k.code, phone: k.phone });
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Ô chọn người liên hệ của một khách (docs/design-ha-phuong-30-11-2026.md phần 2): danh bạ của khách, người
 *  đã ngừng dùng không chọn được (người đang chọn sẵn vẫn hiện). `value` = id người đang chọn, null = để
 *  trống. Mỗi lần nạp danh bạ của khách (chọn / đổi khách): đang trống hoặc người đang chọn không thuộc
 *  khách này ⇒ `onChange` nhận liên hệ chính (null nếu khách chưa có ai). */
export function OChonLienHe({
  customerId,
  value,
  onChange,
  choTrong = false,
  giuNguyenLanDau = false,
  khoa,
}: {
  customerId: number | null;
  value: number | null;
  onChange: (id: number | null) => void;
  /** Cho chọn "Không ghi người liên hệ". */
  choTrong?: boolean;
  /** Chứng từ đã có (mở Sửa): lần nạp đầu giữ nguyên kể cả khi đang trống. */
  giuNguyenLanDau?: boolean;
  khoa?: boolean;
}) {
  const { token } = useAuth();
  const [ds, setDs] = useState<CustomerContact[] | null>(null);
  const [mo, setMo] = useState(false);
  const goc = useRef<HTMLDivElement>(null);
  const lanDau = useRef(true);
  const giaTri = useRef(value);
  giaTri.current = value;

  useEffect(() => {
    if (!token || customerId == null) { setDs(null); return; }
    let huy = false;
    api.customers.contacts(token, customerId).then((r) => {
      if (huy) return;
      setDs(r.items);
      const dau = lanDau.current;
      lanDau.current = false;
      const v = giaTri.current;
      if (dau && giuNguyenLanDau) return;
      if (v == null || !r.items.some((c) => c.id === v)) {
        const dung = r.items.filter((c) => c.active !== false);
        const chinh = (dung.find((c) => c.is_primary) ?? dung[0])?.id ?? null;
        if (chinh !== v) onChange(chinh);
      }
    }).catch(() => { if (!huy) setDs([]); });
    return () => { huy = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, customerId]);

  useEffect(() => {
    if (!mo) return;
    const dong = (e: MouseEvent) => {
      if (goc.current && !goc.current.contains(e.target as Node)) setMo(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMo(false);
    document.addEventListener("mousedown", dong);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", dong);
      document.removeEventListener("keydown", esc);
    };
  }, [mo]);

  const dangChon = ds?.find((c) => c.id === value) ?? null;
  const chon = (ds ?? []).filter((c) => c.active !== false || c.id === value);

  return (
    <div className="dkh dkh--sua dkh--mot" ref={goc}>
      <button
        type="button"
        className={`dkh__o${mo ? " is-open" : ""}`}
        disabled={khoa || customerId == null}
        aria-expanded={mo}
        onClick={() => setMo((v) => !v)}
      >
        <div className="dkh__k">
          <User size={13} aria-hidden="true" />
          Người liên hệ
          <ChevronDown size={13} className="dkh__chev" aria-hidden="true" />
        </div>
        {dangChon ? (
          <>
            <div className="dkh__v">{dangChon.name}</div>
            {(dangChon.code || dangChon.phone) && (
              <div className="dkh__s dkh__s--manh">
                {dangChon.code && <span>{dangChon.code}</span>}
                {dangChon.phone && <span>{dangChon.phone}</span>}
              </div>
            )}
          </>
        ) : (
          <span className="dkh__empty">
            {customerId == null ? "Chọn khách hàng trước" : choTrong ? "Không ghi người liên hệ" : "Chọn người liên hệ"}
          </span>
        )}
      </button>
      {mo && (
        <div className="dkh__pop" role="listbox">
          {choTrong && (
            <button type="button" className={`dkh__opt${value == null ? " is-sel" : ""}`}
              onClick={() => { setMo(false); onChange(null); }}>
              <span><span className="dkh__opt-t">Không ghi người liên hệ</span></span>
              <Check size={14} className="dkh__ck" aria-hidden="true" />
            </button>
          )}
          {chon.length ? chon.map((c) => (
            <button type="button" key={c.id} className={`dkh__opt${c.id === value ? " is-sel" : ""}`}
              onClick={() => { setMo(false); onChange(c.id); }}>
              <span>
                <span className="dkh__opt-t">
                  {c.name}
                  {c.is_primary && <span className="dkh__tag">liên hệ chính</span>}
                  {c.active === false && <span className="dkh__tag">đã ngừng</span>}
                </span>
                <span className="dkh__opt-d">
                  {c.code && <span>{c.code}</span>}
                  {c.title && <span>{c.title}</span>}
                  {c.phone && <span>{c.phone}</span>}
                </span>
              </span>
              <Check size={14} className="dkh__ck" aria-hidden="true" />
            </button>
          )) : (
            <div className="dkh__none">{ds == null ? "Đang tải…" : "Khách chưa khai người liên hệ. Thêm ở hồ sơ khách hàng."}</div>
          )}
        </div>
      )}
    </div>
  );
}
