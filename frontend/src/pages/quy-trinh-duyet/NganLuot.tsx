// Ngăn một lượt chạy: ai gửi gì lúc nào, đang đứng ở đâu (kẹt thì nói vì sao và lối ra), đường đã đi trên
// sơ đồ và nhật ký từng người duyệt. Theo `run-detail.tsx` của qt-mold.
import { useMemo, useState } from "react";

import {
  duyetApi, type PhongChon, type RoleHolders, type RunDetail, type TruongLoai, type TypeFlow,
} from "../../api/duyet";
import { useAuth } from "../../auth/useAuth";
import { EmptyState } from "../../components/EmptyState";
import { NganPhai } from "../ke-toan/shared/NganPhai";
import { Chip, useTai, type SacChip } from "./chung";
import { taoMoTa, type TenGoi } from "./luong/chu";
import { SoDo } from "./luong/SoDo";
import { daCho, lucGui, trangLuot, VI_KET } from "./LuotChay";
import "./luong/luong.css";
import "../ke-toan/ke-toan.css";

const TRANG_BUOC: Record<string, { ten: string; sac: SacChip }> = {
  waiting: { ten: "Chưa tới", sac: "xam" },
  active: { ten: "Đang chờ", sac: "vang" },
  passed: { ten: "Đã qua", sac: "la" },
  carried: { ten: "Đã duyệt từ lần trước", sac: "la" },
  skipped: { ten: "Bỏ qua", sac: "slate" },
  rejected: { ten: "Từ chối", sac: "do" },
};
const TRANG_NGUOI: Record<string, string> = {
  pending: "đang chờ duyệt", queued: "chưa tới lượt", approved: "đã duyệt", rejected: "đã từ chối",
  notNeeded: "không cần duyệt nữa", cancelled: "đã hủy", transferred: "đã chuyển người khác",
};

interface Du { run: RunDetail; truong: TruongLoai[]; giu: RoleHolders; phong: PhongChon[]; flow: TypeFlow | null }

const KHONG_SUA: ReadonlySet<string> = new Set();
const khong = () => {};

export function NganLuot({ id, suaDuoc, onDong, onMoLoai }: {
  id: string;
  suaDuoc: boolean;
  onDong: () => void;
  onMoLoai: (loai: string) => void;
}) {
  const token = useAuth().token!;
  const [tab, setTab] = useState("duong");
  const [chon, setChon] = useState<string | null>(null);
  const tai = useTai<Du>(`luot-ct:${id}`, async () => {
    const run = await duyetApi.run(token, id);
    const loai = run.run.type;
    const [truong, giu, phong, flow] = await Promise.all([
      duyetApi.fields(token, loai).catch(() => []), duyetApi.roleHolders(token, loai).catch(() => ({})),
      duyetApi.units(token).catch(() => []), duyetApi.flow(token, loai).catch(() => null),
    ]);
    return { run, truong, giu, phong, flow };
  });
  const du = tai.data;

  const ten = useMemo<TenGoi>(() => {
    const nguoi = new Map(Object.entries(du?.flow?.refs.users ?? {}));
    for (const b of du?.run.levels ?? []) for (const p of b.people) if (p.name) nguoi.set(p.id, p.name);
    for (const v of Object.values(du?.giu ?? {})) for (const n of v.people) nguoi.set(n.id, n.name);
    return {
      nguoi: (x) => nguoi.get(x) ?? "Người đã nghỉ",
      vai: (x) => du?.giu[x]?.name ?? "vai trò không còn",
      phong: (x) => du?.phong.find((p) => p.id === x)?.name ?? du?.flow?.refs.units[x] ?? "đơn vị không còn",
      danhMuc: () => "…",
    };
  }, [du]);

  const run = du?.run.run;
  const graph = du?.run.graph;
  const tien = du?.run.amount;
  const trang = run ? trangLuot(run.status) : null;
  const dung = run?.active[0];

  return (
    <NganPhai tieuDe={run?.number ?? "Lượt duyệt"} onDong={onDong}
      the={run && (run.stuck ? <Chip sac="do" cham>Kẹt</Chip> : <Chip sac={trang!.sac} cham>{trang!.ten}</Chip>)}
      tabs={[{ id: "duong", nhan: "Đường đi" }, { id: "nhat-ky", nhan: "Nhật ký" }]} tab={tab} onTab={setTab}>
      {tai.loi ? <EmptyState trangThai="loi" loi={tai.loi} onThuLai={tai.nap} />
        : !du || !run ? <EmptyState trangThai="dang-tai" nhanTai="Đang tải lượt duyệt" />
          : (
            <div className="qtd__form">
              <dl className="qtd__dl">
                <div><dt>Loại</dt><dd>{run.typeTitle ?? du.run.flow.title}</dd></div>
                <div><dt>Người lập</dt><dd>{run.submitter.name ?? "Người đã nghỉ"}</dd></div>
                {tien && <div><dt>{tien.title}</dt><dd>{Number(tien.value).toLocaleString("vi-VN")}</dd></div>}
                <div><dt>Gửi lúc</dt><dd>{lucGui(run.submittedAt)}</dd></div>
              </dl>
              {run.stuck ? (
                <div className="qtd__ket" role="status">
                  <span>Kẹt {daCho(run.stuck.since)} ở bước {run.stuck.title}. {VI_KET[run.stuck.code]}.</span>
                  {suaDuoc && <button type="button" className="btn btn--secondary" onClick={() => onMoLoai(run.type)}>Sửa bước này</button>}
                </div>
              ) : run.status === "running" && dung ? (
                <p className="qtd__mo">
                  Đang chờ ở bước {dung.title} được {daCho(run.waitingSince ?? run.submittedAt)}.
                  {run.active.length > 1 ? ` Còn ${run.active.length - 1} bước chạy song song.` : ""}
                </p>
              ) : run.endedAt ? <p className="qtd__mo">{trang!.ten} lúc {lucGui(run.endedAt)}.</p> : null}

              {tab === "duong" ? (
                <>
                  {graph ? (
                    <div className="qtd__so-do">
                      <SoDo graph={graph} issues={[]} moTa={taoMoTa(graph, du.truong, ten, du.giu)} chon={chon} sua={KHONG_SUA}
                        tuChoiCua={null} zoom={0.75} chiXem onChon={setChon} onRe={khong}
                        duong={du.run.route ? new Set(du.run.route.nodes) : undefined} nhanhDi={du.run.route?.choices} />
                    </div>
                  ) : <p className="qtd__mo">Lượt này không lưu sơ đồ.</p>}
                  <ol className="qtd__buoc">
                    {du.run.levels.map((b) => {
                      const t = TRANG_BUOC[b.status] ?? { ten: b.status, sac: "xam" as SacChip };
                      return (
                        <li key={b.index}>
                          <span className="qtd__buoc-dau"><span>{b.title}</span><Chip sac={t.sac}>{t.ten}</Chip></span>
                          {b.people.map((p, i) => (
                            <span key={i} className="qtd__mo">
                              {p.name ?? "Người đã nghỉ"} {TRANG_NGUOI[p.status] ?? p.status}
                              {p.delegatedFrom ? `, duyệt thay ${p.delegatedFrom}` : ""}
                            </span>
                          ))}
                          {b.status === "skipped" && <span className="qtd__mo">Không tìm ra người duyệt</span>}
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : (
                <ol className="qtd__buoc">
                  {nhatKy(du.run).map((d, i) => (
                    <li key={i}><span>{d.cau}</span><span className="qtd__mo">{lucGui(d.luc)}</span></li>
                  ))}
                </ol>
              )}
            </div>
          )}
    </NganPhai>
  );
}

/** Các mốc của một lượt theo giờ: gửi, từng người quyết, kết thúc. */
function nhatKy(d: RunDetail): { luc: string; cau: string }[] {
  const ra = [{ luc: d.run.submittedAt, cau: `${d.run.submitter.name ?? "Người lập"} gửi duyệt` }];
  for (const b of d.levels) {
    for (const p of b.people) {
      if (p.decidedAt) ra.push({ luc: p.decidedAt, cau: `${p.name ?? "Người đã nghỉ"} ${TRANG_NGUOI[p.status] ?? p.status} bước ${b.title}` });
    }
  }
  if (d.run.endedAt) ra.push({ luc: d.run.endedAt, cau: trangLuot(d.run.status).ten });
  return ra.sort((a, b) => a.luc.localeCompare(b.luc));
}
