// Khung xem lớn một lượt chấm: ảnh mẫu cạnh ảnh lượt chấm, bỏ lượt, đổi ảnh mẫu, sang lượt trước/sau.
// Danh sách và việc "sang lượt" do nơi mở quyết (bảng Nhật ký hoặc lưới theo người).
import { useEffect, useLayoutEffect, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { api, assetUrl, type AnhMauKhuonMat, type AttendanceLog } from "../../../../api/client";
import { AnhCham, ChipNhan } from "../components/AnhChamCong";
import { CHU_KHONG_ANH, cacNhan, chuaTungCoAnh, gioNgayVN } from "../shared/nhanMat";

type Mo = "bo" | "mau" | null;

const LY_DO_GOI_Y = ["Người khác chấm hộ", "Ảnh không phải nhân viên"];

/** Tải ảnh vào bộ nhớ trình duyệt trước khi cần bày. */
function napTruoc(url: string | null | undefined) {
  if (url) new Image().src = url;
}

export function XemAnhChamModal({
  token,
  log,
  thuTu,
  tong,
  keBen,
  coTruoc,
  coSau,
  dangChuyen,
  onTruoc,
  onSau,
  onDong,
  onDoiLuot,
  onDoiMau,
  onXemTheoNguoi,
}: {
  token: string;
  log: AttendanceLog;
  /** Vị trí của lượt này trong cả danh sách đang lọc, đếm từ 1. */
  thuTu: number;
  tong: number;
  /** Lượt trước và lượt sau: nạp sẵn ảnh để bấm là hiện. */
  keBen: AttendanceLog[];
  coTruoc: boolean;
  coSau: boolean;
  /** Đang nạp trang kế: khoá hai mũi tên. */
  dangChuyen?: boolean;
  onTruoc: () => void;
  onSau: () => void;
  onDong: () => void;
  /** Lượt vừa đổi (đã bỏ): nơi mở thay ngay dòng đó. */
  onDoiLuot: (l: AttendanceLog) => void;
  /** Vừa đổi ảnh mẫu: các lượt còn ảnh của người này đang được so lại. */
  onDoiMau: (employeeId: number) => void;
  /** Vắng = đang đứng trong lưới theo người rồi. */
  onXemTheoNguoi?: (l: AttendanceLog) => void;
}) {
  const nv = log.employee_id;
  const ten = log.employee_name ?? `NV#${nv}`;
  // Ảnh mẫu theo người, giữ lại trong lúc khung còn mở. Chưa có khoá = đang hỏi hoặc hỏi lỗi.
  const mauDaCo = useRef(new Map<number, AnhMauKhuonMat>());
  const dangHoi = useRef(new Set<number>());
  const [, setVe] = useState(0);
  const [mo, setMo] = useState<Mo>(null);
  const [lyDo, setLyDo] = useState("");
  const [gui, setGui] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  const [canhBao, setCanhBao] = useState<string | null>(null);

  const canNguoi = [...new Set([nv, ...keBen.map((l) => l.employee_id)])].join(",");
  useEffect(() => {
    for (const id of canNguoi.split(",").map(Number)) {
      if (mauDaCo.current.has(id) || dangHoi.current.has(id)) continue;
      dangHoi.current.add(id);
      api.attendance
        .anhMau(token, id)
        .then((anh) => {
          mauDaCo.current.set(id, anh);
          napTruoc(assetUrl(anh.anh_url));
          setVe((n) => n + 1);
        })
        .catch(() => {})
        .finally(() => dangHoi.current.delete(id));
    }
  }, [token, canNguoi]);

  const anhKe = keBen.map((l) => l.anh_url ?? "").join("|");
  useEffect(() => {
    for (const u of anhKe.split("|")) napTruoc(assetUrl(u || null));
  }, [anhKe]);

  // Sang lượt khác thì bỏ ô đang mở, chữ đang gõ và lời báo của lượt cũ.
  useEffect(() => {
    setMo(null);
    setLyDo("");
    setLoi(null);
    setCanhBao(null);
  }, [log.id]);

  const khoaTruoc = !coTruoc || dangChuyen || gui;
  const khoaSau = !coSau || dangChuyen || gui;

  // Gắn ngay lúc vẽ xong (không đợi effect thường) để phím luôn theo đúng lượt đang hiện.
  useLayoutEffect(() => {
    function phim(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (gui) return;
        if (mo) setMo(null);
        else onDong();
        return;
      }
      const o = e.target as HTMLElement | null;
      if (o && /^(INPUT|TEXTAREA|SELECT)$/.test(o.tagName)) return;
      if (e.key === "ArrowLeft" && !khoaTruoc) {
        e.preventDefault();
        onTruoc();
      }
      if (e.key === "ArrowRight" && !khoaSau) {
        e.preventDefault();
        onSau();
      }
    }
    window.addEventListener("keydown", phim);
    return () => window.removeEventListener("keydown", phim);
  });

  async function boLuot() {
    const chu = lyDo.trim();
    if (!chu) return;
    setGui(true);
    setLoi(null);
    try {
      const moi = await api.attendance.boLuot(token, log.id, chu);
      setMo(null);
      onDoiLuot(moi);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không bỏ được lượt chấm.");
    } finally {
      setGui(false);
    }
  }

  async function lamMau() {
    setGui(true);
    setLoi(null);
    try {
      const r = await api.attendance.lamAnhMau(token, log.id);
      mauDaCo.current.set(nv, { anh_url: r.anh_url, updated_at: r.updated_at });
      setCanhBao(r.canh_bao);
      setMo(null);
      onDoiMau(nv);
    } catch (e) {
      setLoi(e instanceof Error ? e.message : "Không đổi được ảnh mẫu.");
    } finally {
      setGui(false);
    }
  }

  const { time, date } = gioNgayVN(log.checked_at);
  const khongAnh = chuaTungCoAnh(log);
  // Ô ảnh đã ghi "Không có ảnh" thì không nhắc lại bằng chip.
  const nhan = cacNhan(log).filter((n) => !(khongAnh && n.chu === CHU_KHONG_ANH));
  const mauNay = mauDaCo.current.get(nv);

  const chamTay = useRef<{ x: number; y: number } | null>(null);
  const oLyDo = useRef<HTMLTextAreaElement>(null);
  const batDauVuot = (e: TouchEvent) => {
    chamTay.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  };
  // Vuốt ngang rõ ràng mới chuyển; vuốt dọc là đang cuộn.
  const hetVuot = (e: TouchEvent) => {
    const dau = chamTay.current;
    chamTay.current = null;
    if (!dau || mo) return;
    const dx = e.changedTouches[0].clientX - dau.x;
    const dy = e.changedTouches[0].clientY - dau.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && !khoaSau) onSau();
    if (dx > 0 && !khoaTruoc) onTruoc();
  };

  return (
    <div className="ns-modal" role="dialog" aria-modal="true" aria-label="Ảnh chấm công">
      <div className={`ns-modal__box cc-xa${mo ? " cc-xa--hoi" : ""}`}>
        <header className="cc-xa__dau">
          <div className="cc-xa__ai">
            <h2>{ten}</h2>
            <span className="cc-xa__the">{log.check_type === "in" ? "VÀO" : "RA"}</span>
            <span className="cc-xa__the">{date}</span>
          </div>
          <span className="cc-xa__thutu">{thuTu} trên {tong}</span>
          <button type="button" className="ns-modal__x" onClick={onDong} aria-label="Đóng" title="Đóng (Esc)">
            <X size={16} />
          </button>
        </header>

        <div className="cc-xa__than" onTouchStart={batDauVuot} onTouchEnd={hetVuot}>
          {loi && (
            <div className="banner banner--error" role="alert">
              {loi}
            </div>
          )}
          {canhBao && (
            <div className="cc-xa__canhbao" role="status">
              {canhBao}
            </div>
          )}
          <div className="cc-xa__hang">
            <button type="button" className="cc-xa__mui" onClick={onTruoc} disabled={khoaTruoc}
              aria-label="Lượt trước" title="Lượt trước (phím ←)">
              <ChevronLeft size={20} />
            </button>
            <div className="cc-xa__cap">
              <figure>
                <figcaption>Ảnh mẫu</figcaption>
                <div className="cc-xa__khung">
                  {mauNay && !mauNay.anh_url && <span>Chưa có ảnh mẫu</span>}
                  <AnhCham src={assetUrl(mauNay?.anh_url)} alt="Ảnh mẫu" canh={320} />
                </div>
              </figure>
              <figure>
                <figcaption>Lượt chấm {time.slice(0, 5)}</figcaption>
                <div className="cc-xa__khung">
                  {khongAnh && <span>{CHU_KHONG_ANH}</span>}
                  <AnhCham key={log.id} src={assetUrl(log.anh_url)} alt="Ảnh lượt chấm" canh={320} />
                </div>
              </figure>
            </div>
            <button type="button" className="cc-xa__mui" onClick={onSau} disabled={khoaSau}
              aria-label="Lượt sau" title="Lượt sau (phím →)">
              <ChevronRight size={20} />
            </button>
          </div>
          {/* Chỗ của nhãn và lý do luôn được giữ: đổi lượt không xô ảnh. */}
          <div className="cc-xa__ketqua">
            <ChipNhan ds={nhan} />
            {log.bo_luc && log.bo_ly_do && (
              <p className="cc-xa__lydo">
                <span>Lý do bỏ</span>
                {log.bo_ly_do}
              </p>
            )}
          </div>
        </div>

        <footer className="cc-xa__chan">
          {mo === "bo" ? (
            <form
              className="cc-xa__hoi"
              onSubmit={(e) => {
                e.preventDefault();
                void boLuot();
              }}
            >
              <label>
                <span>Lý do bỏ lượt (bắt buộc)</span>
                <textarea ref={oLyDo} value={lyDo} onChange={(e) => setLyDo(e.target.value)} maxLength={300} rows={1}
                  autoFocus />
              </label>
              <div className="cc-xa__duoi">
                <div className="cc-xa__goiy">
                  {LY_DO_GOI_Y.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className="cc-xa__goiy-nut"
                      onClick={() => {
                        setLyDo(g);
                        oLyDo.current?.focus();
                      }}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <div className="cc-xa__nut cc-xa__nut--phai">
                  <button type="button" className="btn btn--ghost" onClick={() => setMo(null)} disabled={gui}>
                    Thôi
                  </button>
                  <button type="submit" className="btn btn--danger" disabled={gui || !lyDo.trim()}>
                    Xác nhận bỏ
                  </button>
                </div>
              </div>
            </form>
          ) : mo === "mau" ? (
            <div className="cc-xa__hoi">
              <p>Dùng ảnh này làm ảnh mẫu? Các lượt còn ảnh của {ten} sẽ được so lại.</p>
              <div className="cc-xa__nut">
                <button type="button" className="btn btn--ghost" onClick={() => setMo(null)} disabled={gui}>
                  Thôi
                </button>
                <button type="button" className="btn btn--primary" onClick={() => void lamMau()} disabled={gui}>
                  Đổi ảnh mẫu
                </button>
              </div>
            </div>
          ) : (
            <div className="cc-xa__nut">
              {onXemTheoNguoi && (
                <button type="button" className="btn btn--ghost cc-xa__trai" onClick={() => onXemTheoNguoi(log)}>
                  Xem theo người
                </button>
              )}
              <button type="button" className="btn btn--ghost" onClick={() => setMo("mau")} disabled={!log.anh_url}>
                Dùng làm ảnh mẫu
              </button>
              <button type="button" className="btn btn--danger" onClick={() => setMo("bo")} disabled={!!log.bo_luc}>
                Bỏ lượt chấm
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
