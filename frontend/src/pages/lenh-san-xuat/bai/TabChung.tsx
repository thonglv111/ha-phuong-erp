// Tab Thông tin chung của bài: các lệnh trong bài, ô tách sau bước, ghi chú, người phụ trách.
import type { LsxDetail } from "../../../api/client";
import type { BaiTrongLenh } from "../../../api/lsxGhep";
import { Select } from "../../../components/Select";
import { classHan, ngay, num } from "../../keHoachSxShared";
import { nhanDonVi } from "../../lsxBuoc";
import { luaChonTach, type NhapBai } from "./bai";

export function TabChung({ d, lenhs, n, canSua, coRut, dangRut, onSua, onMoLenh, onRut }: {
  d: BaiTrongLenh;
  lenhs: LsxDetail[];
  n: NhapBai;
  canSua: boolean;
  /** Còn nút Rút cả khi trang đang bận, để dòng đang rút báo được là đang chạy. */
  coRut: boolean;
  dangRut: number | null;
  onSua: (p: Partial<NhapBai>) => void;
  onMoLenh: (id: number) => void;
  onRut: (lsxId: number, ma: string) => void;
}) {
  const tach = luaChonTach(d);
  const sale = [...new Set(lenhs.map((l) => l.sale_name).filter((x): x is string => !!x))];
  const nguoi = [...new Set(lenhs.map((l) => l.nguoi_phu_trach_ten).filter((x): x is string => !!x))];
  return (
    <>
      <div className="khsx-spec__card">
        <div className="khsx-spec__card-head">
          <h4 className="khsx-spec__title">Các lệnh trong bài</h4>
        </div>
        <div className="khsx-spec__card-body">
          <div className="khsx-vl__khung gb-bang-khung">
            <table className="khsx-vl__bang gb-bang">
              <thead>
                <tr>
                  <th>Lệnh</th>
                  <th>Sản phẩm</th>
                  <th>Khách hàng</th>
                  <th>Đơn</th>
                  <th className="is-phai">Số lượng đặt</th>
                  <th>Hạn giao</th>
                  <th className="is-phai">Con trên tờ</th>
                  <th className="is-phai">Dự kiến ra</th>
                  <th className="is-phai">Dư</th>
                  {coRut && <th><span className="sr-only">Thao tác</span></th>}
                </tr>
              </thead>
              <tbody>
                {d.thanh_vien.map((t) => {
                  const l = lenhs.find((x) => x.id === t.lsx_id);
                  const dv = nhanDonVi(t.don_vi_tinh ?? "");
                  const con = n.so_con[t.lsx_id] ?? "";
                  const doi = con !== (t.so_con_tren_to ? String(t.so_con_tren_to) : "");
                  // Số ra và số dư do máy chủ tính: đang sửa số con thì chờ lưu, chưa khai thì để trống.
                  const so = (v: number) => (doi ? <span className="khsx-muted">Tính khi lưu</span>
                    : t.so_con_tren_to > 0 && <><span className="khsx-num">{num(v)}</span> <span className="khsx-rt__dv">{dv}</span></>);
                  return (
                    <tr key={t.lsx_id}>
                      <td data-nhan="Lệnh">
                        <button type="button" className="khsx-xlink" onClick={() => onMoLenh(t.lsx_id)}>{t.lsx_ma}</button>
                      </td>
                      <td data-nhan="Sản phẩm">{t.lsx_ten}</td>
                      <td data-nhan="Khách hàng">{t.customer_name}</td>
                      <td data-nhan="Đơn">{l?.order_no}</td>
                      <td data-nhan="Số lượng đặt" className="is-phai">
                        <span className="khsx-num">{num(t.so_luong_dat)}</span> <span className="khsx-rt__dv">{dv}</span>
                      </td>
                      <td data-nhan="Hạn giao">
                        {t.han_giao_khach && <span className={classHan(t.han_giao_khach)}>{ngay(t.han_giao_khach)}</span>}
                      </td>
                      <td data-nhan="Con trên tờ" className="is-phai">
                        {canSua ? (
                          <input
                            id={`gb-con-${t.lsx_id}`}
                            className="khsx-input-std gb-con-o"
                            inputMode="numeric"
                            maxLength={4}
                            aria-label={`Số con của ${t.lsx_ma} trên một tờ in`}
                            value={con}
                            onChange={(e) => {
                              const v = e.target.value.trim();
                              if (/^\d*$/.test(v)) onSua({ so_con: { ...n.so_con, [t.lsx_id]: v.replace(/^0+/, "") } });
                            }}
                          />
                        ) : t.so_con_tren_to > 0 && <span className="khsx-num">{num(t.so_con_tren_to)}</span>}
                      </td>
                      <td data-nhan="Dự kiến ra" className="is-phai">{so(t.san_luong_du_kien)}</td>
                      <td data-nhan="Dư" className="is-phai">{so(t.du)}</td>
                      {coRut && (
                        <td className="is-phai">
                          <button
                            type="button"
                            className="khsx-xlink"
                            aria-label={`Rút ${t.lsx_ma} khỏi bài`}
                            aria-busy={dangRut === t.lsx_id}
                            disabled={!canSua}
                            onClick={() => onRut(t.lsx_id, t.lsx_ma ?? "")}
                          >
                            {dangRut === t.lsx_id ? "Đang rút" : "Rút"}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {tach.length > 0 && (
            <div className="khsx-field gb-tach">
              <span className="khsx-field__label">Tách sau bước</span>
              <Select
                portal
                className="khsx-select-std"
                ariaLabel="Tách sau bước"
                disabled={!canSua}
                options={tach}
                value={n.tach_sau_cong_doan_id ?? tach[0].value}
                onChange={(v) => onSua({ tach_sau_cong_doan_id: v === tach[0].value ? null : v })}
              />
            </div>
          )}
        </div>
      </div>

      <div className="khsx-spec__card">
        <div className="khsx-spec__card-head">
          <h4 className="khsx-spec__title">Thông tin kế hoạch</h4>
        </div>
        <div className="khsx-spec__card-body">
          <label className="khsx-field khsx-field--wide">
            <span className="khsx-field__label">Ghi chú kế hoạch</span>
            <textarea rows={3} value={n.ghi_chu} readOnly={!canSua} onChange={(e) => onSua({ ghi_chu: e.target.value })} />
          </label>
          {(sale.length > 0 || nguoi.length > 0) && (
            <dl className="gb-nguoi">
              {sale.length > 0 && <div><dt>Kinh doanh phụ trách</dt>{sale.map((x) => <dd key={x}>{x}</dd>)}</div>}
              {nguoi.length > 0 && <div><dt>Người phụ trách bài</dt>{nguoi.map((x) => <dd key={x}>{x}</dd>)}</div>}
            </dl>
          )}
        </div>
      </div>
    </>
  );
}
