import { useEffect, useMemo, useState } from "react";

type MetodeBayar = "TUNAI" | "QRIS" | "TRANSFER";
type PenandaPesanan = "NOMOR_MEJA" | "NOMOR_TELEPON";

interface ProductConfig {
  produk: string;
  fitur: {
    kategoriMenu: boolean;
    penandaPesanan: PenandaPesanan[];
    layarDapur: boolean;
    metodeBayar: MetodeBayar[];
    waktuBayar: "DI_AWAL" | "DI_AKHIR";
    eksporCsv: boolean;
  };
}

interface MenuItem {
  id: number;
  nama: string;
  kategori: string;
  harga: number;
  gambar: string;
  stokHabis?: boolean;
}

interface CartItem extends MenuItem {
  qty: number;
}

const buatPlaceholderSvg = (label: string, bg: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240">
    <rect width="400" height="240" fill="${bg}"/>
    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
      fill="#1f2937" font-family="system-ui, sans-serif" font-size="24" font-weight="700">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const MENU_CONTOH: MenuItem[] = [
  {
    id: 1,
    nama: "Nasi Goreng Kampung",
    kategori: "Makanan",
    harga: 15000,
    gambar: "/images/nasi-goreng.jpg"
  },
  {
    id: 2,
    nama: "Mie Goreng Warung",
    kategori: "Makanan",
    harga: 13000,
    gambar: "/images/mie-goreng.jpg"
  },
  {
    id: 3,
    nama: "Ayam Penyet Sambal",
    kategori: "Makanan",
    harga: 20000,
    gambar: "/images/ayam-penyet.jpg"
  },
  {
    id: 4,
    nama: "Es Teh Manis",
    kategori: "Minuman",
    harga: 5000,
    gambar: "/images/es-teh.jpg"
  },
  {
    id: 5,
    nama: "Kopi Hitam Tubruk",
    kategori: "Minuman",
    harga: 6000,
    gambar: "/images/kopi-hitam.jpg",
    stokHabis: true
  }
];

const formatRupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(n);

export default function App() {
  const [config, setConfig] = useState<ProductConfig | null>(null);
  const [namaWarung, setNamaWarung] = useState("Warung Kita (Bisa Diubah)");
  const [search, setSearch] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");
  const [penanda, setPenanda] = useState("");
  const [metodeBayar, setMetodeBayar] = useState<MetodeBayar>("TUNAI");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tabAktif, setTabAktif] = useState<"kasir" | "dapur">("kasir");

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((data: ProductConfig) => {
        setConfig(data);
        setMetodeBayar(data.fitur.metodeBayar[0] ?? "TUNAI");
      })
      .catch(() => setConfig(null));
  }, []);

  const kategoriList = useMemo(() => {
    const set = new Set(MENU_CONTOH.map((m) => m.kategori));
    return ["Semua", ...Array.from(set)];
  }, []);

  const menuTersaring = useMemo(() => {
    return MENU_CONTOH.filter((item) => {
      const cocokNama = item.nama.toLowerCase().includes(search.toLowerCase());
      const cocokKat =
        !config?.fitur.kategoriMenu ||
        kategoriAktif === "Semua" ||
        item.kategori === kategoriAktif;
      return cocokNama && cocokKat;
    });
  }, [search, kategoriAktif, config]);

  const tambahItem = (item: MenuItem) => {
    if (item.stokHabis) return;
    setCart((prev) => {
      const ada = prev.find((c) => c.id === item.id);
      if (ada) {
        return prev.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const ubahQty = (id: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.id === id ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const total = cart.reduce((sum, item) => sum + item.harga * item.qty, 0);

  const eksporCsv = () => {
    const rows = [
      "Nama Menu,Qty,Harga,Subtotal",
      ...cart.map((c) => `"${c.nama}",${c.qty},${c.harga},${c.qty * c.harga}`)
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nota-warung.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImgError = (item: MenuItem) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    const warna = item.kategori === "Minuman" ? "#dbeafe" : "#fef3c7";
    img.src = buatPlaceholderSvg(item.nama, warna);
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-box">
          <input
            className="brand-input"
            value={namaWarung}
            onChange={(e) => setNamaWarung(e.target.value)}
            aria-label="Nama Warung"
          />
          <small>Varian aktif: {config?.produk ?? "Memuat..."}</small>
        </div>

        <div className="nav-tabs">
          <button
            className={tabAktif === "kasir" ? "active" : ""}
            onClick={() => setTabAktif("kasir")}
          >
            Kasir
          </button>
          {config?.fitur.layarDapur && (
            <button
              className={tabAktif === "dapur" ? "active" : ""}
              onClick={() => setTabAktif("dapur")}
            >
              Layar Dapur
            </button>
          )}
        </div>

        <div className="order-meta">
          <label>
            {config?.fitur.penandaPesanan.includes("NOMOR_MEJA")
              ? "No. Meja / Penanda"
              : "No. Telepon / Penanda"}
          </label>
          <input
            placeholder="Contoh: Meja 04 atau 0812..."
            value={penanda}
            onChange={(e) => setPenanda(e.target.value)}
          />
        </div>

        <div className="cart-list">
          {cart.length === 0 ? (
            <p className="empty">Belum ada pesanan. Klik menu di kanan.</p>
          ) : (
            cart.map((item) => (
              <div className="cart-row" key={item.id}>
                <div className="cart-left">
                  <img
                    src={item.gambar}
                    alt={item.nama}
                    className="cart-img"
                    onError={handleImgError(item)}
                  />
                  <div>
                    <strong>{item.nama}</strong>
                    <div className="muted">
                      {item.qty} x {formatRupiah(item.harga)}
                    </div>
                  </div>
                </div>
                <div className="qty-actions">
                  <button onClick={() => ubahQty(item.id, -1)}>-</button>
                  <button onClick={() => ubahQty(item.id, 1)}>+</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="summary">
          <div className="total-row">
            <span>TOTAL</span>
            <strong>{formatRupiah(total)}</strong>
          </div>

          <div className="payment-row">
            {(config?.fitur.metodeBayar ?? ["TUNAI"]).map((m) => (
              <button
                key={m}
                className={metodeBayar === m ? "chip active" : "chip"}
                onClick={() => setMetodeBayar(m)}
              >
                {m}
              </button>
            ))}
          </div>

          <small className="muted">
            Waktu bayar: {config?.fitur.waktuBayar ?? "DI_AKHIR"}
          </small>

          <button
            className="cta"
            disabled={cart.length === 0}
            onClick={() => alert(`Nota disimpan (${metodeBayar})`)}
          >
            PROSES PESANAN
          </button>

          {config?.fitur.eksporCsv && (
            <button className="secondary" onClick={eksporCsv}>
              Ekspor CSV
            </button>
          )}
        </div>
      </aside>

      <main className="catalog">
        {tabAktif === "dapur" && config?.fitur.layarDapur ? (
          <section className="kitchen-panel">
            <h2>Antrean Dapur</h2>
            <p className="muted">
              Pesanan aktif ({penanda || "Tanpa penanda"}): {cart.length} jenis item.
            </p>
            <ul>
              {cart.map((c) => (
                <li key={c.id}>
                  {c.qty}x {c.nama}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <header className="catalog-header">
              <input
                className="search"
                placeholder="Cari menu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {config?.fitur.kategoriMenu && (
                <select
                  value={kategoriAktif}
                  onChange={(e) => setKategoriAktif(e.target.value)}
                >
                  {kategoriList.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              )}
            </header>

            <section className="grid">
              {menuTersaring.map((item) => (
                <button
                  key={item.id}
                  className={item.stokHabis ? "card disabled" : "card"}
                  onClick={() => tambahItem(item)}
                  disabled={item.stokHabis}
                >
                  <img
                    src={item.gambar}
                    alt={item.nama}
                    className="card-img"
                    onError={handleImgError(item)}
                  />
                  <div className="badge">
                    {item.stokHabis ? "Habis" : item.kategori}
                  </div>
                  <div className="card-title">{item.nama}</div>
                  <div className="price">{formatRupiah(item.harga)}</div>
                </button>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}