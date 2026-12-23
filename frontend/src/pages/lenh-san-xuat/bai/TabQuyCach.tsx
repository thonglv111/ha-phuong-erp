// Tab Quy cách của bài: thành phẩm từng lệnh, giấy và khổ tờ in của bài, sơ đồ xếp các con.
import { useEffect, useMemo, useState } from "react";
import { api, type LsxDetail } from "../../../api/client";
import type { BaiTrongLenh } from "../../../api/lsxGhep";
import { mauNhanh } from "../../../components/BaiGhepDagCanvas";
import { KhungKho } from "../../../components/kho-giay/KhungKho";
import { Icon } from "../../../components/Icons";
import { MucInHang } from "../../../components/MucIn";
import { Select } from "../../../components/Select";
import { nhanCachIn, num } from "../../keHoachSxShared";
import { KV, KVKho, KVSoDv } from "../../LsxDetailView";
import type { DanhMucBuoc } from "../danhMucBuoc";
import { xepTo, type NhapBai } from "./bai";
import "../../ImpositionDiagram.css";

type Kho = { dai: number; rong: number; cao: number };
const khoTp = (l: LsxDetail): Kho => {
  const q = (l.quy_cach_json ?? {}) as Record<string, unknown>;
  return { dai: Number(q.dai_thanh_pham) || 0, rong: Number(q.rong_thanh_pham) || 0, cao: Number(q.cao_thanh_pham) || 0 };
};

export function TabQuyCach({ d, lenhs, n, token, danhMuc, canSua, onSua }: {
  d: BaiTrongLenh;
  lenhs: LsxDetail[];
  n: NhapBai;
  token: string;
  danhMuc: DanhMucBuoc;
  canSua: boolean;
  onSua: (p: Partial<NhapBai>) => void;
}) {
  const doiGiay = n.giay_id !== d.giay_id;
  const giays = useMemo(() => {
    const ds = (danhMuc.giayRefs ?? []).map((g) => ({ value: g.id as number | null, label: g.ten, search: g.ma ?? "" }));
    // Giấy của bài đã ngừng dùng vẫn phải đọc được tên.
    if (d.giay_id && !ds.some((g) => g.value === d.giay_id)) {
      ds.unshift({ value: d.giay_id, label: d.giay_ten ?? "", search: "" });
    }
    return ds;
  }, [danhMuc.giayRefs, d.giay_id, d.giay_ten]);

  return (
    <>
      {lenhs.filter((l) => l.luu_y_gui_xuong).map((l) => (
        <div key={l.id} className="khsx-spec__note">
          <Icon name="bell" size={16} />
          <div>
            <span className="khsx-spec__note-title">Lưu ý sản xuất của {l.ma}</span>
            <span className="khsx-spec__note-content">{l.luu_y_gui_xuong}</span>
          </div>
        </div>
      ))}

      <The ten="Thành phẩm" icon="box">
        <div className="khsx-kvgrid">
          {lenhs.map((l) => {
            const k = khoTp(l);
            return (
              <div key={l.id} className="gb-tp">
                {k.dai > 0
                  ? <KVKho k={l.ma} dai={k.dai} rong={k.rong} cao={k.cao || undefined} />
                  : <KV k={l.ma} v="" />}
                <span className="gb-tp__ten">{l.ten}</span>
              </div>
            );
          })}
        </div>
      </The>

      <The ten="Giấy và tờ in" icon="printer">
        <div className="khsx-kvgrid">
          <div className="khsx-giayrow khsx-kv--span gb-giayrow">
            {canSua ? (
              <div className="khsx-kv" id="gb-giay">
                <span className="khsx-kv__key">Giấy</span>
                <Select
                  searchable
                  portal
                  className="khsx-select-std"
                  ariaLabel="Giấy của bài"
                  placeholder="Chọn giấy"
                  searchPlaceholder="Gõ tên hoặc mã giấy"
                  options={giays}
                  value={n.giay_id}
                  onChange={(v) => onSua({ giay_id: v })}
                />
              </div>
            ) : <KV k="Giấy" v={d.giay_ten} />}
            <KV k="Định lượng (gsm)" v={doiGiay ? "Tính khi lưu" : d.gsm ? num(d.gsm) : ""} mono={!doiGiay} />
            <KV k="Cách in" v={d.quy_cach_in ? nhanCachIn(d.quy_cach_in) : ""} />
            {d.kho_nguyen_dai && !doiGiay
              ? <KVKho k="Khổ tờ nguyên" dai={d.kho_nguyen_dai} rong={d.kho_nguyen_rong} />
              : <KV k="Khổ tờ nguyên" v={doiGiay ? "Tính khi lưu" : ""} />}
            {canSua ? (
              <div className="khsx-kv" id="gb-kho">
                <span className="khsx-kv__key">Khổ tờ in</span>
                <KhungKho
                  ariaLabel="Khổ tờ in của bài"
                  rong={n.kho_in_rong ?? 0}
                  dai={n.kho_in_dai ?? 0}
                  onChange={(k) => onSua({ kho_in_rong: k.rong || null, kho_in_dai: k.dai || null })}
                />
              </div>
            ) : d.kho_in_dai
              ? <KVKho k="Khổ tờ in" dai={d.kho_in_dai} rong={d.kho_in_rong} />
              : <KV k="Khổ tờ in" v="" />}
          </div>
          {canSua ? (
            <label className="khsx-kv">
              <span className="khsx-kv__key">Bù hao (tờ in)</span>
              <input
                className="khsx-input-std"
                inputMode="numeric"
                maxLength={6}
                aria-label="Bù hao của bài"
                placeholder={`Máy tính ${num(d.so_to.hao_de_xuat)}`}
                value={n.bu_hao}
                onChange={(e) => /^\d*$/.test(e.target.value) && onSua({ bu_hao: e.target.value })}
              />
            </label>
          ) : <KVSoDv k="Bù hao" dv="tờ in" v={d.so_to.hao_ap_dung} />}
          <KVSoDv k="Kẽm cần ra" v={d.so_kem} />
          <div className="khsx-kv khsx-kv--span khsx-muc gb-muc">
            <span className="khsx-kv__key">Mực in</span>
            <MucInHang mucA={d.muc_a} mucB={d.muc_b} quyCachIn={d.quy_cach_in ?? "mot_mat"} disabled onChange={() => {}} />
          </div>
        </div>
      </The>

      {!!n.kho_in_dai && !!n.kho_in_rong && (
        <The ten="Sơ đồ bình khổ" icon="clipboard" cls="khsx-spec__card--diagram">
          <SoDoTo d={d} lenhs={lenhs} n={n} token={token} />
        </The>
      )}
    </>
  );
}

function The({ ten, icon, cls = "", children }: {
  ten: string; icon: Parameters<typeof Icon>[0]["name"]; cls?: string; children: React.ReactNode;
}) {
  return (
    <div className={`khsx-spec__card ${cls}`}>
      <div className="khsx-spec__card-head">
        <div className="khsx-spec__card-icon"><Icon name={icon} size={16} /></div>
        <h4 className="khsx-spec__title">{ten}</h4>
      </div>
      <div className="khsx-spec__card-body">{children}</div>
    </div>
  );
}

/** Hình minh hoạ các con nằm chung một tờ. Hộp có chiều cao thì hỏi máy chủ cỡ tấm trải. */
function SoDoTo({ d, lenhs, n, token }: { d: BaiTrongLenh; lenhs: LsxDetail[]; n: NhapBai; token: string }) {
  const W = Math.min(n.kho_in_dai ?? 0, n.kho_in_rong ?? 0);
  const H = Math.max(n.kho_in_dai ?? 0, n.kho_in_rong ?? 0);
  const [trai, setTrai] = useState<Record<number, { w: number; h: number }>>({});
  useEffect(() => {
    let bo = false;
    for (const l of lenhs) {
      const k = khoTp(l);
      if (!k.cao) continue;
      api.tinhGia.binhBai(token, {
        kho_in_dai: H, kho_in_rong: W, dai_thanh_pham: k.dai, rong_thanh_pham: k.rong, cao_thanh_pham: k.cao,
      }).then((r) => {
        if (!bo) setTrai((cu) => ({ ...cu, [l.id]: { w: r.piece_rong, h: r.piece_dai } }));
      }).catch(() => {});
    }
    return () => { bo = true; };
  }, [lenhs, token, W, H]);

  const dong = d.thanh_vien.map((t, i) => {
    const l = lenhs.find((x) => x.id === t.lsx_id);
    const k = l ? khoTp(l) : { dai: 0, rong: 0, cao: 0 };
    const cat = k.cao ? trai[t.lsx_id] : { w: k.rong, h: k.dai };
    return { id: t.lsx_id, ma: t.lsx_ma, ten: t.lsx_ten, con: Number(n.so_con[t.lsx_id] || 0), cat, mau: mauNhanh(i) };
  });
  const co = dong.filter((x) => x.con > 0);
  const du = co.length > 0 && co.every((x) => x.cat && x.cat.w > 0 && x.cat.h > 0);
  const manh = du ? xepTo(co.map((x) => ({ lsxId: x.id, con: x.con, w: x.cat!.w, h: x.cat!.h })), W, H) : null;
  const le = H * 0.02;
  return (
    <div className="tg-imp">
      {manh && (
        <div className="tg-imp__stage">
          <svg
            className="tg-imp__svg"
            viewBox={`${-le} ${-le} ${W + 2 * le} ${H + 2 * le}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`Sơ đồ ${manh.length} con trên một tờ in`}
          >
            <rect className="tg-imp__sheet" x={0} y={0} width={W} height={H} rx={6} vectorEffect="non-scaling-stroke" />
            {manh.map((p, i) => {
              const mau = dong.find((x) => x.id === p.lsxId)!.mau;
              return (
                <rect
                  key={i}
                  className="tg-imp__piece"
                  x={p.x}
                  y={p.y}
                  width={p.w}
                  height={p.h}
                  vectorEffect="non-scaling-stroke"
                  style={{ fill: `${mau}38`, stroke: mau }}
                />
              );
            })}
          </svg>
        </div>
      )}
      <ul className="gb-chugiai">
        {dong.map((x) => (
          <li key={x.id}>
            <i style={{ background: x.mau }} />
            <span>{x.ma}</span>
            <span className="gb-chugiai__ten">{x.ten}</span>
            {x.con > 0 && <span className="khsx-num">{num(x.con)} con</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
