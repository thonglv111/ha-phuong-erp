// "Xem theo người": lưới ảnh một tháng của một nhân viên, nạp thêm theo trang khi cuộn tới đáy.
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { anhNho, api, assetUrl, type AnhMauKhuonMat, type AttendanceLog } from "../../../../api/client";
import { MonthPicker } from "../../../../components/MonthPicker";
import { Select, type SelectOption } from "../../../../components/Select";
import { AnhCham, ChipNhan } from "../components/AnhChamCong";
import { XemAnhChamModal } from "../modals/XemAnhChamModal";
import { NHAN_LOC } from "../dieu-kien-cham-cong";
import { CHU_KHONG_ANH, cacNhan, chuaTungCoAnh, gioNgayVN, khoangThang, ngayCoThu } from "../shared/nhanMat";

const CO_TRANG = 60;
const MOI_NHAN = NHAN_LOC.map((n) => n.value);

export function AnhTheoNguoi({
  token,
  employeeId,
  tenNguoi,
  thang: thangDau,
  onQuayLai,
}: {
  token: string;
  employeeId: number;
  tenNguoi: string;
  /** "YYYY-MM" mở đầu. */
  thang: string;
  onQuayLai: () => void;
}) {
  const [nv, setNv] = useState(employeeId);
  const [thang, setThang] = useState(thangDau);
  const [items, setItems] = useState<AttendanceLog[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loi, setLoi] = useState(false);
  const [dangTai, setDangTai] = useState(false);
  const [xemId, setXemId] = useState<number | null>(null);
  const [chiNhan, setChiNhan] = useState(false);
  const [mau, setMau] = useState<{ nv: number; anh: AnhMauKhuonMat } | null>(null);
  const [lanMau, setLanMau] = useState(0);
  const [nguoi, setNguoi] = useState<SelectOption<number>[]>([{ value: employeeId, label: tenNguoi }]);

  useEffect(() => {
    api.attendance
      .locLogs(token, "nhan_vien")
      .then((r) => {
        const ds = r.map((o) => ({ value: o.id, label: o.ten }));
        setNguoi(ds.some((o) => o.value === employeeId) ? ds : [{ value: employeeId, label: tenNguoi }, ...ds]);
      })
      .catch(() => {});
  }, [token, employeeId, tenNguoi]);

  useEffect(() => {
    let con = true;
    api.attendance
      .anhMau(token, nv)
      .then((anh) => con && setMau({ nv, anh }))
      .catch(() => {});
    return () => {
      con = false;
    };
  }, [token, nv, lanMau]);
  const mauNay = mau?.nv === nv ? mau.anh : undefined;

  /** `luot` đổi khi đổi người / tháng: phản hồi của lưới cũ về muộn thì bỏ. */
  const kho = useRef({ luot: 0, trang: 0, dang: false, ds: [] as AttendanceLog[], tong: 0 });

  /** Nạp trang kế; trả về các lượt vừa thêm. */
  const napThem = useCallback(async (): Promise<AttendanceLog[]> => {
    const k = kho.current;
    if (k.dang || (k.trang > 0 && k.ds.length >= k.tong)) return [];
    const luot = k.luot;
    k.dang = true;
    setDangTai(true);
    setLoi(false);
    try {
      const r = await api.attendance.logs(token, {
        employee_id: nv,
        ...khoangThang(thang),
        moc: "cham",
        nhan: chiNhan ? MOI_NHAN : undefined,
        page: k.trang + 1,
        size: CO_TRANG,
      });
      if (luot !== k.luot) return [];
      const daCo = new Set(k.ds.map((l) => l.id));
      const moi = r.items.filter((l) => !daCo.has(l.id));
      k.trang += 1;
      k.ds = [...k.ds, ...moi];
      // Trang rỗng = hết, dù tổng còn lệch.
      k.tong = r.items.length ? r.total : k.ds.length;
      setItems(k.ds);
      setTotal(k.tong);
      return moi;
    } catch {
      if (luot === k.luot) setLoi(true);
      return [];
    } finally {
      if (luot === k.luot) {
        k.dang = false;
        setDangTai(false);
      }
    }
  }, [token, nv, thang, chiNhan]);

  useEffect(() => {
    // Sửa tại chỗ (không thay object): lời gọi đang bay so `luot` trên chính nó.
    const k = kho.current;
    Object.assign(k, { luot: k.luot + 1, trang: 0, dang: false, ds: [], tong: 0 });
    setItems(null);
    setTotal(0);
    setXemId(null);
    void napThem();
  }, [napThem]);

  const conNua = items != null && items.length < total;
  const dayRef = useRef<HTMLButtonElement>(null);
  const soDong = items?.length ?? 0;
  useEffect(() => {
    const o = dayRef.current;
    if (!o || loi || typeof IntersectionObserver === "undefined") return;
    // Dựng lại sau mỗi trang: đáy vẫn còn trong tầm nhìn thì nạp tiếp luôn.
    const xem = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) void napThem();
    });
    xem.observe(o);
    return () => xem.disconnect();
  }, [napThem, soDong, conNua, loi]);

  const doi = (moi: (ds: AttendanceLog[]) => AttendanceLog[]) => {
    kho.current.ds = moi(kho.current.ds);
    setItems(kho.current.ds);
  };

  const viTri = items && xemId != null ? items.findIndex((l) => l.id === xemId) : -1;
  const dangXem = viTri >= 0 ? items![viTri] : null;

  async function sau() {
    if (!items) return;
    if (viTri < items.length - 1) {
      setXemId(items[viTri + 1].id);
      return;
    }
    const moi = await napThem();
    if (moi.length) setXemId(moi[0].id);
  }

  // Gom lượt theo ngày; máy chủ đã trả mới trước cũ sau.
  const theoNgay: { ngay: string; ds: AttendanceLog[] }[] = [];
  for (const l of items ?? []) {
    const ngay = ngayCoThu(l.checked_at);
    if (theoNgay[theoNgay.length - 1]?.ngay !== ngay) theoNgay.push({ ngay, ds: [] });
    theoNgay[theoNgay.length - 1].ds.push(l);
  }

  const oLuot = (l: AttendanceLog) => {
    const { time, date } = gioNgayVN(l.checked_at);
    const khongAnh = chuaTungCoAnh(l);
    const nhan = cacNhan(l);
    return (
      <li key={l.id}>
        <button
          type="button"
          className={`cc-luoi-anh__o${l.bo_luc ? " is-bo" : ""}${nhan.length ? ` co-nhan--${nhan[0].sac}` : ""}`}
          onClick={() => setXemId(l.id)}
          aria-label={`Xem ảnh ${l.employee_name ?? tenNguoi}, lượt ${time} ngày ${date}`}
        >
          <span className="cc-luoi-anh__anh">
            {khongAnh && <span>{CHU_KHONG_ANH}</span>}
            <AnhCham src={anhNho(l.anh_url)} alt="" canh={160} luoi />
          </span>
          <span className="cc-luoi-anh__chu">
            <span>{time.slice(0, 5)}</span>
            <span>{l.check_type === "in" ? "VÀO" : "RA"}</span>
          </span>
          <span className="cc-luoi-anh__nhan">
            <ChipNhan ds={nhan.filter((n) => !(khongAnh && n.chu === CHU_KHONG_ANH))} />
          </span>
        </button>
      </li>
    );
  };

  return (
    <div>
      <div className="cc-toolbar cc-theo-nguoi__thanh">
        <button type="button" className="btn btn--ghost" onClick={onQuayLai}>
          <ArrowLeft size={14} /> Quay lại nhật ký
        </button>
        <div className="cc-theo-nguoi__nguoi">
          <Select<number> ariaLabel="Nhân viên" searchable options={nguoi} value={nv} onChange={setNv} />
        </div>
        <MonthPicker ariaLabel="Chọn tháng" value={thang} onChange={(v) => v && setThang(v)} />
        <label className="cc-theo-nguoi__chi-nhan">
          <input type="checkbox" checked={chiNhan} onChange={(e) => setChiNhan(e.target.checked)} />
          <span>Chỉ lượt có nhãn</span>
        </label>
        {items && total > 0 && <span className="cc-theo-nguoi__so">{total} lượt</span>}
      </div>

      <div className="cc-theo-nguoi__than">
        {/* Ảnh mẫu đứng yên khi cuộn (cột trái; điện thoại ở đầu), để so với từng lượt. */}
        <figure className="cc-theo-nguoi__mau">
          <div className="cc-theo-nguoi__mau-anh">
            {mauNay && !mauNay.anh_url && <span>Chưa có ảnh mẫu</span>}
            <AnhCham key={mauNay?.anh_url} src={assetUrl(mauNay?.anh_url)} alt="Ảnh mẫu" canh={120} />
          </div>
          <figcaption>Ảnh mẫu</figcaption>
        </figure>
        <div className="cc-theo-nguoi__luoi">

          {items == null ? (
            !loi && (
              <ul className="cc-luoi-anh" aria-busy="true" aria-label="Đang tải ảnh">
                {Array.from({ length: 12 }, (_, i) => (
                  <li key={i} className="cc-luoi-anh__cho" />
                ))}
              </ul>
            )
          ) : items.length === 0 ? (
            <p className="ns__empty">
              {chiNhan ? "Tháng này không có lượt nào mang nhãn." : "Tháng này chưa có lượt chấm nào."}
            </p>
          ) : (
            theoNgay.map((n) => (
              <section key={n.ngay} className="cc-theo-nguoi__ngay">
                <h3>{n.ngay}</h3>
                <ul className="cc-luoi-anh">{n.ds.map(oLuot)}</ul>
              </section>
            ))
          )}

          {loi && (
            <div className="banner banner--error" role="alert">
              Không tải được ảnh. <button type="button" className="btn btn--ghost" onClick={() => void napThem()}>Thử lại</button>
            </div>
          )}
          {conNua && !loi && (
            <button ref={dayRef} type="button" className="btn btn--ghost cc-theo-nguoi__them" disabled={dangTai}
              onClick={() => void napThem()}>
              {dangTai ? "Đang tải…" : "Tải thêm"}
            </button>
          )}
        </div>
      </div>

      {dangXem && (
        <XemAnhChamModal
          token={token}
          log={dangXem}
          thuTu={viTri + 1}
          tong={total}
          keBen={[items![viTri - 1], items![viTri + 1]].filter(Boolean)}
          coTruoc={viTri > 0}
          coSau={viTri < items!.length - 1 || conNua}
          dangChuyen={dangTai}
          onTruoc={() => setXemId(items![viTri - 1].id)}
          onSau={() => void sau()}
          onDong={() => setXemId(null)}
          onDoiLuot={(moi) => doi((ds) => ds.map((l) => (l.id === moi.id ? moi : l)))}
          onDoiMau={(id) => {
            setLanMau((n) => n + 1);
            doi((ds) =>
              ds.map((l) =>
                l.employee_id === id && l.anh_url ? { ...l, mat_ket_qua: "cho", mat_giong_ten: null } : l,
              ),
            );
          }}
        />
      )}
    </div>
  );
}
