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

type ItemKeranjang = {
  id: string;
  obat_id: string;
  jumlah: number;
  obat: {
    id: string;
    nama: string;
    kategori: string;
    satuan: string;
    harga_jual: number;
    gambar_url: string | null;
    batch_stok: BatchStok[];
  } | null;
};

export default function KeranjangBelanjaPage() {
  const router = useRouter();
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [namaPengguna, setNamaPengguna] = useState("Pelanggan");
  const [daftarKeranjang, setDaftarKeranjang] = useState<ItemKeranjang[]>([]);
  const [catatan, setCatatan] = useState("");
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [sedangProses, setSedangProses] = useState(false);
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

  const muatKeranjang = async (uid: string) => {
    const { data, error: errKeranjang } = await supabase
      .from("keranjang")
      .select(
        "id, obat_id, jumlah, obat(id, nama, kategori, satuan, harga_jual, gambar_url, batch_stok(id, jumlah_stok, tanggal_kadaluarsa))",
      )
      .eq("pengguna_id", uid)
      .order("created_at", { ascending: true });

    if (errKeranjang) {
      setError("Gagal memuat keranjang: " + errKeranjang.message);
      return;
    }

    if (data) {
      const items = data as unknown as ItemKeranjang[];
      const layakJual = items.filter(
        (item) => item.obat && hitungStokLayakJual(item.obat.batch_stok) > 0,
      );
      setDaftarKeranjang(layakJual);
    }
  };

  useEffect(() => {
    const inisialisasi = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);

      const { data: profil } = await supabase
        .from("pengguna")
        .select("nama")
        .eq("id", user.id)
        .maybeSingle();

      if (profil?.nama) {
        setNamaPengguna(profil.nama);
      }

      await muatKeranjang(user.id);
      setSedangMemuat(false);
    };

    inisialisasi();
  }, []);

  const handleUbahJumlah = async (item: ItemKeranjang, perubahan: number) => {
    if (!userId || !item.obat) return;
    setError("");
    setPesan("");

    const jumlahBaru = item.jumlah + perubahan;

    if (jumlahBaru <= 0) {
      await handleHapusItem(item.id);
      return;
    }

    const stokMaks = hitungStokLayakJual(item.obat.batch_stok);
    if (jumlahBaru > stokMaks) {
      setError(
        `Stok ${item.obat.nama} yang tersedia hanya ${stokMaks} ${item.obat.satuan}.`,
      );
      return;
    }

    setDaftarKeranjang((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, jumlah: jumlahBaru } : row,
      ),
    );

    const { error: errUpdate } = await supabase
      .from("keranjang")
      .update({ jumlah: jumlahBaru })
      .eq("id", item.id);

    if (errUpdate) {
      setError("Gagal memperbarui jumlah item.");
      await muatKeranjang(userId);
    }
  };

  const handleHapusItem = async (keranjangId: string) => {
    if (!userId) return;
    setError("");
    setPesan("");

    setDaftarKeranjang((prev) => prev.filter((row) => row.id !== keranjangId));

    const { error: errHapus } = await supabase
      .from("keranjang")
      .delete()
      .eq("id", keranjangId);

    if (errHapus) {
      setError("Gagal menghapus item dari keranjang.");
      await muatKeranjang(userId);
    }
  };

  const totalItem = daftarKeranjang.reduce(
    (sum, item) => sum + Number(item.jumlah || 0),
    0,
  );

  const subtotal = daftarKeranjang.reduce(
    (sum, item) =>
      sum + Number(item.obat?.harga_jual || 0) * Number(item.jumlah || 0),
    0,
  );

  const adaObatKeras = daftarKeranjang.some((item) =>
    (item.obat?.kategori || "").toLowerCase().includes("keras"),
  );

  const handlePesanSekarang = async () => {
    if (!userId || daftarKeranjang.length === 0) return;

    setError("");
    setPesan("");
    setSedangProses(true);

    const dataDasarTransaksi = {
      pengguna_id: userId,
      tanggal: new Date().toISOString(),
      total_harga: subtotal,
      status: "Menunggu Pengambilan",
    };

    const payloadLengkap: Record<string, unknown> = {
      ...dataDasarTransaksi,
      metode_pembayaran: "Bayar di Apotek",
    };

    if (catatan.trim()) {
      payloadLengkap.catatan = catatan.trim();
    }

    let { data: transaksiBaru, error: errTransaksi } = await supabase
      .from("transaksi")
      .insert([payloadLengkap])
      .select("id")
      .single();

    if (
      errTransaksi &&
      (errTransaksi.message.includes("metode_pembayaran") ||
        errTransaksi.message.includes("catatan"))
    ) {
      const retry = await supabase
        .from("transaksi")
        .insert([dataDasarTransaksi])
        .select("id")
        .single();
      transaksiBaru = retry.data;
      errTransaksi = retry.error;
    }

    if (errTransaksi || !transaksiBaru) {
      setSedangProses(false);
      setError("Gagal membuat pesanan: " + (errTransaksi?.message || ""));
      return;
    }

    const rincianInsert = daftarKeranjang
      .filter((item) => item.obat)
      .map((item) => ({
        transaksi_id: transaksiBaru.id,
        obat_id: item.obat_id,
        jumlah: item.jumlah,
        harga_satuan: item.obat?.harga_jual || 0,
      }));

    const { error: errDetail } = await supabase
      .from("detail_transaksi")
      .insert(rincianInsert);

    if (errDetail) {
      setSedangProses(false);
      setError("Gagal menyimpan rincian pesanan: " + errDetail.message);
      return;
    }

    for (const item of daftarKeranjang) {
      if (!item.obat) continue;
      let sisaPotong = item.jumlah;

      const batchUrutFefo = [...(item.obat.batch_stok || [])]
        .filter(
          (b) =>
            Number(b.jumlah_stok || 0) > 0 &&
            hitungSisaHari(b.tanggal_kadaluarsa) > 30,
        )
        .sort(
          (a, b) =>
            new Date(a.tanggal_kadaluarsa).getTime() -
            new Date(b.tanggal_kadaluarsa).getTime(),
        );

      for (const batch of batchUrutFefo) {
        if (sisaPotong <= 0) break;
        const potong = Math.min(batch.jumlah_stok, sisaPotong);
        await supabase
          .from("batch_stok")
          .update({ jumlah_stok: batch.jumlah_stok - potong })
          .eq("id", batch.id);
        sisaPotong -= potong;
      }
    }

    await supabase.from("keranjang").delete().eq("pengguna_id", userId);

    setSedangProses(false);
    setDaftarKeranjang([]);
    setCatatan("");
    setPesan(
      "Pesanan berhasil dibuat! Silakan lakukan pembayaran dan pengambilan langsung di Apotek Miandsa Farma.",
    );

    setTimeout(() => {
      router.push("/dashboard");
    }, 1500);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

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
            <Link href="/dashboard/katalog" className="link-nav-publik">
              Katalog Obat
            </Link>
            <Link href="/dashboard/chat" className="link-nav-publik">
              Tanya Apoteker
            </Link>
          </nav>

          <div className="menu-kanan-atas">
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
          maxWidth: "1080px",
          margin: "0 auto",
          padding: "32px 20px 0 20px",
        }}
      >
        <h1
          style={{
            margin: "0 0 22px 0",
            fontSize: "26px",
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          Keranjang Belanja ({totalItem} item)
        </h1>

        {pesan && <div className="pesan-sukses">{pesan}</div>}
        {error && <div className="pesan-error">{error}</div>}

        {sedangMemuat ? (
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              padding: "32px",
              textAlign: "center",
              color: "#64748b",
              fontSize: "14px",
            }}
          >
            Memuat keranjang belanja...
          </div>
        ) : daftarKeranjang.length === 0 ? (
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "20px",
              padding: "40px 24px",
              textAlign: "center",
              boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
            }}
          >
            <p
              style={{
                margin: "0 0 16px 0",
                fontSize: "15px",
                color: "#64748b",
              }}
            >
              Keranjang belanja Anda masih kosong.
            </p>
            <Link
              href="/dashboard/katalog"
              style={{
                display: "inline-block",
                backgroundColor: "#059669",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "14px",
                padding: "11px 22px",
                borderRadius: "12px",
                textDecoration: "none",
              }}
            >
              Lihat Katalog Obat
            </Link>
          </div>
        ) : (
          <div className="tata-letak-keranjang">
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              {adaObatKeras && (
                <div className="peringatan-resep">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    style={{ flexShrink: 0 }}
                  >
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <span>
                    Keranjang Anda berisi <strong>Obat Keras</strong>. Wajib
                    membawa dan menunjukkan resep dokter asli saat pengambilan
                    obat di Apotek Miandsa Farma.
                  </span>
                </div>
              )}

              {daftarKeranjang.map((item) => {
                if (!item.obat) return null;
                const subtotalItem =
                  Number(item.obat.harga_jual) * Number(item.jumlah);
                const itemKeras = (item.obat.kategori || "")
                  .toLowerCase()
                  .includes("keras");

                return (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: "#ffffff",
                      borderRadius: "18px",
                      padding: "18px 20px",
                      boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "16px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "14px",
                      }}
                    >
                      <div
                        style={{
                          width: "52px",
                          height: "52px",
                          borderRadius: "14px",
                          backgroundColor: "#ecfdf5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                          flexShrink: 0,
                        }}
                      >
                        {item.obat.gambar_url ? (
                          <img
                            src={item.obat.gambar_url}
                            alt={item.obat.nama}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <svg
                            width="24"
                            height="24"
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

                      <div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "15px",
                            fontWeight: 700,
                            color: "#0f172a",
                          }}
                        >
                          {item.obat.nama}
                        </p>
                        <p
                          style={{
                            margin: "3px 0 0 0",
                            fontSize: "12px",
                            color: "#64748b",
                          }}
                        >
                          Rp{" "}
                          {Number(item.obat.harga_jual).toLocaleString("id-ID")}{" "}
                          / {item.obat.satuan}
                        </p>
                        <span
                          style={{
                            display: "inline-block",
                            marginTop: "6px",
                            backgroundColor: itemKeras ? "#fee2e2" : "#d1fae5",
                            color: itemKeras ? "#b91c1c" : "#047857",
                            fontSize: "11px",
                            fontWeight: 700,
                            padding: "3px 10px",
                            borderRadius: "999px",
                          }}
                        >
                          {item.obat.kategori}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "16px",
                        marginLeft: "auto",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "15px",
                          fontWeight: 800,
                          color: "#0f172a",
                        }}
                      >
                        Rp {subtotalItem.toLocaleString("id-ID")}
                      </span>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          border: "1px solid #cbd5e1",
                          borderRadius: "10px",
                          overflow: "hidden",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleUbahJumlah(item, -1)}
                          style={{
                            width: "30px",
                            height: "32px",
                            border: "none",
                            backgroundColor: "#ffffff",
                            fontWeight: 700,
                            cursor: "pointer",
                            color: "#0f172a",
                          }}
                        >
                          -
                        </button>
                        <span
                          style={{
                            padding: "0 10px",
                            fontSize: "13px",
                            fontWeight: 700,
                            color: "#0f172a",
                          }}
                        >
                          {item.jumlah}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUbahJumlah(item, 1)}
                          style={{
                            width: "30px",
                            height: "32px",
                            border: "none",
                            backgroundColor: "#ffffff",
                            fontWeight: 700,
                            cursor: "pointer",
                            color: "#0f172a",
                          }}
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleHapusItem(item.id)}
                        title="Hapus item"
                        style={{
                          border: "none",
                          background: "transparent",
                          color: "#94a3b8",
                          cursor: "pointer",
                          padding: "4px",
                          display: "flex",
                          alignItems: "center",
                        }}
                      >
                        <svg
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}

              <Link
                href="/dashboard/katalog"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  backgroundColor: "#ffffff",
                  color: "#047857",
                  border: "1.5px dashed #10b981",
                  borderRadius: "16px",
                  padding: "14px 18px",
                  fontSize: "14px",
                  fontWeight: 700,
                  textDecoration: "none",
                  marginTop: "2px",
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>Tambah Obat Lain</span>
              </Link>
            </div>

            <aside
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "22px",
                padding: "24px",
                boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
              }}
            >
              <h2
                style={{
                  margin: "0 0 18px 0",
                  fontSize: "18px",
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                Ringkasan Pesanan
              </h2>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "14px",
                  color: "#475569",
                  marginBottom: "12px",
                }}
              >
                <span>Subtotal ({totalItem} item)</span>
                <strong style={{ color: "#0f172a" }}>
                  Rp {subtotal.toLocaleString("id-ID")}
                </strong>
              </div>

              <div
                style={{
                  backgroundColor: "#f8fafc",
                  borderRadius: "12px",
                  padding: "10px 12px",
                  marginBottom: "14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#64748b",
                  }}
                >
                  Rincian Obat:
                </p>
                {daftarKeranjang.map((item) => {
                  if (!item.obat) return null;
                  const totalPerObat =
                    Number(item.obat.harga_jual) * Number(item.jumlah);

                  return (
                    <div
                      key={item.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: "10px",
                        fontSize: "13px",
                      }}
                    >
                      <span style={{ color: "#334155", lineHeight: 1.35 }}>
                        {item.obat.nama}{" "}
                        <span style={{ color: "#64748b" }}>
                          ({item.jumlah} × Rp{" "}
                          {Number(item.obat.harga_jual).toLocaleString("id-ID")}
                          )
                        </span>
                      </span>
                      <span
                        style={{
                          fontWeight: 600,
                          color: "#0f172a",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Rp {totalPerObat.toLocaleString("id-ID")}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: "14px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  margin: "0 0 18px 0",
                }}
              >
                <span
                  style={{
                    fontSize: "16px",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  Total
                </span>
                <span
                  style={{
                    fontSize: "22px",
                    fontWeight: 800,
                    color: "#059669",
                  }}
                >
                  Rp {subtotal.toLocaleString("id-ID")}
                </span>
              </div>

              <div
                style={{
                  backgroundColor: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: "14px",
                  padding: "12px 14px",
                  marginBottom: "14px",
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    fontWeight: 700,
                    color: "#047857",
                  }}
                >
                  Ambil & Bayar Langsung di Apotek
                </p>
                <p
                  style={{
                    margin: "3px 0 0 0",
                    fontSize: "12px",
                    color: "#065f46",
                    lineHeight: 1.4,
                  }}
                >
                  Pembayaran dan pengambilan obat dilakukan langsung di Apotek
                  Miandsa Farma.
                </p>
              </div>

              <textarea
                rows={3}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan untuk apoteker (opsional)..."
                style={{
                  width: "100%",
                  border: "1px solid #cbd5e1",
                  borderRadius: "12px",
                  padding: "12px",
                  fontSize: "13px",
                  resize: "vertical",
                  outline: "none",
                  marginBottom: "16px",
                  boxSizing: "border-box",
                  fontFamily: "inherit",
                }}
              />

              <button
                type="button"
                disabled={sedangProses}
                onClick={handlePesanSekarang}
                style={{
                  width: "100%",
                  backgroundColor: "#059669",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "999px",
                  padding: "13px 20px",
                  fontSize: "15px",
                  fontWeight: 700,
                  cursor: sedangProses ? "not-allowed" : "pointer",
                  boxShadow: "0 8px 18px rgba(5, 150, 105, 0.25)",
                }}
              >
                {sedangProses ? "Memproses Pesanan..." : "Pesan Sekarang"}
              </button>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
