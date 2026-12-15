"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type BatchStok = {
  id: string;
  jumlah_stok: number;
  tanggal_kadaluarsa: string;
};

type ProdukObat = {
  id: string;
  nama: string;
  kategori: string;
  satuan: string;
  harga_jual: number;
  gambar_url: string | null;
  batch_stok: BatchStok[];
};

export default function KatalogObatPelangganPage() {
  const router = useRouter();
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [namaPengguna, setNamaPengguna] = useState("Pelanggan");
  const [totalKeranjang, setTotalKeranjang] = useState(0);

  const [daftarObat, setDaftarObat] = useState<ProdukObat[]>([]);
  const [kataCari, setKataCari] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");
  const [filterStok, setFilterStok] = useState("Semua");
  const [urutan, setUrutan] = useState("nama-asc");

  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [sedangTambahId, setSedangTambahId] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  const hitungSisaHari = (tanggalKadaluarsa: string) => {
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);
    const exp = new Date(tanggalKadaluarsa);
    exp.setHours(0, 0, 0, 0);
    return Math.ceil(
      (exp.getTime() - hariIni.getTime()) / (1000 * 60 * 60 * 24),
    );
  };

  const hitungStokLayakJual = (batches: BatchStok[] = []) => {
    return batches.reduce((sum, b) => {
      const sisaHari = hitungSisaHari(b.tanggal_kadaluarsa);
      if (Number(b.jumlah_stok || 0) > 0 && sisaHari > 30) {
        return sum + Number(b.jumlah_stok || 0);
      }
      return sum;
    }, 0);
  };

  const muatJumlahKeranjang = async (uid: string) => {
    const { data } = await supabase
      .from("keranjang")
      .select("jumlah")
      .eq("pengguna_id", uid);

    const total =
      data?.reduce((sum, item) => sum + Number(item.jumlah || 0), 0) || 0;
    setTotalKeranjang(total);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("cari");
      if (q) setKataCari(q);
    }

    const inisialisasi = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);

      const [{ data: profil }, { data: obatData }] = await Promise.all([
        supabase
          .from("pengguna")
          .select("nama")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("obat")
          .select(
            "id, nama, kategori, satuan, harga_jual, gambar_url, batch_stok(id, jumlah_stok, tanggal_kadaluarsa)",
          )
          .neq("kategori", "Obat Racikan"),
      ]);

      if (profil?.nama) {
        setNamaPengguna(profil.nama);
      }

      if (obatData) {
        setDaftarObat(obatData as unknown as ProdukObat[]);
      }

      await muatJumlahKeranjang(user.id);
      setSedangMemuat(false);
    };

    inisialisasi();
  }, []);

  const handleTambahKeranjang = async (obat: ProdukObat) => {
    if (!userId) return;
    setError("");
    setPesan("");

    const stokTersedia = hitungStokLayakJual(obat.batch_stok);
    if (stokTersedia <= 0) {
      setError(`Stok ${obat.nama} sedang tidak tersedia.`);
      return;
    }

    setSedangTambahId(obat.id);

    const { data: existing } = await supabase
      .from("keranjang")
      .select("id, jumlah")
      .eq("pengguna_id", userId)
      .eq("obat_id", obat.id)
      .maybeSingle();

    if (existing) {
      const jumlahBaru = Number(existing.jumlah || 0) + 1;
      if (jumlahBaru > stokTersedia) {
        setSedangTambahId(null);
        setError(
          `Stok ${obat.nama} yang tersedia hanya ${stokTersedia} ${obat.satuan}.`,
        );
        return;
      }

      const { error: errUpdate } = await supabase
        .from("keranjang")
        .update({ jumlah: jumlahBaru })
        .eq("id", existing.id);

      setSedangTambahId(null);
      if (errUpdate) {
        setError("Gagal memperbarui keranjang: " + errUpdate.message);
        return;
      }
    } else {
      const { error: errInsert } = await supabase.from("keranjang").insert([
        {
          pengguna_id: userId,
          obat_id: obat.id,
          jumlah: 1,
        },
      ]);

      setSedangTambahId(null);
      if (errInsert) {
        setError("Gagal menambahkan ke keranjang: " + errInsert.message);
        return;
      }
    }

    await muatJumlahKeranjang(userId);
    setPesan(`${obat.nama} berhasil ditambahkan ke keranjang.`);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const daftarKategori = [
    "Semua",
    "Obat Bebas",
    "Obat Keras",
    "Alat Kesehatan",
  ];

  const obatTersaring = daftarObat
    .map((obat) => ({
      ...obat,
      stokLayak: hitungStokLayakJual(obat.batch_stok),
    }))
    .filter((obat) => {
      if (obat.stokLayak <= 0) return false;
      if (kategoriAktif !== "Semua" && obat.kategori !== kategoriAktif) {
        return false;
      }
      if (filterStok === "Tersedia" && obat.stokLayak <= 5) return false;
      if (filterStok === "Hampir Habis" && obat.stokLayak > 5) return false;

      const q = kataCari.trim().toLowerCase();
      if (q && !obat.nama.toLowerCase().includes(q)) return false;

      return true;
    })
    .sort((a, b) => {
      if (urutan === "nama-asc") return a.nama.localeCompare(b.nama);
      if (urutan === "nama-desc") return b.nama.localeCompare(a.nama);
      if (urutan === "harga-asc")
        return Number(a.harga_jual) - Number(b.harga_jual);
      return Number(b.harga_jual) - Number(a.harga_jual);
    });

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: "#e6f4ee",
        paddingBottom: "48px",
      }}
    >
      <header className="navbar-atas">
        <div className="isi-navbar">
          <Link href="/dashboard" className="merek-apotek">
            <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
              <rect x="13" y="4" width="10" height="28" rx="3" fill="#059669" />
              <rect x="4" y="13" width="28" height="10" rx="3" fill="#10b981" />
            </svg>
            <span>
              Apotek
              <br />
              Miandsa Farma
            </span>
          </Link>

          <nav className="menu-tengah-publik">
            <Link href="/dashboard" className="link-nav-publik">
              Beranda
            </Link>
            <Link
              href="/dashboard/katalog"
              className="link-nav-publik"
              style={{ color: "#059669", fontWeight: 800 }}
            >
              Katalog Obat
            </Link>
            <Link href="/dashboard/chat" className="link-nav-publik">
              Tanya Apoteker
            </Link>
          </nav>

          <div className="menu-kanan-atas">
            <Link
              href="/dashboard/keranjang"
              className="tombol-keranjang-ikon"
              title="Keranjang Belanja"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span className="jumlah-keranjang">{totalKeranjang}</span>
            </Link>

            <div className="profil-pengguna">
              <div className="avatar-inisial">
                {namaPengguna.charAt(0).toUpperCase()}
              </div>
              <span className="nama-pengguna">{namaPengguna}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="tombol-keluar"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main
        style={{
          maxWidth: "1140px",
          margin: "0 auto",
          padding: "28px 20px 0 20px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: "26px",
                fontWeight: 800,
                color: "#0f172a",
              }}
            >
              Katalog Obat & Alat Kesehatan
            </h1>
            <p
              style={{
                margin: "4px 0 0 0",
                fontSize: "14px",
                color: "#475569",
              }}
            >
              Pilih produk yang tersedia untuk diambil dan dibayar langsung di
              apotek
            </p>
          </div>

          <Link
            href="/dashboard/keranjang"
            style={{
              backgroundColor: "#059669",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "13px",
              padding: "10px 18px",
              borderRadius: "12px",
              textDecoration: "none",
            }}
          >
            Lihat Keranjang
          </Link>
        </div>

        {pesan && <div className="pesan-sukses">{pesan}</div>}
        {error && <div className="pesan-error">{error}</div>}

        <section
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "20px",
            padding: "20px",
            boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
            marginBottom: "22px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "12px",
            }}
          >
            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              placeholder="Cari nama obat..."
              style={{
                border: "1px solid #cbd5e1",
                borderRadius: "12px",
                padding: "10px 14px",
                fontSize: "14px",
                outline: "none",
              }}
            />

            <select
              value={filterStok}
              onChange={(e) => setFilterStok(e.target.value)}
              style={{
                border: "1px solid #cbd5e1",
                borderRadius: "12px",
                padding: "10px 14px",
                fontSize: "14px",
                backgroundColor: "#ffffff",
                outline: "none",
              }}
            >
              <option value="Semua">Semua Status Stok</option>
              <option value="Tersedia">Tersedia (&gt; 5)</option>
              <option value="Hampir Habis">Hampir Habis (≤ 5)</option>
            </select>

            <select
              value={urutan}
              onChange={(e) => setUrutan(e.target.value)}
              style={{
                border: "1px solid #cbd5e1",
                borderRadius: "12px",
                padding: "10px 14px",
                fontSize: "14px",
                backgroundColor: "#ffffff",
                outline: "none",
              }}
            >
              <option value="nama-asc">Nama Obat (A - Z)</option>
              <option value="nama-desc">Nama Obat (Z - A)</option>
              <option value="harga-asc">Harga Terendah</option>
              <option value="harga-desc">Harga Tertinggi</option>
            </select>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {daftarKategori.map((kat) => {
              const aktif = kategoriAktif === kat;
              return (
                <button
                  key={kat}
                  type="button"
                  onClick={() => setKategoriAktif(kat)}
                  style={{
                    padding: "7px 16px",
                    borderRadius: "999px",
                    fontSize: "13px",
                    fontWeight: 700,
                    cursor: "pointer",
                    border: aktif ? "1.5px solid #059669" : "1px solid #cbd5e1",
                    backgroundColor: aktif ? "#059669" : "#ffffff",
                    color: aktif ? "#ffffff" : "#475569",
                  }}
                >
                  {kat}
                </button>
              );
            })}
          </div>
        </section>

        {sedangMemuat ? (
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              padding: "32px",
              textAlign: "center",
              color: "#64748b",
            }}
          >
            Memuat katalog obat...
          </div>
        ) : obatTersaring.length === 0 ? (
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              padding: "40px 24px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "14px",
            }}
          >
            Tidak ada obat yang sesuai dengan pencarian atau filter saat ini.
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
              gap: "18px",
            }}
          >
            {obatTersaring.map((obat) => {
              const hampirHabis = obat.stokLayak <= 5;
              const perluResep = obat.kategori === "Obat Keras";

              return (
                <div
                  key={obat.id}
                  style={{
                    backgroundColor: "#ffffff",
                    borderRadius: "20px",
                    padding: "18px",
                    boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: "14px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        height: "130px",
                        borderRadius: "14px",
                        backgroundColor: "#f8fafc",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        marginBottom: "12px",
                        position: "relative",
                      }}
                    >
                      {obat.gambar_url ? (
                        <img
                          src={obat.gambar_url}
                          alt={obat.nama}
                          style={{
                            maxWidth: "100%",
                            maxHeight: "100%",
                            objectFit: "contain",
                          }}
                        />
                      ) : (
                        <svg
                          width="42"
                          height="42"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#059669"
                          strokeWidth="2"
                        >
                          <rect x="6" y="3" width="12" height="18" rx="3" />
                          <path d="M12 9v6M9 12h6" />
                        </svg>
                      )}

                      {perluResep && (
                        <span
                          style={{
                            position: "absolute",
                            top: "8px",
                            right: "8px",
                            backgroundColor: "#fee2e2",
                            color: "#b91c1c",
                            fontSize: "10px",
                            fontWeight: 800,
                            padding: "3px 8px",
                            borderRadius: "999px",
                          }}
                        >
                          Resep
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "6px",
                        marginBottom: "6px",
                      }}
                    >
                      <span
                        style={{
                          backgroundColor: "#d1fae5",
                          color: "#047857",
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "3px 9px",
                          borderRadius: "999px",
                        }}
                      >
                        {obat.kategori}
                      </span>

                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          color: hampirHabis ? "#b45309" : "#059669",
                        }}
                      >
                        Stok: {obat.stokLayak} {obat.satuan}
                      </span>
                    </div>

                    <h3
                      style={{
                        margin: "0 0 6px 0",
                        fontSize: "16px",
                        fontWeight: 800,
                        color: "#0f172a",
                      }}
                    >
                      {obat.nama}
                    </h3>

                    <p
                      style={{
                        margin: 0,
                        fontSize: "17px",
                        fontWeight: 800,
                        color: "#059669",
                      }}
                    >
                      Rp {Number(obat.harga_jual).toLocaleString("id-ID")}{" "}
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 500,
                          color: "#64748b",
                        }}
                      >
                        / {obat.satuan}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={sedangTambahId === obat.id}
                    onClick={() => handleTambahKeranjang(obat)}
                    style={{
                      width: "100%",
                      backgroundColor: "#059669",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "12px",
                      padding: "10px 14px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {sedangTambahId === obat.id
                      ? "Menambahkan..."
                      : "+ Tambah ke Keranjang"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
