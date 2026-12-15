"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type DetailTransaksiItem = {
  id: string;
  jumlah: number;
  harga_satuan: number | null;
  obat: {
    nama: string;
    harga_jual: number;
  } | null;
};

type RiwayatTransaksi = {
  id: string;
  tanggal: string;
  total_harga: number;
  status: string | null;
  detail_transaksi: DetailTransaksiItem[];
};

type BatchStokRingkas = {
  id: string;
  jumlah_stok: number;
  tanggal_kadaluarsa: string;
};

type ObatPopuler = {
  id: string;
  nama: string;
  harga_jual: number;
  gambar_url: string | null;
  batch_stok?: BatchStokRingkas[];
};

type KategoriStatus = "semua" | "selesai" | "proses" | "batal";

export default function DashboardPelangganPage() {
  const router = useRouter();
  const supabase = createClient();

  const [namaPengguna, setNamaPengguna] = useState("Pelanggan");
  const [totalKeranjang, setTotalKeranjang] = useState(0);
  const [kataCari, setKataCari] = useState("");
  const [pesanCepatInput, setPesanCepatInput] = useState("");

  const [daftarPesanan, setDaftarPesanan] = useState<RiwayatTransaksi[]>([]);
  const [obatPopuler, setObatPopuler] = useState<ObatPopuler[]>([]);
  const [sedangMemuat, setSedangMemuat] = useState(true);

  const [bukaModalRiwayat, setBukaModalRiwayat] = useState(false);
  const [filterStatusRiwayat, setFilterStatusRiwayat] =
    useState<KategoriStatus>("semua");

  const hitungSisaHari = (tanggalKadaluarsa: string) => {
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);
    const exp = new Date(tanggalKadaluarsa);
    exp.setHours(0, 0, 0, 0);
    return Math.ceil(
      (exp.getTime() - hariIni.getTime()) / (1000 * 60 * 60 * 24),
    );
  };

  const hitungStokLayakJual = (batches: BatchStokRingkas[] = []) => {
    return batches.reduce((sum, b) => {
      const sisaHari = hitungSisaHari(b.tanggal_kadaluarsa);
      if (Number(b.jumlah_stok || 0) > 0 && sisaHari > 30) {
        return sum + Number(b.jumlah_stok || 0);
      }
      return sum;
    }, 0);
  };

  const muatDataDashboard = async (uid: string) => {
    const [
      { data: keranjangData },
      { data: transaksiData },
      { data: obatData },
    ] = await Promise.all([
      supabase.from("keranjang").select("jumlah").eq("pengguna_id", uid),
      supabase
        .from("transaksi")
        .select(
          "id, tanggal, total_harga, status, detail_transaksi(id, jumlah, harga_satuan, obat(nama, harga_jual))",
        )
        .eq("pengguna_id", uid)
        .order("tanggal", { ascending: false }),
      supabase
        .from("obat")
        .select(
          "id, nama, harga_jual, gambar_url, batch_stok(id, jumlah_stok, tanggal_kadaluarsa)",
        )
        .neq("kategori", "Obat Racikan"),
    ]);

    const totalItemKeranjang =
      keranjangData?.reduce((sum, item) => sum + (item.jumlah || 0), 0) || 0;
    setTotalKeranjang(totalItemKeranjang);

    if (transaksiData) {
      setDaftarPesanan(transaksiData as unknown as RiwayatTransaksi[]);
    }

    if (obatData) {
      const obatLayakTampil = (obatData as unknown as ObatPopuler[])
        .filter((obat) => hitungStokLayakJual(obat.batch_stok) > 0)
        .slice(0, 3);
      setObatPopuler(obatLayakTampil);
    }
  };

  useEffect(() => {
    let aktifUid: string | null = null;

    const inisialisasi = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      aktifUid = user.id;

      const { data: profil } = await supabase
        .from("pengguna")
        .select("nama")
        .eq("id", user.id)
        .maybeSingle();

      if (profil?.nama) {
        setNamaPengguna(profil.nama);
      }

      await muatDataDashboard(user.id);
      setSedangMemuat(false);
    };

    inisialisasi();

    const handleFokus = () => {
      if (aktifUid) {
        muatDataDashboard(aktifUid);
      }
    };

    window.addEventListener("focus", handleFokus);
    return () => window.removeEventListener("focus", handleFokus);
  }, []);

  const dapatkanInfoStatus = (statusRaw: string | null | undefined) => {
    const s = (statusRaw || "").toLowerCase().trim();

    if (s.includes("batal") || s.includes("cancel")) {
      return {
        kategori: "batal" as Exclude<KategoriStatus, "semua">,
        label: "Dibatalkan",
        bg: "#fee2e2",
        color: "#b91c1c",
        border: "#fca5a5",
      };
    }

    if (s.includes("selesai") || s.includes("lunas") || s.includes("done")) {
      return {
        kategori: "selesai" as Exclude<KategoriStatus, "semua">,
        label: "Selesai",
        bg: "#dcfce7",
        color: "#15803d",
        border: "#86efac",
      };
    }

    return {
      kategori: "proses" as Exclude<KategoriStatus, "semua">,
      label: "Sedang diproses",
      bg: "#fef9c3",
      color: "#a16207",
      border: "#fde047",
    };
  };

  const formatTanggalSingkat = (iso: string) => {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatTanggalLengkap = (iso: string) => {
    return new Date(iso).toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const ringkasanItemPesanan = (details: DetailTransaksiItem[] = []) => {
    if (!details || details.length === 0) return "Pesanan obat";
    const teks = details
      .map((d) => `${d.obat?.nama || "Obat"} (x${d.jumlah})`)
      .join(", ");
    return teks.length > 42 ? teks.slice(0, 42) + "..." : teks;
  };

  const handleCariKatalog = (e: React.FormEvent) => {
    e.preventDefault();
    const q = kataCari.trim();
    router.push(
      q
        ? `/dashboard/katalog?cari=${encodeURIComponent(q)}`
        : "/dashboard/katalog",
    );
  };

  const handleKirimChatCepat = (e: React.FormEvent) => {
    e.preventDefault();
    const isi = pesanCepatInput.trim();
    router.push(
      isi
        ? `/dashboard/chat?pesan=${encodeURIComponent(isi)}`
        : "/dashboard/chat",
    );
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const jumlahSelesai = daftarPesanan.filter(
    (p) => dapatkanInfoStatus(p.status).kategori === "selesai",
  ).length;
  const jumlahProses = daftarPesanan.filter(
    (p) => dapatkanInfoStatus(p.status).kategori === "proses",
  ).length;
  const jumlahBatal = daftarPesanan.filter(
    (p) => dapatkanInfoStatus(p.status).kategori === "batal",
  ).length;

  const riwayatTersaring = daftarPesanan.filter((item) => {
    if (filterStatusRiwayat === "semua") return true;
    return dapatkanInfoStatus(item.status).kategori === filterStatusRiwayat;
  });

  const topikKonsultasi = [
    "Tanya ketersediaan stok obat",
    "Konsultasi dosis & aturan minum",
    "Tanya obat sesuai keluhan",
  ];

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

          <form onSubmit={handleCariKatalog} className="kotak-cari-atas">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#64748b"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              className="input-cari-atas"
              placeholder="Cari obat, vitamin, resep..."
            />
          </form>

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
          padding: "24px 20px 0 20px",
        }}
      >
        <section
          style={{
            background: "linear-gradient(135deg, #059669 0%, #10b981 100%)",
            borderRadius: "22px",
            padding: "28px 32px",
            color: "#ffffff",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "20px",
            flexWrap: "wrap",
            marginBottom: "24px",
            boxShadow: "0 12px 26px rgba(5, 150, 105, 0.18)",
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: "26px",
                fontWeight: 800,
              }}
            >
              Halo, {namaPengguna}
            </h1>
            <p
              style={{
                margin: "6px 0 0 0",
                fontSize: "14px",
                color: "#ecfdf5",
              }}
            >
              Semoga sehat selalu dan terus bugar bersama Apotek Miandsa Farma
            </p>
          </div>

          <Link
            href="/dashboard/katalog"
            style={{
              backgroundColor: "#ffffff",
              color: "#047857",
              fontWeight: 700,
              fontSize: "14px",
              padding: "12px 22px",
              borderRadius: "12px",
              textDecoration: "none",
              boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
            }}
          >
            Beli Obat Sekarang
          </Link>
        </section>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
            gap: "22px",
            alignItems: "stretch",
          }}
        >
          <section
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "22px",
              padding: "24px",
              boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "18px",
            }}
          >
            <div>
              <h2
                style={{
                  margin: "0 0 16px 0",
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                Pesanan Terakhir
              </h2>

              {sedangMemuat ? (
                <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                  Memuat riwayat pesanan...
                </p>
              ) : daftarPesanan.length === 0 ? (
                <div
                  style={{
                    border: "1px dashed #cbd5e1",
                    borderRadius: "14px",
                    padding: "22px 16px",
                    textAlign: "center",
                    color: "#64748b",
                    fontSize: "13px",
                  }}
                >
                  Belum ada pesanan tercatat.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  {daftarPesanan.slice(0, 3).map((pesanan) => {
                    const infoStatus = dapatkanInfoStatus(pesanan.status);

                    return (
                      <div
                        key={pesanan.id}
                        style={{
                          border: "1px solid #e2e8f0",
                          borderRadius: "14px",
                          padding: "14px 16px",
                          backgroundColor: "#ffffff",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                            marginBottom: "6px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "14px",
                                fontWeight: 700,
                                color: "#0f172a",
                              }}
                            >
                              {formatTanggalSingkat(pesanan.tanggal)}
                            </span>
                            <span
                              style={{
                                backgroundColor: infoStatus.bg,
                                color: infoStatus.color,
                                border: `1px solid ${infoStatus.border}`,
                                fontSize: "11px",
                                fontWeight: 700,
                                padding: "2px 9px",
                                borderRadius: "999px",
                              }}
                            >
                              {infoStatus.label}
                            </span>
                          </div>

                          <span
                            style={{
                              fontSize: "14px",
                              fontWeight: 800,
                              color: "#059669",
                            }}
                          >
                            Rp{" "}
                            {Number(pesanan.total_harga).toLocaleString(
                              "id-ID",
                            )}
                          </span>
                        </div>

                        <p
                          style={{
                            margin: 0,
                            fontSize: "13px",
                            color: "#64748b",
                          }}
                        >
                          {ringkasanItemPesanan(pesanan.detail_transaksi)}
                        </p>

                        {infoStatus.kategori === "proses" && (
                          <p
                            style={{
                              margin: "5px 0 0 0",
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#a16207",
                            }}
                          >
                            Belum dibayar • Silakan jemput & bayar di apotek
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => {
                  setFilterStatusRiwayat("semua");
                  setBukaModalRiwayat(true);
                }}
                style={{
                  backgroundColor: "#059669",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "10px 18px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Lihat Semua Riwayat
              </button>
            </div>
          </section>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "22px",
            }}
          >
            <section
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "22px",
                padding: "24px",
                boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Obat Populer
                </h2>
                <Link
                  href="/dashboard/katalog"
                  style={{
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#059669",
                    textDecoration: "none",
                  }}
                >
                  Lihat semua
                </Link>
              </div>

              {obatPopuler.length === 0 ? (
                <p style={{ margin: 0, fontSize: "13px", color: "#64748b" }}>
                  Belum ada obat yang tersedia di katalog.
                </p>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: "10px",
                  }}
                >
                  {obatPopuler.map((obat) => (
                    <Link
                      key={obat.id}
                      href={`/dashboard/katalog?cari=${encodeURIComponent(obat.nama)}`}
                      style={{
                        border: "1px solid #e2e8f0",
                        borderRadius: "14px",
                        padding: "12px 8px",
                        textAlign: "center",
                        textDecoration: "none",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          marginBottom: "8px",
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
                            width="28"
                            height="28"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#059669"
                            strokeWidth="2"
                          >
                            <rect x="6" y="3" width="12" height="18" rx="3" />
                            <path d="M12 9v6M9 12h6" />
                          </svg>
                        )}
                      </div>

                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#0f172a",
                          lineHeight: 1.3,
                        }}
                      >
                        {obat.nama}
                      </p>

                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 800,
                          color: "#059669",
                        }}
                      >
                        Rp {Number(obat.harga_jual).toLocaleString("id-ID")}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "22px",
                padding: "24px",
                boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
                flex: 1,
              }}
            >
              <h2
                style={{
                  margin: "0 0 14px 0",
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                Lokasi Apotek
              </h2>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "118px 1fr",
                  gap: "14px",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    width: "118px",
                    height: "106px",
                    borderRadius: "14px",
                    overflow: "hidden",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#e2e8f0",
                  }}
                >
                  <iframe
                    title="Lokasi Apotek Miandsa Farma"
                    src="https://maps.google.com/maps?q=Apotek%20Miandsa%20Farma%20Tabek%20Panjang%20Baso&t=&z=15&ie=UTF8&iwloc=&output=embed"
                    width="100%"
                    height="100%"
                    style={{ border: 0, display: "block" }}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>

                <div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Tabek Panjang, Kec. Baso
                  </p>
                  <p
                    style={{
                      margin: "4px 0 0 0",
                      fontSize: "12px",
                      color: "#64748b",
                    }}
                  >
                    Jam Operasional:
                  </p>
                  <p
                    style={{
                      margin: "2px 0 10px 0",
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Setiap hari pukul 08.00 - 22.00
                  </p>

                  <a
                    href="https://www.google.com/maps/search/?api=1&query=Apotek+Miandsa+Farma+Tabek+Panjang+Baso"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "inline-block",
                      backgroundColor: "#eab308",
                      color: "#ffffff",
                      fontSize: "12px",
                      fontWeight: 700,
                      padding: "8px 16px",
                      borderRadius: "999px",
                      textDecoration: "none",
                    }}
                  >
                    Petunjuk Arah
                  </a>
                </div>
              </div>
            </section>
          </div>

          <section
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "22px",
              padding: "24px",
              boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "16px",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "14px",
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Chat Apoteker
                </h2>
                <Link
                  href="/dashboard/chat"
                  style={{
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#059669",
                    textDecoration: "none",
                  }}
                >
                  Buka Chat
                </Link>
              </div>

              <div
                style={{
                  backgroundColor: "#f8fafc",
                  borderRadius: "16px",
                  padding: "14px",
                  display: "flex",
                  gap: "12px",
                  alignItems: "flex-start",
                  marginBottom: "16px",
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "50%",
                    backgroundColor: "#059669",
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: "13px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  AF
                </div>
                <div>
                  <p
                    style={{
                      margin: "0 0 4px 0",
                      fontSize: "13px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Apoteker Miandsa
                  </p>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "12px",
                      color: "#475569",
                      lineHeight: 1.45,
                    }}
                  >
                    Halo {namaPengguna} ! Ada yang bisa dibantu terkait obat,
                    aturan pakai, atau ketersediaan resep?
                  </p>
                </div>
              </div>

              <p
                style={{
                  margin: "0 0 8px 0",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#64748b",
                }}
              >
                Topik Konsultasi Cepat:
              </p>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                {topikKonsultasi.map((topik) => (
                  <Link
                    key={topik}
                    href={`/dashboard/chat?pesan=${encodeURIComponent(topik)}`}
                    style={{
                      backgroundColor: "#ecfdf5",
                      border: "1px solid #a7f3d0",
                      color: "#047857",
                      fontSize: "13px",
                      fontWeight: 600,
                      padding: "10px 14px",
                      borderRadius: "10px",
                      textDecoration: "none",
                    }}
                  >
                    {topik}
                  </Link>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleKirimChatCepat}
              style={{
                display: "flex",
                gap: "8px",
                marginTop: "6px",
              }}
            >
              <input
                type="text"
                value={pesanCepatInput}
                onChange={(e) => setPesanCepatInput(e.target.value)}
                placeholder="Tulis pesan ke apoteker..."
                style={{
                  flex: 1,
                  border: "1px solid #cbd5e1",
                  borderRadius: "10px",
                  padding: "10px 12px",
                  fontSize: "13px",
                  outline: "none",
                }}
              />
              <button
                type="submit"
                style={{
                  backgroundColor: "#059669",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "10px 16px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Kirim
              </button>
            </form>
          </section>
        </div>
      </main>

      {bukaModalRiwayat && (
        <div
          onClick={() => setBukaModalRiwayat(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "24px",
              width: "100%",
              maxWidth: "680px",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              padding: "28px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "22px",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Semua Riwayat Pesanan
                </h2>
                <p
                  style={{
                    margin: "4px 0 0 0",
                    fontSize: "13px",
                    color: "#64748b",
                  }}
                >
                  Menampilkan {riwayatTersaring.length} dari{" "}
                  {daftarPesanan.length} riwayat pesanan tercatat
                </p>
              </div>

              <button
                type="button"
                onClick={() => setBukaModalRiwayat(false)}
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  border: "none",
                  backgroundColor: "#f1f5f9",
                  color: "#475569",
                  fontSize: "18px",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "8px",
                paddingBottom: "16px",
                borderBottom: "1px solid #e2e8f0",
                marginBottom: "16px",
              }}
            >
              <button
                type="button"
                onClick={() => setFilterStatusRiwayat("semua")}
                style={{
                  padding: "7px 14px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border:
                    filterStatusRiwayat === "semua"
                      ? "1.5px solid #0f172a"
                      : "1px solid #cbd5e1",
                  backgroundColor:
                    filterStatusRiwayat === "semua" ? "#0f172a" : "#ffffff",
                  color:
                    filterStatusRiwayat === "semua" ? "#ffffff" : "#475569",
                }}
              >
                Semua ({daftarPesanan.length})
              </button>

              <button
                type="button"
                onClick={() => setFilterStatusRiwayat("selesai")}
                style={{
                  padding: "7px 14px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border:
                    filterStatusRiwayat === "selesai"
                      ? "1.5px solid #15803d"
                      : "1px solid #86efac",
                  backgroundColor:
                    filterStatusRiwayat === "selesai" ? "#16a34a" : "#dcfce7",
                  color:
                    filterStatusRiwayat === "selesai" ? "#ffffff" : "#15803d",
                }}
              >
                Selesai ({jumlahSelesai})
              </button>

              <button
                type="button"
                onClick={() => setFilterStatusRiwayat("proses")}
                style={{
                  padding: "7px 14px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border:
                    filterStatusRiwayat === "proses"
                      ? "1.5px solid #a16207"
                      : "1px solid #fde047",
                  backgroundColor:
                    filterStatusRiwayat === "proses" ? "#eab308" : "#fef9c3",
                  color:
                    filterStatusRiwayat === "proses" ? "#ffffff" : "#a16207",
                }}
              >
                Sedang diproses ({jumlahProses})
              </button>

              <button
                type="button"
                onClick={() => setFilterStatusRiwayat("batal")}
                style={{
                  padding: "7px 14px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                  border:
                    filterStatusRiwayat === "batal"
                      ? "1.5px solid #b91c1c"
                      : "1px solid #fca5a5",
                  backgroundColor:
                    filterStatusRiwayat === "batal" ? "#dc2626" : "#fee2e2",
                  color:
                    filterStatusRiwayat === "batal" ? "#ffffff" : "#b91c1c",
                }}
              >
                Dibatalkan ({jumlahBatal})
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                paddingRight: "4px",
              }}
            >
              {riwayatTersaring.length === 0 ? (
                <div
                  style={{
                    border: "1px dashed #cbd5e1",
                    borderRadius: "14px",
                    padding: "28px 16px",
                    textAlign: "center",
                    color: "#64748b",
                    fontSize: "14px",
                  }}
                >
                  Tidak ada riwayat pesanan pada kategori ini.
                </div>
              ) : (
                riwayatTersaring.map((pesanan) => {
                  const infoStatus = dapatkanInfoStatus(pesanan.status);

                  return (
                    <div
                      key={pesanan.id}
                      style={{
                        border: "1px solid #e2e8f0",
                        borderRadius: "16px",
                        padding: "16px 18px",
                        backgroundColor: "#ffffff",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "10px",
                          flexWrap: "wrap",
                          paddingBottom: "10px",
                          borderBottom: "1px solid #f1f5f9",
                          marginBottom: "10px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            flexWrap: "wrap",
                          }}
                        >
                          <strong
                            style={{
                              fontSize: "15px",
                              color: "#0f172a",
                            }}
                          >
                            {formatTanggalLengkap(pesanan.tanggal)}
                          </strong>
                          <span
                            style={{
                              backgroundColor: infoStatus.bg,
                              color: infoStatus.color,
                              border: `1px solid ${infoStatus.border}`,
                              fontSize: "11px",
                              fontWeight: 700,
                              padding: "3px 10px",
                              borderRadius: "999px",
                            }}
                          >
                            {infoStatus.label}
                          </span>
                        </div>

                        <strong
                          style={{
                            fontSize: "16px",
                            color: "#059669",
                          }}
                        >
                          Rp{" "}
                          {Number(pesanan.total_harga).toLocaleString("id-ID")}
                        </strong>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                        }}
                      >
                        {(pesanan.detail_transaksi || []).map((item) => {
                          const hargaSatuan =
                            Number(item.harga_satuan) ||
                            Number(item.obat?.harga_jual) ||
                            0;
                          const totalItem = hargaSatuan * Number(item.jumlah);

                          return (
                            <div
                              key={item.id}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                fontSize: "13px",
                                color: "#334155",
                              }}
                            >
                              <span>
                                {item.obat?.nama || "Obat"} × {item.jumlah}
                              </span>
                              <span style={{ color: "#475569" }}>
                                Rp {totalItem.toLocaleString("id-ID")}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {infoStatus.kategori === "proses" && (
                        <p
                          style={{
                            margin: "10px 0 0 0",
                            paddingTop: "8px",
                            borderTop: "1px dashed #fde047",
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "#a16207",
                          }}
                        >
                          Status Pembayaran: Belum dibayar (dibayar saat
                          penjemputan obat di apotek)
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: "18px",
              }}
            >
              <button
                type="button"
                onClick={() => setBukaModalRiwayat(false)}
                style={{
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: "10px",
                  padding: "9px 22px",
                  fontSize: "14px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
