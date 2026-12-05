// Hộp "Cài đặt app" của tab Máy chấm công (spec 05/12/2026, sửa 06/12). Một mô hình lưu duy nhất: phiên bản
// tối thiểu và link iPhone lưu bằng nút "Lưu thay đổi" ở chân hộp. Tải APK lên là hành động
// riêng, không đi qua nút đó. Chỉ người có ô cham_cong:approve_devices vào được tab này, máy chủ cũng đòi
// đúng ô đó ở cả bốn endpoint.
import { useEffect, useRef, useState } from "react";
import { Check, Copy, FileArchive, RefreshCw, Upload } from "lucide-react";
import { ApiError, api, type AppConfig } from "../../../../api/client";
import { DiscardChangesDialog } from "../../../../components/DiscardChangesDialog";
import { phatToast } from "../../../../lib/toastNoi";

const DANG_PHIEN_BAN = /^\d+(\.\d+){0,2}$/;

function dungLuong(byte: number | null): string {
  if (!byte || byte <= 0) return "";
  const mb = byte / (1024 * 1024);
  return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1).replace(".", ",")} MB`;
}

function loiChu(e: unknown, macDinh: string): string {
  return e instanceof ApiError || e instanceof Error ? e.message : macDinh;
}

/** So sánh số theo từng phần x.y.z (thiếu phần coi là 0). */
function soPhienBan(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function CaiDatAppModal({ token, onClose }: { token: string; onClose: () => void }) {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Bản nháp của ba ô lưu bằng "Lưu thay đổi".
  const [phienBan, setPhienBan] = useState("");
  const [linkIos, setLinkIos] = useState("");
  const [hoiBo, setHoiBo] = useState(false);
  // Tải APK (hành động riêng).
  const [tep, setTep] = useState<File | null>(null);
  const [phienBanApk, setPhienBanApk] = useState("");
  const [dangTai, setDangTai] = useState(false);
  const [keoTha, setKeoTha] = useState(false);
  const [daChep, setDaChep] = useState(false);
  const oTep = useRef<HTMLInputElement | null>(null);
  const linkTaiApp = `${window.location.origin}/#tai-app`;

  function nhan(c: AppConfig) {
    setCfg(c);
    setPhienBan(c.phien_ban_toi_thieu);
    setLinkIos(c.link_ios ?? "");
  }

  useEffect(() => {
    let huy = false;
    api.attendance
      .getAppConfig(token)
      .then((c) => !huy && nhan(c))
      .catch((e: unknown) => !huy && setLoi(loiChu(e, "Không đọc được cài đặt app.")));
    return () => {
      huy = true;
    };
  }, [token]);

  const pb = phienBan.trim();
  const phienBanSai = pb !== "" && !DANG_PHIEN_BAN.test(pb);
  const phienBanTrong = pb === "";
  const daDoi =
    !!cfg && (pb !== cfg.phien_ban_toi_thieu || linkIos.trim() !== (cfg.link_ios ?? ""));
  const caoHonApk =
    !!cfg && cfg.co_apk && !!cfg.apk_phien_ban && !phienBanSai && !phienBanTrong && soPhienBan(pb, cfg.apk_phien_ban) > 0;
  const khoaLuu = busy || phienBanSai || phienBanTrong;

  async function ghi() {
    if (!cfg) return;
    setBusy(true);
    setLoi(null);
    try {
      nhan(
        await api.attendance.putAppConfig(token, {
          phien_ban_toi_thieu: pb,
          link_ios: linkIos.trim(),
        }),
      );
      phatToast("Đã lưu cài đặt app", "ok");
    } catch (e) {
      setLoi(loiChu(e, "Không lưu được, thử lại sau."));
    } finally {
      setBusy(false);
    }
  }

  function bamLuu() {
    if (khoaLuu || !cfg) return;
    void ghi();
  }

  function bamDong() {
    if (daDoi) setHoiBo(true);
    else onClose();
  }

  function huyDoi() {
    if (cfg) nhan(cfg);
    setLoi(null);
  }

  function chonTep(f: File | null) {
    setTep(f);
    setLoi(null);
    // Tên tệp có dạng x.y.z thì tự điền phiên bản.
    const m = f?.name.match(/(\d+\.\d+(?:\.\d+)?)/);
    setPhienBanApk(m ? m[1] : "");
    if (oTep.current) oTep.current.value = "";
  }

  const pbApk = phienBanApk.trim();
  const pbApkSai = pbApk !== "" && !DANG_PHIEN_BAN.test(pbApk);

  async function taiApk() {
    if (!tep || !pbApk || pbApkSai || dangTai) return;
    setDangTai(true);
    setLoi(null);
    try {
      const c = await api.attendance.taiApk(token, tep, pbApk);
      // Chỉ cập nhật thông tin tệp; ba ô nháp đang sửa dở (nếu có) giữ nguyên.
      setCfg(c);
      phatToast(`Đã tải bản Android ${c.apk_phien_ban ?? pbApk}`, "ok");
      setTep(null);
      setPhienBanApk("");
    } catch (e) {
      setLoi(loiChu(e, "Không tải được tệp lên, thử lại sau."));
    } finally {
      setDangTai(false);
    }
  }

  async function saoChep() {
    try {
      await navigator.clipboard.writeText(linkTaiApp);
      setDaChep(true);
      setTimeout(() => setDaChep(false), 2000);
    } catch {
      setLoi("Trình duyệt không cho sao chép, hãy chọn link rồi nhấn Ctrl+C.");
    }
  }

  const the = (
    <input
      ref={oTep}
      type="file"
      accept=".apk,application/vnd.android.package-archive"
      className="cc-app-tep-an"
      aria-label="Chọn tệp APK"
      onChange={(e) => chonTep(e.target.files?.[0] ?? null)}
    />
  );

  return (
    <>
      <div className="ns-modal" role="dialog" aria-modal="true" aria-label="Cài đặt app">
        <div className="ns-modal__box cc-app-box">
          <header className="ns-modal__head">
            <h2 className="cc-app-tieude">Cài đặt app</h2>
            <button className="ns-modal__x" onClick={bamDong} aria-label="Đóng">
              ×
            </button>
          </header>
          <div className="ns-modal__body cc-app-body">
            {loi && (
              <div className="banner banner--error" role="alert">
                {loi}
              </div>
            )}
            {!cfg && !loi && <p className="cc-app-goi-y">Đang tải…</p>}
            {cfg && (
              <>
                <section className="cc-app-nhom" aria-label="Phiên bản app">
                  <h3 className="cc-app-nhom__tieu">Phiên bản app</h3>
                  <label className="cc-app-truong">
                    <span className="cc-app-nhan">Phiên bản app tối thiểu</span>
                    <input
                      className={`input cc-app-o${phienBanSai || phienBanTrong ? " cc-app-o--loi" : ""}`}
                      value={phienBan}
                      onChange={(e) => setPhienBan(e.target.value)}
                      placeholder="1.0.0"
                      inputMode="decimal"
                      maxLength={20}
                      aria-invalid={phienBanSai || phienBanTrong}
                    />
                    {phienBanSai || phienBanTrong ? (
                      <span className="cc-app-loi" role="alert">
                        Viết phiên bản dạng số như 1.0.2.
                      </span>
                    ) : caoHonApk ? (
                      <span className="cc-app-canh-bao" role="alert">
                        Cao hơn bản Android đang có ({cfg.apk_phien_ban}): mọi người dùng Android sẽ không chấm được
                        cho tới khi có bản mới.
                      </span>
                    ) : (
                      <span className="cc-app-goi-y">App cũ hơn bản này phải cập nhật mới chấm công được.</span>
                    )}
                  </label>
                </section>

                <section className="cc-app-nhom" aria-label="Bản Android">
                  <h3 className="cc-app-nhom__tieu">Bản Android</h3>
                  {tep ? (
                    <div className="cc-app-the cc-app-the--cho">
                      <div className="cc-app-the__hang">
                        <FileArchive size={20} className="cc-app-the__icon" />
                        <div className="cc-app-the__chu">
                          <span className="cc-app-the__ten" title={tep.name}>
                            {tep.name}
                          </span>
                          <span className="cc-app-the-nho-hang">
                            <span className="cc-app-the-nho">{dungLuong(tep.size)}</span>
                          </span>
                        </div>
                      </div>
                      <label className="cc-app-truong">
                        <span className="cc-app-nhan">Phiên bản của tệp này</span>
                        <input
                          className={`input cc-app-o${pbApkSai ? " cc-app-o--loi" : ""}`}
                          value={phienBanApk}
                          onChange={(e) => setPhienBanApk(e.target.value)}
                          placeholder="1.0.2"
                          inputMode="decimal"
                          maxLength={20}
                          disabled={dangTai}
                        />
                        {pbApkSai && (
                          <span className="cc-app-loi" role="alert">
                            Viết phiên bản dạng số như 1.0.2.
                          </span>
                        )}
                      </label>
                      <div className="cc-app-the__nut">
                        <button type="button" className="btn btn--ghost" disabled={dangTai} onClick={() => chonTep(null)}>
                          Huỷ
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary cc-app-nut-tai"
                          disabled={dangTai || !pbApk || pbApkSai}
                          onClick={() => void taiApk()}
                        >
                          {dangTai ? <RefreshCw size={14} className="cc-animate-spin" /> : <Upload size={14} />}
                          {dangTai ? "Đang tải lên…" : "Tải lên"}
                        </button>
                      </div>
                    </div>
                  ) : cfg.co_apk ? (
                    <div className="cc-app-the">
                      <div className="cc-app-the__hang">
                        <FileArchive size={20} className="cc-app-the__icon" />
                        <div className="cc-app-the__chu">
                          <span className="cc-app-the__ten" title={cfg.apk_ten_tep ?? undefined}>
                            {cfg.apk_ten_tep}
                          </span>
                          <span className="cc-app-the-nho-hang">
                            <span className="cc-app-the-nho">Bản {cfg.apk_phien_ban}</span>
                            {cfg.apk_kich_thuoc ? <span className="cc-app-the-nho">{dungLuong(cfg.apk_kich_thuoc)}</span> : null}
                          </span>
                        </div>
                      </div>
                      <button type="button" className="btn btn--ghost cc-app-thay" onClick={() => oTep.current?.click()}>
                        Thay bản mới
                      </button>
                      {the}
                    </div>
                  ) : (
                    <div
                      className={`cc-app-tha${keoTha ? " cc-app-tha--active" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setKeoTha(true);
                      }}
                      onDragLeave={() => setKeoTha(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setKeoTha(false);
                        const f = e.dataTransfer.files?.[0];
                        if (f) chonTep(f);
                      }}
                    >
                      {the}
                      <Upload size={20} className="cc-app-tha__icon" />
                      <span className="cc-app-tha__chu">Chọn hoặc kéo tệp .apk vào đây</span>
                      <span className="cc-app-goi-y">Tối đa 100 MB.</span>
                    </div>
                  )}
                </section>

                <section className="cc-app-nhom" aria-label="Bản iPhone">
                  <h3 className="cc-app-nhom__tieu">Bản iPhone</h3>
                  <label className="cc-app-truong">
                    <span className="cc-app-nhan">Link mời TestFlight</span>
                    <input
                      className="input cc-app-o"
                      value={linkIos}
                      onChange={(e) => setLinkIos(e.target.value)}
                      placeholder="https://testflight.apple.com/join/…"
                      maxLength={500}
                    />
                    <span className="cc-app-goi-y">Để trống thì trang tải app ghi "Chưa có bản iPhone".</span>
                  </label>
                </section>

                <section className="cc-app-nhom" aria-label="Link gửi nhân viên">
                  <h3 className="cc-app-nhom__tieu">Link gửi nhân viên</h3>
                  <div className="cc-app-chep">
                    <input
                      className="input cc-app-o"
                      readOnly
                      value={linkTaiApp}
                      aria-label="Link trang tải app"
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <button type="button" className="btn btn--ghost cc-app-nut-chep" onClick={() => void saoChep()}>
                      {daChep ? <Check size={14} /> : <Copy size={14} />}
                      {daChep ? "Đã chép" : "Sao chép"}
                    </button>
                  </div>
                  <span className="cc-app-goi-y">Mở được khi chưa đăng nhập.</span>
                </section>
              </>
            )}
          </div>
          <footer className="ns-modal__foot cc-app-chan">
            {daDoi ? (
              <>
                <button type="button" className="btn btn--ghost" onClick={huyDoi} disabled={busy}>
                  Huỷ
                </button>
                <button type="button" className="btn btn--primary" onClick={bamLuu} disabled={khoaLuu}>
                  {busy ? "Đang lưu…" : "Lưu thay đổi"}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Đóng
              </button>
            )}
          </footer>
        </div>
      </div>

      <DiscardChangesDialog
        open={hoiBo}
        onDiscard={() => {
          setHoiBo(false);
          onClose();
        }}
        onKeepEditing={() => setHoiBo(false)}
      />
    </>
  );
}
