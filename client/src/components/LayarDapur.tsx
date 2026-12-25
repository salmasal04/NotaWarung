import { useCallback, useEffect, useState } from "react";
import {
  ambilPesananDapur,
  formatRupiah,
  ubahStatusPesanan,
  type OrderApi
} from "../api";

const LABEL_KANAL: Record<OrderApi["channel"], string> = {
  DINE_IN: "Makan di Tempat",
  TAKEAWAY: "Bawa Pulang",
  DELIVERY: "Pesan Antar"
};

export default function LayarDapur() {
  const [orders, setOrders] = useState<OrderApi[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [memprosesId, setMemprosesId] = useState<number | null>(null);

  const muat = useCallback(async () => {
    try {
      const data = await ambilPesananDapur();
      // FR-KDS-01: urutkan dari pesanan paling lama.
      setOrders(
        [...data].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id
        )
      );
      setGalat(null);
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal memuat antrean dapur");
    }
  }, []);

  useEffect(() => {
    void muat();
    // FR-KDS-02: perubahan status tampil di semua layar dalam 5 detik.
    const timer = window.setInterval(() => void muat(), 5000);
    return () => window.clearInterval(timer);
  }, [muat]);

  const tandaiDisajikan = async (order: OrderApi) => {
    if (memprosesId !== null) return;
    setMemprosesId(order.id);
    setGalat(null);
    setPesan(null);
    try {
      await ubahStatusPesanan(order.id, "PREPARING");
      setPesan(`Pesanan ${order.code} ditandai Disajikan.`);
      await muat();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menandai pesanan Disajikan");
    } finally {
      setMemprosesId(null);
    }
  };

  return (
    <section className="panel kelola-panel">
      <div className="panel-header">
        <div>
          <h2>Layar Dapur</h2>
          <p className="muted">
            Pesanan berstatus Diproses dari yang paling lama. Diperbarui otomatis setiap 5 detik.
          </p>
        </div>
      </div>

      {galat && <p className="error">{galat}</p>}
      {pesan && <p className="sukses">{pesan}</p>}

      {orders === null ? (
        <p className="muted">Memuat antrean dapur...</p>
      ) : orders.length === 0 ? (
        <p className="muted">Tidak ada pesanan yang menunggu di dapur.</p>
      ) : (
        <div className="daftar-pesanan">
          {orders.map((order) => {
            const penanda =
              [
                order.nomorMeja ? `Meja ${order.nomorMeja}` : null,
                order.nomorTelepon ? `Telp ${order.nomorTelepon}` : null,
                order.customerName?.trim() || null
              ]
                .filter(Boolean)
                .join(" • ") || "Tanpa penanda";
            return (
              <article className="order-card dapur-card" key={order.id}>
                <div className="order-card-head">
                  <div>
                    <strong>{order.code}</strong>{" "}
                    <span className="status-badge status-new">Diproses</span>
                    <div className="dapur-penanda">{penanda}</div>
                    <div className="muted">
                      {LABEL_KANAL[order.channel]} •{" "}
                      {new Date(order.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </div>
                  </div>
                  <div className="order-total">
                    <small className="muted">Total</small>
                    <strong>{formatRupiah(order.total)}</strong>
                  </div>
                </div>

                <ul className="order-items">
                  {order.items.map((it) => (
                    <li key={it.id}>
                      <span>
                        <strong>{it.quantity}x</strong>{" "}
                        {it.menuItem?.name ?? `Menu #${it.menuItemId}`}
                        {it.note ? <em className="muted"> — {it.note}</em> : null}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="row-actions">
                  <button
                    className="cta kecil"
                    type="button"
                    disabled={memprosesId !== null}
                    onClick={() => void tandaiDisajikan(order)}
                  >
                    {memprosesId === order.id ? "Menyimpan..." : "Tandai Disajikan"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
