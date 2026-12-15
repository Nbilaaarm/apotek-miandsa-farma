"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type BatchObat = {
  id: string;
  nomor_batch: string;
  tanggal_kadaluarsa: string;
  jumlah_stok: number;
};

type Obat = {
  id: string;
  nama: string;
  kategori: string;
  satuan: string;
  harga_beli: number;
  harga_jual: number;
  batas_stok_minimum: number;
  gambar_url: string | null;
  batch_stok: BatchObat[];
};

const DAFTAR_SATUAN = [
  "Strip",
  "Botol",
  "Kotak",
  "Tube",
  "Pot",
  "Sachet",
  "Unit",
];

const BATAS_MINIMUM_TETAP = 5;

export default function KelolaObatPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editFileInputRef = useRef<HTMLInputElement | null>(null);

  const [daftarObat, setDaftarObat] = useState<Obat[]>([]);
  const [kataCari, setKataCari] = useState("");
  const [filterKategori, setFilterKategori] = useState("Semua");

  const [nama, setNama] = useState("");
  const [kategori, setKategori] = useState("Obat Bebas");
  const [satuan, setSatuan] = useState("Strip");
  const [satuanManual, setSatuanManual] = useState("");
  const [hargaBeli, setHargaBeli] = useState("");
  const [hargaJual, setHargaJual] = useState("");
  const [jumlahStok, setJumlahStok] = useState("");
  const [nomorBatch, setNomorBatch] = useState("");
  const [tanggalKadaluarsa, setTanggalKadaluarsa] = useState("");
  const [gambarUrl, setGambarUrl] = useState("");

  const [obatTambahStok, setObatTambahStok] = useState<Obat | null>(null);
  const [stokTambahan, setStokTambahan] = useState("");
  const [batchTambahan, setBatchTambahan] = useState("");
  const [expTambahan, setExpTambahan] = useState("");
  const [loadingStok, setLoadingStok] = useState(false);

  const [obatEditModal, setObatEditModal] = useState<Obat | null>(null);
  const [editNama, setEditNama] = useState("");
  const [editKategori, setEditKategori] = useState("Obat Bebas");
  const [editSatuan, setEditSatuan] = useState("Strip");
  const [editSatuanManual, setEditSatuanManual] = useState("");
  const [editHargaBeli, setEditHargaBeli] = useState("");
  const [editHargaJual, setEditHargaJual] = useState("");
  const [editGambarUrl, setEditGambarUrl] = useState("");
  const [sedangUploadEdit, setSedangUploadEdit] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);

  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sedangUpload, setSedangUpload] = useState(false);

  const muatDataObat = async () => {
    const { data } = await supabase
      .from("obat")
      .select("*, batch_stok(id, nomor_batch, tanggal_kadaluarsa, jumlah_stok)")
      .order("nama", { ascending: true });

    if (data) {
      setDaftarObat(data as unknown as Obat[]);
    }
  };

  useEffect(() => {
    muatDataObat();
  }, []);

  const hitungRingkasanStok = (batches: BatchObat[]) => {
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);

    let totalAktif = 0;
    let kadaluarsaTerdekat: string | null = null;

    (batches || []).forEach((b) => {
      const tglExp = new Date(b.tanggal_kadaluarsa);
      if (tglExp > hariIni && b.jumlah_stok > 0) {
        totalAktif += Number(b.jumlah_stok || 0);
        if (!kadaluarsaTerdekat || tglExp < new Date(kadaluarsaTerdekat)) {
          kadaluarsaTerdekat = b.tanggal_kadaluarsa;
        }
      }
    });

    return { totalAktif, kadaluarsaTerdekat };
  };

  const resetFormTambah = () => {
    setNama("");
    setKategori("Obat Bebas");
    setSatuan("Strip");
    setSatuanManual("");
    setHargaBeli("");
    setHargaJual("");
    setJumlahStok("");
    setNomorBatch("");
    setTanggalKadaluarsa("");
    setGambarUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const unggahFileKeStorage = async (file: File) => {
    await supabase.auth.refreshSession();
    const ekstensi = file.name.split(".").pop() || "jpg";
    const namaFile = `obat-${Date.now()}.${ekstensi}`;

    const { error: uploadError } = await supabase.storage
      .from("gambar-obat")
      .upload(namaFile, file, { upsert: true });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data: publik } = supabase.storage
      .from("gambar-obat")
      .getPublicUrl(namaFile);

    return publik.publicUrl;
  };

  const handleUploadGambar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setPesan("");
    setSedangUpload(true);

    try {
      const url = await unggahFileKeStorage(file);
      setGambarUrl(url);
      setPesan("Foto obat berhasil diunggah.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setError("Gagal mengunggah foto: " + msg);
    } finally {
      setSedangUpload(false);
    }
  };

  const handleSimpanObatBaru = async (e: React.FormEvent) => {
    e.preventDefault();
    setPesan("");
    setError("");

    const satuanFinal = satuan === "Lainnya" ? satuanManual.trim() : satuan;
    if (!satuanFinal) {
      setError("Masukkan nama satuan obat terlebih dahulu.");
      return;
    }

    const namaBersih = nama.trim();
    const sudahAda = daftarObat.find(
      (item) => item.nama.trim().toLowerCase() === namaBersih.toLowerCase(),
    );

    if (sudahAda) {
      setError(
        `Obat "${sudahAda.nama}" sudah terdaftar. Gunakan tombol "+ Stok" pada tabel di bawah untuk menambah stok baru.`,
      );
      return;
    }

    const stokInput = Number(jumlahStok || 0);
    if (stokInput <= 0) {
      setError("Masukkan jumlah stok awal obat minimal 1.");
      return;
    }

    if (!tanggalKadaluarsa) {
      setError("Pilih tanggal kadaluarsa untuk stok awal obat.");
      return;
    }

    setLoading(true);

    const kodeOtomatis = `BTH-${new Date()
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "")}-${String(Date.now()).slice(-4)}`;
    const kodeBatchFinal = nomorBatch.trim() || kodeOtomatis;

    const { data: obatBaru, error: insertError } = await supabase
      .from("obat")
      .insert([
        {
          nama: namaBersih,
          kategori,
          satuan: satuanFinal,
          harga_beli: Number(hargaBeli),
          harga_jual: Number(hargaJual),
          batas_stok_minimum: BATAS_MINIMUM_TETAP,
          gambar_url: gambarUrl.trim() || null,
        },
      ])
      .select("id")
      .single();

    if (insertError || !obatBaru) {
      setLoading(false);
      setError(
        "Gagal menambah obat: " +
          (insertError?.message || "Terjadi kesalahan saat menyimpan."),
      );
      return;
    }

    const { error: batchError } = await supabase.from("batch_stok").insert([
      {
        obat_id: obatBaru.id,
        nomor_batch: kodeBatchFinal,
        tanggal_kadaluarsa: tanggalKadaluarsa,
        jumlah_stok: stokInput,
      },
    ]);

    setLoading(false);

    if (batchError) {
      await muatDataObat();
      setError(
        "Obat tersimpan, tetapi gagal menyimpan stok awal: " +
          batchError.message,
      );
      return;
    }

    setPesan(
      `Obat baru ${namaBersih} dengan stok ${stokInput} ${satuanFinal} berhasil ditambahkan.`,
    );
    resetFormTambah();
    await muatDataObat();
  };

  const bukaModalTambahStok = (item: Obat) => {
    setObatTambahStok(item);
    setStokTambahan("");
    setBatchTambahan("");
    setExpTambahan("");
    setError("");
    setPesan("");
  };

  const tutupModalTambahStok = () => {
    setObatTambahStok(null);
    setStokTambahan("");
    setBatchTambahan("");
    setExpTambahan("");
  };

  const handleSimpanTambahStok = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obatTambahStok) return;

    const tambahan = Number(stokTambahan || 0);
    if (tambahan <= 0) {
      setError("Masukkan jumlah stok tambahan minimal 1.");
      return;
    }

    if (!expTambahan) {
      setError("Pilih tanggal kadaluarsa untuk stok yang ditambahkan.");
      return;
    }

    setLoadingStok(true);
    setError("");

    const stokSebelumnya = hitungRingkasanStok(
      obatTambahStok.batch_stok,
    ).totalAktif;

    const kodeOtomatis = `BTH-${new Date()
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "")}-${String(Date.now()).slice(-4)}`;
    const kodeBatchFinal = batchTambahan.trim() || kodeOtomatis;

    const { error: batchError } = await supabase.from("batch_stok").insert([
      {
        obat_id: obatTambahStok.id,
        nomor_batch: kodeBatchFinal,
        tanggal_kadaluarsa: expTambahan,
        jumlah_stok: tambahan,
      },
    ]);

    setLoadingStok(false);

    if (batchError) {
      setError("Gagal menambahkan stok: " + batchError.message);
      return;
    }

    const totalSekarang = stokSebelumnya + tambahan;
    const namaObatTarget = obatTambahStok.nama;
    const satuanTarget = obatTambahStok.satuan;

    tutupModalTambahStok();
    await muatDataObat();
    setPesan(
      `Stok ${namaObatTarget} berhasil ditambahkan (+${tambahan} ${satuanTarget}). Total stok sekarang: ${totalSekarang} ${satuanTarget}.`,
    );
  };

  const bukaModalEdit = (item: Obat) => {
    setObatEditModal(item);
    setEditNama(item.nama);
    setEditKategori(item.kategori);
    if (DAFTAR_SATUAN.includes(item.satuan)) {
      setEditSatuan(item.satuan);
      setEditSatuanManual("");
    } else {
      setEditSatuan("Lainnya");
      setEditSatuanManual(item.satuan);
    }
    setEditHargaBeli(String(item.harga_beli));
    setEditHargaJual(String(item.harga_jual));
    setEditGambarUrl(item.gambar_url || "");
    if (editFileInputRef.current) {
      editFileInputRef.current.value = "";
    }
    setError("");
    setPesan("");
  };

  const tutupModalEdit = () => {
    setObatEditModal(null);
  };

  const handleUploadGambarEdit = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSedangUploadEdit(true);
    setError("");
    try {
      const url = await unggahFileKeStorage(file);
      setEditGambarUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setError("Gagal mengunggah foto baru: " + msg);
    } finally {
      setSedangUploadEdit(false);
    }
  };

  const handleSimpanEditObat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obatEditModal) return;

    const satuanFinal =
      editSatuan === "Lainnya" ? editSatuanManual.trim() : editSatuan;
    if (!satuanFinal) {
      setError("Masukkan nama satuan obat terlebih dahulu.");
      return;
    }

    setLoadingEdit(true);
    setError("");

    const { error: updateError } = await supabase
      .from("obat")
      .update({
        nama: editNama.trim(),
        kategori: editKategori,
        satuan: satuanFinal,
        harga_beli: Number(editHargaBeli),
        harga_jual: Number(editHargaJual),
        gambar_url: editGambarUrl.trim() || null,
      })
      .eq("id", obatEditModal.id);

    setLoadingEdit(false);

    if (updateError) {
      setError("Gagal menyimpan perubahan obat: " + updateError.message);
      return;
    }

    const namaTersimpan = editNama.trim();
    tutupModalEdit();
    await muatDataObat();
    setPesan(`Data obat "${namaTersimpan}" berhasil diperbarui.`);
  };

  const handleHapus = async (id: string) => {
    setPesan("");
    setError("");

    await supabase.from("batch_stok").delete().eq("obat_id", id);

    const { error: deleteError } = await supabase
      .from("obat")
      .delete()
      .eq("id", id);

    if (deleteError) {
      setError(
        "Obat tidak dapat dihapus karena sudah tercatat pada transaksi.",
      );
      return;
    }

    setPesan("Data obat berhasil dihapus.");
    await muatDataObat();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const obatTersaring = daftarObat.filter((item) => {
    const cocokNama = item.nama.toLowerCase().includes(kataCari.toLowerCase());
    const cocokKat =
      filterKategori === "Semua" || item.kategori === filterKategori;
    return cocokNama && cocokKat;
  });

  return (
    <div className="layar-admin">
      <aside className="sidebar-admin">
        <div>
          <Link href="/admin" className="logo-admin-box">
            <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
              <rect x="13" y="4" width="10" height="28" rx="3" fill="#059669" />
              <rect x="4" y="13" width="28" height="10" rx="3" fill="#10b981" />
            </svg>
            <div>
              <p className="judul-logo-admin">Apotek Miandsa Farma</p>
              <p className="sub-logo-admin">Panel Admin</p>
            </div>
          </Link>

          <nav className="menu-sidebar-admin">
            <Link href="/admin" className="link-sidebar-admin">
              Dasbor
            </Link>
            <Link href="/admin/obat" className="link-sidebar-aktif">
              Data Obat
            </Link>
            <Link href="/admin/stok" className="link-sidebar-admin">
              Stok & Kadaluarsa
            </Link>
            <Link href="/admin/transaksi" className="link-sidebar-admin">
              Kasir & Transaksi
            </Link>
            <Link href="/admin/laporan" className="link-sidebar-admin">
              Laporan Keuangan
            </Link>
            <Link href="/admin/chat" className="link-sidebar-admin">
              Chat Pelanggan
            </Link>
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="tombol-keluar-admin"
        >
          Keluar
        </button>
      </aside>

      <main className="konten-admin">
        <header className="topbar-admin">
          <div>
            <h1 className="judul-topbar-admin">Master Data Obat</h1>
            <p className="sub-topbar-admin">
              {daftarObat.length} jenis obat terdaftar • Batas stok hampir habis
              otomatis ≤ {BATAS_MINIMUM_TETAP}
            </p>
          </div>
        </header>

        <section className="kartu-admin">
          <div className="header-kartu-admin">
            <h2 className="judul-kartu-admin">Tambah Obat Baru</h2>
          </div>

          {pesan && <div className="pesan-sukses">{pesan}</div>}
          {error && !obatTambahStok && !obatEditModal && (
            <div className="pesan-error">{error}</div>
          )}

          <form onSubmit={handleSimpanObatBaru}>
            <div className="grid-form-admin">
              <div className="form-grup-admin">
                <label className="label-admin">Nama Obat</label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="input-admin"
                  placeholder="Contoh: Paracetamol 500mg"
                />
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Kategori</label>
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value)}
                  className="input-admin"
                >
                  <option value="Obat Bebas">Obat Bebas</option>
                  <option value="Obat Keras">Obat Keras</option>
                  <option value="Obat Racikan">Obat Racikan</option>
                  <option value="Alat Kesehatan">Alat Kesehatan</option>
                </select>
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Satuan</label>
                <select
                  value={satuan}
                  onChange={(e) => {
                    setSatuan(e.target.value);
                    if (e.target.value !== "Lainnya") {
                      setSatuanManual("");
                    }
                  }}
                  className="input-admin"
                >
                  {DAFTAR_SATUAN.map((itemSatuan) => (
                    <option key={itemSatuan} value={itemSatuan}>
                      {itemSatuan}
                    </option>
                  ))}
                  <option value="Lainnya">Lainnya (Ketik Manual)</option>
                </select>
                {satuan === "Lainnya" && (
                  <input
                    type="text"
                    required
                    value={satuanManual}
                    onChange={(e) => setSatuanManual(e.target.value)}
                    className="input-admin"
                    style={{ marginTop: "8px" }}
                    placeholder="Ketik satuan, misal: Ampul / Vial"
                  />
                )}
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Harga Beli (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={hargaBeli}
                  onChange={(e) =>
                    setHargaBeli(e.target.value.replace(/\D/g, ""))
                  }
                  className="input-admin"
                  placeholder="Contoh: 5000"
                />
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Harga Jual (Rp)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={hargaJual}
                  onChange={(e) =>
                    setHargaJual(e.target.value.replace(/\D/g, ""))
                  }
                  className="input-admin"
                  placeholder="Contoh: 7000"
                />
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Jumlah Stok</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={jumlahStok}
                  onChange={(e) =>
                    setJumlahStok(e.target.value.replace(/\D/g, ""))
                  }
                  className="input-admin"
                  placeholder="Contoh: 45"
                />
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Nomor Batch (Opsional)</label>
                <input
                  type="text"
                  value={nomorBatch}
                  onChange={(e) => setNomorBatch(e.target.value)}
                  className="input-admin"
                  placeholder="Otomatis jika dikosongkan"
                />
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Tanggal Kadaluarsa</label>
                <input
                  type="date"
                  required
                  value={tanggalKadaluarsa}
                  onChange={(e) => setTanggalKadaluarsa(e.target.value)}
                  className="input-admin"
                />
              </div>

              <div className="form-grup-admin">
                <label className="label-admin">Upload Foto Obat</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadGambar}
                  className="input-admin"
                />
                {sedangUpload && (
                  <span style={{ fontSize: "12px", color: "#059669" }}>
                    Mengunggah gambar...
                  </span>
                )}
                {gambarUrl && (
                  <img
                    src={gambarUrl}
                    alt="Pratinjau Obat"
                    className="pratinjau-foto-form"
                  />
                )}
              </div>
            </div>

            <div className="baris-tombol-admin">
              <button
                type="submit"
                disabled={loading || sedangUpload}
                className="tombol-simpan-admin"
              >
                {loading ? "Menyimpan..." : "+ Tambah Obat"}
              </button>
            </div>
          </form>
        </section>

        <section className="kartu-admin">
          <div className="header-kartu-admin">
            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              className="input-admin"
              style={{ maxWidth: "280px", width: "100%" }}
              placeholder="Cari nama obat..."
            />

            <select
              value={filterKategori}
              onChange={(e) => setFilterKategori(e.target.value)}
              className="input-admin"
            >
              <option value="Semua">Semua Kategori</option>
              <option value="Obat Bebas">Obat Bebas</option>
              <option value="Obat Keras">Obat Keras</option>
              <option value="Obat Racikan">Obat Racikan</option>
              <option value="Alat Kesehatan">Alat Kesehatan</option>
            </select>
          </div>

          <div className="bungkus-tabel-admin">
            <table className="tabel-admin">
              <thead>
                <tr>
                  <th>Foto</th>
                  <th>Nama Obat</th>
                  <th>Kategori</th>
                  <th>Satuan</th>
                  <th>Harga Beli</th>
                  <th>Harga Jual</th>
                  <th>Jumlah Stok</th>
                  <th>Exp. Terdekat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {obatTersaring.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      style={{ textAlign: "center", color: "#64748b" }}
                    >
                      Belum ada data obat yang tersimpan.
                    </td>
                  </tr>
                ) : (
                  obatTersaring.map((item) => {
                    const { totalAktif, kadaluarsaTerdekat } =
                      hitungRingkasanStok(item.batch_stok);

                    return (
                      <tr key={item.id}>
                        <td>
                          {item.gambar_url ? (
                            <img
                              src={item.gambar_url}
                              alt={item.nama}
                              className="foto-tabel-admin"
                            />
                          ) : (
                            <div
                              className="foto-tabel-admin"
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#059669",
                              }}
                            >
                              <svg
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                              >
                                <rect
                                  x="6"
                                  y="3"
                                  width="12"
                                  height="18"
                                  rx="3"
                                />
                                <path d="M12 9v6M9 12h6" />
                              </svg>
                            </div>
                          )}
                        </td>
                        <td style={{ fontWeight: 700 }}>{item.nama}</td>
                        <td>
                          <span className="badge-kategori-hijau">
                            {item.kategori}
                          </span>
                        </td>
                        <td>{item.satuan}</td>
                        <td>
                          Rp {Number(item.harga_beli).toLocaleString("id-ID")}
                        </td>
                        <td>
                          Rp {Number(item.harga_jual).toLocaleString("id-ID")}
                        </td>
                        <td>
                          <span
                            className={
                              totalAktif <= 0
                                ? "status-habis"
                                : totalAktif <= BATAS_MINIMUM_TETAP
                                  ? "status-menipis"
                                  : "status-tersedia"
                            }
                          >
                            {totalAktif} {item.satuan}
                          </span>
                        </td>
                        <td>
                          {kadaluarsaTerdekat
                            ? new Date(kadaluarsaTerdekat).toLocaleDateString(
                                "id-ID",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                },
                              )
                            : "-"}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button
                              type="button"
                              onClick={() => bukaModalTambahStok(item)}
                              style={{
                                backgroundColor: "#059669",
                                color: "#ffffff",
                                border: "none",
                                borderRadius: "8px",
                                padding: "6px 12px",
                                fontSize: "12px",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              + Stok
                            </button>
                            <button
                              type="button"
                              onClick={() => bukaModalEdit(item)}
                              className="tombol-edit-admin"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleHapus(item.id)}
                              className="tombol-hapus-admin"
                            >
                              Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {obatTambahStok && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              padding: "28px",
              width: "100%",
              maxWidth: "460px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.22)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: "18px",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "20px",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Tambah Stok Obat
                </h2>
                <p
                  style={{
                    margin: "4px 0 0 0",
                    fontSize: "13px",
                    color: "#059669",
                    fontWeight: 600,
                  }}
                >
                  Stok aktif saat ini:{" "}
                  {hitungRingkasanStok(obatTambahStok.batch_stok).totalAktif}{" "}
                  {obatTambahStok.satuan}
                </p>
              </div>
              <button
                type="button"
                onClick={tutupModalTambahStok}
                style={{
                  border: "none",
                  background: "#f1f5f9",
                  color: "#475569",
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  fontSize: "18px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            {error && <div className="pesan-error">{error}</div>}

            <form onSubmit={handleSimpanTambahStok}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div className="form-grup-admin">
                  <label className="label-admin">Nama Obat</label>
                  <input
                    type="text"
                    readOnly
                    value={obatTambahStok.nama}
                    className="input-admin"
                    style={{
                      backgroundColor: "#f1f5f9",
                      color: "#334155",
                      fontWeight: 700,
                    }}
                  />
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">
                    Jumlah Stok Ditambahkan ({obatTambahStok.satuan})
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    autoFocus
                    value={stokTambahan}
                    onChange={(e) =>
                      setStokTambahan(e.target.value.replace(/\D/g, ""))
                    }
                    className="input-admin"
                    placeholder="Contoh: 50"
                  />
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Nomor Batch (Opsional)</label>
                  <input
                    type="text"
                    value={batchTambahan}
                    onChange={(e) => setBatchTambahan(e.target.value)}
                    className="input-admin"
                    placeholder="Otomatis jika dikosongkan"
                  />
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Tanggal Kadaluarsa</label>
                  <input
                    type="date"
                    required
                    value={expTambahan}
                    onChange={(e) => setExpTambahan(e.target.value)}
                    className="input-admin"
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "22px",
                }}
              >
                <button
                  type="button"
                  onClick={tutupModalTambahStok}
                  className="tombol-batal-admin"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loadingStok}
                  className="tombol-simpan-admin"
                >
                  {loadingStok ? "Menyimpan..." : "+ Simpan Stok"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {obatEditModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              padding: "28px",
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.22)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "18px",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: "20px",
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                Edit Data Obat
              </h2>
              <button
                type="button"
                onClick={tutupModalEdit}
                style={{
                  border: "none",
                  background: "#f1f5f9",
                  color: "#475569",
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  fontSize: "18px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            {error && <div className="pesan-error">{error}</div>}

            <form onSubmit={handleSimpanEditObat}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "14px",
                }}
              >
                <div className="form-grup-admin">
                  <label className="label-admin">Nama Obat</label>
                  <input
                    type="text"
                    required
                    value={editNama}
                    onChange={(e) => setEditNama(e.target.value)}
                    className="input-admin"
                  />
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Kategori</label>
                  <select
                    value={editKategori}
                    onChange={(e) => setEditKategori(e.target.value)}
                    className="input-admin"
                  >
                    <option value="Obat Bebas">Obat Bebas</option>
                    <option value="Obat Keras">Obat Keras</option>
                    <option value="Obat Racikan">Obat Racikan</option>
                    <option value="Alat Kesehatan">Alat Kesehatan</option>
                  </select>
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Satuan</label>
                  <select
                    value={editSatuan}
                    onChange={(e) => {
                      setEditSatuan(e.target.value);
                      if (e.target.value !== "Lainnya") {
                        setEditSatuanManual("");
                      }
                    }}
                    className="input-admin"
                  >
                    {DAFTAR_SATUAN.map((itemSatuan) => (
                      <option key={itemSatuan} value={itemSatuan}>
                        {itemSatuan}
                      </option>
                    ))}
                    <option value="Lainnya">Lainnya (Ketik Manual)</option>
                  </select>
                  {editSatuan === "Lainnya" && (
                    <input
                      type="text"
                      required
                      value={editSatuanManual}
                      onChange={(e) => setEditSatuanManual(e.target.value)}
                      className="input-admin"
                      style={{ marginTop: "8px" }}
                      placeholder="Ketik satuan obat"
                    />
                  )}
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Harga Beli (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={editHargaBeli}
                    onChange={(e) =>
                      setEditHargaBeli(e.target.value.replace(/\D/g, ""))
                    }
                    className="input-admin"
                  />
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Harga Jual (Rp)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={editHargaJual}
                    onChange={(e) =>
                      setEditHargaJual(e.target.value.replace(/\D/g, ""))
                    }
                    className="input-admin"
                  />
                </div>

                <div className="form-grup-admin">
                  <label className="label-admin">Ganti Foto Obat</label>
                  <input
                    ref={editFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadGambarEdit}
                    className="input-admin"
                  />
                  {sedangUploadEdit && (
                    <span style={{ fontSize: "12px", color: "#059669" }}>
                      Mengunggah foto...
                    </span>
                  )}
                </div>
              </div>

              {editGambarUrl && (
                <div style={{ marginTop: "12px" }}>
                  <img
                    src={editGambarUrl}
                    alt="Pratinjau Obat"
                    className="pratinjau-foto-form"
                  />
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "22px",
                }}
              >
                <button
                  type="button"
                  onClick={tutupModalEdit}
                  className="tombol-batal-admin"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loadingEdit || sedangUploadEdit}
                  className="tombol-simpan-admin"
                >
                  {loadingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
