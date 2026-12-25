import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ambilPengguna,
  buatPengguna,
  ubahPengguna,
  type PenggunaApi,
  type Peran
} from "../api";

const SEMUA_PERAN: Peran[] = ["OWNER", "CASHIER", "KITCHEN"];
const LABEL_PERAN: Record<Peran, string> = {
  OWNER: "Pemilik",
  CASHIER: "Kasir",
  KITCHEN: "Dapur"
};

interface FormStaf {
  name: string;
  email: string;
  password: string;
  roles: Peran[];
  active: boolean;
}

const FORM_KOSONG: FormStaf = {
  name: "",
  email: "",
  password: "",
  roles: ["CASHIER"],
  active: true
};

export default function KelolaStaf() {
  const [users, setUsers] = useState<PenggunaApi[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormStaf>(FORM_KOSONG);

  const muat = useCallback(async () => {
    try {
      setGalat(null);
      setUsers(await ambilPengguna());
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal memuat akun staf");
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  const resetForm = () => {
    setEditId(null);
    setForm(FORM_KOSONG);
  };

  const togglePeran = (peran: Peran) => {
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(peran) ? f.roles.filter((p) => p !== peran) : [...f.roles, peran]
    }));
  };

  const simpan = async (e: FormEvent) => {
    e.preventDefault();
    setGalat(null);
    setPesan(null);
    if (form.roles.length === 0) {
      setGalat("Pilih minimal satu peran");
      return;
    }
    if (editId === null && form.password.length < 6) {
      setGalat("Kata sandi minimal 6 karakter");
      return;
    }
    try {
      if (editId !== null) {
        const hasil = await ubahPengguna(editId, {
          name: form.name.trim(),
          email: form.email.trim(),
          roles: form.roles,
          active: form.active,
          ...(form.password.trim() ? { password: form.password } : {})
        });
        setPesan(`Akun "${hasil.name}" diperbarui.`);
      } else {
        const hasil = await buatPengguna({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          roles: form.roles
        });
        setPesan(`Akun "${hasil.name}" dibuat.`);
      }
      resetForm();
      await muat();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menyimpan akun staf");
    }
  };

  const mulaiUbah = (user: PenggunaApi) => {
    setEditId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      roles: user.roles,
      active: user.active
    });
    setPesan(null);
    setGalat(null);
  };

  const ubahAktif = async (user: PenggunaApi) => {
    setGalat(null);
    setPesan(null);
    try {
      const hasil = await ubahPengguna(user.id, { active: !user.active });
      setPesan(`Akun "${hasil.name}" ${hasil.active ? "diaktifkan" : "dinonaktifkan"}.`);
      await muat();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mengubah status akun");
    }
  };

  return (
    <section className="panel kelola-panel">
      <div className="panel-header">
        <div>
          <h2>Kelola Akun Staf</h2>
          <p className="muted">
            Buat akun, ubah nama/email/peran, atur ulang kata sandi, atau nonaktifkan akun.
          </p>
        </div>
      </div>

      {galat && <p className="error">{galat}</p>}
      {pesan && <p className="sukses">{pesan}</p>}

      <form className="form-kelola" onSubmit={(e) => void simpan(e)}>
        <h3>{editId !== null ? "Ubah Akun" : "Tambah Akun Staf"}</h3>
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
            Email
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </label>
          <label>
            {editId !== null ? "Kata Sandi Baru (opsional)" : "Kata Sandi"}
            <input
              type="password"
              minLength={editId !== null ? undefined : 6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={editId !== null ? "Kosongkan jika tidak diubah" : "Minimal 6 karakter"}
              required={editId === null}
            />
          </label>
          <div className="peran-pilihan">
            <span>Peran</span>
            {SEMUA_PERAN.map((peran) => (
              <label key={peran} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={form.roles.includes(peran)}
                  onChange={() => togglePeran(peran)}
                />
                {LABEL_PERAN[peran]}
              </label>
            ))}
          </div>
          {editId !== null && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Akun aktif
            </label>
          )}
        </div>
        <div className="row-actions">
          <button className="cta" type="submit">
            {editId !== null ? "Simpan Perubahan" : "Tambah Akun"}
          </button>
          {editId !== null && (
            <button className="secondary" type="button" onClick={resetForm}>
              Batal
            </button>
          )}
        </div>
      </form>

      {memuat ? (
        <p className="muted">Memuat akun staf...</p>
      ) : (
        <div className="tabel-gulir">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Peran</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <strong>{user.name}</strong>
                  </td>
                  <td>{user.email}</td>
                  <td>{user.roles.map((r) => LABEL_PERAN[r]).join(", ")}</td>
                  <td>
                    <span className={user.active ? "status-badge siap" : "status-badge habis"}>
                      {user.active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="secondary kecil"
                        type="button"
                        onClick={() => mulaiUbah(user)}
                      >
                        Ubah
                      </button>
                      <button
                        className={user.active ? "secondary kecil bahaya" : "secondary kecil"}
                        type="button"
                        onClick={() => void ubahAktif(user)}
                      >
                        {user.active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
