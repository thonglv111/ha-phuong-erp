// TỜ IN phiếu xuất kho, hai mẫu — phần TRÌNH BÀY, không biết dữ liệu từ đâu tới. Hai nơi dùng: ngăn đơn
// hàng (một yêu cầu giao) và phiếu giao hàng (một hay nhiều đơn).
import { useEffect, useState } from "react";
import { PrintSheet } from "../../../components/PrintSheet";
import { useLaDienThoai } from "../../../utils/dienThoai";
import { COMPANY } from "../../../constants/company";
import { amountInWords } from "../../../utils/format";
import "./phieu-xuat-ban-hang.css";

type Mau = "co_gia" | "khong_gia";

export interface DongToIn {
  key: string;
  maHang: string;
  ten: string;
  /** Số đơn ghi sau tên khi phiếu gộp nhiều đơn; không cho gãy ở dấu gạch. */
  donSo?: string;
  donViTinh: string;
  /** Số đã yêu cầu giao; dòng 0 mà cũng không xuất thì không in. */
  yeuCau: number;
  /** Số khách thực nhận — mẫu có giá là biên bản giao (#34). */
  khachNhan: number;
  /** Số kho thực xuất — mẫu 02-VT là chứng từ kho. */
  khoXuat: number;
  /** Tiền trước thuế và thuế của `khachNhan`. */
  thanhTien: number;
  tienVat: number;
  vatPct: number | null;
}

export interface DuLieuToIn {
  soPhieu: string;
  /** Mã phiếu giao hàng, để tờ khách ký đối được với phiếu giao. */
  phieuGiao?: string | null;
  ngay: string | null;
  nguoiMua: string | null;
  khach: string;
  khachDiaChi: string | null;
  khachDienThoai: string | null;
  khachMaSoThue: string | null;
  dienGiai: string;
  banHang: string;
  /** Chỉ bản cài Hà Phương gửi; có thì in ở cả hai mẫu. */
  bienSoXe?: string | null;
  dong: DongToIn[];
}

// Số kiểu MISA: tiền nguyên đồng, số lượng 2 số lẻ, đơn giá 3 số lẻ.
const tien = (n: number): string => Math.round(n || 0).toLocaleString("vi-VN");
const sl2 = (n: number): string => n.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const gia3 = (n: number): string => n.toLocaleString("vi-VN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const slTron = (n: number): string => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/** "Ngày 29 tháng 8 năm 2026" — đúng cách MISA ghi trên đầu phiếu. */
function ngayChu(v: string | null | undefined): string {
  const d = v ? new Date(v) : null;
  if (!d || isNaN(d.getTime())) return "Ngày ..... tháng ..... năm .........";
  return `Ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;
}

function Ky({ ten }: { ten: string }) {
  return (
    <div>
      <div className="mx-ky__ten">{ten}</div>
      <div className="mx-ky__goi-y">(Ký, họ tên)</div>
    </div>
  );
}

export function ToPhieuXuat({
  du, loi, onClose, coTien = true, mauDau = "co_gia", onIn,
}: {
  /** Chưa tải xong thì null. */
  du: DuLieuToIn | null;
  loi: string | null;
  onClose: () => void;
  /** Người không có Xem tiền chỉ in được mẫu không giá. */
  coTien?: boolean;
  mauDau?: Mau;
  onIn?: (mau: Mau) => void;
}) {
  // Esc đóng tờ xem trước; chặn ở window (pha bắt) để ngăn nằm dưới không đóng theo.
  useEffect(() => {
    const bam = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", bam, true);
    return () => window.removeEventListener("keydown", bam, true);
  }, [onClose]);
  const [chon, setMau] = useState<Mau | null>(null);
  const mau: Mau = coTien ? (chon ?? mauDau) : "khong_gia";
  const coGia = mau === "co_gia";
  // Điện thoại thu cả tờ A4 cho vừa bề ngang nên chữ rất nhỏ: cho phóng to để đọc (giấy in không đổi).
  const dienThoai = useLaDienThoai();
  const [to, setTo] = useState(false);
  const lopTo = to ? " is-to" : "";
  const chonMau = coTien || dienThoai ? (
    <>
      {coTien && (
        <div className="ps-chon-mau" role="group" aria-label="Chọn mẫu in">
          <button type="button" aria-pressed={coGia} onClick={() => setMau("co_gia")}>Có giá</button>
          <button type="button" aria-pressed={!coGia} onClick={() => setMau("khong_gia")}>Không giá (02-VT)</button>
        </div>
      )}
      {dienThoai && (
        <div className="ps-chon-mau">
          <button type="button" onClick={() => setTo((x) => !x)}>{to ? "Thu nhỏ" : "Phóng to"}</button>
        </div>
      )}
    </>
  ) : undefined;
  const tieuDe = coGia ? "PHIẾU XUẤT KHO BÁN HÀNG" : "PHIẾU XUẤT KHO";

  if (!du) {
    return (
      <PrintSheet title={tieuDe} onClose={onClose} canPrint={false} chonMau={chonMau} boDauTrang>
        <p className="mx-tai">{loi ?? "Đang tải phiếu xuất…"}</p>
      </PrintSheet>
    );
  }

  const dong = du.dong
    .map((g) => ({ ...g, xuat: coGia ? g.khachNhan : g.khoXuat }))
    .filter((g) => g.yeuCau > 0 || g.xuat > 0);
  const tienHang = Math.round(dong.reduce((a, g) => a + g.thanhTien, 0));
  const tienVat = Math.round(dong.reduce((a, g) => a + g.tienVat, 0));
  const tongTien = tienHang + tienVat;
  const tongXuat = dong.reduce((a, g) => a + g.xuat, 0);
  const cacVat = [...new Set(dong.map((g) => g.vatPct))];
  const thueSuat = cacVat.length === 1 && cacVat[0] ? `${cacVat[0]}%` : "";
  const soPhieu = du.soPhieu;
  const khach = du.khach;

  const congTy = (
    <div className="mx-cty">
      <div>{COMPANY.name}</div>
      <div>{COMPANY.address}</div>
    </div>
  );

  return (
    <PrintSheet title={tieuDe} docNo={soPhieu} onClose={onClose} chonMau={chonMau} boDauTrang
      onPrint={() => onIn?.(mau)}>
      {coGia ? (
        <div className={`mx${lopTo}`}>
          {congTy}
          <div className="mx-tieu-de">
            <h1>PHIẾU XUẤT KHO BÁN HÀNG</h1>
            <div className="mx-ngay">{ngayChu(du.ngay)}</div>
            <div className="mx-so">Số: {soPhieu}</div>
            {du.phieuGiao && <div className="mx-so">Phiếu giao: {du.phieuGiao}</div>}
          </div>
          <div className="mx-dau">
            <div className="mx-dong-tt">
              <div><span>Người mua:</span>{du.nguoiMua ? <span>{du.nguoiMua}</span> : <span className="mx-cham" />}</div>
              <div><span>Tên khách hàng:</span><span>{khach}</span></div>
              <div><span>Địa chỉ:</span><span>{du.khachDiaChi ?? ""}</span></div>
              <div><span>Điện thoại:</span>{du.khachDienThoai ? <span>{du.khachDienThoai}</span> : <span className="mx-cham" />}</div>
              <div><span>Mã số thuế:</span><span>{du.khachMaSoThue ?? ""}</span></div>
              <div><span>Diễn giải:</span><span>{du.dienGiai}</span></div>
              <div><span>Nhân viên bán hàng:</span><span>{du.banHang}</span></div>
              {du.bienSoXe && <div><span>Biển số xe:</span><span>{du.bienSoXe}</span></div>}
            </div>
            <div className="mx-no-co">
              <div>Nợ: ..........</div>
              <div>Có: ..........</div>
              <div>Loại tiền: VND</div>
            </div>
          </div>
          <table className="mx-bang">
            <colgroup>
              <col style={{ width: "8%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "22%" }} />
              <col style={{ width: "13%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "17%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>STT</th>
                <th>Mã hàng</th>
                <th>Tên hàng</th>
                <th>Đơn vị tính</th>
                <th>Số lượng</th>
                <th>Đơn giá</th>
                <th>Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {dong.map((g, i) => (
                <tr key={g.key}>
                  <td className="c">{i + 1}</td>
                  <td>{g.maHang}</td>
                  <td>{g.ten}{g.donSo && <> <span className="mx-don">({g.donSo})</span></>}</td>
                  <td>{g.donViTinh}</td>
                  <td className="r">{sl2(g.xuat)}</td>
                  <td className="r">{gia3(g.xuat > 0 ? g.thanhTien / g.xuat : 0)}</td>
                  <td className="r">{tien(g.thanhTien)}</td>
                </tr>
              ))}
              <tr className="mx-dam">
                <td colSpan={6}>Cộng</td>
                <td className="r">{tien(tienHang)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="mx-trang" />
                <td colSpan={3}>Cộng tiền hàng:</td>
                <td className="r mx-dam">{tien(tienHang)}</td>
              </tr>
              <tr>
                <td colSpan={3}>Thuế suất GTGT: {thueSuat}</td>
                <td colSpan={3}>Tiền thuế GTGT:</td>
                <td className="r mx-dam">{tienVat > 0 ? tien(tienVat) : ""}</td>
              </tr>
              <tr>
                <td colSpan={3} className="mx-trang" />
                <td colSpan={3}>Tổng tiền thanh toán:</td>
                <td className="r mx-dam">{tien(tongTien)}</td>
              </tr>
            </tbody>
          </table>
          <div className="mx-dong">Số tiền viết bằng chữ: <b><i>{amountInWords(tongTien)}.</i></b></div>
          <div className="mx-dong mx-dong--cham"><span>Số chứng từ gốc kèm theo:</span><span className="mx-cham" /></div>
          <div className="mx-ngay-ky">Ngày ..... tháng ..... năm .........</div>
          <div className="mx-ky mx-ky--3">
            <Ky ten="Người Lập" />
            <Ky ten="Người Nhận hàng" />
            <Ky ten="NV Giao hàng" />
          </div>
        </div>
      ) : (
        <div className={`mx${lopTo}`}>
          <div className="mx-dau-02">
            {congTy}
            <div className="mx-mau-so">
              <div><b>Mẫu số: 02-VT</b></div>
              <i>(Ban hành theo QĐ số 15/2006/QĐ-BTC<br />ngày 20/03/2006 của Bộ trưởng BTC)</i>
            </div>
          </div>
          <div className="mx-tieu-de mx-tieu-de--02">
            <h1>PHIẾU XUẤT KHO</h1>
            <div className="mx-ngay">{ngayChu(du.ngay)}</div>
            {du.phieuGiao && <div className="mx-ngay">Phiếu giao: {du.phieuGiao}</div>}
            <div className="mx-so-02">
              <span>Số: {soPhieu}</span>
              <span className="mx-no-co-02">Nợ: ..........<br />Có: ..........</span>
            </div>
          </div>
          <div className="mx-dong-02">
            <div><span>- Họ tên người nhận hàng:</span><span>{khach}</span></div>
            <div><span>- Địa chỉ (bộ phận):</span><span>{du.khachDiaChi ?? ""}</span></div>
            <div><span>- Lý do xuất kho:</span><span>Xuất kho bán hàng {khach}</span></div>
            {du.bienSoXe && <div><span>- Biển số xe:</span><span>{du.bienSoXe}</span></div>}
          </div>
          <table className="mx-bang">
            <colgroup>
              <col style={{ width: "8%" }} />
              <col style={{ width: "26%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "10%" }} />
            </colgroup>
            <thead>
              <tr>
                <th rowSpan={2}>STT</th>
                <th rowSpan={2}>Tên, nhãn hiệu, quy cách, phẩm chất vật tư, dụng cụ, sản phẩm, hàng hóa</th>
                <th rowSpan={2}>Đơn vị tính</th>
                <th colSpan={2}>Số lượng</th>
                <th rowSpan={2}>Đơn giá</th>
                <th rowSpan={2}>Thành tiền</th>
                <th rowSpan={2}>Ghi chú</th>
              </tr>
              <tr>
                <th>Thực xuất</th>
                <th>Bù hao</th>
              </tr>
              <tr>
                {["A", "B", "C", "1", "2", "3", "4", "5"].map((k) => <th key={k}>{k}</th>)}
              </tr>
            </thead>
            <tbody>
              {dong.map((g, i) => (
                <tr key={g.key}>
                  <td className="c">{i + 1}</td>
                  <td>{g.ten}{g.donSo && <> <span className="mx-don">({g.donSo})</span></>}</td>
                  <td>{g.donViTinh}</td>
                  <td className="r">{sl2(g.xuat)}</td>
                  <td />
                  <td />
                  <td />
                  <td />
                </tr>
              ))}
              <tr className="mx-dam">
                <td />
                <td className="c">Cộng</td>
                <td />
                <td className="r">{slTron(tongXuat)}</td>
                <td />
                <td />
                <td />
                <td />
              </tr>
            </tbody>
          </table>
          <div className="mx-dong mx-dong--cham"><span>- Tổng số tiền (Viết bằng chữ):</span><span className="mx-cham" /></div>
          <div className="mx-dong mx-dong--cham"><span>- Số chứng từ gốc kèm theo:</span><span className="mx-cham" /></div>
          <div className="mx-ky mx-ky--5">
            <Ky ten="Người lập phiếu" />
            <Ky ten="Người nhận hàng" />
            <Ky ten="Thủ kho" />
            <Ky ten="NV Giao hàng" />
            <Ky ten="NV Bán hàng" />
          </div>
        </div>
      )}
    </PrintSheet>
  );
}
