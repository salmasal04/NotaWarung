import { useCallback, useEffect, useState } from "react";
import {
  METODE_API,
  ambilMenu,
  ambilPesanan,
  catatPembayaran,
  formatRupiah,
  hariIni,
  ubahItemPesanan,
  ubahStatusPesanan,
  type MenuItemApi,
  type MetodeBayarKonfigurasi,
  type OrderApi,
  type PembayaranApi,
  type Peran,
  type StatusPesanan
} from "../api";
import StrukPembayaran from "./StrukPembayaran";

interface Props {
  peran: Peran[];
  metodeBayar: MetodeBayarKonfigurasi[];
  onBerubah?: () => void;
}

interface ItemEdit {
  menuItemId: number;
  quantity: number;
  note?: string | null;
}

const LABEL_STATUS: Record<StatusPesanan, string> = {
  NEW: "Diproses",
  PREPARING: "Disajikan",
  READY: "Siap",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan"
};

const STATUS_BERIKUT: Partial<Record<StatusPesanan, StatusPesanan>> = {
  NEW: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED"
};

const LABEL_KANAL: Record<OrderApi["channel"], string> = {
  DINE_IN: "Makan di Tempat",
  TAKEAWAY: "Bawa Pulang",
  DELIVERY: "Pesan Antar"
};

export default function DaftarPesanan({ peran, metodeBayar, onBerubah }: Props) {
  const [orders, setOrders] = useState<OrderApi[] | null>(null);
  const [menu, setMenu] = useState<MenuItemApi[]>([]);
  const [metode, setMetode] = useState<MetodeBayarKonfigurasi>(metodeBayar[0] ?? "TUNAI");
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [editOrder, setEditOrder] = useState<OrderApi | null>(null);
  const [editItems, setEditItems] = useState<ItemEdit[]>([]);
  const [pilihMenu, setPilihMenu] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"" | StatusPesanan>("");
  const [hanyaBelumDibayar, setHanyaBelumDibayar] = useState(false);
  const [uangDiterima, setUangDiterima] = useState<Record<number, string>>({});
  const [struk, setStruk] = useState<{ order: OrderApi; payment: PembayaranApi } | null>(null);

  const bisaKasir = peran.includes("CASHIER") || peran.includes("OWNER");
  const bisaUbahStatus = bisaKasir || peran.includes("KITCHEN");

  const muat = useCallback(async () => {
    try {
      // FR-ORD-05: daftar pesanan hari ini, saring menurut status atau belum dibayar.
      const data = await ambilPesanan({
        from: hariIni(),
        to: hariIni(),
        ...(filterStatus ? { status: filterStatus } : {}),
        ...(hanyaBelumDibayar ? { unpaid: true } : {})
      });
      setOrders(data);
      setGalat(null);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal memuat pesanan");
    }
  }, [filterStatus, hanyaBelumDibayar]);

  useEffect(() => {
    void ambilMenu()
      .then(setMenu)
      .catch(() => setMenu([]));
  }, []);

  useEffect(() => {
    void muat();
    // FR-ORD-05: daftar pesanan diperbarui otomatis tiap 5 detik.
    const timer = window.setInterval(() => void muat(), 5000);
    return () => window.clearInterval(timer);
  }, [muat]);

  const namaMenu = (id: number) =>
    menu.find((m) => m.id === id)?.name ??
    editOrder?.items.find((it) => it.menuItemId === id)?.menuItem?.name ??
    `Menu #${id}`;

  const hargaMenu = (id: number) =>
    editOrder?.items.find((it) => it.menuItemId === id)?.unitPrice ??
    menu.find((m) => m.id === id)?.price ??
    0;

  const mulaiEdit = async (order: OrderApi) => {
    setGalat(null);
    setPesan(null);
    setEditOrder(order);
    setEditItems(
      order.items.map((it) => ({
        menuItemId: it.menuItemId,
        quantity: it.quantity,
        note: it.note ?? null
      }))
    );
    setPilihMenu("");
    try {
      setMenu(await ambilMenu());
    } catch {
      // Daftar menu lama masih dipakai bila gagal memuat ulang.
    }
  };

  const ubahQtyEdit = (menuItemId: number, delta: number) => {
    setEditItems((prev) =>
      prev
        .map((it) =>
          it.menuItemId === menuItemId ? { ...it, quantity: it.quantity + delta } : it
        )
        .filter((it) => it.quantity > 0)
    );
  };

  const tambahItemEdit = () => {
    const id = Number(pilihMenu) || menu.find((m) => !m.soldOut)?.id;
    if (!id) return;
    setEditItems((prev) => {
      const ada = prev.find((it) => it.menuItemId === id);
      if (ada) {
        return prev.map((it) =>
          it.menuItemId === id ? { ...it, quantity: it.quantity + 1 } : it
        );
      }
      return [...prev, { menuItemId: id, quantity: 1 }];
    });
  };

  const simpanEdit = async () => {
    if (!editOrder || menyimpan) return;
    if (editItems.length === 0) {
      setGalat("Pesanan harus memiliki minimal satu item");
      return;
    }
    setMenyimpan(true);
    setGalat(null);
    setPesan(null);
    try {
      const hasil = await ubahItemPesanan(
        editOrder.id,
        editItems.map((it) => ({
          menuItemId: it.menuItemId,
          quantity: it.quantity,
          note: it.note ?? null
        }))
      );
      setPesan(`Item pesanan ${hasil.code} diperbarui. Total ${formatRupiah(hasil.total)}.`);
      setEditOrder(null);
      setEditItems([]);
      await muat();
      onBerubah?.();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mengubah item pesanan");
    } finally {
      setMenyimpan(false);
    }
  };

  const bayar = async (order: OrderApi) => {
    const terbayar = order.payments.reduce((jumlah, p) => jumlah + p.amount, 0);
    const kurang = Math.max(order.total - terbayar, 0);
    if (kurang <= 0) return;
    const tunai = metode === "TUNAI";
    const nominal = Number(uangDiterima[order.id] ?? "");
    if (tunai && (!Number.isInteger(nominal) || nominal < kurang)) {
      setGalat("Uang diterima harus bilangan bulat dan tidak kurang dari total pesanan");
      return;
    }
    setGalat(null);
    setPesan(null);
    try {
      const hasil = await catatPembayaran(
        order.id,
        METODE_API[metode],
        kurang,
        tunai ? nominal : undefined
      );
      setPesan(
        `Pembayaran pesanan ${order.code} dicatat (${formatRupiah(kurang)})` +
          (tunai ? `. Kembalian ${formatRupiah(hasil.change)}.` : ".")
      );
      setUangDiterima((prev) => ({ ...prev, [order.id]: "" }));
      setStruk({ order, payment: hasil.payment });
      await muat();
      onBerubah?.();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mencatat pembayaran");
    }
  };

  const majukanStatus = async (order: OrderApi) => {
    const berikut = STATUS_BERIKUT[order.status];
    if (!berikut) return;
    setGalat(null);
    setPesan(null);
    try {
      await ubahStatusPesanan(order.id, berikut);
      setPesan(`Status pesanan ${order.code} menjadi ${LABEL_STATUS[berikut]}.`);
      await muat();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mengubah status pesanan");
    }
  };

  const batalkan = async (order: OrderApi) => {
    const alasan = window.prompt(`Alasan membatalkan pesanan ${order.code}:`);
    if (!alasan) return;
    setGalat(null);
    setPesan(null);
    try {
      await ubahStatusPesanan(order.id, "CANCELLED", alasan);
      setPesan(`Pesanan ${order.code} dibatalkan.`);
      await muat();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal membatalkan pesanan");
    }
  };

  const totalEdit = editItems.reduce((jumlah, it) => jumlah + hargaMenu(it.menuItemId) * it.quantity, 0);

  return (
    <section className="panel kelola-panel">
      <div className="panel-header">
        <div>
          <h2>Daftar Pesanan Hari Ini</h2>
          <p className="muted">Diperbarui otomatis setiap 5 detik.</p>
        </div>
      </div>

      <div className="filter-row">
        <label>
          Status
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as "" | StatusPesanan)}
            aria-label="Saring menurut status"
          >
            <option value="">Semua status</option>
            {(Object.keys(LABEL_STATUS) as StatusPesanan[]).map((status) => (
              <option key={status} value={status}>
                {LABEL_STATUS[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={hanyaBelumDibayar}
            onChange={(e) => setHanyaBelumDibayar(e.target.checked)}
          />
          Hanya belum dibayar
        </label>
      </div>

      {galat && <p className="error">{galat}</p>}
      {pesan && <p className="sukses">{pesan}</p>}

      {orders === null ? (
        <p className="muted">Memuat pesanan...</p>
      ) : orders.length === 0 ? (
        <p className="muted">Belum ada pesanan hari ini.</p>
      ) : (
        <div className="daftar-pesanan">
          {orders.map((order) => {
            const terbayar = order.payments.reduce((jumlah, p) => jumlah + p.amount, 0);
            const kurang = Math.max(order.total - terbayar, 0);
            const bisaDiedit = order.status === "NEW" && order.payments.length === 0 && bisaKasir;
            const bisaDibatalkan =
              order.status === "NEW" && order.payments.length === 0 && bisaKasir;
            const sedangDiedit = editOrder?.id === order.id;
            return (
              <article className="order-card" key={order.id}>
                <div className="order-card-head">
                  <div>
                    <strong>{order.code}</strong>{" "}
                    <span className={`status-badge status-${order.status.toLowerCase()}`}>
                      {LABEL_STATUS[order.status]}
                    </span>
                    <div className="muted">
                      {LABEL_KANAL[order.channel]} •{" "}
                      {new Date(order.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                      {order.customerName ? ` • ${order.customerName}` : ""}
                      {order.nomorMeja ? ` • Meja ${order.nomorMeja}` : ""}
                      {order.nomorTelepon ? ` • Telp ${order.nomorTelepon}` : ""}
                    </div>
                  </div>
                  <div className="order-total">
                    <small className="muted">
                      {order.status === "CANCELLED"
                        ? "Dibatalkan"
                        : kurang > 0
                          ? `Belum lunas (${formatRupiah(kurang)})`
                          : "Lunas"}
                    </small>
                    <strong>{formatRupiah(order.total)}</strong>
                  </div>
                </div>

                <ul className="order-items">
                  {order.items.map((it) => (
                    <li key={it.id}>
                      <span>
                        {it.quantity}x {namaMenu(it.menuItemId)}
                      </span>
                      <span>{formatRupiah(it.quantity * it.unitPrice)}</span>
                    </li>
                  ))}
                </ul>

                {order.cancelReason && (
                  <p className="muted">Alasan batal: {order.cancelReason}</p>
                )}

                <div className="row-actions">
                  {bisaDiedit && !sedangDiedit && (
                    <button
                      className="secondary kecil"
                      type="button"
                      onClick={() => void mulaiEdit(order)}
                    >
                      Ubah Item
                    </button>
                  )}
                  {bisaUbahStatus && STATUS_BERIKUT[order.status] && (
                    <button
                      className="secondary kecil"
                      type="button"
                      onClick={() => void majukanStatus(order)}
                    >
                      Majukan ke {LABEL_STATUS[STATUS_BERIKUT[order.status]!]}
                    </button>
                  )}
                  {bisaDibatalkan && (
                    <button
                      className="secondary kecil bahaya"
                      type="button"
                      onClick={() => void batalkan(order)}
                    >
                      Batalkan
                    </button>
                  )}
                </div>

                {bisaKasir && order.status !== "CANCELLED" && kurang > 0 && (
                  <div className="bayar-box">
                    <div className="bayar-row">
                      <select
                        value={metode}
                        onChange={(e) => setMetode(e.target.value as MetodeBayarKonfigurasi)}
                        aria-label="Metode pembayaran"
                      >
                        {metodeBayar.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      {metode === "TUNAI" && (
                        <label className="input-tunai">
                          Uang diterima (Rp)
                          <input
                            type="number"
                            min={kurang}
                            step={1}
                            inputMode="numeric"
                            placeholder={`Min. ${kurang}`}
                            value={uangDiterima[order.id] ?? ""}
                            onChange={(e) =>
                              setUangDiterima((prev) => ({
                                ...prev,
                                [order.id]: e.target.value
                              }))
                            }
                          />
                        </label>
                      )}
                      <button
                        className="cta kecil"
                        type="button"
                        disabled={
                          metode === "TUNAI" &&
                          (!Number.isInteger(Number(uangDiterima[order.id] ?? "")) ||
                            Number(uangDiterima[order.id] ?? "") < kurang)
                        }
                        onClick={() => void bayar(order)}
                      >
                        Catat Pembayaran
                      </button>
                    </div>
                    {metode === "TUNAI" && (() => {
                      const nominal = Number(uangDiterima[order.id] ?? "");
                      if (!Number.isInteger(nominal) || nominal < kurang) return null;
                      return (
                        <small className="muted">
                          Kembalian: <strong>{formatRupiah(nominal - kurang)}</strong>
                        </small>
                      );
                    })()}
                  </div>
                )}

                {order.payments.length > 0 && (
                  <div className="row-actions">
                    <button
                      className="secondary kecil"
                      type="button"
                      onClick={() => setStruk({ order, payment: order.payments[0] })}
                    >
                      Lihat Struk / Cetak
                    </button>
                  </div>
                )}

                {sedangDiedit && (
                  <div className="editor-pesanan">
                    <h4>Ubah Item Pesanan {order.code}</h4>
                    <p className="muted">
                      Item hanya dapat diubah selama status Diproses dan belum ada pembayaran.
                    </p>
                    <ul className="order-items">
                      {editItems.map((it) => (
                        <li key={it.menuItemId}>
                          <span>
                            {namaMenu(it.menuItemId)} — {formatRupiah(hargaMenu(it.menuItemId))}
                          </span>
                          <span className="qty-actions">
                            <button
                              type="button"
                              onClick={() => ubahQtyEdit(it.menuItemId, -1)}
                            >
                              -
                            </button>
                            <strong>{it.quantity}</strong>
                            <button
                              type="button"
                              onClick={() => ubahQtyEdit(it.menuItemId, 1)}
                            >
                              +
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="bayar-row">
                      <select
                        value={pilihMenu}
                        onChange={(e) => setPilihMenu(e.target.value)}
                        aria-label="Tambah menu"
                      >
                        <option value="">-- pilih menu untuk ditambah --</option>
                        {menu
                          .filter((m) => !m.soldOut)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({formatRupiah(m.price)})
                            </option>
                          ))}
                      </select>
                      <button className="secondary kecil" type="button" onClick={tambahItemEdit}>
                        Tambah Item
                      </button>
                    </div>
                    <div className="editor-footer">
                      <strong>Total baru: {formatRupiah(totalEdit)}</strong>
                      <div className="row-actions">
                        <button
                          className="cta kecil"
                          type="button"
                          disabled={menyimpan}
                          onClick={() => void simpanEdit()}
                        >
                          {menyimpan ? "Menyimpan..." : "Simpan Item"}
                        </button>
                        <button
                          className="secondary kecil"
                          type="button"
                          onClick={() => setEditOrder(null)}
                        >
                          Tutup
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {struk && (
        <StrukPembayaran
          order={struk.order}
          payment={struk.payment}
          namaMenu={namaMenu}
          onTutup={() => setStruk(null)}
        />
      )}
    </section>
  );
}
