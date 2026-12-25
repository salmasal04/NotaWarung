import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ambilKategori,
  ambilMenu,
  buatKategori,
  buatMenu,
  formatRupiah,
  hapusMenu,
  ubahMenu,
  type KategoriApi,
  type MasukanMenu,
  type MenuItemApi
} from "../api";

interface Props {
  pemilik: boolean;
  kategoriMenu: boolean;
  onBerubah?: () => void;
}

const FORM_KOSONG = { name: "", price: "", description: "", photoUrl: "", categoryId: "" };

export default function KelolaMenu({ pemilik, kategoriMenu, onBerubah }: Props) {
  const [items, setItems] = useState<MenuItemApi[]>([]);
  const [categories, setCategories] = useState<KategoriApi[]>([]);
  const [namaKategori, setNamaKategori] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(FORM_KOSONG);
  const [pratinjauGagal, setPratinjauGagal] = useState(false);

  const muat = useCallback(async () => {
    try {
      setGalat(null);
      if (kategoriMenu) {
        const [daftarMenu, daftarKategori] = await Promise.all([ambilMenu(), ambilKategori()]);
        setItems(daftarMenu);
        setCategories(daftarKategori);
      } else {
        setItems(await ambilMenu());
        setCategories([]);
      }
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal memuat menu");
    } finally {
      setMemuat(false);
    }
  }, [kategoriMenu]);

  useEffect(() => {
    void muat();
  }, [muat]);

  const resetForm = () => {
    setEditId(null);
    setForm(FORM_KOSONG);
    setPratinjauGagal(false);
  };

  const namaKategoriDari = (id?: number | null) =>
    categories.find((k) => k.id === id)?.name ?? "Tanpa kategori";

  const tambahKategori = async (e: FormEvent) => {
    e.preventDefault();
    const nama = namaKategori.trim();
    if (!nama) return;
    setGalat(null);
    setPesan(null);
    try {
      const kategori = await buatKategori({ name: nama });
      setNamaKategori("");
      setPesan(`Kategori "${kategori.name}" ditambahkan.`);
      await muat();
      onBerubah?.();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal membuat kategori menu");
    }
  };

  const simpan = async (e: FormEvent) => {
    e.preventDefault();
    setGalat(null);
    setPesan(null);
    const harga = Number(form.price);
    if (!Number.isInteger(harga) || harga <= 0) {
      setGalat("Harga harus bilangan bulat rupiah positif");
      return;
    }
    try {
      const data: MasukanMenu = {
        name: form.name.trim(),
        price: harga,
        description: form.description.trim() || null,
        photoUrl: form.photoUrl.trim() || null,
        ...(kategoriMenu
          ? { categoryId: form.categoryId ? Number(form.categoryId) : null }
          : {})
      };
      if (editId !== null) {
        await ubahMenu(editId, data);
        setPesan(`Menu "${data.name}" diperbarui.`);
      } else {
        await buatMenu(data);
        setPesan(`Menu "${data.name}" ditambahkan.`);
      }
      resetForm();
      await muat();
      onBerubah?.();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan menu");
    }
  };

  const mulaiUbah = (item: MenuItemApi) => {
    setEditId(item.id);
    setForm({
      name: item.name,
      price: String(item.price),
      description: item.description ?? "",
      photoUrl: item.photoUrl ?? "",
      categoryId: item.categoryId ? String(item.categoryId) : ""
    });
    setPratinjauGagal(false);
    setPesan(null);
    setGalat(null);
  };

  const ubahKetersediaan = async (item: MenuItemApi) => {
    setGalat(null);
    setPesan(null);
    try {
      await ubahMenu(item.id, { soldOut: !item.soldOut });
      setPesan(`Menu "${item.name}" ditandai ${item.soldOut ? "tersedia" : "habis"}.`);
      await muat();
      onBerubah?.();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mengubah status menu");
    }
  };

  const hapus = async (item: MenuItemApi) => {
    if (!window.confirm(`Hapus menu "${item.name}"?`)) return;
    setGalat(null);
    setPesan(null);
    try {
      await hapusMenu(item.id);
      setPesan(`Menu "${item.name}" dihapus.`);
      await muat();
      onBerubah?.();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus menu");
    }
  };

  return (
    <section className="panel kelola-panel">
      <div className="panel-header">
        <div>
          <h2>Kelola Menu</h2>
          <p className="muted">
            {pemilik
              ? "Tambah, ubah, hapus menu, atau tandai habis. Menu yang pernah dipesan tidak dapat dihapus."
              : "Semua staf dapat menandai menu habis atau tersedia."}
          </p>
        </div>
      </div>

      {galat && <p className="error">{galat}</p>}
      {pesan && <p className="sukses">{pesan}</p>}

      {pemilik && kategoriMenu && (
        <form className="form-kelola" onSubmit={(e) => void tambahKategori(e)}>
          <h3>Kategori Menu</h3>
          <div className="bayar-row">
            <input
              placeholder="Nama kategori baru (mis. Camilan)"
              value={namaKategori}
              onChange={(e) => setNamaKategori(e.target.value)}
              aria-label="Nama kategori baru"
              required
            />
            <button className="secondary" type="submit">
              Tambah Kategori
            </button>
          </div>
          <div className="kategori-daftar">
            {categories.length === 0 ? (
              <span className="muted">Belum ada kategori.</span>
            ) : (
              categories.map((k) => (
                <span key={k.id} className="status-badge">
                  {k.name}
                </span>
              ))
            )}
          </div>
        </form>
      )}

      {pemilik && (
        <form className="form-kelola" onSubmit={(e) => void simpan(e)}>
          <h3>{editId !== null ? "Ubah Menu" : "Tambah Menu"}</h3>
          <div className="form-grid">
            <label>
              Nama
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label>
              Harga (Rp)
              <input
                type="number"
                min={1}
                step={1}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                required
              />
            </label>
            <label>
              Deskripsi
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <label>
              URL Foto (opsional)
              <input
                placeholder="https://.../foto-menu.jpg"
                value={form.photoUrl}
                onChange={(e) => {
                  setForm({ ...form, photoUrl: e.target.value });
                  setPratinjauGagal(false);
                }}
              />
              <small className="muted">
                Tempel tautan langsung ke gambar (http/https) atau path seperti /images/menu.jpg.
                Tautan halaman/berbagi Google Drive, Google Photos, atau Google Maps tidak dapat
                ditampilkan sebagai foto.
              </small>
            </label>
            {kategoriMenu && (
              <label>
                Kategori
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                >
                  <option value="">Tanpa kategori</option>
                  {categories.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {form.photoUrl.trim() && (
            <div className="foto-pratinjau">
              {pratinjauGagal ? (
                <p className="error">
                  URL foto tidak dapat dimuat. Pastikan tautan mengarah langsung ke berkas gambar
                  (bukan halaman berbagi), lalu perbarui URL.
                </p>
              ) : (
                <img
                  src={form.photoUrl.trim()}
                  alt="Pratinjau foto menu"
                  onError={() => setPratinjauGagal(true)}
                />
              )}
            </div>
          )}
          <div className="row-actions">
            <button className="cta" type="submit">
              {editId !== null ? "Simpan Perubahan" : "Tambah Menu"}
            </button>
            {editId !== null && (
              <button className="secondary" type="button" onClick={resetForm}>
                Batal
              </button>
            )}
          </div>
        </form>
      )}

      {memuat ? (
        <p className="muted">Memuat menu...</p>
      ) : (
        <div className="tabel-gulir">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                {kategoriMenu && <th>Kategori</th>}
                <th>Harga</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    {item.description && <div className="muted">{item.description}</div>}
                  </td>
                  {kategoriMenu && <td>{namaKategoriDari(item.categoryId)}</td>}
                  <td>{formatRupiah(item.price)}</td>
                  <td>
                    <span className={item.soldOut ? "status-badge habis" : "status-badge siap"}>
                      {item.soldOut ? "Habis" : "Tersedia"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="secondary kecil"
                        type="button"
                        onClick={() => void ubahKetersediaan(item)}
                      >
                        {item.soldOut ? "Tandai Tersedia" : "Tandai Habis"}
                      </button>
                      {pemilik && (
                        <>
                          <button
                            className="secondary kecil"
                            type="button"
                            onClick={() => mulaiUbah(item)}
                          >
                            Ubah
                          </button>
                          <button
                            className="secondary kecil bahaya"
                            type="button"
                            onClick={() => void hapus(item)}
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={kategoriMenu ? 5 : 4} className="muted">
                    Belum ada menu.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
