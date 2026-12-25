import { useEffect, useMemo, useState } from "react";
import {
  METODE_API,
  ambilConfig,
  ambilKategori,
  ambilMenu,
  ambilSesi,
  buatOrder,
  formatRupiah,
  login,
  logout,
  type KategoriApi,
  type MenuItemApi,
  type OrderApi,
  type PembayaranApi,
  type ProductConfig,
  type Staff
} from "./api";
import LaporanPenjualan from "./components/LaporanPenjualan";
import DaftarPesanan from "./components/DaftarPesanan";
import KelolaMenu from "./components/KelolaMenu";
import KelolaStaf from "./components/KelolaStaf";
import LayarDapur from "./components/LayarDapur";
import StrukPembayaran from "./components/StrukPembayaran";

type MetodeBayar = ProductConfig["fitur"]["metodeBayar"][number];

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

const ubahKeMenuTampilan = (
  items: MenuItemApi[],
  kategori: KategoriApi[],
  pakaiKategori: boolean
): MenuItem[] =>
  items.map((m) => ({
    id: m.id,
    nama: m.name,
    kategori: pakaiKategori
      ? kategori.find((k) => k.id === m.categoryId)?.name ?? "Tanpa Kategori"
      : /kopi|teh|es |air|soda/i.test(m.name)
        ? "Minuman"
        : "Makanan",
    harga: m.price,
    gambar: m.photoUrl ?? "",
    stokHabis: m.soldOut
  }));

export default function App() {
  const [config, setConfig] = useState<ProductConfig | null>(null);
  const [staff, setStaff] = useState<Staff | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>(MENU_CONTOH);
  const [daftarKategori, setDaftarKategori] = useState<KategoriApi[]>([]);
  const [namaWarung, setNamaWarung] = useState("Warung Kita (Bisa Diubah)");
  const [search, setSearch] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");
  const [namaPelanggan, setNamaPelanggan] = useState("");
  const [nomorMeja, setNomorMeja] = useState("");
  const [nomorTelepon, setNomorTelepon] = useState("");
  const [uangTunai, setUangTunai] = useState("");
  const [struk, setStruk] = useState<{ order: OrderApi; payment: PembayaranApi } | null>(null);
  const [metodeBayar, setMetodeBayar] = useState<MetodeBayar>("TUNAI");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [tabAktif, setTabAktif] = useState<
    "kasir" | "pesanan" | "dapur" | "menu" | "pengguna" | "laporan"
  >("kasir");
  const [versiMenu, setVersiMenu] = useState(0);
  const [memproses, setMemproses] = useState(false);
  const [notifikasi, setNotifikasi] = useState<{ tipe: "sukses" | "error"; teks: string } | null>(
    null
  );
  const [versiLaporan, setVersiLaporan] = useState(0);

  useEffect(() => {
    ambilConfig()
      .then((data) => {
        setConfig(data);
        setMetodeBayar(data.fitur.metodeBayar[0] ?? "TUNAI");
      })
      .catch(() => setConfig(null));
    ambilSesi().then(setStaff).catch(() => setStaff(null));
  }, []);

  useEffect(() => {
    if (!staff) {
      setMenu(MENU_CONTOH);
      setDaftarKategori([]);
      return;
    }
    const pakaiKategori = config?.fitur.kategoriMenu ?? false;
    Promise.all([ambilMenu(), pakaiKategori ? ambilKategori() : Promise.resolve([])])
      .then(([items, kategori]) => {
        setDaftarKategori(kategori);
        setMenu(ubahKeMenuTampilan(items, kategori, pakaiKategori));
      })
      .catch(() => undefined);
  }, [staff, versiMenu, config?.fitur.kategoriMenu]);

  const kategoriList = useMemo(() => {
    if (config?.fitur.kategoriMenu && daftarKategori.length > 0) {
      const nama = daftarKategori.map((k) => k.name);
      if (menu.some((m) => m.kategori === "Tanpa Kategori")) nama.push("Tanpa Kategori");
      return ["Semua", ...nama];
    }
    const set = new Set(menu.map((m) => m.kategori));
    return ["Semua", ...Array.from(set)];
  }, [menu, daftarKategori, config]);

  useEffect(() => {
    if (!kategoriList.includes(kategoriAktif)) setKategoriAktif("Semua");
  }, [kategoriList, kategoriAktif]);

  const menuTersaring = useMemo(() => {
    return menu.filter((item) => {
      const cocokNama = item.nama.toLowerCase().includes(search.toLowerCase());
      const cocokKat =
        !config?.fitur.kategoriMenu ||
        kategoriAktif === "Semua" ||
        item.kategori === kategoriAktif;
      return cocokNama && cocokKat;
    });
  }, [menu, search, kategoriAktif, config]);

  const grupMenu = useMemo(() => {
    const urutan = kategoriList.filter((k) => k !== "Semua");
    const peta = new Map<string, MenuItem[]>();
    for (const item of menuTersaring) {
      const daftar = peta.get(item.kategori) ?? [];
      daftar.push(item);
      peta.set(item.kategori, daftar);
    }
    const hasil: { kategori: string; items: MenuItem[] }[] = [];
    for (const nama of urutan) {
      const daftar = peta.get(nama);
      if (daftar?.length) {
        hasil.push({ kategori: nama, items: daftar });
        peta.delete(nama);
      }
    }
    for (const [nama, daftar] of peta) {
      hasil.push({ kategori: nama, items: daftar });
    }
    return hasil;
  }, [menuTersaring, kategoriList]);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const hasil = await login(email, password);
      setStaff(hasil);
      setPassword("");
      if (hasil.peran.includes("OWNER")) setTabAktif("laporan");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Login gagal");
    }
  };

  const handleLogout = async () => {
    await logout();
    setStaff(null);
    setTabAktif("kasir");
  };

  const handleImgError = (item: MenuItem) => (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    const warna = item.kategori === "Minuman" ? "#dbeafe" : "#fef3c7";
    img.src = buatPlaceholderSvg(item.nama, warna);
  };

  const handleProsesPesanan = async () => {
    if (cart.length === 0 || !config || memproses) return;
    const bayarDiAwal = config.fitur.waktuBayar === "DI_AWAL";
    const tunaiDiAwal = bayarDiAwal && metodeBayar === "TUNAI";
    const nominalTunai = Number(uangTunai);
    if (tunaiDiAwal && (!Number.isInteger(nominalTunai) || nominalTunai < total)) {
      setNotifikasi({
        tipe: "error",
        teks: "Uang diterima harus bilangan bulat dan tidak kurang dari total pesanan"
      });
      return;
    }
    const pakaiMeja = config.fitur.penandaPesanan.includes("NOMOR_MEJA");
    const pakaiTelepon = config.fitur.penandaPesanan.includes("NOMOR_TELEPON");
    const meja = pakaiMeja ? nomorMeja.trim() : "";
    const telepon = pakaiTelepon ? nomorTelepon.trim() : "";
    if (!meja && !telepon) {
      setNotifikasi({
        tipe: "error",
        teks: "Isi nomor meja atau nomor telepon sesuai penanda yang aktif"
      });
      return;
    }
    setMemproses(true);
    setNotifikasi(null);
    try {
      // FR-PAY-05: pada produk Bayar di Awal, pembayaran dikirim bersama pesanan
      // sehingga tidak mungkin tersimpan pesanan belum lunas.
      const order = await buatOrder({
        channel: meja ? "DINE_IN" : "TAKEAWAY",
        customerName: namaPelanggan.trim() || undefined,
        ...(meja ? { nomorMeja: meja } : {}),
        ...(telepon ? { nomorTelepon: telepon } : {}),
        items: cart.map((item) => ({ menuItemId: item.id, quantity: item.qty })),
        ...(bayarDiAwal
          ? {
              payment: {
                method: METODE_API[metodeBayar],
                ...(tunaiDiAwal ? { cashReceived: nominalTunai } : {})
              }
            }
          : {})
      });
      let infoKembalian = "";
      if (bayarDiAwal) {
        const payment = order.payments?.[0];
        if (payment) {
          const kembalian =
            payment.method === "CASH" && payment.cashReceived != null && payment.cashReceived > order.total
              ? payment.cashReceived - order.total
              : 0;
          setStruk({ order, payment });
          if (tunaiDiAwal) infoKembalian = ` Kembalian ${formatRupiah(kembalian)}.`;
        }
      }
      setCart([]);
      setNamaPelanggan("");
      setNomorMeja("");
      setNomorTelepon("");
      setUangTunai("");
      setVersiLaporan((v) => v + 1);
      setNotifikasi({
        tipe: "sukses",
        teks: bayarDiAwal
          ? `Pesanan ${order.code} tersimpan & lunas (${formatRupiah(order.total)}).${infoKembalian}`
          : `Pesanan ${order.code} tersimpan (${formatRupiah(order.total)}). Catat pembayaran dari tab Pesanan.`
      });
    } catch (err) {
      setNotifikasi({
        tipe: "error",
        teks: err instanceof Error ? err.message : "Gagal memproses pesanan"
      });
    } finally {
      setMemproses(false);
    }
  };

  const pemilik = staff?.peran.includes("OWNER") ?? false;

  const renderKartu = (item: MenuItem) => (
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
      <div className="badge">{item.stokHabis ? "Habis" : item.kategori}</div>
      <div className="card-title">{item.nama}</div>
      <div className="price">{formatRupiah(item.harga)}</div>
    </button>
  );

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

        {staff ? (
          <div className="sesi">
            <span>
              {staff.nama} <small className="muted">({staff.peran.join(", ")})</small>
            </span>
            <button className="secondary" onClick={() => void handleLogout()}>
              Keluar
            </button>
          </div>
        ) : (
          <form className="login-form" onSubmit={(e) => void handleLogin(e)}>
            <strong>Masuk</strong>
            <input
              type="email"
              placeholder="email@notawarung.test"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {loginError && <p className="error">{loginError}</p>}
            <button className="cta" type="submit">
              Masuk
            </button>
          </form>
        )}

        <div className="nav-tabs">
          <button
            className={tabAktif === "kasir" ? "active" : ""}
            onClick={() => setTabAktif("kasir")}
          >
            Kasir
          </button>
          {staff && (
            <button
              className={tabAktif === "pesanan" ? "active" : ""}
              onClick={() => setTabAktif("pesanan")}
            >
              Pesanan
            </button>
          )}
          {config?.fitur.layarDapur && staff && (
            <button
              className={tabAktif === "dapur" ? "active" : ""}
              onClick={() => setTabAktif("dapur")}
            >
              Layar Dapur
            </button>
          )}
          {staff && (
            <button
              className={tabAktif === "menu" ? "active" : ""}
              onClick={() => setTabAktif("menu")}
            >
              Kelola Menu
            </button>
          )}
          {pemilik && (
            <button
              className={tabAktif === "pengguna" ? "active" : ""}
              onClick={() => setTabAktif("pengguna")}
            >
              Akun Staf
            </button>
          )}
          {pemilik && (
            <button
              className={tabAktif === "laporan" ? "active" : ""}
              onClick={() => setTabAktif("laporan")}
            >
              Laporan
            </button>
          )}
        </div>

        {tabAktif === "kasir" ? (
          <>
            <div className="order-meta">
              <label>Nama Pelanggan</label>
              <input
                placeholder="Contoh: Budi"
                value={namaPelanggan}
                onChange={(e) => setNamaPelanggan(e.target.value)}
              />
              {config?.fitur.penandaPesanan.includes("NOMOR_MEJA") && (
                <>
                  <label>Nomor Meja</label>
                  <input
                    placeholder="Contoh: 4 atau Teras 2"
                    value={nomorMeja}
                    onChange={(e) => setNomorMeja(e.target.value)}
                  />
                </>
              )}
              {config?.fitur.penandaPesanan.includes("NOMOR_TELEPON") && (
                <>
                  <label>Nomor Telepon</label>
                  <input
                    placeholder="Contoh: 08123456789"
                    value={nomorTelepon}
                    onChange={(e) => setNomorTelepon(e.target.value)}
                  />
                </>
              )}
              <small className="muted">
                {config?.fitur.penandaPesanan.length === 2
                  ? "Isi minimal salah satu: nomor meja atau nomor telepon."
                  : config?.fitur.penandaPesanan.includes("NOMOR_MEJA")
                    ? "Nomor meja wajib diisi."
                    : "Nomor telepon wajib diisi."}
              </small>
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

              {config?.fitur.waktuBayar === "DI_AWAL" && metodeBayar === "TUNAI" && (
                <label className="input-tunai">
                  Uang diterima (Rp)
                  <input
                    type="number"
                    min={total}
                    step={1}
                    inputMode="numeric"
                    placeholder={total > 0 ? `Min. ${total}` : "Uang diterima"}
                    value={uangTunai}
                    onChange={(e) => setUangTunai(e.target.value)}
                  />
                  {Number.isInteger(Number(uangTunai)) && Number(uangTunai) >= total && total > 0 && (
                    <small className="muted">
                      Kembalian: <strong>{formatRupiah(Number(uangTunai) - total)}</strong>
                    </small>
                  )}
                </label>
              )}

              {notifikasi && (
                <p className={notifikasi.tipe === "error" ? "error" : "muted"}>
                  {notifikasi.teks}
                </p>
              )}

              <button
                className="cta"
                disabled={cart.length === 0 || memproses}
                onClick={() => void handleProsesPesanan()}
              >
                {memproses ? "Memproses..." : "PROSES PESANAN"}
              </button>
            </div>
          </>
        ) : tabAktif === "laporan" && pemilik ? (
          <div className="muted">Pilih rentang tanggal pada panel laporan untuk melihat rekap.</div>
        ) : (
          <div className="muted">Panel aktif tersedia di sebelah kanan.</div>
        )}
      </aside>

      <main className="catalog">
        {tabAktif === "laporan" && pemilik ? (
          <LaporanPenjualan
            eksporCsvAktif={config?.fitur.eksporCsv ?? false}
            versiMuat={versiLaporan}
          />
        ) : tabAktif === "menu" && staff ? (
          <KelolaMenu
            pemilik={pemilik}
            kategoriMenu={config?.fitur.kategoriMenu ?? false}
            onBerubah={() => setVersiMenu((v) => v + 1)}
          />
        ) : tabAktif === "pengguna" && pemilik ? (
          <KelolaStaf />
        ) : tabAktif === "pesanan" && staff ? (
          <DaftarPesanan
            peran={staff.peran}
            metodeBayar={config?.fitur.metodeBayar ?? ["TUNAI"]}
            onBerubah={() => setVersiLaporan((v) => v + 1)}
          />
        ) : tabAktif === "dapur" && config?.fitur.layarDapur && staff ? (
          <LayarDapur />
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

            {config?.fitur.kategoriMenu ? (
              grupMenu.length === 0 ? (
                <p className="muted">Menu tidak ditemukan.</p>
              ) : (
                grupMenu.map((grup) => (
                  <div className="kategori-grup" key={grup.kategori}>
                    <h3 className="kategori-judul">{grup.kategori}</h3>
                    <section className="grid">{grup.items.map(renderKartu)}</section>
                  </div>
                ))
              )
            ) : (
              <section className="grid">{menuTersaring.map(renderKartu)}</section>
            )}
          </>
        )}
      </main>

      {struk && (
        <StrukPembayaran
          order={struk.order}
          payment={struk.payment}
          namaMenu={(id) => menu.find((m) => m.id === id)?.nama ?? `Menu #${id}`}
          onTutup={() => setStruk(null)}
        />
      )}
    </div>
  );
}
