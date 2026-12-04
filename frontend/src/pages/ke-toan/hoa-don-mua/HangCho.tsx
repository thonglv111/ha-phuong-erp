/** Hộp "Đã nhận chưa có hóa đơn" (04/12/2026): đợt giao đã nhận mà chưa ghi hóa đơn mua, mỗi nhà cung cấp
 *  một dòng. Nút Ghi mở ngăn ghi vào thẳng Bước 1 với nhà cung cấp và mọi dòng đợt đã tích sẵn. Ghi đủ thì
 *  nhà cung cấp tự rụng khỏi đây. */
import type { HoaDonMuaHangCho } from "../../../api/client";
import { soVN } from "../../../components/LuoiDs";
import { ngay } from "../shared/dinhDang";
import { NganPhai } from "../shared/NganPhai";

export function HangCho({ ds, loi, coGhi, onGhi, onDong }: {
  ds: HoaDonMuaHangCho[] | null;
  loi: string | null;
  /** Có ô Thêm của module ⇒ có nút Ghi. */
  coGhi: boolean;
  onGhi: (k: HoaDonMuaHangCho) => void;
  onDong: () => void;
}) {
  return (
    <NganPhai duongDan="Hóa đơn mua" tieuDe="Đã nhận chưa có hóa đơn" onDong={onDong}>
      <p className="hdb-dan">
        Đợt giao đã nhận mà chưa ghi hóa đơn mua. Ghi đủ thì nhà cung cấp tự rụng khỏi đây.
      </p>
      {loi ? (
        <p className="kt-o__loi" role="alert">{loi}</p>
      ) : ds === null ? (
        <p className="lds-mu">Đang tải…</p>
      ) : ds.length === 0 ? (
        <p className="lds-mu">Không còn đợt nào chờ ghi hóa đơn.</p>
      ) : (
        <div className="lds-bang">
          <table className="lds-g" aria-label="Nhà cung cấp có đợt đã nhận chưa ghi hóa đơn" style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th>Nhà cung cấp</th>
                <th className="n">Số đợt</th>
                <th className="n">Giá trị chưa ghi</th>
                <th>Nhận sớm nhất</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ds.map((k) => (
                <tr key={k.supplier_id}>
                  <td title={k.supplier_name}>{k.supplier_name}</td>
                  <td className="n">{soVN(k.so_dot)}</td>
                  <td className="n">{soVN(k.gia_tri_chua_ghi)}</td>
                  <td>{ngay(k.ngay_nhan_som_nhat)}</td>
                  <td>
                    {coGhi && (
                      <button type="button" className="kt-btn kt-btn--nho" aria-label={`Ghi hóa đơn cho ${k.supplier_name}`}
                        onClick={() => onGhi(k)}>
                        Ghi
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </NganPhai>
  );
}
