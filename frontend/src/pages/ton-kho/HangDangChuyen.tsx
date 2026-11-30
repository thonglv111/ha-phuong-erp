// Hàng đang trên đường giữa hai kho — chỉ In Hà Phương (cờ `dieu_chuyen_hai_buoc`,
// docs/design-ha-phuong-30-11-2026.md phần 5). Nằm đầu tab Điều chuyển của trang một kho:
// "Chờ nhận" là hàng kho khác đã xuất sang kho này, "Đang chuyển đi" là hàng kho này đã xuất mà bên kia
// chưa nhận. Bấm dòng mở ngăn phiếu điều chuyển (Nhận hàng, Hủy). Không có tiền.
import { useEffect, useState } from "react";

import { api, type HangDangChuyen } from "../../api/client";
import { useCan, useTat } from "../../auth/permissions";
import { fmtDate } from "../../utils/format";
import { TransferDrawer } from "../KhoYeuCauPage";
import { fmtQty } from "../khoShared";
import { tenDonVi } from "../tenDonVi";
import "./hang-dang-chuyen.css";

export function HangDangChuyenKho({ token, khoId, canViewCost, onDoi }: {
  token: string; khoId: number; canViewCost: boolean; onDoi: () => void;
}) {
  const tat = useTat();
  const can = useCan();
  const bat = !tat("dieu_chuyen_hai_buoc");
  const [ds, setDs] = useState<HangDangChuyen[]>([]);
  const [lan, setLan] = useState(0);
  const [mo, setMo] = useState<number | null>(null);

  useEffect(() => {
    if (!bat) return;
    let huy = false;
    api.kho.dieuChuyen.dangChuyen(token, khoId)
      .then((r) => { if (!huy) setDs(r); })
      .catch(() => { if (!huy) setDs([]); });
    return () => { huy = true; };
  }, [bat, token, khoId, lan]);

  if (!bat || ds.length === 0) return null;
  const den = ds.filter((x) => x.kho_den_id === khoId);
  const di = ds.filter((x) => x.kho_nguon_id === khoId);

  const bang = (tieu: string, rows: HangDangChuyen[], vao: boolean) => rows.length > 0 && (
    <div className="lds-sheet hdc__khoi">
      <h2 className="hdc__tieu">{tieu} <span className="hdc__so">{rows.length}</span></h2>
      <div className="hdc__cuon">
      <table className="lds-g hdc__bang">
        <colgroup>
          <col style={{ width: 120 }} />
          <col style={{ width: 110 }} />
          <col style={{ width: 200 }} />
          <col />
          <col style={{ width: 160 }} />
          <col style={{ width: 120 }} />
        </colgroup>
        <thead>
          <tr>
            <th>Mã</th>
            <th>Ngày xuất</th>
            <th>{vao ? "Từ kho" : "Sang kho"}</th>
            <th>Mặt hàng</th>
            <th>Người xuất</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.yeu_cau_id} className="lds-dong" tabIndex={0} onClick={() => setMo(x.yeu_cau_id)}
              onKeyDown={(e) => { if (e.key === "Enter") setMo(x.yeu_cau_id); }}>
              <td>{x.yeu_cau_ma}</td>
              <td>{x.ngay_xuat ? fmtDate(x.ngay_xuat) : "—"}</td>
              <td>{(vao ? x.kho_nguon_ten : x.kho_den_ten) ?? "—"}</td>
              <td>
                {x.dong.map((d) => (
                  <div key={d.request_line_id}>{d.ten} <span className="lds-mu3">{fmtQty(d.so_luong)} {tenDonVi(d.dvt) ?? d.dvt ?? ""}</span></div>
                ))}
              </td>
              <td>{x.nguoi_xuat ?? "—"}</td>
              <td className="lds-nut">
                <button type="button" className={vao && x.co_the_nhan ? "btn btn--accent" : "lds-btn"}
                  onClick={(e) => { e.stopPropagation(); setMo(x.yeu_cau_id); }}>
                  {vao && x.co_the_nhan ? "Nhận hàng" : "Xem"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );

  return (
    <section className="hdc" aria-label="Hàng đang chuyển giữa hai kho">
      {bang("Chờ nhận", den, true)}
      {bang("Đang chuyển đi", di, false)}
      {mo != null && (
        <TransferDrawer
          key={`hdc-${mo}`}
          token={token}
          requestId={mo}
          canCreate={can("kho", "create")}
          canViewCost={canViewCost}
          onClose={() => setMo(null)}
          onChanged={() => { setLan((n) => n + 1); onDoi(); }}
        />
      )}
    </section>
  );
}
