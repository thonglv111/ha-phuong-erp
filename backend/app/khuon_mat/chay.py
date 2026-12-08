"""`python -m app.khuon_mat.chay`: vòng lặp so mặt, một ảnh một lúc.

Không chạy migration (backend lo). Database hay kho tệp chưa sẵn thì chờ rồi thử lại.
Cờ `khuon_mat` tắt thì nằm chờ, không nạp mô hình; đổi cờ là đổi biến môi trường nên container được
dựng lại.
"""
from __future__ import annotations

import logging
import signal
import threading

from .. import phan_he
from ..db import SessionLocal
from . import mo_hinh, xu_ly

log = logging.getLogger("khuon_mat")

NGHI_KHI_TRONG = 2.0
NGHI_KHI_LOI = 10.0


def chay(dung: threading.Event) -> None:
    if phan_he.tat(phan_he.KHUON_MAT):
        log.info("Phân hệ khuôn mặt đang tắt, nằm chờ.")
        while not dung.is_set():
            dung.wait(3600)
        return

    mo_hinh.nap()
    log.info("Đã nạp mô hình, bắt đầu so mặt.")
    da_gui_lai = False
    while not dung.is_set():
        try:
            with SessionLocal() as db:
                if not da_gui_lai:
                    log.info("Gửi lại %s lượt chờ quá 1 giờ.", xu_ly.gui_lai_luot_ket(db))
                    da_gui_lai = True
                lam = xu_ly.xu_ly_mot_viec(db, mo_hinh.doc_mat)
        except Exception:  # noqa: BLE001 — database khởi động lại, chưa migrate…
            log.exception("Vòng so mặt lỗi, thử lại sau %s giây", NGHI_KHI_LOI)
            dung.wait(NGHI_KHI_LOI)
            continue
        if not lam:
            dung.wait(NGHI_KHI_TRONG)
    log.info("Dừng.")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    dung = threading.Event()
    for tin_hieu in (signal.SIGTERM, signal.SIGINT):
        signal.signal(tin_hieu, lambda *_: dung.set())  # làm nốt việc dở rồi thoát
    chay(dung)


if __name__ == "__main__":
    main()
