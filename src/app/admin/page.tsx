import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";

export default async function AdminDashboardPage() {
  await connection();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profil } = await supabase
    .from("pengguna")
    .select("nama, email, peran")
    .eq("id", user.id)
    .maybeSingle();

  const adalahAdmin =
    profil?.peran?.toLowerCase() === "admin" ||
    user.email?.toLowerCase() === "miandsafarma@gmail.com";

  if (!adalahAdmin) {
    redirect("/dashboard");
  }

  const { data: daftarObat } = await supabase
    .from("obat")
    .select(
      "id, nama, batas_stok_minimum, batch_stok(jumlah_stok, tanggal_kadaluarsa)",
    );

  const { data: transaksiTerbaru } = await supabase
    .from("transaksi")
    .select("id, tanggal, total_harga, status, pengguna(nama)")
    .order("tanggal", { ascending: false })
    .limit(6);

  const hariIni = new Date();
  hariIni.setHours(0, 0, 0, 0);

  const awalHariIso = hariIni.toISOString();
  const { data: transaksiHariIni } = await supabase
    .from("transaksi")
    .select("total_harga")
    .eq("status", "Selesai")
    .gte("tanggal", awalHariIso);

  const pendapatanHariIni =
    transaksiHariIni?.reduce(
      (sum, item) => sum + Number(item.total_harga || 0),
      0,
    ) || 0;

  let jumlahStokMenipis = 0;
  let jumlahKadaluarsa = 0;
  const daftarPeringatan: {
    nama: string;
    keterangan: string;
    tipe: "habis" | "menipis" | "exp" | "hampir_exp";
  }[] = [];

  (daftarObat || []).forEach((obat) => {
    const batches = Array.isArray(obat.batch_stok) ? obat.batch_stok : [];
    let stokAktif = 0;
    let adaHampirExp = false;

    batches.forEach(
      (b: { jumlah_stok: number; tanggal_kadaluarsa: string }) => {
        const tglExp = new Date(b.tanggal_kadaluarsa);
        tglExp.setHours(0, 0, 0, 0);
        const selisihHari = Math.ceil(
          (tglExp.getTime() - hariIni.getTime()) / (1000 * 60 * 60 * 24),
        );

        if (selisihHari <= 0 && b.jumlah_stok > 0) {
          jumlahKadaluarsa += 1;
          daftarPeringatan.push({
            nama: obat.nama,
            keterangan: "Sudah kadaluarsa",
            tipe: "exp",
          });
        } else if (selisihHari > 0) {
          stokAktif += Number(b.jumlah_stok || 0);
          if (selisihHari <= 30 && b.jumlah_stok > 0) {
            adaHampirExp = true;
          }
        }
      },
    );

    if (adaHampirExp) {
      jumlahKadaluarsa += 1;
      daftarPeringatan.push({
        nama: obat.nama,
        keterangan: "Mendekati kadaluarsa (< 30 hari)",
        tipe: "hampir_exp",
      });
    }

    const batasMin = Number(obat.batas_stok_minimum ?? 5);
    if (stokAktif === 0) {
      jumlahStokMenipis += 1;
      daftarPeringatan.push({
        nama: obat.nama,
        keterangan: "Stok kosong (0)",
        tipe: "habis",
      });
    } else if (stokAktif <= batasMin) {
      jumlahStokMenipis += 1;
      daftarPeringatan.push({
        nama: obat.nama,
        keterangan: `Sisa stok ${stokAktif}`,
        tipe: "menipis",
      });
    }
  });

  async function handleLogout() {
    "use server";
    const supabaseServer = await createClient();
    await supabaseServer.auth.signOut();
    redirect("/login");
  }

  const namaAdmin = profil?.nama || "Admin Miandsa Farma";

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
            <Link href="/admin" className="link-sidebar-aktif">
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
            <Link href="/admin/laporan" className="link-sidebar-admin">
              Laporan Keuangan
            </Link>
            <Link href="/admin/chat" className="link-sidebar-admin">
              Chat Pelanggan
            </Link>
          </nav>
        </div>

        <form action={handleLogout}>
          <button type="submit" className="tombol-keluar-admin">
            Keluar
          </button>
        </form>
      </aside>

      <main className="konten-admin">
        <header className="topbar-admin">
          <div>
            <h1 className="judul-topbar-admin">Selamat datang, {namaAdmin}</h1>
            <p className="sub-topbar-admin">
              Ringkasan operasional, stok obat, dan transaksi Apotek Miandsa
              Farma
            </p>
          </div>

          <div className="profil-admin-badge">
            <div className="avatar-inisial">
              {namaAdmin.charAt(0).toUpperCase()}
            </div>
            <span className="nama-pengguna">{namaAdmin}</span>
          </div>
        </header>

        <section className="grid-kpi-4">
          <div className="kartu-kpi kpi-hijau">
            <p className="label-kpi">Total Jenis Obat</p>
            <p className="angka-kpi">{daftarObat?.length || 0}</p>
          </div>

          <div className="kartu-kpi kpi-kuning">
            <p className="label-kpi">Stok Menipis / Habis</p>
            <p className="angka-kpi">{jumlahStokMenipis}</p>
          </div>

          <div className="kartu-kpi kpi-merah">
            <p className="label-kpi">Mendekati / Kadaluarsa</p>
            <p className="angka-kpi">{jumlahKadaluarsa}</p>
          </div>

          <div className="kartu-kpi kpi-toska">
            <p className="label-kpi">Pendapatan Hari Ini</p>
            <p className="angka-kpi" style={{ fontSize: "22px" }}>
              Rp {pendapatanHariIni.toLocaleString("id-ID")}
            </p>
          </div>
        </section>

        <section className="grid-dasbor-admin">
          <div className="kartu-admin">
            <div className="header-kartu-admin">
              <h2 className="judul-kartu-admin">Transaksi Terbaru</h2>
              <Link href="/admin/transaksi" className="link-kecil">
                Buka Kasir
              </Link>
            </div>

            <div className="bungkus-tabel-admin">
              <table className="tabel-admin">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Pelanggan</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {!transaksiTerbaru || transaksiTerbaru.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        style={{ textAlign: "center", color: "#64748b" }}
                      >
                        Belum ada transaksi tercatat.
                      </td>
                    </tr>
                  ) : (
                    transaksiTerbaru.map((trx) => {
                      const relasiPengguna = Array.isArray(trx.pengguna)
                        ? trx.pengguna[0]
                        : trx.pengguna;
                      const statusLower = (trx.status || "").toLowerCase();
                      const kelasStatus = statusLower.includes("selesai")
                        ? "status-tersedia"
                        : statusLower.includes("batal")
                          ? "status-habis"
                          : "status-menipis";

                      return (
                        <tr key={trx.id}>
                          <td>
                            {new Date(trx.tanggal).toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>
                          <td style={{ fontWeight: 600 }}>
                            {relasiPengguna?.nama || "Pembeli Langsung"}
                          </td>
                          <td>
                            Rp{" "}
                            {Number(trx.total_harga || 0).toLocaleString(
                              "id-ID",
                            )}
                          </td>
                          <td>
                            <span className={kelasStatus}>
                              {trx.status || "Menunggu"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="kartu-admin">
            <div className="header-kartu-admin">
              <h2 className="judul-kartu-admin">Peringatan Stok</h2>
              <Link href="/admin/stok" className="link-kecil">
                Lihat Stok
              </Link>
            </div>

            <div className="daftar-peringatan">
              {daftarPeringatan.length === 0 ? (
                <p style={{ fontSize: "14px", color: "#64748b", margin: 0 }}>
                  Seluruh stok obat dalam kondisi aman.
                </p>
              ) : (
                daftarPeringatan.slice(0, 6).map((item, idx) => {
                  const isKuning =
                    item.tipe === "menipis" || item.tipe === "hampir_exp";
                  const labelBadge =
                    item.tipe === "habis"
                      ? "Habis"
                      : item.tipe === "exp"
                        ? "Kadaluarsa"
                        : item.tipe === "hampir_exp"
                          ? "Mendekati Exp"
                          : "Hampir Habis";

                  return (
                    <div key={idx} className="item-peringatan">
                      <div>
                        <strong style={{ color: "#0f172a" }}>
                          {item.nama}
                        </strong>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>
                          {item.keterangan}
                        </div>
                      </div>
                      <span
                        className={isKuning ? "status-menipis" : "status-habis"}
                      >
                        {labelBadge}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
