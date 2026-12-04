// Tab Máy chấm công (người duyệt): duyệt / từ chối / thu hồi máy chấm công của nhân viên và công tắc
// toàn công ty "Chỉ chấm trên máy đã duyệt". Dựng theo khuôn tab Yêu cầu chỉnh công (AdjustRequestsTab).
import { useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { api, type DeviceRow } from "../../../../api/client";
import { ConfirmDialog } from "../../../../components/ConfirmDialog";
import { EmptyRow } from "../../../../components/EmptyState";
import { PhanTrangDayDu } from "../../../../components/PhanTrangDayDu";
import { StatusTabs } from "../../../../components/StatusTabs";
import { useKhiTickDoi } from "../../../../hooks/useKhiTickDoi";
import { phatToast } from "../../../../lib/toastNoi";
import { fmtDateTimePhut } from "../../../../utils/format";
import { getInitials } from "../shared/helpers";
import { NHAN_MAY } from "../shared/mayCham";

const TAB_MAY: { key: string; label: string; demKey: string }[] = [
  { key: "cho_duyet", label: "Chờ duyệt", demKey: "cho_duyet" },
  { key: "dang_dung", label: "Đang dùng", demKey: "dang_dung" },
  { key: "all", label: "Tất cả", demKey: "all" },
];

export function MayChamCongTab({
  token,
  canToggle,
  eventTick = 0,
  onDoi,
}: {
  token: string;
  /** Ô Điểm chấm công (`manage_locations`) phạm vi cả công ty — có thì có công tắc, không thì chỉ thấy chữ. */
  canToggle: boolean;
  /** Tăng theo sự kiện SSE nhóm nhân sự (`device_pending_changed`…) → tải lại, khỏi F5. */
  eventTick?: number;
  /** Báo trang cha tải lại số chờ duyệt trên nút tab. */
  onDoi?: () => void;
}) {
  const [tt, setTt] = useState("cho_duyet");
  const [items, setItems] = useState<DeviceRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [dem, setDem] = useState<Record<string, number> | null>(null);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [qGui, setQGui] = useState("");
  const [chon, setChon] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [batBuoc, setBatBuoc] = useState<boolean | null>(null);
  const [hoiBat, setHoiBat] = useState(false);
  const [tuChoi, setTuChoi] = useState<DeviceRow | null>(null);
  const [thuHoi, setThuHoi] = useState<DeviceRow | null>(null);
  const [lyDo, setLyDo] = useState("");

  // Ô tìm: chờ 300ms im tay rồi mới gọi máy chủ (như Nhật ký chấm công).
  useEffect(() => {
    const t = setTimeout(() => {
      setQGui(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const luotTai = useRef(0);
  const load = useCallback(() => {
    const luot = ++luotTai.current;
    setDangTai(true);
    api.attendance
      .listDevices(token, { trang_thai: tt, q: qGui || undefined, page, size })
      .then((r) => {
        if (luot !== luotTai.current) return;
        setItems(r.items);
        setTotal(r.total);
        setDem(r.dem_theo_tab ?? null);
        setLoi(null);
        // Giữ lại những dòng còn nằm trong trang để chọn nhiều không rụng oan sau khi tải lại.
        setChon((c) => new Set([...c].filter((id) => r.items.some((x) => x.id === id && x.trang_thai === "cho_duyet"))));
      })
      .catch((e: unknown) => {
        if (luot !== luotTai.current) return;
        setLoi(e instanceof Error ? e.message : "Không đọc được danh sách máy chấm công.");
      })
      .finally(() => {
        if (luot === luotTai.current) setDangTai(false);
      });
  }, [token, tt, qGui, page, size]);
  useEffect(() => {
    load();
  }, [load]);
  useKhiTickDoi(eventTick, load);

  const taiCongTac = useCallback(() => {
    api.attendance
      .deviceSettings(token)
      .then((r) => setBatBuoc(r.bat_buoc))
      .catch(() => setBatBuoc(null));
  }, [token]);
  useEffect(() => {
    taiCongTac();
  }, [taiCongTac]);

  function doiTab(k: string) {
    setTt(k);
    setPage(1);
    setChon(new Set());
  }

  async function chay(viec: () => Promise<unknown>, thanhCong?: string): Promise<boolean> {
    setBusy(true);
    setErr(null);
    try {
      await viec();
      if (thanhCong) phatToast(thanhCong, "ok");
      load();
      onDoi?.();
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Không thực hiện được, thử lại sau.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function duyet(r: DeviceRow) {
    await chay(() => api.attendance.approveDevice(token, r.id), "Đã duyệt máy chấm công");
  }

  async function duyetNhieu() {
    const ids = [...chon];
    if (ids.length === 0) return;
    setBusy(true);
    setErr(null);
    let hong = 0;
    for (const id of ids) {
      try {
        await api.attendance.approveDevice(token, id);
      } catch {
        hong += 1;
      }
    }
    setBusy(false);
    setChon(new Set());
    if (hong === 0) phatToast(`Đã duyệt ${ids.length} máy chấm công`, "ok");
    else setErr(`Duyệt được ${ids.length - hong}/${ids.length} máy. Máy còn lại chưa duyệt được, mở lại danh sách để xem.`);
    load();
    onDoi?.();
  }

  async function xacNhanTuChoi() {
    if (!tuChoi || !lyDo.trim()) return;
    const ok = await chay(() => api.attendance.rejectDevice(token, tuChoi.id, lyDo.trim()), "Đã từ chối máy chấm công");
    if (ok) dongHop();
  }
  async function xacNhanThuHoi() {
    if (!thuHoi) return;
    const ok = await chay(() => api.attendance.revokeDevice(token, thuHoi.id, lyDo.trim()), "Đã thu hồi máy chấm công");
    if (ok) dongHop();
  }
  function dongHop() {
    setTuChoi(null);
    setThuHoi(null);
    setLyDo("");
  }

  async function datCongTac(bat: boolean) {
    setHoiBat(false);
    const ok = await chay(
      () => api.attendance.setDeviceSettings(token, bat).then((r) => setBatBuoc(r.bat_buoc)),
      bat ? "Đã bật chỉ chấm trên máy đã duyệt" : "Đã tắt chỉ chấm trên máy đã duyệt",
    );
    if (!ok) taiCongTac();
  }

  const choDuyetDem = dem?.cho_duyet ?? 0;
  const tabs = TAB_MAY.map((t) => ({
    key: t.key,
    label: t.label,
    count: dem ? dem[t.demKey] ?? 0 : undefined,
    tone: t.key === "cho_duyet" ? ("alert" as const) : ("default" as const),
  }));
  const choDuyetTrang = (items ?? []).filter((r) => r.trang_thai === "cho_duyet");
  const duocChonHet = choDuyetTrang.length > 0 && choDuyetTrang.every((r) => chon.has(r.id));
  const soCot = 9;

  return (
    <div>
      {batBuoc !== null && (
        <div className="cc-may-bar">
          <span className="cc-may-bar__chu">
            Chỉ chấm trên máy đã duyệt: <span className="cc-may-bar__tt">{batBuoc ? "Đang bật" : "Đang tắt"}</span>
          </span>
          {canToggle && (
            <label className="shift-switch cc-may-bar__cong-tac" title="Bật hoặc tắt">
              <input
                type="checkbox"
                role="switch"
                aria-label="Chỉ chấm trên máy đã duyệt"
                checked={batBuoc}
                disabled={busy}
                onChange={(e) => (e.target.checked ? setHoiBat(true) : void datCongTac(false))}
              />
              <span className="shift-switch__slider" />
            </label>
          )}
        </div>
      )}

      <div className="cc-toolbar tl-thanh" style={{ marginBottom: 10, gap: 8 }}>
        <label className="cc-sp-search">
          <Search size={14} />
          <input placeholder="Tìm theo tên / mã nhân viên…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {chon.size > 0 && (
          <button type="button" className="btn btn--primary cc-may-duyet-nhieu" onClick={duyetNhieu} disabled={busy}>
            Duyệt {chon.size} máy
          </button>
        )}
      </div>
      <div style={{ marginBottom: 12 }}>
        <StatusTabs tabs={tabs} active={tt} onChange={doiTab} />
      </div>

      {err && (
        <div className="banner banner--error cc-ts-msg-banner" style={{ marginBottom: "16px" }}>
          {err}
        </div>
      )}

      <div className="cc-timesheet-scroll-container">
        <table className="cc-timesheet-table cc-may-table">
          <thead>
            <tr>
              <th className="cc-may-sticky cc-may-th-ten">
                {tt === "cho_duyet" && choDuyetTrang.length > 0 && (
                  <input
                    type="checkbox"
                    className="cc-may-chon"
                    aria-label="Chọn tất cả máy chờ duyệt trong trang"
                    checked={duocChonHet}
                    onChange={(e) => setChon(e.target.checked ? new Set(choDuyetTrang.map((r) => r.id)) : new Set())}
                  />
                )}
                Nhân viên
              </th>
              <th>Phòng ban</th>
              <th>Máy</th>
              <th style={{ textAlign: "center" }}>Trạng thái</th>
              <th>Gửi lúc</th>
              <th>Đang dùng trước đó</th>
              <th>Lần chấm cuối</th>
              <th>Ghi chú</th>
              <th style={{ textAlign: "center" }}>Xử lý</th>
            </tr>
          </thead>
          <tbody>
            {!items && !loi && <EmptyRow trangThai="dang-tai" colSpan={soCot} />}
            {loi && (
              <EmptyRow trangThai="loi" colSpan={soCot} loi={loi} onThuLai={load} tieuDeLoi="Không đọc được danh sách máy chấm công" />
            )}
            {!loi &&
              (items ?? []).map((r) => {
                const [cls, nhan] = NHAN_MAY[r.trang_thai] ?? ["cc-badge-status--cancelled", r.trang_thai];
                const ten = r.ten_nhan_vien ?? `NV#${r.employee_id}`;
                return (
                  <tr key={r.id}>
                    <td className="cc-may-sticky">
                      <div className="cc-name-cell-wrapper">
                        {tt === "cho_duyet" && r.trang_thai === "cho_duyet" && (
                          <input
                            type="checkbox"
                            className="cc-may-chon"
                            aria-label={`Chọn máy của ${ten}`}
                            checked={chon.has(r.id)}
                            onChange={(e) =>
                              setChon((c) => {
                                const n = new Set(c);
                                if (e.target.checked) n.add(r.id);
                                else n.delete(r.id);
                                return n;
                              })
                            }
                          />
                        )}
                        <span className="cc-name-avatar">{getInitials(ten)}</span>
                        <div className="cc-may-nguoi">
                          <span className="cc-may-nguoi__ten" title={ten}>{ten}</span>
                          {r.ma_nhan_vien && <span className="cc-may-nguoi__ma">{r.ma_nhan_vien}</span>}
                        </div>
                      </div>
                    </td>
                    <td>{r.phong_ban ?? "—"}</td>
                    <td>{r.ten_may}</td>
                    <td style={{ textAlign: "center" }}>
                      <span className={`cc-badge-status ${cls}`}>{nhan}</span>
                    </td>
                    <td title={fmtDateTimePhut(r.requested_at)}>{fmtDateTimePhut(r.requested_at)}</td>
                    <td>{r.trang_thai === "cho_duyet" && r.may_dang_dung_cu ? r.may_dang_dung_cu : "—"}</td>
                    <td>{r.last_used_at ? fmtDateTimePhut(r.last_used_at) : "—"}</td>
                    <td>
                      {r.decision_note ? (
                        <div className="cc-reason-wrapper">
                          <span className="cc-decision-note-sub" title={r.decision_note}>{r.decision_note}</span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {r.trang_thai === "cho_duyet" ? (
                        <div className="cc-adjust-actions-group">
                          <button className="btn btn--primary cc-btn-approve" onClick={() => duyet(r)} disabled={busy}>
                            Duyệt
                          </button>
                          <button
                            className="btn btn--ghost cc-btn-reject"
                            onClick={() => {
                              setLyDo("");
                              setTuChoi(r);
                            }}
                            disabled={busy}
                          >
                            Từ chối
                          </button>
                        </div>
                      ) : r.trang_thai === "dang_dung" ? (
                        <div className="cc-adjust-actions-group">
                          <button
                            className="btn btn--ghost cc-btn-reject"
                            onClick={() => {
                              setLyDo("");
                              setThuHoi(r);
                            }}
                            disabled={busy}
                          >
                            Thu hồi
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            {!loi && items && items.length === 0 && (
              <EmptyRow
                trangThai="rong"
                colSpan={soCot}
                icon="box"
                title={
                  qGui
                    ? "Không có máy nào khớp ô tìm."
                    : tt === "cho_duyet"
                      ? "Không có máy nào chờ duyệt."
                      : tt === "dang_dung"
                        ? "Chưa có máy nào đang dùng."
                        : "Chưa có máy chấm công nào."
                }
              />
            )}
          </tbody>
        </table>
        {!loi && total > 0 && items && (
          <PhanTrangDayDu
            trang={page}
            size={size}
            tong={total}
            soDong={items.length}
            loading={dangTai}
            donVi="máy"
            onTrang={setPage}
            onSize={(n) => {
              setSize(n);
              setPage(1);
            }}
            ariaLabel="Phân trang máy chấm công"
          />
        )}
      </div>

      <ConfirmDialog
        open={hoiBat}
        title="Bật chỉ chấm trên máy đã duyệt?"
        message={`Từ lúc bật, người chưa có máy được duyệt sẽ không chấm được. Còn ${choDuyetDem} máy đang chờ duyệt.`}
        confirmLabel="Bật"
        cancelLabel="Thôi"
        busy={busy}
        onConfirm={() => void datCongTac(true)}
        onCancel={() => setHoiBat(false)}
      />
      <ConfirmDialog
        open={tuChoi != null}
        title="Từ chối máy chấm công"
        message={tuChoi ? `Máy ${tuChoi.ten_may} của ${tuChoi.ten_nhan_vien ?? `NV#${tuChoi.employee_id}`} sẽ không được duyệt. Lý do này hiện cho nhân viên.` : undefined}
        confirmLabel="Từ chối"
        cancelLabel="Thôi"
        danger
        busy={busy}
        confirmDisabled={!lyDo.trim()}
        closeOnBackdrop={false}
        onConfirm={() => void xacNhanTuChoi()}
        onCancel={dongHop}
      >
        <textarea
          className="input"
          rows={3}
          maxLength={500}
          value={lyDo}
          onChange={(e) => setLyDo(e.target.value)}
          placeholder="Lý do từ chối (bắt buộc)"
          aria-label="Lý do từ chối"
          autoFocus
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={thuHoi != null}
        title="Thu hồi máy chấm công"
        message={thuHoi ? `${thuHoi.ten_nhan_vien ?? `NV#${thuHoi.employee_id}`} sẽ không chấm công được trên máy ${thuHoi.ten_may} nữa. Muốn chấm lại, họ phải đăng ký máy và chờ duyệt.` : undefined}
        confirmLabel="Thu hồi"
        cancelLabel="Thôi"
        danger
        busy={busy}
        closeOnBackdrop={false}
        onConfirm={() => void xacNhanThuHoi()}
        onCancel={dongHop}
      >
        <textarea
          className="input"
          rows={2}
          maxLength={500}
          value={lyDo}
          onChange={(e) => setLyDo(e.target.value)}
          placeholder="Lý do thu hồi (không bắt buộc)"
          aria-label="Lý do thu hồi"
        />
      </ConfirmDialog>
    </div>
  );
}
