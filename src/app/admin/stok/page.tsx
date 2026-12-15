"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type BatchObat = {
  id: string;
  nomor_batch: string;
  tanggal_kadaluarsa: string;
  jumlah_stok: number;
  created_at?: string;
};

type ObatStok = {
  id: string;
  nama: string;
  kategori: string;
  satuan: string;
  batas_stok_minimum: number;
  batch_stok: BatchObat[];
};

type StatusBatch =
  | "Aman"
  | "Hampir Habis"
  | "Mendekati Kadaluarsa"
  | "Habis"
  | "Kadaluarsa";

type StatusObatUtama =
  | "Aman"
  | "Hampir Habis"
  | "Mendekati Kadaluarsa"
  | "Habis"
  | "Kadaluarsa";

const BATAS_MINIMUM_TETAP = 5;

export default function StokKadaluarsaPage() {
  const router = useRouter();
  const supabase = createClient();

  const [daftarObat, setDaftarObat] = useState<ObatStok[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("Semua");
  const [kataCari, setKataCari] = useState("");
  const [selectedObatId, setSelectedObatId] = useState<string | null>(null);

  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");
  const [sedangHapus, setSedangHapus] = useState(false);

  const muatDataStok = async () => {
    const { data } = await supabase
      .from("obat")
      .select(
        "id, nama, kategori, satuan, batas_stok_minimum, batch_stok(id, nomor_batch, tanggal_kadaluarsa, jumlah_stok, created_at)",
      )
      .order("nama", { ascending: true });

    if (data) {
      setDaftarObat(data as unknown as ObatStok[]);
    }
  };

  useEffect(() => {
    muatDataStok();
  }, []);

  const hitungSelisihHari = (tanggalKadaluarsa: string) => {
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);
    const tglExp = new Date(tanggalKadaluarsa);
    tglExp.setHours(0, 0, 0, 0);
    return Math.ceil(
      (tglExp.getTime() - hariIni.getTime()) / (1000 * 60 * 60 * 24),
    );
  };

  const evaluasiBatch = (batch: BatchObat) => {
    const sisaHari = hitungSelisihHari(batch.tanggal_kadaluarsa);
    const stok = Number(batch.jumlah_stok || 0);

    let status: StatusBatch = "Aman";
    if (sisaHari <= 0 && stok > 0) {
      status = "Kadaluarsa";
    } else if (stok <= 0) {
      status = "Habis";
    } else if (sisaHari <= 30) {
      status = "Mendekati Kadaluarsa";
    } else if (stok <= BATAS_MINIMUM_TETAP) {
      status = "Hampir Habis";
    }

    return {
      ...batch,
      sisaHari,
      status,
    };
  };

  const ringkasObat = (item: ObatStok) => {
    const batchesTerurut = [...(item.batch_stok || [])]
      .sort(
        (a, b) =>
          new Date(a.tanggal_kadaluarsa).getTime() -
          new Date(b.tanggal_kadaluarsa).getTime(),
      )
      .map(evaluasiBatch);

    let totalStokAktif = 0;
    let totalStokKadaluarsa = 0;
    let adaKadaluarsa = false;
    let adaMendekatiExp = false;

    batchesTerurut.forEach((b) => {
      if (b.sisaHari <= 0 && b.jumlah_stok > 0) {
        adaKadaluarsa = true;
        totalStokKadaluarsa += Number(b.jumlah_stok || 0);
      } else if (b.sisaHari > 0 && b.jumlah_stok > 0) {
        totalStokAktif += Number(b.jumlah_stok || 0);
        if (b.sisaHari <= 30) {
          adaMendekatiExp = true;
        }
      }
    });

    const batchAktifPertama = batchesTerurut.find(
      (b) => b.sisaHari > 0 && b.jumlah_stok > 0,
    );
    const batchKadaluarsaPertama = batchesTerurut.find(
      (b) => b.sisaHari <= 0 && b.jumlah_stok > 0,
    );
    const batchAcuan =
      batchAktifPertama || batchKadaluarsaPertama || batchesTerurut[0] || null;

    let statusUtama: StatusObatUtama = "Aman";
    if (adaKadaluarsa) {
      statusUtama = "Kadaluarsa";
    } else if (totalStokAktif <= 0) {
      statusUtama = "Habis";
    } else if (adaMendekatiExp) {
      statusUtama = "Mendekati Kadaluarsa";
    } else if (totalStokAktif <= BATAS_MINIMUM_TETAP) {
      statusUtama = "Hampir Habis";
    }

    return {
      ...item,
      batches: batchesTerurut,
      totalStokAktif,
      totalStokKadaluarsa,
      adaKadaluarsa,
      batchAcuan,
      statusUtama,
    };
  };

  const daftarObatTeringkas = daftarObat.map(ringkasObat);

  const jumlahAman = daftarObatTeringkas.filter(
    (o) => o.statusUtama === "Aman",
  ).length;
  const jumlahPeringatan = daftarObatTeringkas.filter(
    (o) =>
      o.statusUtama === "Hampir Habis" ||
      o.statusUtama === "Mendekati Kadaluarsa",
  ).length;
  const jumlahHabisAtauExp = daftarObatTeringkas.filter(
    (o) => o.statusUtama === "Habis" || o.statusUtama === "Kadaluarsa",
  ).length;

  const obatTersaring = daftarObatTeringkas.filter((item) => {
    const cocokFilter =
      filterStatus === "Semua" || item.statusUtama === filterStatus;
    const kunci = kataCari.toLowerCase();
    const cocokNama = item.nama.toLowerCase().includes(kunci);
    const cocokBatch = item.batches.some((b) =>
      b.nomor_batch.toLowerCase().includes(kunci),
    );
    return cocokFilter && (cocokNama || cocokBatch);
  });

  const obatModalAktif = selectedObatId
    ? daftarObatTeringkas.find((o) => o.id === selectedObatId) || null
    : null;

  const handleHapusBatch = async (
    batch: ReturnType<typeof evaluasiBatch>,
    namaObat: string,
  ) => {
    setPesan("");
    setError("");
    setSedangHapus(true);

    const { error: delError } = await supabase
      .from("batch_stok")
      .delete()
      .eq("id", batch.id);

    setSedangHapus(false);

    if (delError) {
      setError("Gagal menghapus stok batch: " + delError.message);
      return;
    }

    setPesan(
      `Stok batch ${batch.nomor_batch} pada obat ${namaObat} berhasil dihapus.`,
    );
    await muatDataStok();
  };

  const handleHapusObatKadaluarsa = async (
    item: ReturnType<typeof ringkasObat>,
  ) => {
    setPesan("");
    setError("");
    setSedangHapus(true);

    const batchKadaluarsaIds = item.batches
      .filter((b) => b.sisaHari <= 0 && b.jumlah_stok > 0)
      .map((b) => b.id);

    if (batchKadaluarsaIds.length > 0) {
      const { error: delBatchErr } = await supabase
        .from("batch_stok")
        .delete()
        .in("id", batchKadaluarsaIds);

      if (delBatchErr) {
        setSedangHapus(false);
        setError("Gagal menghapus stok kadaluarsa: " + delBatchErr.message);
        return;
      }
    }

    const masihAdaBatchAktif = item.batches.some(
      (b) => !batchKadaluarsaIds.includes(b.id) && b.jumlah_stok > 0,
    );

    if (!masihAdaBatchAktif) {
      await supabase.from("batch_stok").delete().eq("obat_id", item.id);
      const { error: delObatErr } = await supabase
        .from("obat")
        .delete()
        .eq("id", item.id);

      setSedangHapus(false);
      if (delObatErr) {
        await muatDataStok();
        setPesan(
          `Stok kadaluarsa ${item.nama} berhasil dihapus (data master tetap tersimpan karena memiliki riwayat transaksi).`,
        );
        return;
      }

      if (selectedObatId === item.id) {
        setSelectedObatId(null);
      }
      await muatDataStok();
      setPesan(`Obat kadaluarsa "${item.nama}" berhasil dihapus.`);
      return;
    }

    setSedangHapus(false);
    await muatDataStok();
    setPesan(
      `Batch kadaluarsa pada "${item.nama}" berhasil dihapus. Stok aktif yang masih berlaku tetap tersimpan.`,
    );
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const renderBadgeStatus = (status: StatusObatUtama | StatusBatch) => {
    if (status === "Aman") {
      return <span className="status-tersedia">Aman</span>;
    }
    if (status === "Hampir Habis" || status === "Mendekati Kadaluarsa") {
      return <span className="status-menipis">{status}</span>;
    }
    return <span className="status-habis">{status}</span>;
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
            <Link href="/admin/stok" className="link-sidebar-aktif">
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
            <h1 className="judul-topbar-admin">Stok & Kadaluarsa</h1>
            <p className="sub-topbar-admin">
              Pemantauan stok obat dan masa berlaku (urutan FEFO • Hampir habis
              ≤ {BATAS_MINIMUM_TETAP})
            </p>
          </div>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          <div
            style={{
              backgroundColor: "#059669",
              color: "#ffffff",
              borderRadius: "16px",
              padding: "20px 24px",
              boxShadow: "0 8px 20px rgba(5, 150, 105, 0.16)",
            }}
          >
            <p style={{ margin: 0, fontSize: "13px", fontWeight: 700 }}>
              Stok Aman
            </p>
            <p
              style={{
                margin: "10px 0 0 0",
                fontSize: "30px",
                fontWeight: 800,
              }}
            >
              {jumlahAman}
            </p>
          </div>

          <div
            style={{
              backgroundColor: "#eab308",
              color: "#0f172a",
              borderRadius: "16px",
              padding: "20px 24px",
              boxShadow: "0 8px 20px rgba(234, 179, 8, 0.18)",
            }}
          >
            <p style={{ margin: 0, fontSize: "13px", fontWeight: 700 }}>
              Hampir Habis / Mendekati Exp
            </p>
            <p
              style={{
                margin: "10px 0 0 0",
                fontSize: "30px",
                fontWeight: 800,
              }}
            >
              {jumlahPeringatan}
            </p>
          </div>

          <div
            style={{
              backgroundColor: "#ef4444",
              color: "#ffffff",
              borderRadius: "16px",
              padding: "20px 24px",
              boxShadow: "0 8px 20px rgba(239, 68, 68, 0.18)",
            }}
          >
            <p style={{ margin: 0, fontSize: "13px", fontWeight: 700 }}>
              Habis / Kadaluarsa
            </p>
            <p
              style={{
                margin: "10px 0 0 0",
                fontSize: "30px",
                fontWeight: 800,
              }}
            >
              {jumlahHabisAtauExp}
            </p>
          </div>
        </section>

        <section className="kartu-admin">
          {pesan && <div className="pesan-sukses">{pesan}</div>}
          {error && !obatModalAktif && (
            <div className="pesan-error">{error}</div>
          )}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {[
                "Semua",
                "Aman",
                "Hampir Habis",
                "Mendekati Kadaluarsa",
                "Habis",
                "Kadaluarsa",
              ].map((status) => {
                const aktif = filterStatus === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setFilterStatus(status)}
                    style={{
                      backgroundColor: aktif ? "#059669" : "#ffffff",
                      color: aktif ? "#ffffff" : "#334155",
                      border: aktif ? "1px solid #059669" : "1px solid #cbd5e1",
                      borderRadius: "999px",
                      padding: "8px 16px",
                      fontSize: "13px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {status}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              className="input-admin"
              style={{ maxWidth: "260px", width: "100%" }}
              placeholder="Cari obat / no. batch..."
            />
          </div>

          <div className="bungkus-tabel-admin">
            <table className="tabel-admin">
              <thead>
                <tr>
                  <th>Nama Obat</th>
                  <th>Kategori</th>
                  <th>Total Stok</th>
                  <th>Exp. Terdekat</th>
                  <th>Sisa Hari</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {obatTersaring.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{ textAlign: "center", color: "#64748b" }}
                    >
                      Tidak ada data stok obat yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  obatTersaring.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {item.nama}
                        </div>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>
                          {item.batches.length} riwayat penambahan stok
                        </div>
                      </td>
                      <td>
                        <span className="badge-kategori-hijau">
                          {item.kategori}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {item.totalStokAktif} {item.satuan}
                        </div>
                        {item.totalStokKadaluarsa > 0 && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "#dc2626",
                              fontWeight: 600,
                            }}
                          >
                            + {item.totalStokKadaluarsa} {item.satuan}{" "}
                            kadaluarsa
                          </div>
                        )}
                      </td>
                      <td>
                        {item.batchAcuan
                          ? new Date(
                              item.batchAcuan.tanggal_kadaluarsa,
                            ).toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            })
                          : "-"}
                      </td>
                      <td>
                        {item.batchAcuan ? (
                          item.batchAcuan.sisaHari <= 0 ? (
                            <span style={{ color: "#dc2626", fontWeight: 700 }}>
                              Lewat {Math.abs(item.batchAcuan.sisaHari)} hari
                            </span>
                          ) : (
                            `${item.batchAcuan.sisaHari} hari`
                          )
                        ) : (
                          "-"
                        )}
                      </td>
                      <td>{renderBadgeStatus(item.statusUtama)}</td>
                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setSelectedObatId(item.id);
                            }}
                            style={{
                              backgroundColor: "#ecfdf5",
                              color: "#059669",
                              border: "1px solid #a7f3d0",
                              borderRadius: "8px",
                              padding: "6px 12px",
                              fontSize: "12px",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Detail Batch ({item.batches.length})
                          </button>

                          {item.adaKadaluarsa && (
                            <button
                              type="button"
                              disabled={sedangHapus}
                              onClick={() => handleHapusObatKadaluarsa(item)}
                              className="tombol-hapus-admin"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {obatModalAktif && (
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
              maxWidth: "740px",
              maxHeight: "88vh",
              overflowY: "auto",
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
                  Rincian Stok & Batch — {obatModalAktif.nama}
                </h2>
                <p
                  style={{
                    margin: "4px 0 0 0",
                    fontSize: "13px",
                    color: "#059669",
                    fontWeight: 600,
                  }}
                >
                  Kategori: {obatModalAktif.kategori} • Total Stok Aktif:{" "}
                  {obatModalAktif.totalStokAktif} {obatModalAktif.satuan}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedObatId(null)}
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

            {pesan && <div className="pesan-sukses">{pesan}</div>}
            {error && <div className="pesan-error">{error}</div>}

            <div className="bungkus-tabel-admin">
              <table className="tabel-admin">
                <thead>
                  <tr>
                    <th>No. Batch</th>
                    <th>Tgl. Ditambahkan</th>
                    <th>Jumlah Stok</th>
                    <th>Tanggal Kadaluarsa</th>
                    <th>Sisa Hari</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {obatModalAktif.batches.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        style={{ textAlign: "center", color: "#64748b" }}
                      >
                        Belum ada catatan batch untuk obat ini.
                      </td>
                    </tr>
                  ) : (
                    obatModalAktif.batches.map((b) => (
                      <tr key={b.id}>
                        <td style={{ fontWeight: 700 }}>{b.nomor_batch}</td>
                        <td>
                          {b.created_at
                            ? new Date(b.created_at).toLocaleDateString(
                                "id-ID",
                                {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                },
                              )
                            : "-"}
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          {b.jumlah_stok} {obatModalAktif.satuan}
                        </td>
                        <td>
                          {new Date(b.tanggal_kadaluarsa).toLocaleDateString(
                            "id-ID",
                            {
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            },
                          )}
                        </td>
                        <td>
                          {b.sisaHari <= 0 ? (
                            <span style={{ color: "#dc2626", fontWeight: 700 }}>
                              Lewat {Math.abs(b.sisaHari)} hari
                            </span>
                          ) : (
                            `${b.sisaHari} hari`
                          )}
                        </td>
                        <td>{renderBadgeStatus(b.status)}</td>
                        <td>
                          <button
                            type="button"
                            disabled={sedangHapus}
                            onClick={() =>
                              handleHapusBatch(b, obatModalAktif.nama)
                            }
                            className="tombol-hapus-admin"
                            style={{ whiteSpace: "nowrap" }}
                          >
                            Hapus Stok
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginTop: "20px",
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedObatId(null)}
                className="tombol-batal-admin"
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
