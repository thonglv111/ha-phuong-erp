// Ô số nhóm nghìn kiểu Việt; phần thập phân gõ bằng dấu phẩy.
import { OGoDinhDang } from "../../../components/OGoDinhDang";

export function OSo({ value, onChange, nhan, khoa }: {
  value: number | null;
  onChange: (v: number | null) => void;
  nhan: string;
  khoa?: boolean;
}) {
  const chu = value === null ? "" : value.toLocaleString("vi-VN", { maximumFractionDigits: 4 });
  return (
    <OGoDinhDang className="input qtl__o-so" inputMode="decimal" aria-label={nhan} disabled={khoa} value={chu}
      onChange={(e) => {
        const sach = e.target.value.replace(/[^\d,-]/gu, "").replace(",", ".");
        const so = Number(sach);
        onChange(sach === "" || !Number.isFinite(so) ? null : so);
      }} />
  );
}
