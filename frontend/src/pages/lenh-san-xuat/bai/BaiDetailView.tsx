// Trang chi tiết BÀI GHÉP trong Lệnh sản xuất: cùng khung và sáu tab của trang lệnh (LsxDetailView), phần
// riêng của bài nằm ở các tệp cùng thư mục. Một nút lưu gửi cả trang: bài, bước làm chung, bước riêng của
// từng lệnh con. Mọi con số do máy chủ tính, màn không tự tính lại.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError, api, type BaiGhep2VatTuHieuLuc, type BaiGhepSoDo, type KhuonChonDuoc, type LsxDetail,
  type LsxTrangThai,
} from "../../../api/client";
import { lsxGhepApi, type BaiThieu, type BaiTrongLenh } from "../../../api/lsxGhep";
import { useCan } from "../../../auth/permissions";
import { useAuth } from "../../../auth/useAuth";
import { BaiGhepDagCanvas, mauNhanh } from "../../../components/BaiGhepDagCanvas";
import { Button } from "../../../components/Button";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { EmptyState } from "../../../components/EmptyState";
import { Icon } from "../../../components/Icons";
import { keVatTuBaiGhep } from "../../baiGhep2VatTu";
import { BangLoi, TrangThaiPill, classHan, ngay, num } from "../../keHoachSxShared";
import { LsxVatTuPanel } from "../../LsxVatTuPanel";
import { bangKeVatTu } from "../../lsxVatTu";
import { nhanPhanThieu, themKhuonVaoLenh } from "../../lsxBuoc";
import { useNapTenDonVi } from "../../tenDonVi";
import { useDanhMucBuoc } from "../danhMucBuoc";
import { bodyLuuBai, dichCuaThieu, khoaCuaBai, nhapTuBai, vatTuPhanBai, type NhapBai } from "./bai";
import { BangBuocChung } from "./BangBuocChung";
import { KhoiBuocLenh, type NhapLenh } from "./KhoiBuocLenh";
import { bodyBuoc, nhapTuBuoc, type NhapBuoc } from "./nhapBuoc";
import { TabChung } from "./TabChung";
import { TabQuyCach } from "./TabQuyCach";
import { DauLenh, NhatKyBai, TepCuaLenh } from "./TabTepNhatKy";
import { useThayDoiMoi } from "./useThayDoiMoi";
import "../../bai-ghep.css";

const TABS = [
  ["chung", "Thông tin chung"], ["quycach", "Quy cách"], ["routing", "Công đoạn"],
  ["vattu", "Vật tư"], ["dinhkem", "Tệp đính kèm"], ["nhatky", "Nhật ký"],
] as const;
type Tab = (typeof TABS)[number][0];

const O_CHUNG = ["so_con", "tach_sau_cong_doan_id", "ghi_chu"];
const O_QUY_CACH = ["giay_id", "kho_in_dai", "kho_in_rong", "bu_hao"];

interface DuLieu {
  d: BaiTrongLenh;
  sd: BaiGhepSoDo;
  vt: BaiGhep2VatTuHieuLuc | null;
  lenhs: LsxDetail[];
}

type Hoi = { kieu: "roi"; lam: () => void } | { kieu: "tan"; lsxId: number; ma: string };

const cau = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

async function napBai(token: string, id: number): Promise<DuLieu> {
  const [d, sd, vt] = await Promise.all([
    lsxGhepApi.bai(token, id),
    lsxGhepApi.soDo(token, id),
    lsxGhepApi.vatTu(token, id).catch(() => null),
  ]);
  sd.gop.sort((a, b) => a.thu_tu - b.thu_tu);
  const lenhs = await Promise.all(d.thanh_vien.map((t) => api.lsx.get(token, t.lsx_id)));
  return { d, sd, vt, lenhs };
}

export function BaiDetailView({
  baiId, navigate, onBack, onTan, onMoLenh, onDaMo, onChanged, eventTick = 0, dinhKemDem, onBao,
}: {
  baiId: number;
  navigate?: (id: string, params?: Record<string, unknown>) => void;
  onBack: () => void;
  onTan: (chu: string) => void;
  onMoLenh: (id: number, buoc?: string) => void;
  onDaMo: (lsxId: number) => void;
  onChanged: () => void;
  eventTick?: number;
  dinhKemDem?: Record<number, number>;
  onBao: (chu: string) => void;
}) {
  const { token } = useAuth();
  const can = useCan();
  const canUpdate = can("san_xuat", "update");
  useNapTenDonVi();
  const danhMuc = useDanhMucBuoc(token);

  const [dl, setDl] = useState<DuLieu | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("chung");
  const [daMoTep, setDaMoTep] = useState(false);
  const [n, setN] = useState<NhapBai | null>(null);
  const [nBuoc, setNBuoc] = useState<Record<string, NhapBuoc>>({});
  const [nLenh, setNLenh] = useState<Record<number, NhapLenh>>({});
  const [lanVe, setLanVe] = useState(0);
  const [dangLuu, setDangLuu] = useState(false);
  const [moChung, setMoChung] = useState<string | null>(null);
  const [moRieng, setMoRieng] = useState<{ lsxId: number; id: number; lan: number } | null>(null);
  const [tieuDiem, setTieuDiem] = useState<{ id: string } | null>(null);
  const [soDo, setSoDo] = useState(false);
  const [hoi, setHoi] = useState<Hoi | null>(null);
  /** id lệnh đang rút. */
  const [dangRut, setDangRut] = useState<number | null>(null);
  const [dangDoi, setDangDoi] = useState(false);

  const { coMoi, danhDauXem, tuLam } = useThayDoiMoi(eventTick);

  /** Nhận bản của máy chủ và bỏ mọi chỗ đang sửa. */
  const nhanDl = useCallback((x: DuLieu) => {
    danhDauXem();
    setDl(x);
    setN(nhapTuBai(x.d));
    setNBuoc({});
    setNLenh({});
    setLanVe((v) => v + 1);
  }, [danhDauXem]);
  // Chỉ nhận lần nạp mới nhất: lần cũ về muộn sẽ đè mất chỗ người dùng vừa gõ.
  const luotNap = useRef(0);
  const nap = useCallback(async () => {
    if (!token) return;
    const luot = ++luotNap.current;
    setLoi(null);
    try {
      const x = await napBai(token, baiId);
      if (luot === luotNap.current) nhanDl(x);
    } catch (e: unknown) {
      if (luot === luotNap.current) setLoi(cau(e));
    }
  }, [token, baiId, nhanDl]);
  useEffect(() => {
    void nap();
  }, [nap]);

  // Mở bài là đã xem mọi lệnh trong bài.
  const daBaoMo = useRef(false);
  useEffect(() => {
    if (!dl || daBaoMo.current) return;
    daBaoMo.current = true;
    tuLam();   // máy chủ báo lại cho chính mình, đừng tưởng người khác vừa sửa
    dl.d.thanh_vien.forEach((t) => onDaMo(t.lsx_id));
  }, [dl, onDaMo, tuLam]);

  const daLam = () => {
    tuLam();
    onChanged();
  };

  // Khuôn mới ghi thẳng vào máy chủ giữa lúc trang còn đang sửa: nhận khuôn, danh sách còn thiếu và mốc
  // sửa mới để lúc lưu không tưởng người khác sửa. Đang báo có thay đổi của người khác thì giữ mốc cũ.
  const coMoiRef = useRef(coMoi);
  coMoiRef.current = coMoi;
  const khuonMoi = useCallback((lsxId: number, buocId: number, k: KhuonChonDuoc) => {
    if (!token) return;
    const giuMoc = coMoiRef.current;
    tuLam();
    onChanged();
    const doiLenh = (lam: (l: LsxDetail) => LsxDetail) => setDl((cu) => cu && {
      ...cu, lenhs: cu.lenhs.map((l) => (l.id === lsxId ? lam(l) : l)),
    });
    doiLenh((l) => themKhuonVaoLenh(l, buocId, k));
    Promise.all([lsxGhepApi.bai(token, baiId), api.lsx.get(token, lsxId)]).then(([b, r]) => {
      doiLenh((l) => ({ ...nhanPhanThieu(l, r), updated_at: giuMoc ? l.updated_at : r.updated_at }));
      setDl((cu) => cu && {
        ...cu,
        d: { ...cu.d, thieu: b.thieu, thieu_chu: b.thieu_chu, trang_thai: b.trang_thai,
          updated_at: giuMoc ? cu.d.updated_at : b.updated_at },
      });
    }).catch(() => {});
  }, [token, baiId, tuLam, onChanged]);

  const suaBuoc = useCallback((key: string, p: Partial<NhapBuoc>) => {
    const g = dl?.sd.gop.find((x) => x.step_key === key);
    if (g) setNBuoc((cu) => ({ ...cu, [key]: { ...(cu[key] ?? nhapTuBuoc(g)), ...p } }));
  }, [dl]);
  const nhapLenh = useCallback((id: number, v: NhapLenh | null) => setNLenh((cu) => {
    if (!v && !cu[id]) return cu;
    const moi = { ...cu };
    if (v) moi[id] = v;
    else delete moi[id];
    return moi;
  }), []);

  useEffect(() => {
    if (!tieuDiem) return;
    const el = document.getElementById(tieuDiem.id);
    const o = el?.matches("input, button") ? el : el?.querySelector<HTMLElement>("input, button");
    el?.scrollIntoView({ block: "center" });
    o?.focus();
  }, [tieuDiem]);

  const thayDoi = useMemo(() => {
    if (!dl || !n) return null;
    const bai = bodyLuuBai(dl.d, n);
    const buoc = dl.sd.gop.flatMap((g) => {
      const body = bodyBuoc(g, nBuoc[g.step_key]);
      return body ? [{ g, body }] : [];
    });
    const lenh = dl.lenhs.filter((l) => nLenh[l.id]);
    return bai || buoc.length || lenh.length ? { bai, buoc, lenh } : null;
  }, [dl, n, nBuoc, nLenh]);

  if (!token || (!dl && !loi)) {
    return (
      <div className="khsx-detail" role="status" aria-live="polite">
        <span className="sr-only">Đang tải bài ghép</span>
        <header className="khsx-detail__head">
          <span className="khsx-skel__bar khsx-skel__bar--title" />
          <span className="khsx-skel__bar khsx-skel__bar--sub" />
        </header>
        <span className="khsx-skel__bar" />
      </div>
    );
  }
  const muiTrai = <Icon name="chevron" size={13} style={{ transform: "rotate(90deg)" }} />;
  if (!dl || !n) {
    return (
      <div className="khsx-detail">
        <button type="button" className="khsx-back" onClick={onBack}>{muiTrai} Quay lại danh sách lệnh</button>
        <BangLoi text={loi ?? ""} onRetry={() => void nap()} />
      </div>
    );
  }

  const { d, sd, vt, lenhs } = dl;
  const khoa = khoaCuaBai(d);
  const sanSang = d.trang_thai === "san_sang";
  const suaDuoc = canUpdate && !khoa && !sanSang;
  const canSua = suaDuoc && !dangLuu && dangRut == null && !dangDoi;
  const chan = lenhs.find((l) => nLenh[l.id]?.congDoan?.chan);
  const mauLenh = (id: number) => mauNhanh(d.thanh_vien.findIndex((t) => t.lsx_id === id));
  const roi = (lam: () => void) => (thayDoi ? setHoi({ kieu: "roi", lam }) : lam());
  const moLenh = (id: number) => roi(() => onMoLenh(id));

  async function luu() {
    if (!token || !thayDoi) return;
    setDangLuu(true);
    setLoi(null);
    let moc = d.updated_at;
    let phan = `bài ${d.ma}`;
    const xong: string[] = [];
    try {
      // Soát mốc của mọi thứ sắp ghi TRƯỚC khi ghi thứ đầu tiên: người lưu sau phải tải lại.
      const [baiMoi, ...lenhMoi] = await Promise.all([
        lsxGhepApi.bai(token, baiId),
        ...thayDoi.lenh.map((l) => api.lsx.get(token, l.id)),
      ] as [Promise<BaiTrongLenh>, ...Promise<LsxDetail>[]]);
      const maCu = baiMoi.updated_at !== moc ? d.ma
        : lenhMoi.find((m, i) => m.updated_at !== thayDoi.lenh[i].updated_at)?.ma;
      if (maCu) {
        setLoi(`${maCu} vừa được người khác sửa. Bấm Tải lại để lấy bản mới rồi sửa lại phần của bạn.`);
        return;
      }

      if (thayDoi.bai) {
        moc = (await lsxGhepApi.luuBai(token, baiId, { ...thayDoi.bai, updated_at: moc })).updated_at;
        xong.push(phan);
      }
      for (const { g, body } of thayDoi.buoc) {
        phan = `bước chung ${g.ten}`;
        moc = (await lsxGhepApi.suaBuoc(token, baiId, g.step_key, { ...body, updated_at: moc })).updated_at;
        xong.push(phan);
      }
      for (const l of thayDoi.lenh) {
        const v = nLenh[l.id];
        phan = `công đoạn của ${l.ma}`;
        if (v.soLuongDat != null) await api.lsx.update(token, l.id, { so_luong_dat: v.soLuongDat });
        if (v.congDoan) await api.lsx.saveRouting(token, l.id, v.congDoan.body, v.congDoan.lyDo);
        xong.push(phan);
      }
      nhanDl(await napBai(token, baiId));
      daLam();
      onBao(`Đã lưu ${d.ma}.`);
    } catch (e: unknown) {
      if (xong.length) {
        // Phần đã ghi hiện số mới; phần chưa ghi phải sửa lại nên nói rõ là phần nào.
        await nap();
        daLam();
        setLoi(`Đã lưu ${xong.join(" và ")}. Chưa lưu được ${phan}: ${cau(e)}`);
      } else {
        setLoi(cau(e));
      }
    } finally {
      setDangLuu(false);
    }
  }

  async function doiTrangThai(tt: "nhap" | "san_sang") {
    if (!token || dangDoi) return;
    setDangDoi(true);
    setLoi(null);
    try {
      await lsxGhepApi.trangThai(token, baiId, tt);
      await nap();
      daLam();
    } catch (e: unknown) {
      setLoi(cau(e));
    } finally {
      setDangDoi(false);
    }
  }

  async function rut(lsxId: number, ma: string) {
    if (!token) return;
    setDangRut(lsxId);
    setLoi(null);
    try {
      const r = await lsxGhepApi.rut(token, baiId, lsxId);
      daLam();
      if (r.da_tan) {
        onTan(`Đã rút ${ma}. Bài ${r.ma_bai} chỉ còn một lệnh nên đã tan.`);
        return;
      }
      await nap();
      onBao(`Đã rút ${ma} khỏi ${d.ma}.`);
    } catch (e: unknown) {
      setLoi(cau(e));
    } finally {
      setDangRut(null);
      setHoi(null);
    }
  }

  function toiThieu(t: BaiThieu) {
    const dich = dichCuaThieu(t);
    switch (dich.o) {
      case "con":
        setTab("chung");
        setTieuDiem({ id: `gb-con-${dich.lsxId}` });
        break;
      case "giay":
      case "kho":
        setTab("quycach");
        setTieuDiem({ id: `gb-${dich.o}` });
        break;
      case "buoc-chung":
        setTab("routing");
        setSoDo(false);
        setMoChung(dich.stepKey);
        break;
      case "buoc-lenh": {
        const b = lenhs.find((l) => l.id === dich.lsxId)?.cong_doans.find((c) => c.step_key === dich.stepKey);
        setTab("routing");
        setSoDo(false);
        if (b) setMoRieng({ lsxId: dich.lsxId, id: b.id, lan: Date.now() });
        break;
      }
      case "lenh":
        moLenh(dich.lsxId);
        break;
      default:
        setTab("chung");
    }
  }

  const don = [...new Map(lenhs.map((l) => [l.order_id, l.order_no])).entries()];
  const khach = [...new Set(d.thanh_vien.map((t) => t.customer_name).filter((x): x is string => !!x))];
  const tongCon = d.thanh_vien.reduce((s, t) => s + t.so_con_tren_to, 0);
  const rieng = (l: LsxDetail) => l.cong_doans.filter((c) => !l.bai_ghep?.buoc_bi_de?.[c.step_key]);
  const soBuoc = sd.gop.length + lenhs.reduce((s, l) => s + rieng(l).length, 0);
  const suaO = (ds: string[]) => !!thayDoi?.bai && ds.some((k) => k in thayDoi.bai!);
  const chamTab: Partial<Record<Tab, boolean>> = {
    chung: suaO(O_CHUNG),
    quycach: suaO(O_QUY_CACH),
    routing: !!thayDoi && thayDoi.buoc.length + thayDoi.lenh.length > 0,
  };
  const oSo = (nhan: string, so: number | null | undefined, dv: string, hero = false) => (
    <div className={`khsx-kpi-tile${hero ? " khsx-kpi-tile--hero" : ""}`}>
      <span className="khsx-kpi-tile__label">{nhan}</span>
      <span className="khsx-kpi-tile__val">{!!so && <>{num(so)} <small>{dv}</small></>}</span>
    </div>
  );

  return (
    <div className="khsx-detail">
      <header className="khsx-detail__head">
        <button type="button" className="khsx-back" onClick={() => roi(onBack)}>{muiTrai} Quay lại danh sách lệnh</button>
        <div className="khsx-detail__titlebox">
          <div className="khsx-detail__titlerow">
            <div className="khsx-detail__mabox">
              <h1 className="khsx-detail__ma">{d.ma}</h1>
              <TrangThaiPill tt={d.trang_thai as LsxTrangThai} lg />
              {lenhs.some((l) => l.is_rush) && <span className="lds-chip lds-chip--do lds-chip--vuong">Gấp</span>}
            </div>
            {d.ten && d.ten !== `Bài ghép ${d.ma}` && <p className="khsx-detail__name">{d.ten}</p>}
          </div>
          <div className="khsx-detail__headnut">
            <button type="button" className={`khsx-lammoi${coMoi ? " is-moi" : ""}`} onClick={() => roi(() => void nap())}>
              <Icon name="refresh" size={13} />
              {coMoi ? "Có thay đổi mới, làm mới" : "Làm mới"}
            </button>
          </div>
        </div>
        <div className="khsx-detail__chips">
          {don.map(([id, so]) => so && (!can("don_hang_ban", "read") ? (
            <span key={id} className="khsx-chip-tag"><Icon name="cart" size={13} /> Đơn {so}</span>
          ) : (
            <button
              key={id}
              type="button"
              className="khsx-chip-btn"
              onClick={() => roi(() => navigate?.("don-hang-ban", { openOrderId: id }))}
            >
              <Icon name="cart" size={13} /> Đơn {so}
            </button>
          )))}
          {khach.map((k) => <span key={k} className="khsx-chip-tag"><Icon name="users" size={13} /> {k}</span>)}
        </div>
      </header>

      {khoa && (
        <div className="khsx-ghep-bang khsx-ghep-bang--khoa gb-khoa" role="status">
          <Icon name="lock" size={14} />
          <span>{khoa.chu}</span>
          {navigate && can(khoa.man === "xep-lich" ? "xep_lich" : "ke_hoach_vat_tu", "read") && (
            <button type="button" className="khsx-xlink" onClick={() => navigate(khoa.man, khoa.man === "xep-lich" ? { xepLichTab: "da_day" } : { focusLsxMa: d.ma })}>{khoa.nut}</button>
          )}
        </div>
      )}

      <div className="khsx-topbar">
        {!khoa && (
          <div className="khsx-topbar__header">
            <div className="khsx-topbar__status">
              {!sanSang && (d.thieu.length > 0 ? (
                <span className="khsx-topbar__tag khsx-topbar__tag--warn"><Icon name="alert" size={14} /> Còn thiếu {d.thieu.length} mục</span>
              ) : (
                <span className="khsx-topbar__tag khsx-topbar__tag--ok"><Icon name="check" size={14} /> Đủ dữ liệu</span>
              ))}
            </div>
            {canUpdate && (
              <div className="khsx-topbar__action">
                {thayDoi && (
                  <>
                    <Button variant="ghost" disabled={dangLuu} onClick={() => nhanDl(dl)}>Hoàn tác</Button>
                    <Button variant="primary" loading={dangLuu} disabled={!!chan} onClick={() => void luu()}>Lưu thay đổi</Button>
                  </>
                )}
                {sanSang && <Button variant="ghost" loading={dangDoi} onClick={() => void doiTrangThai("nhap")}>Mở lại để sửa</Button>}
                {!sanSang && !thayDoi && (
                  <Button variant="accent" loading={dangDoi} disabled={d.thieu.length > 0 || dangRut != null} onClick={() => void doiTrangThai("san_sang")}>
                    Sẵn sàng lập kế hoạch
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
        {chan && <p className="gb-chan">{chan.ma}: {nLenh[chan.id]?.congDoan?.chan}</p>}
        {!khoa && !sanSang && d.thieu.length > 0 && (
          <ul className="khsx-thieu gb-dsthieu">
            {d.thieu.map((t, i) => (
              <li key={i} className="khsx-thieu__dong">
                {suaDuoc
                  ? <button type="button" className="khsx-thieu__buoc gb-thieu" onClick={() => toiThieu(t)}>{t.chu} →</button>
                  : <span>{t.chu}</span>}
              </li>
            ))}
          </ul>
        )}
        <div className="khsx-topbar__metrics-grid">
          {oSo("Số lệnh", d.thanh_vien.length, "lệnh")}
          {oSo("Vào máy", d.so_to.tong_to, "tờ in", true)}
          {oSo("Giấy nguyên", d.so_to.to_nguyen_can, "tờ")}
          {oSo("Con trên tờ in", tongCon, "con")}
          {oSo("Công đoạn", soBuoc, "bước")}
          {oSo("Vật tư", vt?.items.length, "món")}
          <div className="khsx-kpi-tile">
            <span className="khsx-kpi-tile__label">Hạn giao</span>
            <span className={`khsx-kpi-tile__val ${classHan(d.han_giao_khach)}`}>{d.han_giao_khach && ngay(d.han_giao_khach)}</span>
          </div>
        </div>
      </div>

      {loi && <BangLoi text={loi} onRetry={() => roi(() => void nap())} />}

      <div className="khsx-detail__grid">
        <div className="khsx-detail__main">
          <div className="khsx-tabs" role="tablist" aria-label="Nội dung bài ghép">
            {TABS.map(([k, chu]) => (
              <button
                key={k}
                type="button"
                role="tab"
                id={`gb-tab-${k}`}
                aria-selected={tab === k}
                aria-controls="gb-panel"
                className={`khsx-tabs__btn ${tab === k ? "is-active" : ""}`}
                onClick={() => {
                  setTab(k);
                  if (k === "dinhkem") setDaMoTep(true);
                }}
              >
                {chu}
                {chamTab[k] && <span className="khsx-tabs__dot" aria-label="có thay đổi chưa lưu" />}
              </button>
            ))}
          </div>

          <section className="khsx-panel" role="tabpanel" id="gb-panel" aria-labelledby={`gb-tab-${tab}`} tabIndex={0}>
            {tab === "chung" && (
              <TabChung
                d={d}
                lenhs={lenhs}
                n={n}
                canSua={canSua}
                coRut={suaDuoc}
                dangRut={dangRut}
                onSua={(p) => setN((cu) => cu && { ...cu, ...p })}
                onMoLenh={moLenh}
                onRut={(id, ma) => (d.thanh_vien.length <= 2
                  ? setHoi({ kieu: "tan", lsxId: id, ma })
                  : roi(() => void rut(id, ma)))}
              />
            )}

            {tab === "quycach" && (
              <TabQuyCach
                key={lanVe}
                d={d}
                lenhs={lenhs}
                n={n}
                token={token}
                danhMuc={danhMuc}
                canSua={canSua}
                onSua={(p) => setN((cu) => cu && { ...cu, ...p })}
              />
            )}

            {/* Luôn dựng sẵn, chỉ ẩn: đổi tab hay xem sơ đồ không làm mất bước đang sửa dở. */}
            <div hidden={tab !== "routing"}>
              <div className="khsx-spec__card">
                <div className="khsx-spec__card-head khsx-spec__card-head--flex">
                  <h4 className="khsx-spec__title">Công đoạn sản xuất</h4>
                  <div className="dag-view-switch">
                    {([[true, "workflow", "Sơ đồ"], [false, "table", "Bảng danh sách"]] as const).map(([v, icon, chu]) => (
                      <button
                        key={chu}
                        type="button"
                        aria-pressed={soDo === v}
                        className={`dag-view-switch__btn ${soDo === v ? "dag-view-switch__btn--active" : ""}`}
                        onClick={() => setSoDo(v)}
                      >
                        <Icon name={icon} size={14} /> {chu}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="khsx-spec__card-body">
                  {soDo && tab === "routing" && (
                    <BaiGhepDagCanvas
                      sd={sd}
                      chon={null}
                      onChon={() => {}}
                      onMoLenh={moLenh}
                      onMoBuocChung={(k) => {
                        setSoDo(false);
                        setMoChung(k);
                      }}
                    />
                  )}
                  <div hidden={soDo}>
                    <div className="khsx-vl__tieu-de khsx-rt__hd">Làm chung</div>
                    {sd.gop.length === 0 ? (
                      <EmptyState icon="workflow" inline title="Chưa có bước nào làm chung" sub={d.loi_in ?? undefined} />
                    ) : (
                      <BangBuocChung
                        token={token}
                        baiId={baiId}
                        gop={sd.gop}
                        nhap={nBuoc}
                        danhMuc={danhMuc}
                        canUpdate={canSua}
                        mo={moChung}
                        setMo={setMoChung}
                        onSua={suaBuoc}
                      />
                    )}
                    {lenhs.map((l) => (
                      <div key={l.id} className="gb-rieng">
                        <div className="khsx-vl__tieu-de khsx-rt__hd">
                          <DauLenh lenh={l} mau={mauLenh(l.id)} onMo={moLenh} />
                        </div>
                        <KhoiBuocLenh
                          key={lanVe}
                          lenh={l}
                          token={token}
                          danhMuc={danhMuc}
                          canUpdate={canSua}
                          mo={moRieng?.lsxId === l.id ? moRieng : null}
                          onDaMo={() => setMoRieng(null)}
                          onNhap={nhapLenh}
                          onKhuonMoi={khuonMoi}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {tab === "vattu" && (
              <>
                <div className="khsx-spec__card">
                  <div className="khsx-spec__card-head"><h4 className="khsx-spec__title">Vật tư của bước làm chung</h4></div>
                  <div className="khsx-spec__card-body">
                    {vt ? <LsxVatTuPanel ke={keVatTuBaiGhep(sd, vatTuPhanBai(vt))} />
                      : <EmptyState icon="box" inline title="Chưa tải được vật tư của bài" />}
                  </div>
                </div>
                {lenhs.map((l) => (
                  <div key={l.id} className="khsx-spec__card">
                    <div className="khsx-spec__card-head"><DauLenh lenh={l} mau={mauLenh(l.id)} onMo={moLenh} /></div>
                    <div className="khsx-spec__card-body">
                      <LsxVatTuPanel ke={bangKeVatTu({ congDoans: rieng(l) })} />
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* Giữ nguyên khi đổi tab để hàng chờ tải tệp chạy tiếp. */}
            {daMoTep && (
              <div hidden={tab !== "dinhkem"}>
                {lenhs.map((l) => (
                  <TepCuaLenh key={l.id} lenh={l} token={token} canEdit={canUpdate} tick={dinhKemDem?.[l.id] ?? 0} onMo={moLenh} />
                ))}
              </div>
            )}

            {tab === "nhatky" && <NhatKyBai baiId={baiId} ma={d.ma} lenhs={lenhs} token={token} onMo={moLenh} />}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={hoi?.kieu === "roi"}
        title="Bỏ các thay đổi chưa lưu?"
        message={`${d.ma} có chỗ đã sửa mà chưa lưu.`}
        confirmLabel="Bỏ thay đổi"
        cancelLabel="Ở lại"
        onConfirm={() => {
          const lam = hoi?.kieu === "roi" ? hoi.lam : null;
          setHoi(null);
          lam?.();
        }}
        onCancel={() => setHoi(null)}
      />
      <ConfirmDialog
        open={hoi?.kieu === "tan"}
        title={hoi?.kieu === "tan" ? `Rút ${hoi.ma} khỏi ${d.ma}?` : ""}
        message={`${d.ma} chỉ còn một lệnh nên bài sẽ tan. Số con, bước làm chung, vật tư và khuôn đã khai của bài mất theo.`}
        confirmLabel="Rút và tan bài"
        cancelLabel="Thôi"
        danger
        busy={dangRut != null}
        onConfirm={() => {
          if (hoi?.kieu === "tan") void rut(hoi.lsxId, hoi.ma);
        }}
        onCancel={() => setHoi(null)}
      />
    </div>
  );
}
