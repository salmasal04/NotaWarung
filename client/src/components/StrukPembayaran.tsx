import { formatRupiah, type OrderApi, type PembayaranApi } from "../api";

interface Props {
  order: OrderApi;
  payment: PembayaranApi;
  namaMenu: (id: number) => string;
  onTutup: () => void;
}

const LABEL_METODE: Record<PembayaranApi["method"], string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank"
};

const formatWaktu = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta"
  });

// FR-PAY-07: rincian setelah pembayaran (kode, item, total, metode, waktu bayar)
// yang dapat dicetak dari browser.
export default function StrukPembayaran({ order, payment, namaMenu, onTutup }: Props) {
  const kembalian =
    payment.method === "CASH" && payment.cashReceived != null
      ? Math.max(payment.cashReceived - payment.amount, 0)
      : 0;

  return (
    <div className="struk-overlay no-print-latar" role="dialog" aria-modal="true">
      <div className="struk-kotak">
        <div className="struk-cetak">
          <div className="struk-judul">
            <strong>NOTA PEMBAYARAN</strong>
            <span>NotaWarung</span>
          </div>

          <dl className="struk-meta">
            <div>
              <dt>Kode</dt>
              <dd>{order.code}</dd>
            </div>
            <div>
              <dt>Waktu bayar</dt>
              <dd>{formatWaktu(payment.paidAt)}</dd>
            </div>
            <div>
              <dt>Metode</dt>
              <dd>{LABEL_METODE[payment.method]}</dd>
            </div>
            {order.customerName && (
              <div>
                <dt>Pelanggan</dt>
                <dd>{order.customerName}</dd>
              </div>
            )}
            {order.nomorMeja && (
              <div>
                <dt>Nomor meja</dt>
                <dd>{order.nomorMeja}</dd>
              </div>
            )}
            {order.nomorTelepon && (
              <div>
                <dt>Nomor telepon</dt>
                <dd>{order.nomorTelepon}</dd>
              </div>
            )}
          </dl>

          <table className="struk-item">
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((it) => (
                <tr key={it.id}>
                  <td>{it.menuItem?.name ?? namaMenu(it.menuItemId)}</td>
                  <td>{it.quantity}</td>
                  <td>{formatRupiah(it.quantity * it.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="struk-total">
            <div>
              <span>Total</span>
              <strong>{formatRupiah(order.total)}</strong>
            </div>
            {payment.method === "CASH" && (
              <>
                <div>
                  <span>Uang diterima</span>
                  <span>{formatRupiah(payment.cashReceived ?? payment.amount)}</span>
                </div>
                <div>
                  <span>Kembalian</span>
                  <span>{formatRupiah(kembalian)}</span>
                </div>
              </>
            )}
          </div>

          <p className="struk-terima">Terima kasih telah berkunjung.</p>
        </div>

        <div className="row-actions struk-aksi no-print">
          <button className="cta kecil" type="button" onClick={() => window.print()}>
            Cetak Struk
          </button>
          <button className="secondary kecil" type="button" onClick={onTutup}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
