// "Các lần ghi" của một công đoạn. Bản cài ghi từng người (cờ `san_luong_tung_nguoi`, chỉ In Hà Phương) bấm
// "N người" để xem số của từng người, và sửa lại ngay tại đó. Bản cài khác: một dòng một lần ghi như cũ.
import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { SxBatch } from "../../api/client";
import { sxxApi, type NguoiGhiXuong } from "../../api/sanXuatXuong";
import { useAuth } from "../../auth/useAuth";
import { num } from "../keHoachSxShared";
import { nhanChangLenh } from "../lsxBuoc";
import { gopSo, soThanhChu, tron3, trungTen, type SoGo, type SoNguoiGo } from "./tinhTungNguoi";
import { LuoiNguoi, type DongLuoi, type LuoiNguoiRef } from "./LuoiNguoi";
import { ThemNguoi } from "./ThemNguoi";
import type { HanhDongXuong } from "./useHanhDongXuong";

function ngayNgan(ymd: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd ?? "");
  return m ? `${m[3]}/${m[2]}` : "—";
}

/** Người của một lần ghi có số riêng; lần ghi cũ (ghi số chung) thì rỗng. */
const coSoRieng = (b: SxBatch) => (b.nguoi_tham_gia ?? []).filter((n) => n.so_luong != null);

export function CacLanGhi({ lan, rong, congViecId, donVi, donViTinhLenh, conGhi, duocSua, tungNguoi, hd }: {
  lan: SxBatch[];
  /** Bản cài không có khối KCS bên cạnh: bảng rải hết bề ngang. */
  rong: boolean;
  congViecId: number;
  donVi: string | null;
  donViTinhLenh?: string | null;
  conGhi: number | null;
  /** Người đang xem có quyền Ghi sản lượng. */
  duocSua: boolean;
  tungNguoi: boolean;
  hd: HanhDongXuong;
}) {
  const [mo, setMo] = useState<number | null>(null);
  const [sua, setSua] = useState(false);
  const bung = tungNguoi && lan.some((b) => coSoRieng(b).length > 0);
  return (
    <div className={`sxx-lan${rong ? " sxx-lan--rong" : ""}${bung ? " sxx-lan--nguoi" : ""}`}>
      <h4>Các lần ghi</h4>
      {lan.map((b) => {
        const nguoi = bung ? coSoRieng(b) : [];
        const dangMo = mo === b.id;
        return (
          <Fragment key={b.id}>
            <div className="sxx-lan__dong">
              <span className="sxx-lan__ngay">{ngayNgan(b.ngay_lam ?? b.bat_dau)}</span>
              <span><span className="sxx-mu">Tốt</span>{num(b.tot)}</span>
              <span>{b.hong > 0 ? <><span className="sxx-mu">Hỏng</span><span className="sxx-do">{num(b.hong)}</span></> : null}</span>
              <span className="sxx-lan__gc">{b.ghi_chu ?? ""}</span>
              <span className="sxx-lan__ng">{b.nguoi_nhap ?? ""}</span>
              {bung && (
                <span className="sxx-lan__so">
                  {nguoi.length > 0 && (
                    <button type="button" className="sxx-lan__bung" aria-expanded={dangMo}
                      onClick={() => { setSua(false); setMo(dangMo ? null : b.id); }}>{nguoi.length} người</button>
                  )}
                </span>
              )}
            </div>
            {dangMo && nguoi.length > 0 && (
              <div className="sxx-lan__mo">
                {sua ? (
                  <SuaLanGhi lan={b} congViecId={congViecId} donVi={donVi} donViTinhLenh={donViTinhLenh}
                    tran={conGhi == null ? null : tron3(conGhi + b.tot)} hd={hd} onXong={() => setSua(false)} />
                ) : (
                  <XemLanGhi lan={b} onSua={duocSua && nguoi.every((n) => n.hong != null) ? () => setSua(true) : undefined} />
                )}
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

function dongCuaNguoi(ds: NguoiGhiXuong[], them: Set<number>, chiDoc: boolean): DongLuoi[] {
  const trung = trungTen(ds);
  return ds.map((n) => ({
    id: n.employee_id,
    ten: n.ho_ten,
    phu: [
      ...(trung.has(n.employee_id) && n.ma ? [n.ma] : []),
      ...(n.to_khac && n.to_ten ? [n.to_ten] : []),
    ],
    nghi: null,
    coO: true,
    bo: !chiDoc && them.has(n.employee_id),
  }));
}

/** Như lưới ghi: người của tổ trước, người tổ khác sau, trong nhóm theo TÊN (máy chủ trả người của lần ghi theo họ). */
const theoTen = (a: string, b: string) =>
  (a.trim().split(/\s+/).pop() ?? "").localeCompare(b.trim().split(/\s+/).pop() ?? "", "vi") || a.localeCompare(b, "vi");

const nguoiCuaLan = (b: SxBatch): NguoiGhiXuong[] => [...coSoRieng(b)]
  .sort((x, y) => Number(!!x.la_ho_tro) - Number(!!y.la_ho_tro) || theoTen(x.ho_ten, y.ho_ten)).map((n) => ({
  employee_id: n.employee_id, ma: n.ma ?? null, ho_ten: n.ho_ten, to_ten: n.to_ten ?? null,
  san: true, to_khac: !!n.la_ho_tro, nghi: null,
}));

const soCuaLan = (b: SxBatch): SoNguoiGo => Object.fromEntries(coSoRieng(b).map((n) => [
  n.employee_id, { tot: soThanhChu(n.so_luong ?? 0), hong: soThanhChu(n.hong ?? 0) },
]));

function XemLanGhi({ lan, onSua }: { lan: SxBatch; onSua?: () => void }) {
  return (
    <>
      <LuoiNguoi chiDoc dong={dongCuaNguoi(nguoiCuaLan(lan), new Set(), true)} so={soCuaLan(lan)} />
      {onSua && <button type="button" className="sxx-nut sxx-lan__sua" onClick={onSua}>Sửa</button>}
    </>
  );
}

function SuaLanGhi({ lan: lanDangCo, congViecId, donVi, donViTinhLenh, tran, hd, onXong }: {
  lan: SxBatch;
  congViecId: number;
  donVi: string | null;
  donViTinhLenh?: string | null;
  /** Số tốt tối đa của lần này (còn ghi được cộng tốt cũ); null = không có trần. */
  tran: number | null;
  hd: HanhDongXuong;
  onXong: () => void;
}) {
  const { token } = useAuth();
  // Chụp lần ghi LÚC MỞ FORM. Danh sách nạp lại theo sự kiện (người khác vừa sửa) mà gửi version mới kèm
  // số cũ trong form thì máy chủ nhận và đè mất số của họ; gửi version lúc mở thì máy chủ từ chối.
  const [lan] = useState(() => lanDangCo);
  const ngay = lan.ngay_lam ?? lan.bat_dau.slice(0, 10);
  const [so, setSo] = useState<SoNguoiGo>(() => soCuaLan(lan));
  const [them, setThem] = useState<NguoiGhiXuong[]>([]);
  const [ds, setDs] = useState<NguoiGhiXuong[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const luoi = useRef<LuoiNguoiRef>(null);
  const nutLuu = useRef<HTMLButtonElement>(null);
  const choVao = useRef<number | null>(null);
  useEffect(() => {
    if (choVao.current != null && luoi.current?.vaoNguoi(choVao.current)) choVao.current = null;
  });
  useEffect(() => { luoi.current?.vaoDau(); }, []);
  useEffect(() => {
    if (!token) return;
    let bo = false;
    Promise.resolve(sxxApi.nguoiGhi(token, congViecId, ngay))
      .then((r) => { if (!bo) setDs(r.nguoi); })
      .catch(() => { if (!bo) setLoi("Không tải được danh sách người."); });
    return () => { bo = true; };
  }, [token, congViecId, ngay]);

  const nguoi = [...nguoiCuaLan(lan), ...them];
  const co = new Set(nguoi.map((n) => n.employee_id));
  const g = gopSo([...co], so);
  const vuot = tran != null && g.tot > tran + 1e-9 ? tron3(g.tot - tran) : 0;
  const duocLuu = g.coNguoi && !g.sai && vuot === 0 && !hd.busy;
  const dv = donVi ? nhanChangLenh(donVi, donViTinhLenh) : "";

  async function luu() {
    if (!duocLuu) return;
    setLoi(null);
    const r = await hd.suaLanGhi(lan.id, {
      tot: g.tot, hong: g.hong, so_luong_nguoi: g.soLuong, hong_nguoi: g.soHong, expected_version: lan.version,
    });
    if ("loi" in r) setLoi(r.loi);
    else onXong();
  }
  const go = (id: number, cot: keyof SoGo, chu: string) =>
    setSo((c) => ({ ...c, [id]: { ...(c[id] ?? { tot: "", hong: "" }), [cot]: chu } }));
  function phim(e: KeyboardEvent) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void luu(); }
  }

  return (
    <form className="sxx-tn" aria-label="Sửa lần ghi" onKeyDown={phim}
      onSubmit={(e: FormEvent) => { e.preventDefault(); void luu(); }}>
      <div className="sxx-tn__dau">
        <ThemNguoi ungVien={(ds ?? []).filter((n) => !co.has(n.employee_id))} dangBay={nguoi} disabled={!ds}
          onChon={(n) => { choVao.current = n.employee_id; setThem((c) => [...c, n]); }} />
      </div>
      <LuoiNguoi ref={luoi} dong={dongCuaNguoi(nguoi, new Set(them.map((n) => n.employee_id)), false)} so={so} onSo={go}
        onBo={(id) => {
          setThem((c) => c.filter((n) => n.employee_id !== id));
          setSo((c) => { const s = { ...c }; delete s[id]; return s; });
        }}
        onCuoi={() => nutLuu.current?.focus()} />
      <div className="sxx-tn__chan">
        <div className="sxx-tn__tong" data-testid="sxx-tn-tong">
          <span>Tổng</span>
          <span><span className="sxx-mu">Tốt </span><span className={vuot > 0 ? "sxx-do" : undefined}>{num(g.tot)}</span> {dv}</span>
          <span><span className="sxx-mu">Hỏng </span>{num(g.hong)} {dv}</span>
          {vuot > 0
            ? <span className="sxx-do sxx-tn__con" role="alert">Quá {num(vuot)} {dv} so với số còn ghi được ({num(tran ?? 0)} {dv}).</span>
            : tran != null && <span className="sxx-tn__con"><span className="sxx-mu">Còn ghi được </span>{num(tran)} {dv}</span>}
        </div>
        <button ref={nutLuu} type="submit" className="sxx-nut sxx-nut--toi sxx-ghi__nut" disabled={!duocLuu}>
          {hd.busy ? "Đang lưu…" : "Lưu"}
        </button>
        <button type="button" className="sxx-nut sxx-ghi__nut" onClick={onXong}>Huỷ</button>
      </div>
      {loi && <p className="sxx-ghi__goi sai" role="alert">{loi}</p>}
    </form>
  );
}
