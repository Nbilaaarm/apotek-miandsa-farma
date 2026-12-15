"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type DetailItem = {
  id: string;
  obat_id: string;
  jumlah: number;
  harga_satuan: number | null;
  obat: {
    nama: string;
    kategori: string;
    satuan: string;
    harga_jual: number;
  } | null;
};

type TransaksiMasuk = {
  id: string;
  pengguna_id: string;
  tanggal: string;
  total_harga: number;
  status: string | null;
  nama_pelanggan: string;
  email_pelanggan: string;
  detail_transaksi: DetailItem[];
};

type FilterStatus = "semua" | "proses" | "selesai" | "batal";

export default function AdminTransaksiPage() {
  const router = useRouter();
  const supabase = createClient();

  const [daftarTransaksi, setDaftarTransaksi] = useState<TransaksiMasuk[]>([]);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("semua");
  const [kataCari, setKataCari] = useState("");
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [sedangProsesId, setSedangProsesId] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  const [transaksiDetail, setTransaksiDetail] = useState<TransaksiMasuk | null>(
    null,
  );
  const [transaksiKonfirmasiBatal, setTransaksiKonfirmasiBatal] =
    useState<TransaksiMasuk | null>(null);

  const muatTransaksi = async () => {
    const [{ data: txData, error: errTx }, { data: usersData }] =
      await Promise.all([
        supabase
          .from("transaksi")
          .select(
            "id, pengguna_id, tanggal, total_harga, status, detail_transaksi(id, obat_id, jumlah, harga_satuan, obat(nama, kategori, satuan, harga_jual))",
          )
          .order("tanggal", { ascending: false }),
        supabase.from("pengguna").select("id, nama, email"),
      ]);

    if (errTx) {
      setError("Gagal memuat daftar transaksi: " + errTx.message);
      setSedangMemuat(false);
      return;
    }

    const petaUser = new Map<string, { nama: string; email: string }>();
    (usersData || []).forEach((u) => {
      petaUser.set(u.id, {
        nama: u.nama || "Pelanggan",
        email: u.email || "",
      });
    });

    const hasil: TransaksiMasuk[] = (txData || []).map((row) => {
      const profil = petaUser.get(row.pengguna_id);
      return {
        id: row.id,
        pengguna_id: row.pengguna_id,
        tanggal: row.tanggal,
        total_harga: Number(row.total_harga || 0),
        status: row.status,
        nama_pelanggan: profil?.nama || "Pelanggan",
        email_pelanggan: profil?.email || "",
        detail_transaksi:
          (row.detail_transaksi as unknown as DetailItem[]) || [],
      };
    });

    setDaftarTransaksi(hasil);
    setSedangMemuat(false);
  };

  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    const inisialisasi = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      await muatTransaksi();

      intervalId = setInterval(() => {
        muatTransaksi();
      }, 5000);
    };

    inisialisasi();

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  const dapatkanInfoStatus = (statusRaw: string | null | undefined) => {
    const s = (statusRaw || "").toLowerCase().trim();

    if (s.includes("batal") || s.includes("cancel")) {
      return {
        kategori: "batal" as Exclude<FilterStatus, "semua">,
        label: "Dibatalkan",
        bg: "#fee2e2",
        color: "#b91c1c",
        border: "#fca5a5",
      };
    }

    if (s.includes("selesai") || s.includes("lunas") || s.includes("done")) {
      return {
        kategori: "selesai" as Exclude<FilterStatus, "semua">,
        label: "Selesai",
        bg: "#dcfce7",
        color: "#15803d",
        border: "#86efac",
      };
    }

    return {
      kategori: "proses" as Exclude<FilterStatus, "semua">,
      label: "Sedang diproses",
      bg: "#fef9c3",
      color: "#a16207",
      border: "#fde047",
    };
  };

  const handleSelesaikanPesanan = async (tx: TransaksiMasuk) => {
    setError("");
    setPesan("");
    setSedangProsesId(tx.id);

    const { error: errUpdate } = await supabase
      .from("transaksi")
      .update({ status: "Selesai" })
      .eq("id", tx.id);

    setSedangProsesId(null);

    if (errUpdate) {
      setError("Gagal menyelesaikan pesanan: " + errUpdate.message);
      return;
    }

    setPesan(
      `Pesanan milik ${tx.nama_pelanggan} berhasil diselesaikan dan tercatat lunas.`,
    );
    if (transaksiDetail?.id === tx.id) {
      setTransaksiDetail({ ...tx, status: "Selesai" });
    }
    await muatTransaksi();
  };

  const handleBatalkanPesanan = async (tx: TransaksiMasuk) => {
    setError("");
    setPesan("");
    setSedangProsesId(tx.id);

    const { error: errUpdate } = await supabase
      .from("transaksi")
      .update({ status: "Dibatalkan" })
      .eq("id", tx.id);

    if (errUpdate) {
      setSedangProsesId(null);
      setError("Gagal membatalkan pesanan: " + errUpdate.message);
      return;
    }

    for (const item of tx.detail_transaksi) {
      if (!item.obat_id || !item.jumlah) continue;

      const { data: batches } = await supabase
        .from("batch_stok")
        .select("id, jumlah_stok, tanggal_kadaluarsa")
        .eq("obat_id", item.obat_id)
        .order("tanggal_kadaluarsa", { ascending: false })
        .limit(1);

      if (batches && batches.length > 0) {
        const target = batches[0];
        await supabase
          .from("batch_stok")
          .update({
            jumlah_stok: Number(target.jumlah_stok || 0) + Number(item.jumlah),
          })
          .eq("id", target.id);
      }
    }

    setSedangProsesId(null);
    setTransaksiKonfirmasiBatal(null);
    if (transaksiDetail?.id === tx.id) {
      setTransaksiDetail({ ...tx, status: "Dibatalkan" });
    }
    setPesan(
      `Pesanan milik ${tx.nama_pelanggan} telah dibatalkan. Stok obat dikembalikan dan status otomatis diperbarui di dasbor pelanggan.`,
    );
    await muatTransaksi();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const formatTanggalSingkat = (iso: string) => {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const formatTanggalWaktuLengkap = (iso: string) => {
    const d = new Date(iso);
    const tgl = d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const jam = d.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${tgl} • Pukul ${jam}`;
  };

  const ringkasanRincianTabel = (details: DetailItem[]) => {
    if (!details || details.length === 0) return "Tidak ada rincian item";
    const duaPertama = details
      .slice(0, 2)
      .map((d) => `${d.obat?.nama || "Obat"} (${d.jumlah})`)
      .join(", ");
    if (details.length > 2) {
      return `${duaPertama}, +${details.length - 2} obat lainnya`;
    }
    return duaPertama;
  };

  const jumlahProses = daftarTransaksi.filter(
    (t) => dapatkanInfoStatus(t.status).kategori === "proses",
  ).length;
  const jumlahSelesai = daftarTransaksi.filter(
    (t) => dapatkanInfoStatus(t.status).kategori === "selesai",
  ).length;
  const jumlahBatal = daftarTransaksi.filter(
    (t) => dapatkanInfoStatus(t.status).kategori === "batal",
  ).length;

  const transaksiTersaring = daftarTransaksi.filter((tx) => {
    const info = dapatkanInfoStatus(tx.status);
    if (filterStatus !== "semua" && info.kategori !== filterStatus) {
      return false;
    }
    const q = kataCari.trim().toLowerCase();
    if (!q) return true;
    const cocokNama = tx.nama_pelanggan.toLowerCase().includes(q);
    const cocokObat = tx.detail_transaksi.some((d) =>
      (d.obat?.nama || "").toLowerCase().includes(q),
    );
    return cocokNama || cocokObat;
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
            <Link href="/admin/obat" className="link-sidebar-admin">
              Data Obat
            </Link>
            <Link href="/admin/stok" className="link-sidebar-admin">
              Stok & Kadaluarsa
            </Link>
            <Link href="/admin/transaksi" className="link-sidebar-aktif">
              Kasir & Transaksi
            </Link>
            <Link href="/admin/laporan" className="link-sidebar-admin">
              Laporan Keuangan
            </Link>
            <Link href="/admin/chat" className="link-sidebar-admin">
              Obrolan Pelanggan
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
            <h1 className="judul-topbar-admin">
              Pesanan Masuk & Riwayat Transaksi
            </h1>
            <p className="sub-topbar-admin">
              Konfirmasi penjemputan, selesaikan, atau setujui pembatalan
              pesanan pelanggan
            </p>
          </div>
        </header>

        {pesan && <div className="pesan-sukses">{pesan}</div>}
        {error && <div className="pesan-error">{error}</div>}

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
              gap: "14px",
              flexWrap: "wrap",
              marginBottom: "18px",
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: "19px",
                fontWeight: 800,
                color: "#0f172a",
              }}
            >
              Riwayat & Pesanan Pelanggan
            </h2>

            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              className="input-admin"
              style={{ width: "280px", maxWidth: "100%" }}
              placeholder="Cari nama pelanggan atau obat..."
            />
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              marginBottom: "18px",
            }}
          >
            <button
              type="button"
              onClick={() => setFilterStatus("semua")}
              style={{
                padding: "7px 15px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                border:
                  filterStatus === "semua"
                    ? "1.5px solid #0f172a"
                    : "1px solid #cbd5e1",
                backgroundColor:
                  filterStatus === "semua" ? "#0f172a" : "#ffffff",
                color: filterStatus === "semua" ? "#ffffff" : "#475569",
              }}
            >
              Semua ({daftarTransaksi.length})
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus("proses")}
              style={{
                padding: "7px 15px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                border:
                  filterStatus === "proses"
                    ? "1.5px solid #a16207"
                    : "1px solid #fde047",
                backgroundColor:
                  filterStatus === "proses" ? "#eab308" : "#fef9c3",
                color: filterStatus === "proses" ? "#ffffff" : "#a16207",
              }}
            >
              Sedang diproses ({jumlahProses})
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus("selesai")}
              style={{
                padding: "7px 15px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                border:
                  filterStatus === "selesai"
                    ? "1.5px solid #15803d"
                    : "1px solid #86efac",
                backgroundColor:
                  filterStatus === "selesai" ? "#16a34a" : "#dcfce7",
                color: filterStatus === "selesai" ? "#ffffff" : "#15803d",
              }}
            >
              Selesai ({jumlahSelesai})
            </button>

            <button
              type="button"
              onClick={() => setFilterStatus("batal")}
              style={{
                padding: "7px 15px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                border:
                  filterStatus === "batal"
                    ? "1.5px solid #b91c1c"
                    : "1px solid #fca5a5",
                backgroundColor:
                  filterStatus === "batal" ? "#dc2626" : "#fee2e2",
                color: filterStatus === "batal" ? "#ffffff" : "#b91c1c",
              }}
            >
              Dibatalkan ({jumlahBatal})
            </button>
          </div>

          {sedangMemuat ? (
            <p style={{ fontSize: "14px", color: "#64748b", margin: 0 }}>
              Memuat pesanan pelanggan...
            </p>
          ) : transaksiTersaring.length === 0 ? (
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
              Belum ada pesanan pelanggan pada kategori ini.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "14px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: "#ecfdf5",
                      color: "#047857",
                      textAlign: "left",
                    }}
                  >
                    <th
                      style={{
                        padding: "13px 14px",
                        borderRadius: "10px 0 0 10px",
                      }}
                    >
                      Tanggal
                    </th>
                    <th style={{ padding: "13px 14px" }}>Pelanggan</th>
                    <th style={{ padding: "13px 14px" }}>Rincian Obat</th>
                    <th style={{ padding: "13px 14px" }}>Total</th>
                    <th style={{ padding: "13px 14px" }}>Status</th>
                    <th
                      style={{
                        padding: "13px 14px",
                        borderRadius: "0 10px 10px 0",
                      }}
                    >
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transaksiTersaring.map((tx) => {
                    const infoStatus = dapatkanInfoStatus(tx.status);
                    const totalItemObat = tx.detail_transaksi.reduce(
                      (sum, d) => sum + Number(d.jumlah || 0),
                      0,
                    );

                    return (
                      <tr
                        key={tx.id}
                        style={{
                          borderBottom: "1px solid #f1f5f9",
                        }}
                      >
                        <td
                          style={{
                            padding: "14px",
                            color: "#334155",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {formatTanggalSingkat(tx.tanggal)}
                        </td>

                        <td
                          style={{
                            padding: "14px",
                            fontWeight: 700,
                            color: "#0f172a",
                          }}
                        >
                          {tx.nama_pelanggan}
                        </td>

                        <td style={{ padding: "14px", color: "#334155" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                              flexWrap: "wrap",
                            }}
                          >
                            <span>
                              {ringkasanRincianTabel(tx.detail_transaksi)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTransaksiDetail(tx)}
                              style={{
                                backgroundColor: "#eff6ff",
                                color: "#1d4ed8",
                                border: "1px solid #bfdbfe",
                                borderRadius: "8px",
                                padding: "4px 10px",
                                fontSize: "12px",
                                fontWeight: 700,
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                              }}
                            >
                              Detail Obat ({totalItemObat})
                            </button>
                          </div>
                        </td>

                        <td
                          style={{
                            padding: "14px",
                            fontWeight: 800,
                            color: "#0f172a",
                            whiteSpace: "nowrap",
                          }}
                        >
                          Rp {tx.total_harga.toLocaleString("id-ID")}
                        </td>

                        <td style={{ padding: "14px", whiteSpace: "nowrap" }}>
                          <span
                            style={{
                              backgroundColor: infoStatus.bg,
                              color: infoStatus.color,
                              border: `1px solid ${infoStatus.border}`,
                              fontSize: "12px",
                              fontWeight: 700,
                              padding: "4px 12px",
                              borderRadius: "999px",
                              display: "inline-block",
                            }}
                          >
                            {infoStatus.label}
                          </span>
                        </td>

                        <td style={{ padding: "14px", whiteSpace: "nowrap" }}>
                          {infoStatus.kategori === "proses" ? (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px",
                              }}
                            >
                              <button
                                type="button"
                                disabled={sedangProsesId === tx.id}
                                onClick={() => handleSelesaikanPesanan(tx)}
                                style={{
                                  backgroundColor: "#dcfce7",
                                  color: "#15803d",
                                  border: "1px solid #86efac",
                                  borderRadius: "8px",
                                  padding: "6px 12px",
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Selesai
                              </button>

                              <button
                                type="button"
                                disabled={sedangProsesId === tx.id}
                                onClick={() => setTransaksiKonfirmasiBatal(tx)}
                                style={{
                                  backgroundColor: "#fee2e2",
                                  color: "#b91c1c",
                                  border: "1px solid #fca5a5",
                                  borderRadius: "8px",
                                  padding: "6px 12px",
                                  fontSize: "12px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Batalkan
                              </button>
                            </div>
                          ) : (
                            <span
                              style={{
                                fontSize: "13px",
                                color: "#64748b",
                                fontWeight: 600,
                              }}
                            >
                              Tercatat
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {transaksiDetail && (
        <div
          onClick={() => setTransaksiDetail(null)}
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
              maxWidth: "620px",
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
                paddingBottom: "14px",
                borderBottom: "1px solid #e2e8f0",
                marginBottom: "16px",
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
                  Detail Pesanan Obat
                </h2>
                <p
                  style={{
                    margin: "4px 0 0 0",
                    fontSize: "13px",
                    color: "#64748b",
                  }}
                >
                  Pemesan: <strong>{transaksiDetail.nama_pelanggan}</strong>{" "}
                  {transaksiDetail.email_pelanggan
                    ? `(${transaksiDetail.email_pelanggan})`
                    : ""}
                </p>
                <p
                  style={{
                    margin: "2px 0 0 0",
                    fontSize: "12px",
                    color: "#64748b",
                  }}
                >
                  {formatTanggalWaktuLengkap(transaksiDetail.tanggal)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setTransaksiDetail(null)}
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
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor: "#f8fafc",
                padding: "10px 14px",
                borderRadius: "12px",
                marginBottom: "14px",
              }}
            >
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#475569",
                }}
              >
                Status Pesanan Saat Ini:
              </span>
              {(() => {
                const st = dapatkanInfoStatus(transaksiDetail.status);
                return (
                  <span
                    style={{
                      backgroundColor: st.bg,
                      color: st.color,
                      border: `1px solid ${st.border}`,
                      fontSize: "12px",
                      fontWeight: 700,
                      padding: "4px 12px",
                      borderRadius: "999px",
                    }}
                  >
                    {st.label}
                  </span>
                );
              })()}
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                border: "1px solid #e2e8f0",
                borderRadius: "14px",
                marginBottom: "16px",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "13px",
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: "#f1f5f9",
                      color: "#334155",
                      textAlign: "left",
                    }}
                  >
                    <th style={{ padding: "10px 14px" }}>No</th>
                    <th style={{ padding: "10px 14px" }}>Nama Obat</th>
                    <th style={{ padding: "10px 14px" }}>Jumlah</th>
                    <th style={{ padding: "10px 14px" }}>Harga</th>
                    <th style={{ padding: "10px 14px", textAlign: "right" }}>
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transaksiDetail.detail_transaksi.map((item, idx) => {
                    const harga =
                      Number(item.harga_satuan) ||
                      Number(item.obat?.harga_jual) ||
                      0;
                    const sub = harga * Number(item.jumlah || 0);

                    return (
                      <tr
                        key={item.id}
                        style={{ borderTop: "1px solid #e2e8f0" }}
                      >
                        <td style={{ padding: "10px 14px", color: "#64748b" }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          <strong style={{ color: "#0f172a" }}>
                            {item.obat?.nama || "Obat"}
                          </strong>
                          {item.obat?.kategori && (
                            <div
                              style={{
                                fontSize: "11px",
                                color: "#64748b",
                                marginTop: "2px",
                              }}
                            >
                              {item.obat.kategori}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "10px 14px", color: "#334155" }}>
                          {item.jumlah} {item.obat?.satuan || ""}
                        </td>
                        <td style={{ padding: "10px 14px", color: "#334155" }}>
                          Rp {harga.toLocaleString("id-ID")}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            textAlign: "right",
                            fontWeight: 700,
                            color: "#0f172a",
                          }}
                        >
                          Rp {sub.toLocaleString("id-ID")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 16px",
                backgroundColor: "#ecfdf5",
                borderRadius: "14px",
                marginBottom: "18px",
              }}
            >
              <span
                style={{
                  fontSize: "15px",
                  fontWeight: 800,
                  color: "#065f46",
                }}
              >
                Total Pembayaran ({transaksiDetail.detail_transaksi.length}{" "}
                jenis obat)
              </span>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#059669",
                }}
              >
                Rp {transaksiDetail.total_harga.toLocaleString("id-ID")}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              {dapatkanInfoStatus(transaksiDetail.status).kategori ===
                "proses" && (
                <>
                  <button
                    type="button"
                    disabled={sedangProsesId === transaksiDetail.id}
                    onClick={() => handleSelesaikanPesanan(transaksiDetail)}
                    style={{
                      backgroundColor: "#059669",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "9px 18px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Selesai
                  </button>

                  <button
                    type="button"
                    disabled={sedangProsesId === transaksiDetail.id}
                    onClick={() => setTransaksiKonfirmasiBatal(transaksiDetail)}
                    style={{
                      backgroundColor: "#dc2626",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: "10px",
                      padding: "9px 18px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Batalkan
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setTransaksiDetail(null)}
                style={{
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: "10px",
                  padding: "9px 20px",
                  fontSize: "13px",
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

      {transaksiKonfirmasiBatal && (
        <div
          onClick={() => setTransaksiKonfirmasiBatal(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "22px",
              width: "100%",
              maxWidth: "430px",
              padding: "26px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.25)",
            }}
          >
            <h3
              style={{
                margin: "0 0 8px 0",
                fontSize: "19px",
                fontWeight: 800,
                color: "#0f172a",
              }}
            >
              Setujui Pembatalan Pesanan?
            </h3>
            <p
              style={{
                margin: "0 0 18px 0",
                fontSize: "14px",
                color: "#475569",
                lineHeight: 1.5,
              }}
            >
              Pesanan atas nama{" "}
              <strong>{transaksiKonfirmasiBatal.nama_pelanggan}</strong> senilai{" "}
              <strong>
                Rp{" "}
                {transaksiKonfirmasiBatal.total_harga.toLocaleString("id-ID")}
              </strong>{" "}
              akan <strong>Dibatalkan</strong> dan stok obat akan dikembalikan
              ke inventori.
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button
                type="button"
                onClick={() => setTransaksiKonfirmasiBatal(null)}
                style={{
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: "10px",
                  padding: "9px 16px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={sedangProsesId === transaksiKonfirmasiBatal.id}
                onClick={() => handleBatalkanPesanan(transaksiKonfirmasiBatal)}
                style={{
                  backgroundColor: "#dc2626",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "10px",
                  padding: "9px 18px",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {sedangProsesId === transaksiKonfirmasiBatal.id
                  ? "Membatalkan..."
                  : "Ya, Batalkan Pesanan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
