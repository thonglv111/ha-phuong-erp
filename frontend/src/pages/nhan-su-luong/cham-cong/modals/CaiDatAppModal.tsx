// Hộp "Cài đặt app" của tab Máy chấm công (spec 05/12/2026): công tắc luật K, phiên bản app tối thiểu,
// link iPhone, bản Android (tải APK lên) và link trang Tải app. Chỉ người có ô cham_cong:approve_devices
// vào được tab này, máy chủ cũng đòi đúng ô đó ở cả bốn endpoint.
import { useEffect, useRef, useState } from "react";
import { ApiError, api, type AppConfig } from "../../../../api/client";
import { ConfirmDialog } from "../../../../components/ConfirmDialog";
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

export function CaiDatAppModal({ token, onClose }: { token: string; onClose: () => void }) {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phienBanToiThieu, setPhienBanToiThieu] = useState("");
  const [linkIos, setLinkIos] = useState("");
  const [hoiBat, setHoiBat] = useState(false);
  const [tep, setTep] = useState<File | null>(null);
  const [phienBanApk, setPhienBanApk] = useState("");
  const oTep = useRef<HTMLInputElement | null>(null);
  const linkTaiApp = `${window.location.origin}/#tai-app`;

  function nhan(c: AppConfig) {
    setCfg(c);
    setPhienBanToiThieu(c.phien_ban_toi_thieu);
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

  async function chay(viec: () => Promise<AppConfig>, thanhCong: string): Promise<boolean> {
    setBusy(true);
    setLoi(null);
    try {
      nhan(await viec());
      phatToast(thanhCong, "ok");
      return true;
    } catch (e) {
      setLoi(loiChu(e, "Không lưu được, thử lại sau."));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function datCongTac(bat: boolean) {
    setHoiBat(false);
    await chay(
      () => api.attendance.putAppConfig(token, { dien_thoai_phai_dung_app: bat }),
      bat ? "Đã bật: điện thoại phải chấm công bằng app" : "Đã tắt: điện thoại chấm công web như cũ",
    );
  }

  const phienBanHopLe = DANG_PHIEN_BAN.test(phienBanToiThieu.trim());
  const daSua = !!cfg && (phienBanToiThieu.trim() !== cfg.phien_ban_toi_thieu || linkIos.trim() !== (cfg.link_ios ?? ""));
  async function luu() {
    if (!cfg) return;
    if (!phienBanHopLe) {
      setLoi("Phiên bản tối thiểu viết dạng số như 1.0.2.");
      return;
    }
    await chay(
      () =>
        api.attendance.putAppConfig(token, {
          phien_ban_toi_thieu: phienBanToiThieu.trim(),
          link_ios: linkIos.trim(),
        }),
      "Đã lưu cài đặt app",
    );
  }

  const phienBanApkHopLe = DANG_PHIEN_BAN.test(phienBanApk.trim());
  async function taiApk() {
    if (!tep || !phienBanApkHopLe) return;
    const ok = await chay(() => api.attendance.taiApk(token, tep, phienBanApk.trim()), "Đã tải bản Android lên");
    if (ok) {
      setTep(null);
      setPhienBanApk("");
      if (oTep.current) oTep.current.value = "";
    }
  }

  async function saoChep() {
    try {
      await navigator.clipboard.writeText(linkTaiApp);
      phatToast("Đã sao chép link trang tải app", "ok");
    } catch {
      setLoi("Trình duyệt không cho sao chép, hãy chọn link rồi nhấn Ctrl+C.");
    }
  }

  return (
    <>
      <div className="ns-modal" role="dialog" aria-modal="true" aria-label="Cài đặt app chấm công">
        <div className="ns-modal__box cc-app-box">
          <header className="ns-modal__head">
            <h2 style={{ margin: 0 }}>Cài đặt app chấm công</h2>
            <button className="ns-modal__x" onClick={onClose} aria-label="Đóng">
              ×
            </button>
          </header>
          <div className="ns-modal__body cc-app-body">
            {loi && (
              <div className="banner banner--error" role="alert">
                {loi}
              </div>
            )}
            {!cfg && !loi && <p className="cc-note">Đang tải…</p>}
            {cfg && (
              <>
                <div className="cc-app-dong cc-app-dong--gat">
                  <div className="cc-app-chu">
                    <span className="cc-app-nhan">Điện thoại phải chấm công bằng app</span>
                    <span className="cc-note">
                      Khi bật, điện thoại chỉ chấm được trong app SVN Chấm công. Máy tính vẫn chấm trên web.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cfg.dien_thoai_phai_dung_app}
                    aria-label="Điện thoại phải chấm công bằng app"
                    className={`cc-gat${cfg.dien_thoai_phai_dung_app ? " is-bat" : ""}`}
                    disabled={busy}
                    onClick={() => (cfg.dien_thoai_phai_dung_app ? void datCongTac(false) : setHoiBat(true))}
                  >
                    <span className="cc-gat__nut" />
                  </button>
                </div>

                <label className="cc-app-dong">
                  <span className="cc-app-chu">
                    <span className="cc-app-nhan">Phiên bản app tối thiểu</span>
                    <span className="cc-note">App cũ hơn bản này phải cập nhật mới chấm công được.</span>
                  </span>
                  <input
                    className="input cc-app-o"
                    value={phienBanToiThieu}
                    onChange={(e) => setPhienBanToiThieu(e.target.value)}
                    placeholder="1.0.0"
                    inputMode="decimal"
                    maxLength={20}
                  />
                </label>

                <label className="cc-app-dong">
                  <span className="cc-app-chu">
                    <span className="cc-app-nhan">Link iPhone (TestFlight)</span>
                    <span className="cc-note">Để trống thì trang tải app ghi "Chưa có bản iPhone".</span>
                  </span>
                  <input
                    className="input cc-app-o"
                    value={linkIos}
                    onChange={(e) => setLinkIos(e.target.value)}
                    placeholder="https://testflight.apple.com/join/…"
                    maxLength={500}
                  />
                </label>
                <div className="cc-app-luu">
                  <button type="button" className="btn btn--primary" disabled={busy || !daSua} onClick={() => void luu()}>
                    Lưu
                  </button>
                </div>

                <section className="cc-app-khoi" aria-label="Bản Android">
                  <h3 className="cc-app-h3">Bản Android</h3>
                  {cfg.co_apk ? (
                    <div className="cc-app-apk">
                      <span title={cfg.apk_ten_tep ?? undefined} className="cc-app-apk__ten">
                        {cfg.apk_ten_tep}
                      </span>
                      <span className="cc-note">
                        Bản {cfg.apk_phien_ban}
                        {cfg.apk_kich_thuoc ? ` (${dungLuong(cfg.apk_kich_thuoc)})` : ""}
                      </span>
                    </div>
                  ) : (
                    <p className="cc-note">Chưa tải bản Android nào lên.</p>
                  )}
                  <div className="cc-app-tai">
                    <input
                      ref={oTep}
                      type="file"
                      accept=".apk,application/vnd.android.package-archive"
                      className="cc-app-tep"
                      aria-label="Tệp APK"
                      onChange={(e) => setTep(e.target.files?.[0] ?? null)}
                    />
                    <input
                      className="input cc-app-o cc-app-o--ngan"
                      value={phienBanApk}
                      onChange={(e) => setPhienBanApk(e.target.value)}
                      placeholder="Phiên bản, ví dụ 1.0.2"
                      aria-label="Phiên bản của tệp APK"
                      maxLength={20}
                    />
                    <button
                      type="button"
                      className="btn btn--ghost"
                      disabled={busy || !tep || !phienBanApkHopLe}
                      onClick={() => void taiApk()}
                    >
                      {cfg.co_apk ? "Tải bản mới lên" : "Tải lên"}
                    </button>
                  </div>
                </section>

                <section className="cc-app-khoi" aria-label="Link trang tải app">
                  <h3 className="cc-app-h3">Link trang tải app</h3>
                  <div className="cc-app-tai">
                    <input className="input cc-app-o" readOnly value={linkTaiApp} aria-label="Link trang tải app" onFocus={(e) => e.currentTarget.select()} />
                    <button type="button" className="btn btn--ghost" onClick={() => void saoChep()}>
                      Sao chép
                    </button>
                  </div>
                  <span className="cc-note">Gửi link này cho nhân viên, mở được khi chưa đăng nhập.</span>
                </section>
              </>
            )}
          </div>
          <footer className="ns-modal__foot" style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Đóng
            </button>
          </footer>
        </div>
      </div>

      <ConfirmDialog
        open={hoiBat}
        title="Bật bắt buộc chấm công bằng app?"
        message="Điện thoại chưa cài app sẽ không chấm công được. Hãy chắc mọi người đã cài app trước khi bật."
        confirmLabel="Bật"
        cancelLabel="Thôi"
        danger
        busy={busy}
        onConfirm={() => void datCongTac(true)}
        onCancel={() => setHoiBat(false)}
      />
    </>
  );
}
