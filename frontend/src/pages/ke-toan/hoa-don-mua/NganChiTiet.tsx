/** Ngăn CHI TIẾT một hóa đơn mua — vỏ chung `NganPhai` (kéo mép trái để nới rộng), đầu ngăn cố định, ba tab:
 *  Dòng / Đối chiếu và file / Lịch sử (04/12/2026).
 *
 *  Tiêu đề ngăn là TỔNG THANH TOÁN theo hóa đơn (số lớn, kèm số bằng chữ); phụ đề chỉ còn tên nhà cung cấp;
 *  ngày hóa đơn, hạn trả, ghi chú, người ghi nằm ở khối thông tin đầu thân.
 *  Nút ở đầu ngăn: Sửa (mở ngăn ghi ở chế độ sửa) và menu Thao tác khác có Hủy hóa đơn (bắt lý do). Hóa đơn
 *  ghi sai thì HỦY chứ không xoá. Tab Đối chiếu và file có thêm và xoá file ảnh hoặc PDF của hóa đơn (xoá
 *  file hỏi lại trước). Lỗi 409 và 422 của máy chủ hiện nguyên câu ngay trong khung vừa bấm. */
import { CircleAlert, Paperclip, Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  ApiError, anhNho, api, assetUrl, type HoaDonMua, type HoaDonMuaLichSu,
} from "../../../api/client";
import { useAuth } from "../../../auth/useAuth";
import { ConfirmDialog } from "../../../components/ConfirmDialog";
import { ChipTT } from "../../../components/LuoiDs";
import { Cum } from "../shared/Cum";
import { NHAN_TIEN, ngay, ngayGio, tien, vietSo } from "../shared/dinhDang";
import { NganPhai } from "../shared/NganPhai";
import {
  BangDaHuy, ChuSoTien, Dong, DuongDanPhieu, KhungHuyPhieu, MenuThaoTac, useHuyPhieu, useTabNho,
} from "../shared/NganPhieu";
import { TabLichSu, xepMoiNhat, type ViecLs } from "../shared/TabLichSu";
import { MAU_TT } from "./BangHoaDonMua";
import { NHAN_TRANG_THAI } from "./loc";

export type QuyenNganHDM = { sua: boolean; huy: boolean };

const TOI_DA_TEP = 10 * 1024 * 1024;

export function viecLichSu(ds: HoaDonMuaLichSu[]): ViecLs[] {
  return xepMoiNhat(ds.map((l, i) => ({
    khoa: `${i}-${l.created_at}`,
    moc: l.created_at,
    loai: /huy|cancel/i.test(l.action) ? "huy" as const : /create|tao/i.test(l.action) ? "lap" as const : "khac" as const,
    ten: l.nhan,
    chiTiet: (
      <Cum>
        {l.detail && <span>{l.detail}</span>}
        {l.actor_name && <span>{l.actor_name}</span>}
      </Cum>
    ),
  })));
}

export function NganChiTiet({
  dau, eventTick, quyen, len, xuong, onDong, onDoi, onSua,
}: {
  /** Dòng của bảng, hoặc bản đầy đủ vừa lưu — vẽ ngay, rồi ngăn tự nạp bản đầy đủ. */
  dau: HoaDonMua;
  eventTick: number;
  quyen: QuyenNganHDM;
  len?: () => void;
  xuong?: () => void;
  onDong: () => void;
  /** Hóa đơn vừa đổi (hủy, đính file) — trang nạp lại bảng. */
  onDoi: () => void;
  /** Mở ngăn ghi ở chế độ sửa, với bản đã nạp đủ dòng. */
  onSua: (hd: HoaDonMua) => void;
}) {
  const { token } = useAuth();
  const [hd, setHd] = useState<HoaDonMua>(dau);
  const [daNap, setDaNap] = useState(false);
  const [loiNap, setLoiNap] = useState<string | null>(null);
  const [tab, setTab] = useTabNho("hoa-don-mua", "dong");
  const [lamMoi, setLamMoi] = useState(0);
  const id = dau.id;

  useEffect(() => {
    setHd(dau);
    setDaNap(false);
    setLoiNap(null);
    huy.datLai();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Vừa lưu xong (trang đưa bản đầy đủ xuống): lấy luôn, đỡ chờ lượt nạp.
  useEffect(() => {
    if (dau.lines) {
      setHd(dau);
      setDaNap(true);
    }
  }, [dau]);

  useEffect(() => {
    if (!token) return;
    let conHieuLuc = true;
    api.hoaDonMua.chiTiet(token, id)
      .then((r) => {
        if (!conHieuLuc) return;
        setHd(r);
        setDaNap(true);
        setLoiNap(null);
      })
      .catch((e) => conHieuLuc && setLoiNap(e instanceof ApiError ? e.message : "Không tải được hóa đơn."));
    return () => {
      conHieuLuc = false;
    };
  }, [token, id, eventTick, lamMoi]);

  const thayDoi = () => {
    setLamMoi((n) => n + 1);
    onDoi();
  };

  const huy = useHuyPhieu(
    token ? (lyDo) => api.hoaDonMua.huy(token, id, lyDo) : null,
    (r: HoaDonMua) => {
      setHd(r);
      thayDoi();
    },
    "hóa đơn",
  );

  const conHieuLuc = hd.status === "issued";
  const viec = viecLichSu(hd.lich_su ?? []);
  const ma = hd.invoice_symbol ? `${hd.invoice_symbol} ${hd.invoice_number}` : hd.invoice_number;
  const files = hd.files ?? [];

  return (
    <NganPhai
      duongDan={<DuongDanPhieu loai="Hóa đơn mua" ma={ma} />}
      tieuDe={<span className="kt-ngan__soLon">{tien(hd.tong_go)}</span>}
      the={
        <>
          <ChipTT mau={MAU_TT[hd.status] ?? "xam"}>{NHAN_TRANG_THAI[hd.status] ?? hd.status}</ChipTT>
          {hd.tong_go >= 0 && <ChuSoTien soVnd={hd.tong_go} so={hd.tong_go} tienTe="VND" tyGia={1} />}
        </>
      }
      phuDe={<span>{hd.supplier_name}</span>}
      hanhDong={
        <>
          {quyen.sua && conHieuLuc && daNap && (
            <button type="button" className="kt-btn" onClick={() => {
              huy.dong();
              onSua(hd);
            }}>
              <Pencil size={16} aria-hidden="true" /> Sửa
            </button>
          )}
          {quyen.huy && conHieuLuc && (
            <MenuThaoTac muc={[{
              nhan: "Hủy hóa đơn",
              phu: "Chỉ khi ghi nhầm trong phần mềm này, cần nhập lý do",
              nguy: true,
              onChon: () => huy.moKhung(),
            }]} />
          )}
        </>
      }
      tabs={[
        { id: "dong", nhan: "Dòng" },
        { id: "doi_chieu", nhan: "Đối chiếu và file", dem: files.length || undefined },
        { id: "ls", nhan: "Lịch sử", dem: viec.length || undefined },
      ]}
      tab={tab}
      onTab={setTab}
      len={len}
      xuong={xuong}
      onDong={onDong}
      chanDong={() => huy.goDo()}
      cauHoiBo="Bỏ lý do hủy đang nhập?"
    >
      {hd.status === "cancelled" && <BangDaHuy moc={hd.cancelled_at} lyDo={hd.cancel_reason} />}
      {loiNap && !daNap && <p className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loiNap}</p>}
      <dl className="hdb-kv hdb-kv--dau" aria-label="Thông tin hóa đơn">
        <Dong nhan="Ngày hóa đơn">{ngay(hd.invoice_date)}</Dong>
        <Dong nhan="Hạn trả">{hd.due_date ? ngay(hd.due_date) : null}</Dong>
        <Dong nhan="Ghi chú">{hd.note}</Dong>
        <Dong nhan="Người ghi">
          {hd.created_by_name ? `${hd.created_by_name} lúc ${ngayGio(hd.created_at)}` : hd.created_at ? ngayGio(hd.created_at) : null}
        </Dong>
      </dl>
      {(hd.canh_bao ?? []).length > 0 && (
        <div className="hdb-canh" role="status">
          {(hd.canh_bao ?? []).map((c) => <p key={c}>{c}</p>)}
        </div>
      )}
      {huy.mo && (
        <KhungHuyPhieu ma={ma} huy={huy} ten="hóa đơn"
          ghi="Các dòng đợt giao trở lại chưa ghi hóa đơn, hạn trả của các đợt tính lại, dòng dịch vụ thôi sinh nợ. Đã có phiếu chi thì hủy phiếu chi trước." />
      )}

      {tab === "dong" && <TabDong hd={hd} daNap={daNap} />}
      {tab === "doi_chieu" && (
        <TabDoiChieu hd={hd} duocSua={quyen.sua && conHieuLuc} token={token}
          onDoi={(r) => {
            setHd(r);
            thayDoi();
          }} />
      )}
      {tab === "ls" && (daNap || viec.length > 0
        ? (viec.length > 0 ? <TabLichSu viec={viec} /> : <p className="lds-mu">Chưa có việc nào được ghi.</p>)
        : <p className="lds-mu">Đang tải…</p>)}
    </NganPhai>
  );
}

function TabDong({ hd, daNap }: { hd: HoaDonMua; daNap: boolean }) {
  const lines = hd.lines ?? [];
  if (!daNap && lines.length === 0) return <p className="lds-mu">Đang tải…</p>;
  return (
    <div className="lds-bang">
      <table className="lds-g" aria-label="Dòng của hóa đơn" style={{ minWidth: 900 }}>
        <thead>
          <tr>
            <th>Phiếu mua</th>
            <th>Nội dung</th>
            <th className="n">Số lượng</th>
            <th className="n">Đơn giá</th>
            <th className="n">VAT %</th>
            <th className="n">{NHAN_TIEN.truocThue}</th>
            <th className="n">{NHAN_TIEN.thue}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id}>
              <td>
                {l.kind === "hang" ? (
                  <>
                    <span className="lds-tag">{l.phieu_ma}</span>
                    {l.dot_seq != null && <span className="lds-tag">{`Đợt ${l.dot_seq}`}</span>}
                  </>
                ) : <span className="lds-tag">Dịch vụ</span>}
              </td>
              <td title={(l.kind === "hang" ? l.item_name : l.dien_giai) ?? undefined}>
                {l.kind === "hang" ? l.item_name : l.dien_giai}
              </td>
              <td className="n">{`${vietSo(l.qty)}${l.unit ? ` ${l.unit}` : ""}`}</td>
              <td className="n">{vietSo(l.don_gia)}</td>
              <td className="n">{l.vat_pct}</td>
              <td className="n">{vietSo(l.tien_truoc_thue)}</td>
              <td className="n">{vietSo(l.tien_thue)}</td>
            </tr>
          ))}
          <tr className="lds-cong">
            <td colSpan={5}>Máy cộng từ dòng</td>
            <td className="n">{vietSo(hd.doi_chieu.tien_truoc_thue_dong)}</td>
            <td className="n">{vietSo(hd.doi_chieu.tien_thue_dong)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function TabDoiChieu({ hd, duocSua, token, onDoi }: {
  hd: HoaDonMua; duocSua: boolean; token: string | null; onDoi: (r: HoaDonMua) => void;
}) {
  const dc = hd.doi_chieu;
  const files = hd.files ?? [];
  const o = useRef<HTMLInputElement | null>(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState<string | null>(null);
  /** File đang hỏi "Xoá file …?" trước khi xoá thật. */
  const [hoiXoa, setHoiXoa] = useState<{ id: number; ten: string } | null>(null);

  async function them(ds: FileList | null) {
    if (!ds?.length || !token) return;
    setDang(true);
    setLoi(null);
    let moi: HoaDonMua | null = null;
    try {
      for (const f of Array.from(ds)) {
        if (!(f.type.startsWith("image/") || f.type === "application/pdf")) {
          setLoi(`"${f.name}": chỉ nhận ảnh hoặc PDF.`);
          continue;
        }
        if (f.size > TOI_DA_TEP) {
          setLoi(`"${f.name}": vượt quá 10 MB.`);
          continue;
        }
        moi = await api.hoaDonMua.dinhKem(token, hd.id, f);
      }
    } catch (e) {
      setLoi(e instanceof ApiError ? e.message : "Không đính được file.");
    } finally {
      setDang(false);
      if (moi) onDoi(moi);
    }
  }

  async function xoa(fileId: number) {
    if (!token) return;
    setDang(true);
    setLoi(null);
    try {
      onDoi(await api.hoaDonMua.xoaDinhKem(token, hd.id, fileId));
    } catch (e) {
      setLoi(e instanceof ApiError ? e.message : "Không xoá được file.");
    } finally {
      setDang(false);
    }
  }

  const hang = (nhan: string, may: number, go: number, lech: number) => (
    <tr>
      <td>{nhan}</td>
      <td className="n">{vietSo(may)}</td>
      <td className="n">{vietSo(go)}</td>
      <td className={`n${lech !== 0 ? " lds-do" : " lds-mu"}`}>{lech === 0 ? "khớp" : vietSo(lech)}</td>
    </tr>
  );

  return (
    <>
      <div className="lds-bang">
        <table className="lds-g" aria-label="Đối chiếu tiền" style={{ minWidth: 560 }}>
          <thead>
            <tr>
              <th />
              <th className="n">Máy cộng từ dòng</th>
              <th className="n">Gõ theo hóa đơn</th>
              <th className="n">Lệch</th>
            </tr>
          </thead>
          <tbody>
            {hang(NHAN_TIEN.truocThue, dc.tien_truoc_thue_dong, dc.tien_truoc_thue_go, dc.lech_truoc_thue)}
            {hang(NHAN_TIEN.thue, dc.tien_thue_dong, dc.tien_thue_go, dc.lech_thue)}
            {hang(NHAN_TIEN.tong, dc.tong_dong, dc.tong_go, dc.lech_tong)}
          </tbody>
        </table>
      </div>

      <section className="hdb-khoi hdm-file" aria-label="File hóa đơn">
        <h4>File hóa đơn</h4>
        {files.length === 0 && <p className="lds-mu">Chưa đính file nào. Đính ảnh chụp hoặc PDF hóa đơn của nhà cung cấp.</p>}
        {files.length > 0 && (
          <ul className="hdm-file__ds">
            {files.map((f) => (
              <li key={f.id}>
                <a href={assetUrl(f.file_url) ?? "#"} target="_blank" rel="noreferrer" title={f.file_name}>
                  {(f.file_type ?? "").startsWith("image/")
                    ? <img src={anhNho(f.file_url) ?? ""} alt={f.file_name} />
                    : <Paperclip size={18} aria-hidden="true" />}
                  <span>{f.file_name}</span>
                </a>
                {duocSua && (
                  <button type="button" className="kt-ic" aria-label={`Xoá ${f.file_name}`} title="Xoá file" disabled={dang}
                    onClick={() => setHoiXoa({ id: f.id, ten: f.file_name })}>
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {duocSua && (
          <div className="hdb-them">
            <input type="file" hidden multiple accept="image/*,application/pdf" ref={o} aria-label="Chọn file hóa đơn"
              onChange={(e) => {
                void them(e.target.files);
                e.target.value = "";
              }} />
            <button type="button" className="kt-btn kt-btn--nho" disabled={dang} onClick={() => o.current?.click()}>
              {dang ? "Đang tải lên…" : "Đính file"}
            </button>
            <span className="lds-mu">Ảnh hoặc PDF, tối đa 10 MB mỗi file.</span>
          </div>
        )}
        {loi && <p className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loi}</p>}
      </section>
      <ConfirmDialog open={hoiXoa != null} title={`Xoá file ${hoiXoa?.ten ?? ""}?`} message="File bị gỡ khỏi hóa đơn và không khôi phục được."
        confirmLabel="Xoá file" danger busy={dang}
        onCancel={() => setHoiXoa(null)}
        onConfirm={() => {
          const f = hoiXoa;
          setHoiXoa(null);
          if (f) void xoa(f.id);
        }} />
    </>
  );
}
