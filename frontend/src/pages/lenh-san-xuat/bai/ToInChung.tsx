// Khối "Tờ in chung": hình xếp các con trên một tờ (chỉ để minh hoạ), số tờ, bù hao, giấy lấy kho, kẽm.
import { useEffect, useState } from "react";
import { api, type LsxDetail } from "../../../api/client";
import type { BaiTrongLenh } from "../../../api/lsxGhep";
import { mauNhanh } from "../../../components/BaiGhepDagCanvas";
import { num } from "../../keHoachSxShared";
import { xepTo, type NhapBai } from "./bai";

export type CoTam = Record<number, { w: number; h: number }>;

const kho = (l: LsxDetail) => {
  const q = (l.quy_cach_json ?? {}) as Record<string, unknown>;
  return { dai: Number(q.dai_thanh_pham) || 0, rong: Number(q.rong_thanh_pham) || 0, cao: Number(q.cao_thanh_pham) || 0 };
};

/** Cỡ mỗi con trên tờ. Hộp có chiều cao thì hỏi máy chủ cỡ tấm trải. */
export function useCoTam(lenhs: LsxDetail[], token: string | null, dai: number, rong: number): CoTam {
  const [trai, setTrai] = useState<CoTam>({});
  useEffect(() => {
    let bo = false;
    for (const l of lenhs) {
      const k = kho(l);
      if (!k.cao || !token || !dai || !rong) continue;
      api.tinhGia.binhBai(token, {
        kho_in_dai: Math.max(dai, rong), kho_in_rong: Math.min(dai, rong),
        dai_thanh_pham: k.dai, rong_thanh_pham: k.rong, cao_thanh_pham: k.cao,
      }).then((r) => {
        if (!bo) setTrai((cu) => ({ ...cu, [l.id]: { w: r.piece_rong, h: r.piece_dai } }));
      }).catch(() => {});
    }
    return () => { bo = true; };
  }, [lenhs, token, dai, rong]);
  return Object.fromEntries(lenhs.flatMap((l) => {
    const k = kho(l);
    const c = k.cao ? trai[l.id] : { w: k.rong, h: k.dai };
    return c && c.w > 0 && c.h > 0 ? [[l.id, c]] : [];
  }));
}

export function ToInChung({ d, n, coTam, du, canSua, onSua }: {
  d: BaiTrongLenh;
  n: NhapBai;
  coTam: CoTam;
  du: boolean;
  canSua: boolean;
  onSua: (p: Partial<NhapBai>) => void;
}) {
  const W = Math.min(n.kho_in_dai ?? 0, n.kho_in_rong ?? 0);
  const H = Math.max(n.kho_in_dai ?? 0, n.kho_in_rong ?? 0);
  const dong = d.thanh_vien.map((t, i) => ({
    id: t.lsx_id, ma: t.lsx_ma ?? "", con: Number(n.so_con[t.lsx_id] || 0), mau: mauNhanh(i),
  }));
  const co = dong.filter((x) => x.con > 0);
  const biet = co.length > 0 && co.every((x) => coTam[x.id]);
  const manh = W && H && biet
    ? xepTo(co.map((x) => ({ lsxId: x.id, con: x.con, w: coTam[x.id].w, h: coTam[x.id].h })), W, H) : null;
  const le = H * 0.015;
  const st = d.so_to;
  const to = (v: number) => (du && v > 0 ? `${num(v)} tờ` : "");
  return (
    <div className="bi-to">
      {manh ? (
        // Vẽ tờ nằm ngang: trục dài của tờ đi theo chiều rộng khung.
        <svg viewBox={`${-le} ${-le} ${H + 2 * le} ${W + 2 * le}`} role="img"
          aria-label={`Sơ đồ ${manh.length} con trên một tờ in`}>
          <rect className="bi-to__to" x={0} y={0} width={H} height={W} />
          {manh.map((p, i) => {
            const x = dong.find((v) => v.id === p.lsxId)!;
            return (
              <g key={i}>
                <rect x={p.y + 3} y={p.x + 3} width={Math.max(p.h - 6, 1)} height={Math.max(p.w - 6, 1)}
                  style={{ fill: `${x.mau}22`, stroke: x.mau }} />
                <text x={p.y + p.h / 2} y={p.x + p.w / 2} textAnchor="middle" dominantBaseline="central"
                  fontSize={Math.min(H / 30, p.h / 6)} style={{ fill: x.mau }}>
                  {x.ma.slice(-4)}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <div className="bi-to__trong">
          {!W || !H ? "Chọn khổ tờ in để thấy cách xếp"
            : !co.length ? "Nhập số con để thấy cách xếp trên tờ in"
              : biet ? "Cách xếp này không vừa tờ in" : ""}
        </div>
      )}
      <dl className="bi-so">
        <div><dt>Đủ hàng cho mọi lệnh</dt><dd>{to(st.so_to_tot)}</dd></div>
        <div>
          <dt>Bù hao</dt>
          <dd>
            {canSua ? (
              <input
                className="bi-o bi-o--hao"
                inputMode="numeric"
                maxLength={6}
                autoComplete="off"
                aria-label="Bù hao của bài"
                placeholder={String(st.hao_de_xuat)}
                value={n.bu_hao}
                onChange={(e) => /^\d*$/.test(e.target.value) && onSua({ bu_hao: e.target.value })}
              />
            ) : to(st.hao_ap_dung)}
          </dd>
        </div>
        <div className="bi-so__vao"><dt>Vào máy in</dt><dd>{to(st.tong_to)}</dd></div>
        <div>
          <dt>
            Giấy lấy kho
            {d.kho_nguyen_dai && d.kho_nguyen_rong
              ? <small>khổ {num(d.kho_nguyen_rong)} × {num(d.kho_nguyen_dai)}</small> : null}
          </dt>
          <dd>{to(st.to_nguyen_can)}</dd>
        </div>
        <div><dt>Kẽm</dt><dd>{d.so_kem > 0 ? `${num(d.so_kem)} bản` : ""}</dd></div>
      </dl>
    </div>
  );
}
