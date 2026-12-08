// Màn chụp ảnh khi chấm công: người dùng TỰ bấm Chụp, xem ảnh, rồi bấm Chấm công. Không có gì tự chụp.
// Camera không mở được vẫn chấm được (Chấm công không ảnh).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CHO_CAMERA_MS, chupKhungHinh, moCamera, tatCamera } from "../shared/chupMat";
import "./chup-mat.css";

/** Một lần mở camera. `daTat` giữ cả khi luồng chưa tới, để luồng tới muộn bị tắt ngay. */
interface PhienCamera {
  hua: Promise<MediaStream>;
  luong: MediaStream | null;
  daTat: boolean;
}

const taoPhien = (hua: Promise<MediaStream>): PhienCamera => ({ hua, luong: null, daTat: false });

function tatPhien(p: PhienCamera) {
  p.daTat = true;
  tatCamera(p.luong);
}

export function ChupMatModal({
  tieuDe,
  camera,
  onChamCong,
  onDong,
}: {
  /** Chiều của lượt đang chấm ("Chấm vào", "Chấm ra"…). */
  tieuDe: string;
  /** Lời hứa `moCamera()` gọi trong chính lần bấm nút chấm (iPhone đòi vậy). */
  camera: Promise<MediaStream>;
  /** Ném lỗi = chưa gửi được: màn giữ nguyên ảnh để bấm lại. Xong thì nơi gọi tự đóng màn. */
  onChamCong: (anh: string | null) => Promise<void>;
  onDong: () => void;
}) {
  const [phien, setPhien] = useState(() => taoPhien(camera));
  const [sanSang, setSanSang] = useState(false);
  const [hong, setHong] = useState(false);
  const [anh, setAnh] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);
  const [loiGui, setLoiGui] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const conMo = useRef(true);
  // Chặn bấm đúp ngay trong cùng nhịp.
  const khoa = useRef(false);

  useEffect(() => {
    conMo.current = true;
    return () => {
      conMo.current = false;
    };
  }, []);

  useEffect(() => {
    phien.hua.then(
      (luong) => {
        phien.luong = luong;
        if (phien.daTat) return tatCamera(luong);
        const v = video.current;
        if (!v) return;
        v.srcObject = luong;
        void Promise.resolve(v.play()).catch(() => undefined);
      },
      () => {
        if (conMo.current && !phien.daTat) setHong(true);
      },
    );
    // Hoãn một nhịp: StrictMode gỡ rồi gắn lại ngay thì không được tắt camera đang dùng.
    return () => queueMicrotask(() => {
      if (!conMo.current) tatPhien(phien);
    });
  }, [phien]);

  // Không ra hình trong 10 giây (chờ quyền, camera treo) thì coi như không mở được.
  useEffect(() => {
    if (sanSang || hong || anh) return;
    const hen = setTimeout(() => {
      tatPhien(phien);
      setHong(true);
    }, CHO_CAMERA_MS);
    return () => clearTimeout(hen);
  }, [phien, sanSang, hong, anh]);

  // Ẩn trang thì tắt camera. Đã chụp thì giữ ảnh; chưa chụp thì đóng màn. Camera còn đang mở dở (hộp xin
  // quyền) thì để yên.
  useEffect(() => {
    const doiHien = () => {
      if (document.visibilityState !== "hidden" || !phien.luong || phien.daTat) return;
      tatPhien(phien);
      if (!anh && !khoa.current) onDong();
    };
    document.addEventListener("visibilitychange", doiHien);
    return () => document.removeEventListener("visibilitychange", doiHien);
  }, [phien, anh, onDong]);

  function coHinh() {
    if (!phien.daTat && video.current?.videoWidth) setSanSang(true);
  }

  function chup() {
    const moi = video.current ? chupKhungHinh(video.current) : "";
    if (moi) setAnh(moi);
  }

  function chupLai() {
    setLoiGui(null);
    setAnh(null);
    if (phien.daTat) {
      // Camera đã tắt do ẩn trang: mở lại ngay trong lần bấm này.
      setSanSang(false);
      setPhien(taoPhien(moCamera()));
    }
  }

  function dong() {
    tatPhien(phien);
    onDong();
  }

  async function gui(du: string | null) {
    if (khoa.current) return;
    khoa.current = true;
    setDangGui(true);
    setLoiGui(null);
    try {
      await onChamCong(du);
    } catch (e) {
      if (conMo.current) setLoiGui(e instanceof Error ? e.message : "Chưa gửi được. Bấm lại.");
    } finally {
      khoa.current = false;
      if (conMo.current) setDangGui(false);
    }
  }

  const nutGui = (du: string | null, chu: string) => (
    <button type="button" className="btn btn--accent cm__nut cm__nut--chinh" onClick={() => gui(du)} disabled={dangGui}>
      {dangGui ? "Đang chấm…" : chu}
    </button>
  );

  return createPortal(
    <div className="cm" role="dialog" aria-modal="true" aria-label={tieuDe}>
      <div className="cm__hop">
        <h2 className="cm__tieude">{tieuDe}</h2>
        <div className="cm__than">
          {hong ? (
            <p className="cm__loi-camera">
              Không mở được camera. Bạn vẫn chấm công được, lượt này sẽ ghi là không có ảnh.
            </p>
          ) : (
            <div className={`cm__khung ${anh ? "cm__khung--da-chup" : ""}`}>
              <video
                ref={video}
                className="cm__hinh"
                playsInline
                muted
                autoPlay
                onLoadedData={coHinh}
                onPlaying={coHinh}
                onResize={coHinh}
              />
              {anh && <img className="cm__hinh" src={`data:image/jpeg;base64,${anh}`} alt="Ảnh vừa chụp" />}
              {!sanSang && !anh && <span className="cm__cho">Đang mở camera…</span>}
            </div>
          )}
          {loiGui && (
            <div className="banner banner--error cm__loi-gui" role="alert">
              {loiGui}
            </div>
          )}
        </div>
        <div className="cm__chan">
          {anh ? (
            <>
              <button type="button" className="btn btn--ghost cm__nut" onClick={chupLai} disabled={dangGui}>
                Chụp lại
              </button>
              {nutGui(anh, "Chấm công")}
            </>
          ) : hong ? (
            nutGui(null, "Chấm công không ảnh")
          ) : (
            <button type="button" className="btn btn--accent cm__nut cm__nut--chinh" onClick={chup} disabled={!sanSang}>
              Chụp
            </button>
          )}
          <button type="button" className="btn btn--ghost cm__nut cm__nut--dong" onClick={dong} disabled={dangGui}>
            Đóng
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
