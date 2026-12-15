"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type DetailLaporan = {
  jumlah: number;
  harga_satuan?: number | null;
  obat:
    | {
        nama: string;
        harga_beli: number;
        harga_jual: number;
      }
    | {
        nama: string;
        harga_beli: number;
        harga_jual: number;
      }[]
    | null;
};

type TransaksiLaporan = {
  id: string;
  tanggal: string;
  total_harga: number;
  status: string;
  pengguna?:
    | {
        nama: string;
      }
    | {
        nama: string;
      }[]
    | null;
  detail_transaksi: DetailLaporan[];
};

type BarisRiwayatKeuangan = {
  id: string;
  tanggal: string;
  namaPelanggan: string;
  rincianObat: string;
  pendapatan: number;
  modal: number;
  labaRugi: number;
};

export default function LaporanKeuanganPage() {
  const router = useRouter();
  const supabase = createClient();

  const [semuaTransaksi, setSemuaTransaksi] = useState<TransaksiLaporan[]>([]);
  const [periode, setPeriode] = useState<"Harian" | "Mingguan" | "Bulanan">(
    "Bulanan",
  );
  const [waktuSekarang, setWaktuSekarang] = useState<Date | null>(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);

  useEffect(() => {
    setWaktuSekarang(new Date());

    const muatLaporan = async () => {
      const { data } = await supabase
        .from("transaksi")
        .select(
          "id, tanggal, total_harga, status, pengguna(nama), detail_transaksi(jumlah, harga_satuan, obat(nama, harga_beli, harga_jual))",
        )
        .eq("status", "Selesai")
        .order("tanggal", { ascending: false });

      if (data) {
        setSemuaTransaksi(data as unknown as TransaksiLaporan[]);
      }
      setSedangMemuat(false);
    };

    muatLaporan();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const transaksiPeriode = waktuSekarang
    ? semuaTransaksi.filter((trx) => {
        const awalHari = new Date(
          waktuSekarang.getFullYear(),
          waktuSekarang.getMonth(),
          waktuSekarang.getDate(),
        );
        const tujuhHariLalu = new Date(awalHari);
        tujuhHariLalu.setDate(awalHari.getDate() - 6);
        const awalBulan = new Date(
          waktuSekarang.getFullYear(),
          waktuSekarang.getMonth(),
          1,
        );

        const tglTrx = new Date(trx.tanggal);
        if (periode === "Harian") return tglTrx >= awalHari;
        if (periode === "Mingguan") return tglTrx >= tujuhHariLalu;
        return tglTrx >= awalBulan;
      })
    : [];

  let totalPendapatan = 0;
  let totalModal = 0;

  const daftarRiwayat: BarisRiwayatKeuangan[] = transaksiPeriode.map((trx) => {
    const relPengguna = Array.isArray(trx.pengguna)
      ? trx.pengguna[0]
      : trx.pengguna;
    const namaPelanggan = relPengguna?.nama || "Pelanggan";

    let pendapatanDariDetail = 0;
    let modalTrx = 0;
    const daftarItemTeks: string[] = [];

    (trx.detail_transaksi || []).forEach((det) => {
      const relObat = Array.isArray(det.obat) ? det.obat[0] : det.obat;
      const qty = Number(det.jumlah || 0);
      const hargaBeli = Number(relObat?.harga_beli || 0);
      const hargaJual =
        Number(det.harga_satuan) || Number(relObat?.harga_jual || 0);
      const namaObat = relObat?.nama || "Obat";

      pendapatanDariDetail += qty * hargaJual;
      modalTrx += qty * hargaBeli;
      daftarItemTeks.push(`${namaObat} (x${qty})`);
    });

    const pendapatanTrx =
      Number(trx.total_harga || 0) > 0
        ? Number(trx.total_harga)
        : pendapatanDariDetail;
    const labaRugiTrx = pendapatanTrx - modalTrx;

    totalPendapatan += pendapatanTrx;
    totalModal += modalTrx;

    return {
      id: trx.id,
      tanggal: trx.tanggal,
      namaPelanggan,
      rincianObat:
        daftarItemTeks.length > 0
          ? daftarItemTeks.join(", ")
          : "Transaksi obat",
      pendapatan: pendapatanTrx,
      modal: modalTrx,
      labaRugi: labaRugiTrx,
    };
  });

  const totalLabaRugi = totalPendapatan - totalModal;
  const isRugiTotal = totalLabaRugi < 0;
  const jumlahTransaksi = daftarRiwayat.length;

  const formatRupiah = (nilai: number) => {
    const absolut = Math.abs(nilai).toLocaleString("id-ID");
    return nilai < 0 ? `-Rp ${absolut}` : `Rp ${absolut}`;
  };

  const handleEksporCsv = () => {
    const header = [
      "No",
      "Tanggal",
      "Pelanggan",
      "Rincian Obat",
      "Pendapatan (Rp)",
      "Modal / HPP (Rp)",
      "Laba / Rugi (Rp)",
      "Keterangan",
    ];

    const barisTransaksi = daftarRiwayat.map((item, idx) => {
      const tgl = new Date(item.tanggal).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const ket = item.labaRugi < 0 ? "Rugi" : "Laba";
      const rincianAman = `"${item.rincianObat.replace(/"/g, '""')}"`;
      const namaAman = `"${item.namaPelanggan.replace(/"/g, '""')}"`;

      return [
        String(idx + 1),
        `"${tgl}"`,
        namaAman,
        rincianAman,
        String(item.pendapatan),
        String(item.modal),
        String(item.labaRugi),
        ket,
      ].join(";");
    });

    const barisTotal = [
      "",
      "",
      "",
      `"TOTAL PERIODE (${periode.toUpperCase()})"`,
      String(totalPendapatan),
      String(totalModal),
      String(totalLabaRugi),
      isRugiTotal ? "Rugi Bersih" : "Laba Bersih",
    ].join(";");

    const isiCsv = [
      "sep=;",
      header.join(";"),
      ...barisTransaksi,
      "",
      barisTotal,
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + isiCsv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const tautan = document.createElement("a");
    tautan.href = url;
    tautan.download = `laporan-keuangan-${periode.toLowerCase()}.csv`;
    tautan.click();
    URL.revokeObjectURL(url);
  };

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
            <Link href="/admin/transaksi" className="link-sidebar-admin">
              Kasir & Transaksi
            </Link>
            <Link href="/admin/laporan" className="link-sidebar-aktif">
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
            <h1 className="judul-topbar-admin">Laporan Keuangan</h1>
            <p className="sub-topbar-admin">
              Riwayat transaksi selesai, rincian pendapatan, modal (HPP), serta
              laba dan rugi Apotek Miandsa Farma
            </p>
          </div>
        </header>

        <div className="baris-filter-laporan">
          <div className="grup-pil-kategori">
            {(["Harian", "Mingguan", "Bulanan"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setPeriode(item)}
                className={
                  periode === item ? "pil-kategori-aktif" : "pil-kategori"
                }
              >
                {item}
              </button>
            ))}
          </div>

          <div className="grup-aksi-ekspor">
            <button
              type="button"
              onClick={() => window.print()}
              className="tombol-ekspor-pdf"
            >
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={handleEksporCsv}
              className="tombol-ekspor-csv"
            >
              Ekspor Excel (CSV)
            </button>
          </div>
        </div>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "16px",
            marginBottom: "22px",
          }}
        >
          <div
            style={{
              backgroundColor: "#059669",
              color: "#ffffff",
              borderRadius: "18px",
              padding: "20px 22px",
              boxShadow: "0 10px 20px rgba(5, 150, 105, 0.16)",
            }}
          >
            <p
              style={{
                margin: "0 0 8px 0",
                fontSize: "13px",
                fontWeight: 600,
                color: "#ecfdf5",
              }}
            >
              Total Pendapatan ({periode})
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 800,
                color: "#ffffff",
              }}
            >
              {formatRupiah(totalPendapatan)}
            </p>
          </div>

          <div
            style={{
              backgroundColor: "#0d9488",
              color: "#ffffff",
              borderRadius: "18px",
              padding: "20px 22px",
              boxShadow: "0 10px 20px rgba(13, 148, 136, 0.16)",
            }}
          >
            <p
              style={{
                margin: "0 0 8px 0",
                fontSize: "13px",
                fontWeight: 600,
                color: "#ccfbf1",
              }}
            >
              Total Modal (HPP)
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 800,
                color: "#ffffff",
              }}
            >
              {formatRupiah(totalModal)}
            </p>
          </div>

          <div
            style={{
              backgroundColor: isRugiTotal ? "#dc2626" : "#eab308",
              color: "#ffffff",
              borderRadius: "18px",
              padding: "20px 22px",
              boxShadow: isRugiTotal
                ? "0 10px 20px rgba(220, 38, 38, 0.16)"
                : "0 10px 20px rgba(234, 179, 8, 0.18)",
            }}
          >
            <p
              style={{
                margin: "0 0 8px 0",
                fontSize: "13px",
                fontWeight: 600,
                color: "#ffffff",
              }}
            >
              {isRugiTotal ? "Rugi Bersih" : "Laba Bersih"}
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 800,
                color: "#ffffff",
              }}
            >
              {formatRupiah(totalLabaRugi)}
            </p>
          </div>

          <div
            style={{
              backgroundColor: "#10b981",
              color: "#ffffff",
              borderRadius: "18px",
              padding: "20px 22px",
              boxShadow: "0 10px 20px rgba(16, 185, 129, 0.16)",
            }}
          >
            <p
              style={{
                margin: "0 0 8px 0",
                fontSize: "13px",
                fontWeight: 600,
                color: "#ecfdf5",
              }}
            >
              Transaksi Selesai
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "24px",
                fontWeight: 800,
                color: "#ffffff",
              }}
            >
              {jumlahTransaksi}
            </p>
          </div>
        </section>

        {sedangMemuat || !waktuSekarang ? (
          <div className="kotak-kosong">Memuat data laporan keuangan...</div>
        ) : (
          <section className="kartu-admin">
            <div className="header-kartu-admin">
              <h2 className="judul-kartu-admin">
                Riwayat Transaksi & Rincian Laba / Rugi ({periode})
              </h2>
            </div>

            {daftarRiwayat.length === 0 ? (
              <p
                style={{
                  fontSize: "14px",
                  color: "#64748b",
                  padding: "24px 0",
                  textAlign: "center",
                  margin: 0,
                }}
              >
                Belum ada transaksi berstatus Selesai pada periode{" "}
                {periode.toLowerCase()}.
              </p>
            ) : (
              <div className="bungkus-tabel-admin">
                <table className="tabel-admin">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Tanggal</th>
                      <th>Pelanggan</th>
                      <th>Rincian Obat</th>
                      <th>Pendapatan</th>
                      <th>Modal (HPP)</th>
                      <th>Laba / Rugi</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daftarRiwayat.map((item, idx) => {
                      const isRugi = item.labaRugi < 0;

                      return (
                        <tr key={item.id}>
                          <td>{idx + 1}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {new Date(item.tanggal).toLocaleDateString(
                              "id-ID",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )}
                          </td>
                          <td style={{ fontWeight: 600, color: "#0f172a" }}>
                            {item.namaPelanggan}
                          </td>
                          <td style={{ fontSize: "13px", color: "#475569" }}>
                            {item.rincianObat}
                          </td>
                          <td
                            style={{
                              fontWeight: 700,
                              color: "#0f172a",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatRupiah(item.pendapatan)}
                          </td>
                          <td
                            style={{
                              color: "#64748b",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatRupiah(item.modal)}
                          </td>
                          <td
                            style={{
                              fontWeight: 800,
                              color: isRugi ? "#b91c1c" : "#059669",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatRupiah(item.labaRugi)}
                          </td>
                          <td>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                backgroundColor: isRugi ? "#fee2e2" : "#dcfce7",
                                color: isRugi ? "#b91c1c" : "#15803d",
                              }}
                            >
                              {isRugi ? "Rugi" : "Laba"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}

                    <tr className="baris-sorotan-tabel">
                      <td
                        colSpan={4}
                        style={{
                          fontWeight: 800,
                          color: "#0f172a",
                          textAlign: "right",
                        }}
                      >
                        Total Keseluruhan ({periode})
                      </td>
                      <td
                        style={{
                          fontWeight: 800,
                          color: "#0f172a",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatRupiah(totalPendapatan)}
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: "#475569",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatRupiah(totalModal)}
                      </td>
                      <td
                        style={{
                          fontWeight: 800,
                          fontSize: "15px",
                          color: isRugiTotal ? "#b91c1c" : "#059669",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatRupiah(totalLabaRugi)}
                      </td>
                      <td>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "3px 10px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: 800,
                            backgroundColor: isRugiTotal
                              ? "#fee2e2"
                              : "#dcfce7",
                            color: isRugiTotal ? "#b91c1c" : "#15803d",
                          }}
                        >
                          {isRugiTotal ? "Rugi" : "Laba"}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
