// Hai nút "Xuất MISA" / "Nhập từ MISA" của màn có dữ liệu đi qua lại với MISA (30/11/2026,
// docs/spec-dong-bo-misa.md). File xuất theo đúng khuôn MISA; nhập dùng hộp Nhập Excel chung.
import { useState } from "react";
import { Download, UploadCloud } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { useCan, useTat } from "../auth/permissions";
import { misa, type DuongMisa } from "../api/misa";
import { ApiError } from "../api/client";
import { ImportExcelDialog } from "./ImportExcelDialog";

export function NutMisa({
  duong,
  ten,
  luat,
  coXuat,
  coNhap,
  nhanNhap = "Nhập từ MISA",
  onImported,
  onLoi,
}: {
  duong: DuongMisa;
  /** Thứ đang nhập, viết thường — vd "khách hàng". */
  ten: string;
  luat: string;
  coXuat: boolean;
  coNhap: boolean;
  nhanNhap?: string;
  onImported?: () => void;
  /** Báo lỗi xuất file theo cách của màn; không truyền thì hiện hộp thông báo của trình duyệt. */
  onLoi?: (thongBao: string) => void;
}) {
  const { token } = useAuth();
  const [mo, setMo] = useState(false);
  const [dangXuat, setDangXuat] = useState(false);
  // Bản cài tắt phân hệ `misa` (In Hà Phương) thì không hiện nút nào; router /api/misa cũng 404.
  const tatMisa = useTat()("misa");

  async function xuat() {
    if (!token || dangXuat || duong.startsWith("so-du/")) return;
    setDangXuat(true);
    try {
      const { blob, ten: tenFile } = await misa.xuat(token, duong as Exclude<DuongMisa, `so-du/${string}`>);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = tenFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e) {
      const m = e instanceof ApiError ? e.message : "Xuất file thất bại.";
      if (onLoi) onLoi(m);
      else window.alert(m);
    } finally {
      setDangXuat(false);
    }
  }

  if (tatMisa) return null;

  return (
    <>
      {coXuat && (
        <button type="button" className="lds-btn" onClick={() => void xuat()} disabled={dangXuat}>
          <Download size={14} /> {dangXuat ? "Đang xuất…" : "Xuất MISA"}
        </button>
      )}
      {coNhap && (
        <button type="button" className="lds-btn" onClick={() => setMo(true)}>
          <UploadCloud size={14} /> {nhanNhap}
        </button>
      )}
      {mo && token && (
        <ImportExcelDialog
          ten={ten}
          nguon="MISA"
          kieu="ba-buoc"
          luat={luat}
          chay={(f, mode) => misa.nhap(token, duong, f, mode)}
          onClose={() => setMo(false)}
          onImported={() => { setMo(false); onImported?.(); }}
        />
      )}
    </>
  );
}

/** Giấy và Vật tư khác dùng CHUNG một file MISA ("Danh mục vật tư") ⇒ cần quyền của cả hai danh mục. */
export function NutMisaVatTu({ onImported }: { onImported: () => void }) {
  const can = useCan();
  const docDuoc = can("dm_giay", "read") && can("dm_vat_tu", "read");
  const ghiDuoc = (["create", "update"] as const).every((a) => can("dm_giay", a) && can("dm_vat_tu", a));
  return (
    <NutMisa
      duong="vat-tu"
      ten="vật tư"
      coXuat={docDuoc}
      coNhap={ghiDuoc}
      luat={"File \"Danh mục vật tư\" (Tổng hợp tồn kho) xuất từ MISA, gồm cả giấy lẫn vật tư khác. MISA không phân "
        + "biệt hai loại nên mã MỚI phải có cột \"Loại hàng\" sau cột ĐVT, ghi \"Giấy\" hoặc \"Vật tư khác\". "
        + "Mã đã có thì cập nhật tên và ĐVT. File Xuất MISA có sẵn cột này."}
      onImported={onImported}
    />
  );
}
