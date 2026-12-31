// Người quản lý từng kho — chỉ In Hà Phương (cờ `dieu_chuyen_hai_buoc`, docs/design-ha-phuong-30-11-2026.md
// phần 5). Nằm đầu tab "Vị trí kho" của ngăn Khai báo kho. Kho đã khai người quản lý thì chỉ những người
// này lập, ghi sổ phiếu của kho và nhận hàng điều chuyển tới; để trống thì như cũ. Đổi là lưu ngay.
import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

import { ApiError, api, type KhoDen, type NguoiQuanLyKho } from "../api/client";
import type { Row } from "../api/rebuildCatalog";
import { useAuth } from "../auth/useAuth";
import { useCan, useTat } from "../auth/permissions";
import { Button } from "../components/Button";
import { Select } from "../components/Select";
import { KhoViTriPanel } from "./KhoViTriPanel";

/** Người đang đăng nhập có lập, ghi sổ phiếu ở kho này được không. Cờ tắt (Sao Việt Nhật) thì luôn được,
 *  không gọi máy chủ. Đang hỏi thì coi như chưa được, để nút không hiện rồi lại biến mất. */
export function useLamDuocOKho(khoId: number | null): boolean {
  const { token } = useAuth();
  const tat = useTat();
  const tatCo = tat("dieu_chuyen_hai_buoc");
  const [lamDuoc, setLamDuoc] = useState<boolean | null>(null);
  useEffect(() => {
    if (tatCo || !token || khoId == null) return;
    let huy = false;
    setLamDuoc(null);
    api.kho.quanLy.toiLamDuoc(token, khoId)
      .then((r) => { if (!huy) setLamDuoc(r.lam_duoc); })
      .catch(() => { if (!huy) setLamDuoc(true); });
    return () => { huy = true; };
  }, [tatCo, token, khoId]);
  return tatCo || lamDuoc === true;
}

/** Chuyển kho phải chờ kho nhận bấm nhập (In Hà Phương trước 31/12/2026). Bật `kho_gon` thì chuyển là sang luôn. */
export function useDieuChuyenHaiBuoc(): boolean {
  const tat = useTat();
  return !tat("dieu_chuyen_hai_buoc") && tat("kho_gon");
}

const KHONG_KHO: KhoDen[] = [];

/** Các kho chuyển hàng của kho này sang được. Bản cài thường: mọi kho khác, khi lập được phiếu ở kho này.
 *  Kho gọn (In Hà Phương): máy chủ trả, người giữ kho đi hay kho đến đều chuyển được. */
export function useKhoDen(khoId: number | null, lamDuoc: boolean, moiKho: KhoDen[]): KhoDen[] {
  const { token } = useAuth();
  const gon = !useTat()("kho_gon");
  const [ds, setDs] = useState<KhoDen[]>(KHONG_KHO);
  useEffect(() => {
    if (!gon || !token || khoId == null) return;
    let huy = false;
    setDs(KHONG_KHO);
    api.kho.quanLy.chuyenSang(token, khoId)
      .then((r) => { if (!huy) setDs(r.kho_den); })
      .catch(() => undefined);
    return () => { huy = true; };
  }, [gon, token, khoId]);
  if (gon) return ds;
  return lamDuoc ? moiKho.filter((w) => w.id !== khoId) : KHONG_KHO;
}

/** Nội dung tab mở rộng của Khai báo kho: cờ tắt (Sao Việt Nhật) thì chỉ có vị trí như cũ. */
export function KhoTabViTriQuanLy({ kho }: { kho: Row | null }) {
  const tat = useTat();
  if (tat("dieu_chuyen_hai_buoc")) return <KhoViTriPanel kho={kho} />;
  return (
    <div className="kql-tab">
      <KhoQuanLyPanel kho={kho} />
      <h3 className="rc-sec__title">Vị trí cất</h3>
      <KhoViTriPanel kho={kho} />
    </div>
  );
}

function KhoQuanLyPanel({ kho }: { kho: Row | null }) {
  const { token } = useAuth();
  const can = useCan();
  const coSua = can("dm_kho_hang", "update");
  const khoId = kho ? Number(kho.id) : null;

  const [ds, setDs] = useState<NguoiQuanLyKho | null>(null);
  const [chon, setChon] = useState<number | null>(null);
  const [ban, setBan] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const gon = !useTat()("kho_gon");

  const nap = useCallback(() => {
    if (!token || khoId == null) return;
    api.kho.quanLy.get(token, khoId).then(setDs).catch(() => setDs(null));
  }, [token, khoId]);

  useEffect(() => { nap(); }, [nap]);

  if (khoId == null) return null;

  async function luu(ids: number[]) {
    if (!token || khoId == null) return;
    setBan(true); setErr(null);
    try {
      setDs(await api.kho.quanLy.put(token, khoId, ids));
      setChon(null);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Không lưu được người quản lý.");
    } finally {
      setBan(false);
    }
  }

  const dang = ds?.dang_chon ?? [];
  const conLai = (ds?.ung_vien ?? []).filter((u) => !dang.some((d) => d.id === u.id));

  return (
    <section className="kvt">
      <h3 className="rc-sec__title">Người quản lý kho</h3>
      <p className="kvt__ghi">
        {gon
          ? "Chỉ những người này lập phiếu, ghi sổ và chuyển hàng của kho. Để trống thì ai có quyền Kho cũng làm được."
          : "Chỉ những người này lập và ghi sổ phiếu của kho, nhận hàng điều chuyển tới. Để trống thì ai có quyền Kho cũng làm được."}
      </p>
      {err && <div className="banner banner--error">{err}</div>}
      {dang.length === 0 ? (
        <p className="kvt__trong">Chưa khai người quản lý.</p>
      ) : (
        <ul className="kvt__ds" aria-label="Người quản lý kho">
          {dang.map((u) => (
            <li key={u.id} className="kvt__dong kql__dong">
              <span className="kvt__ma">{u.name}</span>
              {coSua && (
                <button
                  type="button"
                  className="kvt__xoa"
                  aria-label={`Bỏ ${u.name} khỏi người quản lý`}
                  title="Bỏ khỏi người quản lý"
                  disabled={ban}
                  onClick={() => luu(dang.filter((d) => d.id !== u.id).map((d) => d.id))}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {coSua && (
        <div className="kvt__them">
          <Select<number | null>
            className="kvt__o-ma"
            ariaLabel="Chọn người quản lý thêm"
            placeholder="Chọn tài khoản"
            searchable
            disabled={ban}
            value={chon}
            options={conLai.map((u) => ({ value: u.id, label: u.name }))}
            onChange={setChon}
          />
          <Button type="button" variant="secondary" disabled={ban || chon == null}
            onClick={() => chon != null && luu([...dang.map((d) => d.id), chon])}>
            Thêm
          </Button>
        </div>
      )}
    </section>
  );
}
