// Tab Nhật ký chấm công + bảng log (tách từ pages/ChamCongPage.tsx).
import { useEffect, useRef, useState } from "react";
import { anhNho, api, type AttendanceLog, type TodayKpi } from "../../../../api/client";
import { useCan, useTat } from "../../../../auth/permissions";
import {
  MapPin,
  LogIn,
  LogOut,
  Search,
} from "lucide-react";
import { PhanTrangDayDu } from "../../../../components/PhanTrangDayDu";
import { ThanhLoc } from "../../../thanh-loc/ThanhLoc";
import { thamSoKy } from "../../../thanh-loc/ky-danh-sach";
import { useLocTab } from "../../dieu-kien-don";
import { homNayVN } from "../../../../utils/ky";
import {
  LOC_NK_TRONG,
  MAN_CHAM_CONG,
  MOC_NK,
  locNhatKyLenUrl,
  locNhatKyTuUrl,
  thamSoLocNhatKy,
  useDieuKienNhatKy,
  type LocNhatKy,
} from "../dieu-kien-cham-cong";
import { getInitials } from "../shared/helpers";
import { cacNhan, gioNgayVN, thangVN } from "../shared/nhanMat";
import { AnhCham, ChipNhan } from "../components/AnhChamCong";
import { LoiTatNhan } from "../components/LoiTatNhan";
import { XemAnhChamModal } from "../modals/XemAnhChamModal";
import { AnhTheoNguoi } from "./AnhTheoNguoi";

// --- Tab: Nhật ký chấm công (HR) ---------------------------------------------

export function LogsTab({
  token,
  focusEmployeeId,
}: {
  token: string;
  focusEmployeeId?: number;
}) {
  const [items, setItems] = useState<AttendanceLog[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(50);
  const [dangTai, setDangTai] = useState(true);
  const [loiTai, setLoiTai] = useState(false);
  /** Số lượt theo nhãn, máy chủ trả cùng danh sách. */
  const [dem, setDem] = useState<Record<string, number> | null>(null);
  /** Trang của `items` đang bày — `page` đổi trước khi dữ liệu về. */
  const [trangCo, setTrangCo] = useState(1);
  const [kpi, setKpi] = useState<TodayKpi | null>(null);
  // Cột Ảnh, cột Nhãn, khung xem lớn: cần ô quyền riêng VÀ cờ khuôn mặt. Thiếu một thì màn như cũ.
  const can = useCan();
  const tat = useTat();
  const xemAnh = can("cham_cong", "view_face") && !tat("khuon_mat");
  const [xemId, setXemId] = useState<number | null>(null);
  const [theoNguoi, setTheoNguoi] = useState<{ id: number; ten: string; thang: string } | null>(null);
  /** Tăng để tải lại đúng trang đang xem (sau khi bỏ lượt / đổi ảnh mẫu). */
  const [lanTai, setLanTai] = useState(0);
  const canTaiLai = useRef(false);
  /** Mũi tên đi quá đầu / cuối trang: trang mới về thì mở lượt đầu hoặc cuối của nó. */
  const choMo = useRef<"dau" | "cuoi" | null>(null);

  // Kỳ (Giờ chấm / Ngày tạo) + Nhân viên, Phòng ban, Điểm chấm công — lọc + phân trang ở MÁY CHỦ
  // (06/10/2026). Trước đó màn chỉ tải 100 lượt gần nhất (1000 khi lọc ngày) ⇒ lọc xong vẫn mất
  // dữ liệu trong im lặng.
  const [locTab, setLocTabGoc] = useLocTab<LocNhatKy>({
    man: MAN_CHAM_CONG, tienToUrl: "nk", moc: MOC_NK, mocMacDinh: "cham", ttMacDinh: "",
    locTrong: LOC_NK_TRONG, locTuUrl: locNhatKyTuUrl, locLenUrl: locNhatKyLenUrl,
  });
  const setLocTab = (t: typeof locTab) => {
    setLocTabGoc(t);
    setPage(1);
  };
  const dieuKien = useDieuKienNhatKy(xemAnh);
  // Liên thông từ Hồ sơ NV: mở thẳng nhật ký của một người = áp điều kiện Nhân viên (bỏ được
  // bằng nút × của chính điều kiện đó, không cần băng "Bỏ lọc" riêng).
  useEffect(() => {
    if (focusEmployeeId != null) setLocTab({ ...locTab, loc: { ...locTab.loc, nv: focusEmployeeId } });
    // Chỉ chạy khi đổi người được liên thông sang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusEmployeeId]);
  const nv = locTab.loc.nv;

  // Ô tìm: gõ tới đâu gọi API tới đó thì mỗi phím một request. Chờ 300ms im tay rồi mới gọi.
  const [q, setQ] = useState("");
  const [qGui, setQGui] = useState("");
  // Chữ chưa đổi (lúc vừa mở màn) thì thôi: đừng kéo người đang lật trang về trang 1.
  useEffect(() => {
    if (q.trim() === qGui) return;
    const t = setTimeout(() => {
      setQGui(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q, qGui]);

  const loc = xemAnh ? locTab.loc : { ...locTab.loc, nhan: undefined };
  const khoaLoc = JSON.stringify({ ...thamSoKy(locTab.ky), ...thamSoLocNhatKy(loc) });
  /** Chỉ nhận phản hồi của lượt tải mới nhất — đổi lọc liền tay thì lượt cũ về sau không đè. */
  const luotTai = useRef(0);
  useEffect(() => {
    const luot = ++luotTai.current;
    setDangTai(true);
    setLoiTai(false);
    api.attendance
      .logs(token, { q: qGui || undefined, page, size, ...JSON.parse(khoaLoc) })
      .then((r) => {
        if (luot !== luotTai.current) return;
        setItems(r.items);
        setTotal(r.total);
        setTrangCo(page);
        setDem(r.facets ?? null);
        // Cùng một lần vẽ với dữ liệu: trang mới hiện ra là mũi tên bấm được ngay.
        setDangTai(false);
        if (choMo.current) {
          const mo = choMo.current === "dau" ? r.items[0] : r.items[r.items.length - 1];
          choMo.current = null;
          setXemId(mo?.id ?? null);
        }
      })
      .catch(() => {
        if (luot !== luotTai.current) return;
        choMo.current = null;
        setItems([]);
        setTotal(0);
        setDem(null);
        setLoiTai(true);
        setDangTai(false);
      });
  }, [token, qGui, page, size, khoaLoc, lanTai]);

  useEffect(() => {
    if (nv == null) {
      api.attendance
        .kpi(token)
        .then(setKpi)
        .catch(() => setKpi(null));
    }
  }, [token, nv, lanTai]);

  const viTri = items && xemId != null ? items.findIndex((l) => l.id === xemId) : -1;
  const dangXem = xemAnh && viTri >= 0 ? items![viTri] : null;
  const conTrangSau = page * size < total;
  function sangLuot(buoc: 1 | -1) {
    const ke = items?.[viTri + buoc];
    if (ke) {
      setXemId(ke.id);
      return;
    }
    choMo.current = buoc === 1 ? "dau" : "cuoi";
    setPage(page + buoc);
  }
  const taiLaiNeuCan = () => {
    if (!canTaiLai.current) return;
    canTaiLai.current = false;
    setLanTai((n) => n + 1);
  };

  if (xemAnh && theoNguoi) {
    return (
      <AnhTheoNguoi
        token={token}
        employeeId={theoNguoi.id}
        tenNguoi={theoNguoi.ten}
        thang={theoNguoi.thang}
        onQuayLai={() => {
          setTheoNguoi(null);
          setLanTai((n) => n + 1);
        }}
      />
    );
  }

  const soNhanh: [string, string, number | undefined][] = [
    ["in", "Đang có mặt", kpi?.present_now],
    ["out", "Quên chấm RA", kpi?.missing_out],
    ["late", "Đi muộn hôm nay", kpi?.late_today],
    ["pending", "YC chờ duyệt", kpi?.pending_requests],
  ];
  // Danh sách rỗng vì đang lọc khác với chưa từng có lượt nào.
  const coLoc = khoaLoc !== "{}" || qGui !== "";
  const nay = homNayVN();
  const dangHomNay = locTab.ky.loai === "tuy" && locTab.ky.tu === nay && locTab.ky.den === nay;

  return (
    <div>
      {nv == null && (
        <ul className="cc-so-nhanh" aria-label="Số liệu hôm nay">
          {soNhanh.map(([sac, ten, so]) => (
            <li key={sac} className={`cc-so-nhanh--${sac}`}>
              <span className="cc-so-nhanh__so">{so ?? "–"}</span>
              <span className="cc-so-nhanh__ten">{ten}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Dùng lại `cc-sp-search` của chính màn này (lưới Phân ca). KHÔNG mượn `lg-search-*` bên
          màn Lương: class đó nằm trong `luong.css` mà file này không import. */}
      <div className="cc-toolbar tl-thanh cc-log-thanh" style={{ marginBottom: 10, gap: 8 }}>
        <label className="cc-sp-search">
          <Search size={14} />
          <input
            placeholder="Tìm theo tên / mã nhân viên…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <ThanhLoc
          ky={locTab.ky}
          moc={MOC_NK}
          onKy={(ky) => setLocTab({ ...locTab, ky })}
          dieuKien={dieuKien}
          loc={locTab.loc}
          onLoc={(loc) => setLocTab({ ...locTab, loc })}
        />
      </div>

      {xemAnh && (
        <LoiTatNhan
          dem={dem}
          chon={locTab.loc.nhan ?? []}
          onChon={(nhan) => setLocTab({ ...locTab, loc: { ...locTab.loc, nhan } })}
          homNay={dangHomNay}
          onHomNay={() =>
            setLocTab({
              ...locTab,
              ky: dangHomNay ? { loai: "tat_ca", moc: "cham" } : { loai: "tuy", tu: nay, den: nay, moc: "cham" },
            })
          }
        />
      )}

      <AttendanceTable
        logs={items}
        showEmployee={nv == null}
        coLoc={coLoc}
        xemAnh={xemAnh}
        dangTai={dangTai}
        loiTai={loiTai}
        onThuLai={() => setLanTai((n) => n + 1)}
        onMoAnh={setXemId}
      />
      {items && total > 0 && (
        <PhanTrangDayDu
          trang={page}
          size={size}
          tong={total}
          soDong={items.length}
          loading={dangTai}
          donVi="lượt bấm"
          onTrang={setPage}
          onSize={(n) => {
            setSize(n);
            setPage(1);
          }}
          ariaLabel="Phân trang nhật ký chấm công"
        />
      )}

      {dangXem && (
        <XemAnhChamModal
          token={token}
          log={dangXem}
          thuTu={(trangCo - 1) * size + viTri + 1}
          tong={total}
          keBen={[items![viTri - 1], items![viTri + 1]].filter(Boolean)}
          coTruoc={viTri > 0 || page > 1}
          coSau={viTri < items!.length - 1 || conTrangSau}
          dangChuyen={dangTai}
          onTruoc={() => sangLuot(-1)}
          onSau={() => sangLuot(1)}
          onDong={() => {
            setXemId(null);
            taiLaiNeuCan();
          }}
          // Thay đúng dòng đó, không tải lại: đang lọc theo nhãn mà tải lại thì dòng vừa bỏ biến mất.
          onDoiLuot={(moi) => {
            setItems((ds) => ds && ds.map((l) => (l.id === moi.id ? moi : l)));
            if (nv == null) api.attendance.kpi(token).then(setKpi).catch(() => {});
          }}
          // Máy chủ đưa mọi lượt còn ảnh của người đó về "chờ so"; đóng khung thì tải lại.
          onDoiMau={(id) => {
            canTaiLai.current = true;
            setItems((ds) =>
              ds && ds.map((l) =>
                l.employee_id === id && l.anh_url ? { ...l, mat_ket_qua: "cho", mat_giong_ten: null } : l,
              ),
            );
          }}
          onXemTheoNguoi={(l) => {
            setXemId(null);
            canTaiLai.current = false;
            setTheoNguoi({
              id: l.employee_id,
              ten: l.employee_name ?? `NV#${l.employee_id}`,
              thang: thangVN(l.checked_at),
            });
            document.querySelector(".shell__content")?.scrollTo?.({ top: 0 });
          }}
        />
      )}
    </div>
  );
}

// --- Shared table -----------------------------------------------------------

function AttendanceTable({
  logs,
  showEmployee,
  coLoc,
  xemAnh,
  dangTai,
  loiTai,
  onThuLai,
  onMoAnh,
}: {
  /** null = chưa có dữ liệu lần đầu: vẽ khung chờ. */
  logs: AttendanceLog[] | null;
  showEmployee: boolean;
  coLoc: boolean;
  xemAnh: boolean;
  dangTai: boolean;
  loiTai: boolean;
  onThuLai: () => void;
  onMoAnh: (id: number) => void;
}) {
  const soCot = (showEmployee ? 4 : 3) + (xemAnh ? 2 : 0);
  return (
    <div className={`ns__tablewrap${dangTai && logs ? " cc-log-dang-tai" : ""}`}>
      {/* Có ảnh thì bảng tự lo bản điện thoại (mỗi lượt một dòng), không đổi thành thẻ. */}
      <table
        className={`ns__table cc-log-table${xemAnh ? " cc-log-table--anh" : ""}`}
        data-khong-the={xemAnh ? "" : undefined}
        aria-busy={dangTai}
      >
        <thead>
          <tr>
            {xemAnh && <th className="cc-log-anh">Ảnh</th>}
            {showEmployee && <th>Nhân viên</th>}
            <th style={{ width: "120px" }}>Loại</th>
            <th style={{ width: "150px" }}>Thời gian</th>
            <th>Điểm chấm công</th>
            {xemAnh && <th className="cc-log-nhan">Nhãn</th>}
          </tr>
        </thead>
        <tbody>
          {!logs &&
            Array.from({ length: 8 }, (_, i) => (
              <tr key={i} className="cc-log-cho" aria-hidden="true">
                {Array.from({ length: soCot }, (_, c) => (
                  <td key={c}>
                    <span />
                  </td>
                ))}
              </tr>
            ))}
          {logs?.map((l) => {
            const { time, date } = gioNgayVN(l.checked_at);
            const isInside = l.distance_m == null || l.distance_m <= 150; // Bán kính chuẩn 150m
            return (
              <tr
                key={l.id}
                className={`cc-log-row cc-log-row--${l.check_type}${xemAnh && l.bo_luc ? " cc-log-row--bo" : ""}`}
                // Bấm đâu trên dòng cũng mở khung; nút ảnh vẫn là lối vào cho bàn phím.
                onClick={xemAnh ? () => onMoAnh(l.id) : undefined}
              >
                {xemAnh && (
                  <td className="cc-log-anh">
                    <button
                      type="button"
                      className="cc-anh-nho"
                      onClick={() => onMoAnh(l.id)}
                      aria-label={`Xem ảnh ${l.employee_name ?? `NV#${l.employee_id}`}, lượt ${time} ngày ${date}`}
                    >
                      <AnhCham src={anhNho(l.anh_url)} alt="" canh={40} luoi />
                    </button>
                  </td>
                )}
                {showEmployee && (
                  <td className="cc-log-ten">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      <span className="cc-avatar-mini">
                        {getInitials(l.employee_name)}
                      </span>
                      <span
                        style={{
                          fontWeight: "var(--fw-medium)",
                          color: "var(--ink)",
                        }}
                      >
                        {l.employee_name ?? `NV#${l.employee_id}`}
                      </span>
                    </div>
                  </td>
                )}
                <td className="cc-log-loai">
                  <span
                    className={`cc-log-badge cc-log-badge--${l.check_type}`}
                  >
                    {l.check_type === "in" ? (
                      <>
                        <LogIn size={12} style={{ marginRight: "4px" }} />
                        <span>VÀO</span>
                      </>
                    ) : (
                      <>
                        <LogOut size={12} style={{ marginRight: "4px" }} />
                        <span>RA</span>
                      </>
                    )}
                  </span>
                </td>
                <td className="cc-log-gio">
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span className="cc-log-time">{time.slice(0, 5)}</span>
                    <span className="cc-log-date">{date}</span>
                  </div>
                </td>
                <td className="cc-log-diem">
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span
                      style={{
                        fontWeight: "var(--fw-medium)",
                        color: "var(--ink)",
                      }}
                    >
                      {l.location_name ?? "📍 Vị trí ngoài danh mục"}
                    </span>
                    <span
                      className={`cc-log-distance ${isInside ? "is-inside" : "is-outside"}`}
                    >
                      <MapPin
                        size={11}
                        style={{
                          marginRight: "3px",
                          display: "inline-block",
                          verticalAlign: "middle",
                        }}
                      />
                      {l.distance_m != null
                        ? isInside
                          ? `Trong phạm vi (${Math.round(l.distance_m)}m)`
                          : `Ngoài phạm vi (${Math.round(l.distance_m)}m)`
                        : "Không có GPS"}
                    </span>
                  </div>
                </td>
                {xemAnh && (
                  <td className="cc-log-nhan">
                    <div className="cc-log-nhan__o">
                      <ChipNhan ds={cacNhan(l)} />
                      {l.bo_luc && l.bo_ly_do && <span className="cc-log-lydo">{l.bo_ly_do}</span>}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
          {logs?.length === 0 && (
            <tr>
              <td colSpan={soCot} className="ns__empty">
                {loiTai ? (
                  <>
                    <span>Không tải được nhật ký.</span>{" "}
                    <button type="button" className="btn btn--ghost" onClick={onThuLai}>
                      Thử lại
                    </button>
                  </>
                ) : coLoc ? (
                  "Không có lượt nào khớp bộ lọc."
                ) : (
                  "Chưa có lượt chấm nào."
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
