/** Ngăn CHI TIẾT một chứng từ bán — vỏ chung `NganPhai` (kéo mép trái để nới rộng), đầu ngăn cố định,
 *  ba tab: Dòng hàng / Phần theo đơn và tiền thu / Lịch sử (phương án A, 04/12/2026).
 *
 *  Tiêu đề ngăn là TỔNG THANH TOÁN (số lớn, kèm số bằng chữ); đường dẫn đã có số hóa đơn, phụ đề chỉ còn
 *  tên khách; ngày chứng từ, ngày hóa đơn, hạn trả, ghi chú, người lập nằm ở khối thông tin đầu thân.
 *  Nút ở đầu ngăn: Sửa (số hóa đơn, và dòng hàng khi chưa có phiếu thu trỏ vào) và menu Thao tác khác gồm
 *  Thay thế, Điều chỉnh (hộp thật, `HopSuaSai`) và Hủy chứng từ (bắt lý do); mỗi mục menu có một câu nói
 *  rõ hệ quả. Lỗi 409 và 422 của máy chủ hiện nguyên câu ngay trong khung vừa bấm. Đầu thân có liên kết
 *  "Bị thay thế bởi", "Thay cho" và các điều chỉnh của chứng từ.
 *
 *  Đang sửa dở trong một hộp (hoặc đang gõ lý do hủy) thì Esc hay đóng ngăn hỏi "Bỏ phần đang sửa?". */
import { CircleAlert, Pencil } from "lucide-react";
import { useEffect, useState } from "react";

import {
  ApiError, api, type HoaDonBan, type HoaDonBanLichSu, type HoaDonBanLienKet, type HoaDonBanTrangThai,
} from "../../../api/client";
import { useAuth } from "../../../auth/useAuth";
import { ChipTT } from "../../../components/LuoiDs";
import { Cum, TheNho } from "../shared/Cum";
import { NHAN_TIEN, ngay, tien, vietSo } from "../shared/dinhDang";
import { NganPhai } from "../shared/NganPhai";
import {
  BangDaHuy, ChuSoTien, Dong, DuongDanPhieu, KhungHuyPhieu, MenuThaoTac, useHuyPhieu, useTabNho,
  type MucMenu,
} from "../shared/NganPhieu";
import { TabLichSu, xepMoiNhat, type ViecLs } from "../shared/TabLichSu";
import { MAU_LOAI, MAU_TT } from "./BangHoaDonBan";
import { HopDieuChinh, HopThayThe, KhungSuaChungTu } from "./HopSuaSai";
import { NHAN_LOAI, NHAN_TRANG_THAI } from "./loc";

export type QuyenNganHDB = { sua: boolean; huy: boolean; /** Quyền ghi chứng từ, cần cho Thay thế và Điều chỉnh. */ tao?: boolean };

type Hop = "sua" | "thay" | "dc" | null;

export function viecLichSu(ds: HoaDonBanLichSu[]): ViecLs[] {
  return xepMoiNhat(ds.map((l, i) => ({
    khoa: `${i}-${l.at ?? ""}`,
    moc: l.at ?? "",
    loai: /huy|cancel/i.test(l.action) ? "huy" as const : i === ds.length - 1 ? "lap" as const : "khac" as const,
    ten: l.nhan,
    chiTiet: (
      <Cum>
        {l.detail && <span>{l.detail}</span>}
        {l.nguoi && <span>{l.nguoi}</span>}
      </Cum>
    ),
  })));
}

export function NganChiTiet({
  dau, eventTick, quyen, len, xuong, onDong, onDoi, chuyenSang,
}: {
  /** Dòng của bảng — vẽ ngay, rồi ngăn tự nạp bản đầy đủ. */
  dau: HoaDonBan;
  eventTick: number;
  quyen: QuyenNganHDB;
  len?: () => void;
  xuong?: () => void;
  onDong: () => void;
  /** Chứng từ vừa đổi (điền số, hủy, thay thế, điều chỉnh) — trang nạp lại bảng và hàng chờ. */
  onDoi: () => void;
  /** Mở một chứng từ liên quan (hoặc chứng từ thay thế vừa ghi) ngay trong ngăn. */
  chuyenSang?: (hd: HoaDonBan) => void;
}) {
  const { token } = useAuth();
  const [hd, setHd] = useState<HoaDonBan>(dau);
  const [daNap, setDaNap] = useState(false);
  const [loiNap, setLoiNap] = useState<string | null>(null);
  const [tab, setTab] = useTabNho("hoa-don-ban", "dong");
  const [lamMoi, setLamMoi] = useState(0);
  const [hop, setHop] = useState<Hop>(null);
  /** Hộp đang mở có phần sửa dở (do chính hộp báo lên). */
  const [hopDo, setHopDo] = useState(false);
  const id = dau.id;

  useEffect(() => {
    setHd(dau);
    setDaNap(false);
    setLoiNap(null);
    setHop(null);
    setHopDo(false);
    huy.datLai();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!token) return;
    let conHieuLuc = true;
    api.hoaDonBan.chiTiet(token, id)
      .then((r) => {
        if (!conHieuLuc) return;
        setHd(r);
        setDaNap(true);
        setLoiNap(null);
      })
      .catch((e) => conHieuLuc && setLoiNap(e instanceof ApiError ? e.message : "Không tải được chứng từ."));
    return () => {
      conHieuLuc = false;
    };
  }, [token, id, eventTick, lamMoi]);

  const thayDoi = () => {
    setLamMoi((n) => n + 1);
    onDoi();
  };

  const huy = useHuyPhieu(
    token ? (lyDo) => api.hoaDonBan.huy(token, id, lyDo) : null,
    (r: HoaDonBan) => {
      setHd(r);
      thayDoi();
    },
    "chứng từ",
  );

  const conHieuLuc = hd.status === "issued";
  const coTien = daNap || hd.amount_vnd !== 0;
  const viec = viecLichSu(hd.lich_su);
  const maDuongDan = hd.invoice_number || `#${hd.id}`;
  const laDieuChinh = hd.loai === "dieu_chinh";
  // Chưa có phiếu thu trỏ vào: không còn tiền thu thẳng, cũng không còn cọc cấn vào. Máy chủ vẫn chặn (409).
  const choSuaDong = conHieuLuc && !laDieuChinh && hd.lines.length > 0
    && hd.direct_received_amount === 0 && hd.deposit_offset_amount === 0 && hd.received_amount === 0;
  const choSaiHoaDon = !!quyen.tao && conHieuLuc && !laDieuChinh;
  const coLienKet = !!hd.thay_boi || hd.thay_cho.length > 0 || hd.dieu_chinh.length > 0 || hd.dieu_chinh_cho.length > 0;

  const saiXong = (r: HoaDonBan) => {
    setHop(null);
    if (chuyenSang) {
      onDoi();
      chuyenSang(r);
    } else {
      thayDoi();
    }
  };

  // Liên kết do máy chủ trả sẵn trong chi tiết; bấm thì dựng đầu tạm CHỈ từ dữ liệu của liên kết (không giữ tiền,
  // dòng hay trạng thái của chứng từ đang mở), ngăn tự nạp bản đầy đủ và trong lúc chờ chỉ hiện "Đang tải…".
  const nutLienKet = (l: HoaDonBanLienKet, status?: HoaDonBanTrangThai) => (
    <button key={l.id} type="button" className="lds-lk" disabled={!chuyenSang}
      onClick={() => chuyenSang?.({
        ...hd, id: l.id, ngay_chung_tu: l.ngay_chung_tu, status: status ?? "issued",
        invoice_symbol: null, invoice_number: l.so === "Không số" ? null : l.so, invoice_date: null, due_date: null,
        ghi_chu: null, amount_vnd: 0, tien_truoc_thue: 0, tien_thue: 0, received_amount: 0, remaining_amount: 0,
        direct_received_amount: 0, deposit_offset_amount: 0, created_by_name: null, cancelled_at: null,
        cancel_reason: null, lines: [], parts: [], lich_su: [], canh_bao: [],
        thay_boi: null, thay_cho: [], dieu_chinh: [], dieu_chinh_cho: [],
      })}>
      {l.so}
      {status && status !== "issued" && <TheNho>{NHAN_TRANG_THAI[status] ?? status}</TheNho>}
    </button>
  );

  const muc: MucMenu[] = [];
  if (choSaiHoaDon) {
    muc.push(
      {
        nhan: "Thay thế", khoa: !daNap,
        phu: daNap ? "Hóa đơn thật sai thông tin và đã phát hành lại" : "Đang tải chứng từ",
        onChon: () => {
          setTab("dong");
          huy.dong();
          setHop("thay");
        },
      },
      {
        nhan: "Điều chỉnh", khoa: !daNap,
        phu: daNap ? "Sai số lượng hay đơn giá, khách trả hàng hoặc được giảm giá" : "Đang tải chứng từ",
        onChon: () => {
          setTab("dong");
          huy.dong();
          setHop("dc");
        },
      },
    );
  }
  if (quyen.huy && conHieuLuc) {
    muc.push({
      nhan: "Hủy chứng từ", nguy: true,
      phu: "Chỉ khi ghi nhầm trong phần mềm này, cần nhập lý do",
      onChon: () => {
        setHop(null);
        huy.moKhung();
      },
    });
  }

  return (
    <NganPhai
      duongDan={<DuongDanPhieu loai="Hóa đơn bán" ma={maDuongDan} />}
      tieuDe={<span className="kt-ngan__soLon">{coTien ? tien(hd.amount_vnd) : "Đang tải…"}</span>}
      the={daNap || coTien ? (
        <>
          <ChipTT mau={MAU_LOAI[hd.loai] ?? "slate"}>{NHAN_LOAI[hd.loai] ?? hd.loai}</ChipTT>
          <ChipTT mau={MAU_TT[hd.status] ?? "xam"}>{NHAN_TRANG_THAI[hd.status] ?? hd.status}</ChipTT>
          {hd.amount_vnd >= 0 && <ChuSoTien soVnd={hd.amount_vnd} so={hd.amount_vnd} tienTe="VND" tyGia={1} />}
        </>
      ) : undefined}
      phuDe={<span>{hd.customer_name}</span>}
      hanhDong={
        <>
          {quyen.sua && conHieuLuc && (
            <button type="button" className="kt-btn" onClick={() => {
              setTab("dong");
              huy.dong();
              setHop("sua");
            }}>
              <Pencil size={16} aria-hidden="true" />
              Sửa
            </button>
          )}
          {muc.length > 0 && <MenuThaoTac muc={muc} />}
        </>
      }
      tabs={[
        { id: "dong", nhan: "Dòng hàng" },
        { id: "phan", nhan: "Phần theo đơn và tiền thu" },
        { id: "ls", nhan: "Lịch sử", dem: viec.length || undefined },
      ]}
      tab={tab}
      onTab={setTab}
      len={len}
      xuong={xuong}
      onDong={onDong}
      chanDong={() => huy.goDo() || hopDo}
      cauHoiBo={hopDo ? "Bỏ phần đang sửa?" : "Bỏ lý do hủy đang nhập?"}
    >
      {hd.status === "cancelled" && <BangDaHuy moc={hd.cancelled_at} lyDo={hd.cancel_reason} />}
      {loiNap && !daNap && <p className="kt-o__loi" role="alert"><CircleAlert size={14} aria-hidden="true" />{loiNap}</p>}
      <dl className="hdb-kv hdb-kv--dau" aria-label="Thông tin chứng từ">
        <Dong nhan="Ngày chứng từ">{ngay(hd.ngay_chung_tu)}</Dong>
        <Dong nhan="Ký hiệu hóa đơn">{hd.invoice_symbol}</Dong>
        <Dong nhan="Số hóa đơn">{hd.invoice_number ? null : <span className="lds-mu">Không số</span>}</Dong>
        <Dong nhan="Ngày hóa đơn">{hd.invoice_date ? ngay(hd.invoice_date) : null}</Dong>
        <Dong nhan="Hạn trả">{hd.due_date ? ngay(hd.due_date) : null}</Dong>
        <Dong nhan="Ghi chú">{hd.ghi_chu}</Dong>
        <Dong nhan="Người lập">{hd.created_by_name}</Dong>
      </dl>
      {coLienKet && (
        <dl className="hdb-kv hdb-lienket" aria-label="Chứng từ liên quan">
          {hd.thay_boi && (
            <>
              <dt>Bị thay thế bởi</dt>
              <dd>{nutLienKet(hd.thay_boi)}</dd>
            </>
          )}
          {hd.thay_cho.length > 0 && (
            <>
              <dt>Thay cho</dt>
              <dd>{hd.thay_cho.map((l) => nutLienKet(l))}</dd>
            </>
          )}
          {hd.dieu_chinh.length > 0 && (
            <>
              <dt>Điều chỉnh</dt>
              <dd>{hd.dieu_chinh.map((l) => nutLienKet(l, l.status))}</dd>
            </>
          )}
          {hd.dieu_chinh_cho.length > 0 && (
            <>
              <dt>Điều chỉnh cho</dt>
              <dd>{hd.dieu_chinh_cho.map((l) => nutLienKet(l))}</dd>
            </>
          )}
        </dl>
      )}
      {hd.canh_bao.length > 0 && (
        <div className="hdb-canh" role="status">
          {hd.canh_bao.map((c) => <p key={c}>{c}</p>)}
        </div>
      )}
      {huy.mo && (
        <KhungHuyPhieu ma={maDuongDan} huy={huy} ten="chứng từ"
          ghi="Các lượt đã tích trở lại hàng chờ Đã giao chưa ghi chứng từ, tiền đã thu về quỹ của đơn. Hóa đơn thật sai thì không hủy, dùng Thay thế hoặc Điều chỉnh." />
      )}
      {hop === "sua" && token && (
        <KhungSuaChungTu key={hd.id} hd={hd} token={token} choSuaDong={choSuaDong} onDo={setHopDo}
          onXong={(r) => {
            setHd(r);
            setHop(null);
            thayDoi();
          }}
          onDong={() => setHop(null)} />
      )}
      {hop === "thay" && token && daNap && (
        <HopThayThe key={hd.id} hd={hd} token={token} onDo={setHopDo} onXong={saiXong} onDong={() => setHop(null)} />
      )}
      {hop === "dc" && token && daNap && (
        <HopDieuChinh key={hd.id} hd={hd} token={token} onDo={setHopDo} onXong={saiXong} onDong={() => setHop(null)} />
      )}

      {tab === "dong" && <TabDong hd={hd} daNap={daNap} />}
      {tab === "phan" && <TabPhan hd={hd} daNap={daNap} />}
      {tab === "ls" && (daNap || hd.lich_su.length > 0
        ? (viec.length > 0 ? <TabLichSu viec={viec} /> : <p className="lds-mu">Chưa có việc nào được ghi.</p>)
        : <p className="lds-mu">Đang tải…</p>)}
    </NganPhai>
  );
}

function TabDong({ hd, daNap }: { hd: HoaDonBan; daNap: boolean }) {
  if (!daNap && hd.lines.length === 0) return <p className="lds-mu">Đang tải…</p>;
  return (
    <div className="lds-bang hdb-bang">
      <table className="lds-g" aria-label="Dòng hàng của chứng từ" style={{ minWidth: 960 }}>
        <thead>
          <tr>
            <th>Đơn</th>
            <th>Lượt</th>
            <th>Nội dung</th>
            <th className="n">Số lượng</th>
            <th className="n">Đơn giá</th>
            <th className="n">VAT %</th>
            <th className="n">{NHAN_TIEN.truocThue}</th>
            <th className="n">{NHAN_TIEN.thue}</th>
          </tr>
        </thead>
        <tbody>
          {hd.lines.map((l) => (
            <tr key={l.id}>
              <td><span className="lds-tag">{l.order_code ?? `#${l.order_id}`}</span></td>
              <td>
                {l.kind === "khac"
                  ? <span className="lds-tag">Dòng khác</span>
                  : l.luot_ma && <span className="lds-tag">{l.luot_ma}</span>}
              </td>
              <td title={(l.kind === "khac" ? l.dien_giai : l.mo_ta_hang) ?? undefined}>
                {l.kind === "khac" ? l.dien_giai : l.mo_ta_hang}
              </td>
              <td className="n">{l.qty != null ? vietSo(l.qty) : ""}</td>
              <td className="n">{l.don_gia != null ? vietSo(l.don_gia) : ""}</td>
              <td className="n">{l.vat_pct}</td>
              <td className="n">{vietSo(l.tien_truoc_thue)}</td>
              <td className="n">{vietSo(l.tien_thue)}</td>
            </tr>
          ))}
          <tr className="lds-cong">
            <td colSpan={6}>Cả chứng từ</td>
            <td className="n">{vietSo(hd.tien_truoc_thue)}</td>
            <td className="n">{vietSo(hd.tien_thue)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function TabPhan({ hd, daNap }: { hd: HoaDonBan; daNap: boolean }) {
  if (!daNap && hd.parts.length === 0) return <p className="lds-mu">Đang tải…</p>;
  return (
    <>
      <div className="lds-bang hdb-bang">
        <table className="lds-g" aria-label="Phần theo đơn" style={{ minWidth: 480 }}>
          <thead>
            <tr>
              <th>Đơn</th>
              <th className="n">Tổng phần của đơn</th>
              <th className="n">Đã thu</th>
              <th className="n">Còn nợ</th>
            </tr>
          </thead>
          <tbody>
            {hd.parts.map((p) => (
              <tr key={p.id}>
                <td><span className="lds-tag">{p.order_code ?? `#${p.order_id}`}</span></td>
                <td className="n">{vietSo(p.amount_vnd)}</td>
                <td className="n">{p.da_thu != null ? vietSo(p.da_thu) : ""}</td>
                <td className="n">{p.con_no != null ? vietSo(p.con_no) : ""}</td>
              </tr>
            ))}
            <tr className="lds-cong">
              <td>Cả chứng từ</td>
              <td className="n">{vietSo(hd.amount_vnd)}</td>
              <td className="n">{vietSo(hd.received_amount)}</td>
              <td className="n">{vietSo(hd.remaining_amount)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {(hd.direct_received_amount > 0 || hd.deposit_offset_amount > 0) && (
        <dl className="hdb-kv">
          {hd.direct_received_amount > 0 && (
            <>
              <dt>Thu thẳng vào chứng từ</dt>
              <dd>{tien(hd.direct_received_amount)}</dd>
            </>
          )}
          {hd.deposit_offset_amount > 0 && (
            <>
              <dt>Cọc của đơn cấn vào</dt>
              <dd>{tien(hd.deposit_offset_amount)}</dd>
            </>
          )}
        </dl>
      )}
    </>
  );
}
