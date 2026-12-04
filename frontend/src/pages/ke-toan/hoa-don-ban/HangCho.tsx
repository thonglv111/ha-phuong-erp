/** Hộp "Đã giao chưa ghi" (04/12/2026): lượt khách đã nhận mà chưa ghi chứng từ bán, mỗi khách một dòng.
 *  Nút Ghi mở ngăn ghi vào thẳng Bước 1 với khách và mọi lượt của khách đã tích sẵn. Ghi đủ thì lượt tự
 *  rụng khỏi đây. */
import type { HoaDonBanHangCho } from "../../../api/client";
import { soVN } from "../../../components/LuoiDs";
import { ngay } from "../shared/dinhDang";
import { NganPhai } from "../shared/NganPhai";

export function HangCho({ ds, loi, coGhi, onGhi, onDong }: {
  ds: HoaDonBanHangCho[] | null;
  loi: string | null;
  /** Có ô Thêm của module ⇒ có nút Ghi. */
  coGhi: boolean;
  onGhi: (k: HoaDonBanHangCho) => void;
  onDong: () => void;
}) {
  return (
    <NganPhai duongDan="Hóa đơn bán" tieuDe="Đã giao chưa ghi" onDong={onDong}>
      <p className="hdb-dan">
        Lượt khách đã nhận mà chưa ghi chứng từ bán. Ghi đủ thì lượt tự rụng khỏi đây.
      </p>
      {loi ? (
        <p className="kt-o__loi" role="alert">{loi}</p>
      ) : ds === null ? (
        <p className="lds-mu">Đang tải…</p>
      ) : ds.length === 0 ? (
        <p className="lds-mu">Không còn lượt nào chờ ghi.</p>
      ) : (
        <div className="lds-bang hdb-bang">
          <table className="lds-g" aria-label="Khách có lượt đã giao chưa ghi" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Khách</th>
                <th className="n">Số đơn</th>
                <th className="n">Số lượt giao</th>
                <th>Nhận sớm nhất</th>
                <th className="n">Giá trị chưa ghi</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ds.map((k) => (
                <tr key={k.customer_id}>
                  <td title={k.customer_name}>{k.customer_name}</td>
                  <td className="n">{soVN(k.so_don)}</td>
                  <td className="n">{soVN(k.so_luot)}</td>
                  <td>{k.ngay_giao_som_nhat ? ngay(k.ngay_giao_som_nhat) : null}</td>
                  <td className="n">{soVN(k.gia_tri_con)}</td>
                  <td>
                    {coGhi && (
                      <button type="button" className="kt-btn kt-btn--nho" aria-label={`Ghi chứng từ cho ${k.customer_name}`}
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
