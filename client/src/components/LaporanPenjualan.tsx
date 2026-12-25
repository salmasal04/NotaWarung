import { useCallback, useEffect, useState } from "react";
import {
  ambilLaporan,
  formatRupiah,
  hariIni,
  unduhLaporanCsv,
  type LaporanPenjualan as DataLaporan
} from "../api";

interface Props {
  eksporCsvAktif: boolean;
  versiMuat?: number;
}

const LABEL_KANAL: Record<DataLaporan["pendapatanPerKanal"][number]["kanal"], string> = {
  DINE_IN: "Makan di Tempat",
  TAKEAWAY: "Bawa Pulang",
  DELIVERY: "Pesan Antar"
};

const LABEL_METODE: Record<DataLaporan["pendapatanPerMetode"][number]["metode"], string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  BANK_TRANSFER: "Transfer Bank"
};

export default function LaporanPenjualan({ eksporCsvAktif, versiMuat = 0 }: Props) {
  const [dari, setDari] = useState(hariIni());
  const [sampai, setSampai] = useState(hariIni());
  const [laporan, setLaporan] = useState<DataLaporan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    setError(null);
    try {
      setLaporan(await ambilLaporan(dari, sampai));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan");
      setLaporan(null);
    } finally {
      setMemuat(false);
    }
  }, [dari, sampai, versiMuat]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const ekspor = async () => {
    setError(null);
    try {
      await unduhLaporanCsv(dari, sampai);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor CSV");
    }
  };

  return (
    <section className="laporan">
      <header className="laporan-header">
        <div>
          <h2>Laporan Penjualan</h2>
          <p className="muted">
            Rekap pesanan & pendapatan (kecuali pesanan dibatalkan) — khusus Pemilik
          </p>
        </div>
        <div className="laporan-filter">
          <label>
            Dari
            <input type="date" value={dari} onChange={(e) => setDari(e.target.value)} />
          </label>
          <label>
            Sampai
            <input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} />
          </label>
          <button className="secondary" onClick={() => void muat()} disabled={memuat}>
            {memuat ? "Memuat..." : "Muat Ulang"}
          </button>
          {eksporCsvAktif && (
            <button className="cta" onClick={() => void ekspor()}>
              Ekspor CSV
            </button>
          )}
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      {laporan && (
        <>
          <div className="ringkasan">
            <div className="kartu">
              <span className="muted">Total Pesanan</span>
              <strong>{laporan.jumlahPesanan}</strong>
            </div>
            <div className="kartu">
              <span className="muted">Total Pendapatan</span>
              <strong>{formatRupiah(laporan.pendapatan)}</strong>
            </div>
            <div className="kartu">
              <span className="muted">Periode</span>
              <strong>
                {laporan.dari} s.d. {laporan.sampai}
              </strong>
            </div>
          </div>

          <div className="laporan-grid">
            <div className="panel">
              <h3>Pendapatan per Metode Pembayaran</h3>
              <table>
                <thead>
                  <tr>
                    <th>Metode</th>
                    <th className="kanan">Pendapatan</th>
                  </tr>
                </thead>
                <tbody>
                  {laporan.pendapatanPerMetode.map((row) => (
                    <tr key={row.metode}>
                      <td>{LABEL_METODE[row.metode]}</td>
                      <td className="kanan">{formatRupiah(row.pendapatan)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="panel">
              <h3>Pendapatan per Kanal</h3>
              <table>
                <thead>
                  <tr>
                    <th>Kanal</th>
                    <th className="kanan">Pendapatan</th>
                  </tr>
                </thead>
                <tbody>
                  {laporan.pendapatanPerKanal.map((row) => (
                    <tr key={row.kanal}>
                      <td>{LABEL_KANAL[row.kanal]}</td>
                      <td className="kanan">{formatRupiah(row.pendapatan)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="panel">
              <h3>3 Item Terlaris</h3>
              {laporan.itemTerlaris.length === 0 ? (
                <p className="muted">Belum ada item pada periode ini.</p>
              ) : (
                <ol className="terlaris">
                  {laporan.itemTerlaris.map((item, indeks) => (
                    <li key={item.menuItemId}>
                      <strong>{item.nama}</strong>
                      <span className="muted">
                        {indeks + 1}. {item.jumlah} porsi · {formatRupiah(item.subtotal)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
