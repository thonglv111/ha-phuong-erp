// Bảng bên phải của một nút: bước duyệt, điều kiện hay song song. Theo `flow/panel.tsx` của qt-mold.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronRight, Copy, GitBranch, MoreHorizontal, Plus, Split, Trash2, X } from "lucide-react";

import type { PhongChon, RoleHolders, ThieuNguoiDuyet, TruongLoai } from "../../../api/duyet";
import { ChonNgay } from "../../../components/ChonNgay";
import { Select } from "../../../components/Select";
import {
  addBound, addBranch, canMoveDown, canMoveUp, GRAPH_LIMITS, indexNodes, moveBranch, moveStep, moveStepInto, patchBranch, patchFork,
  patchStep, placeKey, rangesToRules, removeBound, removeBranch, returnSteps, rulesAsRanges, rulesToRanges, setBound,
  setBranchConditions, setEmptyBranch, setRangeField, setReject, setRejectEverywhere, stepCount,
  type ApproverSource, type ConditionNode, type DecisionMode, type FlowGraph, type FlowIssue, type OverdueAction, type ParallelNode, type Place,
  type ReturnTarget, type StepNode,
} from "../../../lib/so-do-duyet/index.ts";
import { CongTac, ngayNgan } from "../chung";
import { dichTuChoi, giaiThichCachDuyet, type KetTuChoi, homNay, laNgay, laSo, tenNhanh, tenRieng, type MoTa, type TenGoi } from "./chu";
import { DieuKien } from "./DieuKien";
import { MenuNoi, MucMenu } from "./Menu";
import { NguonDuyet } from "./NguonDuyet";
import { OSo } from "./OSo";
import { loiDauBang, loiTai, sangMoc, soBuoc } from "./sua";

export interface NguCanh {
  token: string;
  /** Khoá loại chứng từ, để hỏi danh mục. */
  loai: string;
  truong: readonly TruongLoai[];
  giu: RoleHolders;
  phong: readonly PhongChon[];
  ten: TenGoi;
  nhoNguoi: (id: string, name: string) => void;
  nhoMuc: (field: string, id: string, name: string) => void;
  chiXem: boolean;
  ket?: KetTuChoi;
}

export interface BangProps {
  graph: FlowGraph;
  /** Id nút, hoặc `nút:nhánh` khi bấm vào tên nhánh. */
  chon: string;
  issues: readonly FlowIssue[];
  thieu?: readonly ThieuNguoiDuyet[];
  nc: NguCanh;
  moTa: MoTa;
  sua: (g: FlowGraph) => void;
  onDong: () => void;
  onChep: (id: string) => void;
  onXoa: (id: string) => void;
  onChon: (id: string) => void;
}

/** Một dòng khai: nhãn bên trái, ô và câu giải thích bên phải. */
export function TruongBang({ nhan, children }: { nhan: string; children: ReactNode }) {
  return (
    <div className="qtl__truong">
      <span>{nhan}</span>
      <div>{children}</div>
    </div>
  );
}

/** Phần ít dùng: một dòng bấm mới mở, tóm tắt đang đặt gì ở bên phải. */
function Nhom({ ten, tom, mo, onMo, children, dau }: {
  ten: string;
  tom?: string;
  mo: boolean;
  onMo: () => void;
  children: ReactNode;
  /** Khoá nhánh, để cuộn tới khi bấm tên nhánh trên sơ đồ. */
  dau?: string;
}) {
  return (
    <div className="qtl__nhom" data-nhanh={dau}>
      <button type="button" className="qtl__nhom-dau" aria-expanded={mo} onClick={onMo}>
        <ChevronRight size={16} aria-hidden="true" />
        <span>{ten}</span>
        {tom && <span className="qtl__phu">{tom}</span>}
      </button>
      {mo && <div className="qtl__nhom-than">{children}</div>}
    </div>
  );
}

export function HaiLua<T extends string>({ nhan, value, ds, khoa, onDoi }: {
  nhan: string;
  value: T;
  ds: readonly { value: T; label: string }[];
  khoa?: boolean;
  onDoi: (v: T) => void;
}) {
  return (
    <div className="qtl__hai-lua" role="group" aria-label={nhan}>
      {ds.map((o) => (
        <button key={o.value} type="button" disabled={khoa} aria-pressed={value === o.value} onClick={() => onDoi(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Khung lưu ý duy nhất của ngăn. Câu dài (kê nhiều phòng) gấp lại, bấm mới đọc đủ. */
function LuuY({ nhac, khac, phong }: { nhac?: ThieuNguoiDuyet; khac: readonly string[]; phong: readonly PhongChon[] }) {
  const [mo, setMo] = useState(false);
  if (!nhac && !khac.length) return null;
  // Máy chủ kê tối đa ba phòng rồi đếm phần còn lại.
  const con = /^.+ và (\d+) đơn vị nữa chưa có trưởng đơn vị\./u.exec(nhac?.message ?? "");
  const so = con ? Number(con[1]) + 3 : 0;
  const chuaCo = phong.filter((p) => !p.headName).map((p) => p.name);
  return (
    <div className={`qtl__luu-y${nhac?.skip && !khac.length ? " is-bo-qua" : ""}`}>
      <AlertTriangle size={16} aria-hidden="true" />
      <div>
        {nhac && (
          <p>
            {so > 0 && !mo ? (
              <>
                {so} phòng chưa có trưởng đơn vị{nhac.skip ? ", chứng từ của các phòng đó bỏ qua bước này. "
                  : " nên người của các phòng đó không gửi duyệt được. "}
                <button type="button" className="qtl__link" onClick={() => setMo(true)}>Xem {so} phòng</button>
              </>
            ) : so > 0 && chuaCo.length === so ? `${chuaCo.join(", ")} chưa có trưởng đơn vị. Khai ở màn Phòng ban.` : nhac.message}
          </p>
        )}
        {khac.map((c, i) => <p key={i}>{c}</p>)}
      </div>
    </div>
  );
}

/** Mọi nhánh mà một bước chuyển vào được, nói rõ của chỗ rẽ nào. */
function cacNhanh(p: BangProps): { cho: Place; ten: string }[] {
  return p.graph.nodes.flatMap((n) => (n.kind === "condition" || n.kind === "parallel")
    ? n.branches.map((b, i) => ({ cho: { from: n.id, branch: b.key }, ten: `${p.moTa.re(n).title}: ${p.moTa.nhanh(n, i)}` }))
    : []);
}

export function BangCauHinh(p: BangProps) {
  const [id = "", nhanh] = p.chon.split(":");
  const node = p.graph.nodes.find((n) => n.id === id);
  const [menu, setMenu] = useState<{ neo: HTMLElement; con: boolean } | null>(null);
  useEffect(() => setMenu(null), [p.chon]);
  if (!node || (node.kind !== "step" && node.kind !== "condition" && node.kind !== "parallel")) return null;
  const nhac = p.thieu?.find((x) => x.node === node.id);
  // Câu nhắc của máy chủ nói rõ hơn lưu ý "vai chưa có người" nên thay chỗ nó.
  const loi = loiDauBang(loiTai(p.issues, node.id).filter((i) => !(nhac && i.code === "roleEmpty")));
  const loiChan = loi.filter((i) => i.level === "error" && i.code !== "noApprover");
  const so = soBuoc(p.graph).get(node.id) ?? 0;
  const tieuDe = node.kind === "step" ? p.moTa.buoc(node, so).title : tieuDeRe(p, node);
  return (
    <section className="qtl__bang" aria-label={tieuDe}>
      <header className={`qtl__bang-dau${node.kind === "step" ? "" : " is-vach"}`}>
        {node.kind === "step" ? <span className="qtl__stt">{so}</span>
          : <span className="qtl__o-icon">{node.kind === "condition" ? <GitBranch size={15} aria-hidden="true" /> : <Split size={15} aria-hidden="true" />}</span>}
        <h2>{tieuDe}</h2>
        {!p.nc.chiXem && (
          <button type="button" className="qtl__nut-icon" aria-label="Thao tác khác"
            onClick={(e) => setMenu({ neo: e.currentTarget, con: false })}><MoreHorizontal size={18} /></button>
        )}
        <button type="button" className="qtl__nut-icon" aria-label="Đóng" onClick={p.onDong}><X size={18} /></button>
      </header>
      {menu && (
        <MenuNoi neo={menu.neo} nhan="Thao tác khác" khoaVe={String(menu.con)} onDong={() => setMenu(null)}>
          {menu.con ? (
            cacNhanh(p).map((t) => (
              <MucMenu key={placeKey(t.cho)} onClick={() => {
                const chuyen = moveStepInto(p.graph, node.id, t.cho);
                setMenu(null);
                if (!chuyen.id) return;
                p.sua(chuyen.graph);
                p.onChon(chuyen.id);
              }}>{t.ten}</MucMenu>
            ))
          ) : (
            <>
              {node.kind === "step" && (
                <>
                  <MucMenu icon={<Copy size={15} />} onClick={() => { p.onChep(node.id); setMenu(null); }}>Chép bước</MucMenu>
                  <MucMenu icon={<ArrowUp size={15} />} khoa={!canMoveUp(p.graph, node.id)}
                    onClick={() => { p.sua(moveStep(p.graph, node.id, "up")); setMenu(null); }}>Chuyển lên</MucMenu>
                  <MucMenu icon={<ArrowDown size={15} />} khoa={!canMoveDown(p.graph, node.id)}
                    onClick={() => { p.sua(moveStep(p.graph, node.id, "down")); setMenu(null); }}>Chuyển xuống</MucMenu>
                  {cacNhanh(p).length > 0 && (
                    <MucMenu onClick={() => setMenu({ neo: menu.neo, con: true })}>Chuyển vào nhánh…</MucMenu>
                  )}
                </>
              )}
              <MucMenu nguy icon={<Trash2 size={15} />} onClick={() => { setMenu(null); p.onXoa(node.id); }}>Xóa</MucMenu>
            </>
          )}
        </MenuNoi>
      )}
      {loiChan.length > 0 && (
        <ul className="qtl__ds-loi">
          {loiChan.map((i, o) => <li key={o} className="is-loi">{p.moTa.cauLoi(i)}</li>)}
        </ul>
      )}
      <LuuY key={`luu-y:${node.id}`} phong={p.nc.phong} nhac={nhac} khac={loi.filter((i) => i.level !== "error").map(p.moTa.cauLoi)} />
      {node.kind === "step" ? <BangBuoc key={node.id} {...p} node={node} />
        : node.kind === "condition" ? <BangDieuKien {...p} node={node} nhanhChon={nhanh} />
          : <BangSongSong {...p} node={node} />}
    </section>
  );
}

const CACH_DUYET: { value: DecisionMode; label: string }[] = [
  { value: "one", label: "Một người duyệt là đủ" },
  { value: "all", label: "Tất cả cùng duyệt" },
  { value: "sequential", label: "Lần lượt từng người" },
  { value: "quorum", label: "Đủ số người thì qua" },
];
const QUA_HAN: { value: OverdueAction; label: string }[] = [
  { value: "none", label: "Không làm gì" },
  { value: "escalate", label: "Chuyển lên cấp trên" },
  { value: "approve", label: "Tự duyệt" },
  { value: "reject", label: "Tự từ chối" },
];
const KHONG_AI = [
  { value: "skip" as const, label: "Bỏ qua bước" },
  { value: "error" as const, label: "Không cho gửi" },
];

/** Ai đang giữ vai mà bước này gọi tên, và ai đang được ủy quyền. */
function DangGiu({ node, nc }: { node: StepNode; nc: NguCanh }) {
  const ten: string[] = [];
  const thay: string[] = [];
  for (const s of node.who) {
    if (s.kind !== "role" || !s.role) continue;
    const v = nc.giu[s.role];
    if (!v?.people.length) continue;
    const them = v.total - v.people.length;
    ten.push(v.people.map((n) => n.name).join(", ") + (them > 0 ? ` và ${them} người khác` : ""));
    for (const n of v.people) if (n.delegate) thay.push(`${n.name} đang ủy quyền cho ${n.delegate.name} đến ${ngayNgan(n.delegate.until)}.`);
  }
  if (!ten.length && !thay.length) return null;
  return <p className="qtl__phu">{ten.length > 0 && `Đang giữ vai này: ${ten.join("; ")}. `}{thay.join(" ")}</p>;
}

const tomHan = (n: StepNode): string => (n.dueAfterHours ? `Hạn ${n.dueAfterHours.toLocaleString("vi-VN")} giờ`
  : n.remindAfterHours ? `Nhắc sau ${n.remindAfterHours.toLocaleString("vi-VN")} giờ` : "Không đặt hạn");

function BangBuoc(p: BangProps & { node: StepNode }) {
  const { node, nc, graph } = p;
  const tuSinh = p.moTa.buoc({ ...node, title: "" }, soBuoc(graph).get(node.id) ?? 0).title;
  const [dangGoTen, setDangGoTen] = useState(false);
  // Tên lấy theo người duyệt thì đổi người duyệt là tên đổi theo; tên người dùng tự đặt thì giữ.
  const va = (patch: Partial<StepNode>) =>
    p.sua(patchStep(graph, node.id, patch.who && node.title.trim() === tuSinh ? { ...patch, title: "" } : patch));
  const [mo, setMo] = useState({ han: false, khac: false });
  const loiHan = p.issues.some((i) => i.node === node.id && i.code === "deadline");
  const nguon: readonly ApproverSource[] = node.who.length ? node.who : [{ kind: "role", role: "" }];
  const suaNguon = (i: number, moi: ApproverSource | null) =>
    va({ who: nguon.flatMap((x, o) => (o !== i ? [x] : moi ? [moi] : [])) });
  return (
    <div className="qtl__bang-than">
      <div className="qtl__nhom">
        {nguon.map((s, i) => (
          <NguonDuyet key={i} nguon={s} nc={nc} nhan={i ? `Người duyệt ${i + 1}` : "Người duyệt"} onDoi={(moi) => suaNguon(i, moi)}
            onBo={!nc.chiXem && nguon.length > 1 ? () => suaNguon(i, null) : undefined} />
        ))}
        <TruongBang nhan="">
          <DangGiu node={node} nc={nc} />
          {!nc.chiXem && node.who.length > 0 && node.who.length < GRAPH_LIMITS.sources && (
            <button type="button" className="qtl__nut-chu" onClick={() => va({ who: [...node.who, { kind: "role", role: "" }] })}>
              <Plus size={15} />Thêm người duyệt
            </button>
          )}
        </TruongBang>
        <TruongBang nhan="Cách duyệt">
          <Select portal disabled={nc.chiXem} ariaLabel="Cách duyệt" value={node.decide} options={CACH_DUYET}
            onChange={(decide) => va({ decide, quorum: decide === "quorum" ? node.quorum ?? 2 : undefined })} />
          {node.decide === "quorum" && (
            <span className="qtl__o-don-vi">
              <OSo nhan="Số người cần duyệt" khoa={nc.chiXem} value={node.quorum ?? null} onChange={(v) => va({ quorum: v ?? undefined })} />người
            </span>
          )}
          {node.decide !== "one" && <span className="qtl__phu">{giaiThichCachDuyet(node.decide, node.quorum)}</span>}
        </TruongBang>
        <TuChoi {...p} />
      </div>
      <Nhom ten="Nhắc và hạn duyệt" tom={tomHan(node)} mo={mo.han || loiHan} onMo={() => setMo((c) => ({ ...c, han: !c.han }))}>
        <TruongBang nhan="Nhắc sau">
          <span className="qtl__o-don-vi">
            <OSo nhan="Nhắc sau" khoa={nc.chiXem} value={node.remindAfterHours} onChange={(v) => va({ remindAfterHours: v })} />giờ
          </span>
        </TruongBang>
        <TruongBang nhan="Hạn duyệt">
          <span className="qtl__o-don-vi">
            <OSo nhan="Hạn duyệt" khoa={nc.chiXem} value={node.dueAfterHours} onChange={(v) => va({ dueAfterHours: v })} />giờ
          </span>
        </TruongBang>
        <TruongBang nhan="Quá hạn thì">
          <Select portal disabled={nc.chiXem} ariaLabel="Quá hạn thì" value={node.onOverdue} options={QUA_HAN}
            onChange={(onOverdue) => va({ onOverdue })} />
          {nc.loai === "cap_nhat_ho_so" && node.onOverdue === "approve" && (
            <p className="qtd-canh" role="alert">Đề nghị đổi số tài khoản cũng sẽ tự được duyệt.</p>
          )}
        </TruongBang>
      </Nhom>
      <Nhom ten="Tùy chọn khác" tom={node.resubmit === "resume" ? "Gửi lại thì duyệt tiếp" : "Gửi lại thì duyệt từ đầu"}
        mo={mo.khac} onMo={() => setMo((c) => ({ ...c, khac: !c.khac }))}>
        <TruongBang nhan="Gửi lại thì">
          <HaiLua nhan="Gửi lại thì" khoa={nc.chiXem} value={node.resubmit}
            ds={[{ value: "restart", label: "Duyệt lại từ đầu" }, { value: "resume", label: "Duyệt tiếp" }]}
            onDoi={(resubmit) => p.sua(setReject(graph, node.id, {
              returnTo: node.returnTo, resubmit, ...(node.returnStep ? { returnStep: node.returnStep } : {}),
            }))} />
          {!nc.chiXem && stepCount(graph) > 1 && (
            <button type="button" className="qtl__nut-chu" onClick={() => p.sua(setRejectEverywhere(graph, {
              returnTo: node.returnTo === "step" ? "previous" : node.returnTo, resubmit: node.resubmit,
            }))}>Áp cách từ chối này cho mọi bước</button>
          )}
        </TruongBang>
        <TruongBang nhan="Không có người duyệt">
          <HaiLua nhan="Không có người duyệt" khoa={nc.chiXem} value={node.whenEmpty} ds={KHONG_AI}
            onDoi={(whenEmpty) => va({ whenEmpty })} />
        </TruongBang>
        <TruongBang nhan="Tên bước">
          <input className="input" disabled={nc.chiXem} maxLength={200} value={dangGoTen ? node.title : tenRieng(node.title)} placeholder={tuSinh}
            aria-label="Tên bước" onChange={(e) => { setDangGoTen(true); va({ title: e.target.value }); }} />
        </TruongBang>
        <TruongBang nhan="Người duyệt được">
          {nguon.map((s, i) => (
            <CongTac key={i} khoa={nc.chiXem} bat={Boolean(s.allowSelf)}
              nhan={`Duyệt chứng từ của chính mình${nguon.length > 1 ? ` (người duyệt ${i + 1})` : ""}`}
              onDoi={(v) => {
                const { allowSelf: _bo, ...con } = s;
                suaNguon(i, (v ? { ...con, allowSelf: true } : con) as ApproverSource);
              }} />
          ))}
          <CongTac khoa={nc.chiXem} nhan="Thêm người duyệt" bat={node.allowAdd} onDoi={(allowAdd) => va({ allowAdd })} />
          <CongTac khoa={nc.chiXem} nhan="Chuyển cho người khác duyệt" bat={node.allowTransfer} onDoi={(allowTransfer) => va({ allowTransfer })} />
        </TruongBang>
        <TruongBang nhan="Ý kiến">
          <CongTac khoa={nc.chiXem} nhan="Bắt ghi ý kiến khi duyệt" bat={Boolean(node.requireComment)}
            onDoi={(v) => va({ requireComment: v || undefined })} />
        </TruongBang>
      </Nhom>
    </div>
  );
}

function TuChoi({ graph, node, nc, moTa, sua }: BangProps & { node: StepNode }) {
  const tren = returnSteps(graph, node.id);
  const dat = (returnTo: ReturnTarget, returnStep?: string) =>
    sua(setReject(graph, node.id, { returnTo, resubmit: node.resubmit, ...(returnStep ? { returnStep } : {}) }));
  return (
    <TruongBang nhan="Từ chối thì">
      <Select portal disabled={nc.chiXem} ariaLabel="Từ chối thì" value={node.returnTo}
        options={(Object.keys(dichTuChoi()) as ReturnTarget[]).filter((k) => k !== "step" || tren.length > 0)
          .map((k) => ({ value: k, label: dichTuChoi(nc.ket)[k] }))}
        onChange={(k) => dat(k, k === "step" ? node.returnStep ?? tren.at(-1) : undefined)} />
      {node.returnTo === "step" && (
        <Select portal disabled={nc.chiXem} ariaLabel="Bước nào" value={node.returnStep ?? ""}
          options={tren.map((id) => ({ value: id, label: moTa.tenBuoc(id) }))} onChange={(id) => dat("step", id)} />
      )}
    </TruongBang>
  );
}

const HET_NHANH = [
  { value: "continue" as const, label: "Đi tiếp luồng" },
  { value: "approve" as const, label: "Duyệt xong luôn" },
  { value: "refuse" as const, label: "Không cho gửi duyệt" },
];

function HetNhanh({ graph, node, khoa, nc, sua }: BangProps & { node: ConditionNode; khoa: string }) {
  const b = node.branches.find((x) => x.key === khoa)!;
  return (
    <>
    <TruongBang nhan="Dùng nhánh này">
      <CongTac khoa={nc.chiXem} nhan={b.active ? "Bật" : "Tắt"} bat={b.active} onDoi={(active) => sua(patchBranch(graph, node.id, b.key, { active }))} />
    </TruongBang>
    <TruongBang nhan="Đi hết nhánh thì">
      <Select portal disabled={nc.chiXem} ariaLabel="Đi hết nhánh thì" value={b.end ?? "continue"} options={HET_NHANH}
        onChange={(end) => sua(patchBranch(graph, node.id, b.key, { end }))} />
      {b.end === "refuse" && (
        <input className="input" aria-label="Lời báo cho người lập" placeholder="Lời báo cho người lập" disabled={nc.chiXem}
          maxLength={300} value={b.refuseMessage ?? ""}
          onChange={(e) => sua(patchBranch(graph, node.id, b.key, { refuseMessage: e.target.value }))} />
      )}
    </TruongBang>
    </>
  );
}

const tomNhanh = (b: ConditionNode["branches"][number]): string | undefined =>
  !b.active ? "Đang tắt" : b.end && b.end !== "continue" ? HET_NHANH.find((x) => x.value === b.end)?.label : undefined;

const TU_VIET = "#tu-viet";

/** Tiêu đề ngăn của một chỗ chia: chia theo tiền thì nói là mức tiền. */
function tieuDeRe(p: BangProps, node: ConditionNode | ParallelNode): string {
  const moc = node.kind === "condition" && node.rule.kind === "ranges" ? node.rule : null;
  return moc && p.nc.truong.find((t) => t.name === moc.field)?.money ? "Chia theo mức tiền" : p.moTa.re(node).title;
}

/** Ai duyệt ở nhánh cuối, nhánh không có ô mức để nhập. */
function buocTrongNhanh(p: BangProps, node: ConditionNode): string {
  const ra: string[] = [];
  const byId = indexNodes(p.graph);
  let id = node.branches.at(-1)!.next;
  for (let i = 0; i < 200 && id !== node.join; i += 1) {
    const n = byId.get(id);
    if (n?.kind === "step") { ra.push(p.moTa.tenBuoc(id)); id = n.next; continue; }
    if (n?.kind !== "condition" && n?.kind !== "parallel") break;
    ra.push(p.moTa.re(n).title);
    const gop = byId.get(n.join);
    id = gop?.kind === "join" ? gop.next : node.join;
  }
  return ra.join(" → ") || "Không thêm ai duyệt";
}

function BangDieuKien(p: BangProps & { node: ConditionNode; nhanhChon?: string }) {
  const { node, nc, graph, sua } = p;
  const moc = node.rule.kind === "ranges" ? node.rule : null;
  const soDuoc = nc.truong.filter((t) => laSo(t) || laNgay(t));
  const truongMoc = nc.truong.find((t) => t.name === moc?.field);
  const ngay = laNgay(truongMoc);
  const tien = Boolean(truongMoc?.money);
  const chuaDat = !moc && node.branches.every((b) => !b.when?.length);
  const doiDuoc = moc ? undefined : rulesAsRanges(node)?.field;
  const khung = useRef<HTMLDivElement>(null);
  const cuoiCung = node.branches.length - 1;
  // Tự viết điều kiện thì điều kiện là phần chính, mở sẵn; chia theo mức thì mức đã nằm ở trên.
  const [mo, setMo] = useState<Record<string, boolean>>({});
  const dangMo = (khoa: string, i: number) => mo[khoa] ?? i < cuoiCung;
  // Bấm tên nhánh trên sơ đồ thì phần của nhánh đó mở ra và cuộn vào tầm nhìn.
  useEffect(() => {
    if (!p.nhanhChon) return;
    setMo((c) => ({ ...c, [moc ? "#khac" : p.nhanhChon!]: true }));
    khung.current?.querySelector(`[data-nhanh="${p.nhanhChon}"]`)?.scrollIntoView({ block: "nearest" });
  }, [p.nhanhChon]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ chạy khi chọn nhánh khác
  /** Đổi trường chia mức: khác loại (số, ngày) thì mức cũ vô nghĩa, để trống cho nhập lại. */
  const doiTruong = (f: string) => {
    if (f === TU_VIET) { if (moc) sua(rangesToRules(graph, node.id)); return; }
    if (!moc) { sua(chuaDat ? sangMoc(graph, node.id, f) : rulesToRanges(graph, node.id)); return; }
    const moi = nc.truong.find((t) => t.name === f);
    const cungLoai = laNgay(moi) === ngay && Boolean(truongMoc);
    sua(setRangeField(graph, node.id, f, cungLoai ? undefined : moc.bounds.map(() => "")));
  };
  const mocMoi = () => {
    const cuoi = moc?.bounds.at(-1);
    if (ngay) return homNay(1, cuoi ? new Date(`${cuoi}T00:00:00`) : new Date());
    return Number(cuoi || 0) * 2 || 1;
  };
  const truongChon = moc || chuaDat ? soDuoc : soDuoc.filter((t) => t.name === doiDuoc);
  const conThem = moc ? moc.bounds.length < GRAPH_LIMITS.bounds : node.branches.length < GRAPH_LIMITS.conditionBranches;
  const loiNhanh = (khoa: string) => loiTai(p.issues, node.id, khoa).filter((x) => x.params?.empty)
    .map((x, o) => <p key={o} className="qtl__loi-o" role="alert">{p.moTa.cauLoi(x)}</p>);
  const nutThem = !nc.chiXem && conThem && (
    <button type="button" className="qtl__nut-chu" onClick={() => sua(moc ? addBound(graph, node.id, mocMoi()) : addBranch(graph, node.id))}>
      <Plus size={15} />{!moc ? "Thêm nhánh" : tien ? "Thêm mức tiền" : "Thêm mức"}
    </button>
  );
  return (
    <div className="qtl__bang-than" ref={khung}>
      <div className="qtl__nhom">
        <TruongBang nhan="Chia theo">
          <Select portal disabled={nc.chiXem} ariaLabel="Chia theo" placeholder="Chọn trường" value={moc ? moc.field : TU_VIET}
            options={[...truongChon.map((t) => ({ value: t.name, label: t.title })), { value: TU_VIET, label: "Tự viết điều kiện" }]}
            onChange={doiTruong} />
          {!moc && !chuaDat && !doiDuoc && soDuoc.length > 0 && !nc.chiXem && (
            <span className="qtl__phu">Chỉ chia theo mức được khi mọi nhánh xét cùng một trường số hoặc ngày, theo từng khoảng nối nhau.</span>
          )}
        </TruongBang>
        {moc?.bounds.map((gt, i) => (
          <TruongBang key={i} nhan={ngay ? (i ? "Đến trước" : "Trước") : i ? "Đến dưới" : "Dưới"}>
            <div className="qtl__dk-hang">
              {ngay ? (
                <ChonNgay required disabled={nc.chiXem} aria-label="Mức" value={String(gt)}
                  onChange={(v) => sua(setBound(graph, node.id, i, v))} />
              ) : (
                <span className="qtl__o-muc">
                  <OSo nhan="Mức" khoa={nc.chiXem} value={typeof gt === "number" ? gt : null} onChange={(v) => sua(setBound(graph, node.id, i, v ?? ""))} />
                </span>
              )}
              {tien && <span className="qtl__don-vi">đồng</span>}
              {!nc.chiXem && moc.bounds.length > 1 && (
                <button type="button" className="qtl__nut-icon" aria-label="Bỏ mức này"
                  onClick={() => sua(removeBound(graph, node.id, i))}><Trash2 size={15} /></button>
              )}
            </div>
            {loiNhanh(node.branches[i]!.key)}
          </TruongBang>
        ))}
        {moc && <TruongBang nhan={ngay ? "Từ ngày trên trở đi" : "Từ mức trên trở lên"}><span className="qtl__phu qtl__o-chu">{buocTrongNhanh(p, node)}</span></TruongBang>}
        {moc && nutThem}
      </div>
      {!moc && node.branches.map((b, i) => {
        const cuoi = i === cuoiCung;
        return (
          <Nhom key={b.key} dau={b.key} ten={tenNhanh(node, i, nc.truong, nc.ten)} tom={tomNhanh(b)}
            mo={dangMo(b.key, i)} onMo={() => setMo((c) => ({ ...c, [b.key]: !dangMo(b.key, i) }))}>
            <TruongBang nhan="Tên nhánh">
              <input className="input" aria-label="Tên nhánh" disabled={nc.chiXem} maxLength={80} value={b.label ?? ""}
                placeholder={cuoi ? "Còn lại" : tenNhanh(node, i, nc.truong, nc.ten)}
                onChange={(e) => sua(patchBranch(graph, node.id, b.key, { label: e.target.value }))} />
            </TruongBang>
            <TruongBang nhan="Khi">
              {cuoi ? <span className="qtl__phu">Nhận mọi chứng từ không vào nhánh nào ở trên.</span> : (
                <DieuKien ds={b.when ?? []} nc={nc} onDoi={(when) => sua(setBranchConditions(graph, node.id, b.key, when))} />
              )}
              {loiNhanh(b.key)}
            </TruongBang>
            <HetNhanh {...p} khoa={b.key} />
            {!cuoi && !nc.chiXem && (
              <div className="qtl__hop-nut">
                <button type="button" className="qtl__nut-chu" disabled={i === 0}
                  onClick={() => sua(moveBranch(graph, node.id, b.key, "up"))}>Sang trái</button>
                <button type="button" className="qtl__nut-chu" disabled={i >= cuoiCung - 1}
                  onClick={() => sua(moveBranch(graph, node.id, b.key, "down"))}>Sang phải</button>
                {node.branches.length > 2 && (
                  <button type="button" className="qtl__nut-chu is-nguy"
                    onClick={() => sua(removeBranch(graph, node.id, b.key))}>Xóa nhánh</button>
                )}
              </div>
            )}
          </Nhom>
        );
      })}
      {!moc && nutThem && <div className="qtl__nhom">{nutThem}</div>}
      {moc && (
        <Nhom ten="Tùy chọn khác" tom={node.branches.map(tomNhanh).find(Boolean)}
          mo={Boolean(mo["#khac"])} onMo={() => setMo((c) => ({ ...c, "#khac": !c["#khac"] }))}>
          {node.branches.map((b, i) => (
            <div key={b.key} className="qtl__nhanh-khai" data-nhanh={b.key}>
              <h3>{tenNhanh(node, i, nc.truong, nc.ten)}</h3>
              <HetNhanh {...p} khoa={b.key} />
            </div>
          ))}
          <TruongBang nhan="Để trống thì vào">
            <Select portal disabled={nc.chiXem} ariaLabel="Để trống thì vào" value={moc.empty}
              options={node.branches.map((b, i) => ({ value: b.key, label: tenNhanh(node, i, nc.truong, nc.ten) }))}
              onChange={(k) => sua(setEmptyBranch(graph, node.id, k))} />
            <span className="qtl__phu">Áp dụng khi chứng từ chưa có giá trị ở ô {truongMoc ? truongMoc.title : "này"}.</span>
          </TruongBang>
        </Nhom>
      )}
    </div>
  );
}

function BangSongSong({ node, nc, graph, sua }: BangProps & { node: ParallelNode }) {
  return (
    <div className="qtl__bang-than">
      <div className="qtl__nhom">
        <p className="qtl__phu">Các bên duyệt cùng lúc, đủ cả mới đi tiếp. Một bên từ chối thì cả lượt bị từ chối.</p>
        {node.branches.map((b, i) => (
          <TruongBang key={b.key} nhan={`Bên ${i + 1}`}>
            <div className="qtl__dk-hang">
              <input className="input" aria-label="Tên nhánh" disabled={nc.chiXem} maxLength={80} value={b.label ?? ""}
                placeholder={`Bên ${i + 1}`} onChange={(e) => sua(patchBranch(graph, node.id, b.key, { label: e.target.value }))} />
              {!nc.chiXem && node.branches.length > 2 && (
                <button type="button" className="qtl__nut-icon" aria-label="Xóa nhánh"
                  onClick={() => sua(removeBranch(graph, node.id, b.key))}><Trash2 size={15} /></button>
              )}
            </div>
          </TruongBang>
        ))}
        {!nc.chiXem && node.branches.length < GRAPH_LIMITS.parallelBranches && (
          <button type="button" className="qtl__nut-chu" onClick={() => sua(addBranch(graph, node.id))}>
            <Plus size={15} />Thêm bên duyệt
          </button>
        )}
      </div>
      <div className="qtl__nhom">
        <TruongBang nhan="Không bên nào có người">
          <HaiLua nhan="Không bên nào có người" khoa={nc.chiXem} value={node.whenAllEmpty} ds={KHONG_AI}
            onDoi={(whenAllEmpty) => sua(patchFork(graph, node.id, { whenAllEmpty }))} />
        </TruongBang>
      </div>
    </div>
  );
}
