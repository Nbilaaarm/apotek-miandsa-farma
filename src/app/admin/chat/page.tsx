"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type PesanItem = {
  id: string;
  pengguna_id: string | null;
  pengirim_id: string | null;
  pengirim_peran: string | null;
  isi_pesan: string;
  created_at: string;
};

type ProfilPengguna = {
  id: string;
  nama: string;
  email: string;
  peran?: string;
};

type PercakapanPelanggan = {
  pelangganId: string;
  nama: string;
  email: string;
  pesanTerakhir: string;
  waktuTerakhir: string;
  peranTerakhir: string;
  daftarPesan: PesanItem[];
};

export default function AdminChatPage() {
  const router = useRouter();
  const supabase = createClient();
  const bawahChatRef = useRef<HTMLDivElement | null>(null);

  const [adminId, setAdminId] = useState<string | null>(null);
  const [daftarPercakapan, setDaftarPercakapan] = useState<
    PercakapanPelanggan[]
  >([]);
  const [pelangganAktifId, setPelangganAktifId] = useState<string | null>(null);
  const [kataCari, setKataCari] = useState("");
  const [teksBalasan, setTeksBalasan] = useState("");
  const [sedangKirim, setSedangKirim] = useState(false);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [error, setError] = useState("");

  const muatSemuaPercakapan = async () => {
    const [{ data: semuaPesan, error: errPesan }, { data: semuaPengguna }] =
      await Promise.all([
        supabase
          .from("pesan_chat")
          .select(
            "id, pengguna_id, pengirim_id, pengirim_peran, isi_pesan, created_at",
          )
          .order("created_at", { ascending: true }),
        supabase.from("pengguna").select("id, nama, email, peran"),
      ]);

    if (errPesan) {
      setError("Gagal memuat pesan: " + errPesan.message);
      setSedangMemuat(false);
      return;
    }

    const petaPengguna = new Map<string, ProfilPengguna>();
    (semuaPengguna || []).forEach((u) => {
      petaPengguna.set(u.id, u as ProfilPengguna);
    });

    const grupMap = new Map<string, PercakapanPelanggan>();

    (semuaPesan || []).forEach((msg) => {
      const m = msg as PesanItem;
      const cid = m.pengguna_id || m.pengirim_id;
      if (!cid) return;

      const profil = petaPengguna.get(cid);
      if (profil?.peran?.toLowerCase() === "admin" && !m.pengguna_id) {
        return;
      }

      const ada = grupMap.get(cid);
      if (!ada) {
        grupMap.set(cid, {
          pelangganId: cid,
          nama: profil?.nama || "Pelanggan",
          email: profil?.email || "",
          pesanTerakhir: m.isi_pesan,
          waktuTerakhir: m.created_at,
          peranTerakhir: m.pengirim_peran || "pelanggan",
          daftarPesan: [m],
        });
      } else {
        ada.daftarPesan.push(m);
        ada.pesanTerakhir = m.isi_pesan;
        ada.waktuTerakhir = m.created_at;
        ada.peranTerakhir = m.pengirim_peran || "pelanggan";
      }
    });

    const hasilTerurut = Array.from(grupMap.values()).sort(
      (a, b) =>
        new Date(b.waktuTerakhir).getTime() -
        new Date(a.waktuTerakhir).getTime(),
    );

    setDaftarPercakapan(hasilTerurut);
    setSedangMemuat(false);

    if (hasilTerurut.length > 0) {
      setPelangganAktifId((prev) => prev || hasilTerurut[0].pelangganId);
    }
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

      const { data: profil } = await supabase
        .from("pengguna")
        .select("peran")
        .eq("id", user.id)
        .maybeSingle();

      const adalahAdmin =
        profil?.peran?.toLowerCase() === "admin" ||
        user.email?.toLowerCase() === "miandsafarma@gmail.com";

      if (!adalahAdmin) {
        router.push("/dashboard");
        return;
      }

      setAdminId(user.id);
      await muatSemuaPercakapan();

      intervalId = setInterval(() => {
        muatSemuaPercakapan();
      }, 4000);
    };

    inisialisasi();

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  const percakapanAktif =
    daftarPercakapan.find((p) => p.pelangganId === pelangganAktifId) || null;

  useEffect(() => {
    bawahChatRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [percakapanAktif?.daftarPesan.length]);

  const handleKirimBalasan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pelangganAktifId || !teksBalasan.trim()) return;

    setError("");
    setSedangKirim(true);

    let { error: insertError } = await supabase.from("pesan_chat").insert([
      {
        pengguna_id: pelangganAktifId,
        pengirim_id: adminId || pelangganAktifId,
        penerima_id: pelangganAktifId,
        pengirim_peran: "admin",
        isi_pesan: teksBalasan.trim(),
      },
    ]);

    if (insertError && insertError.message.includes("penerima_id")) {
      const retry = await supabase.from("pesan_chat").insert([
        {
          pengguna_id: pelangganAktifId,
          pengirim_id: adminId || pelangganAktifId,
          pengirim_peran: "admin",
          isi_pesan: teksBalasan.trim(),
        },
      ]);
      insertError = retry.error;
    }

    setSedangKirim(false);

    if (insertError) {
      setError("Gagal mengirim balasan: " + insertError.message);
      return;
    }

    setTeksBalasan("");
    await muatSemuaPercakapan();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const percakapanTersaring = daftarPercakapan.filter((item) =>
    item.nama.toLowerCase().includes(kataCari.toLowerCase()),
  );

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
            <Link href="/admin/laporan" className="link-sidebar-admin">
              Laporan Keuangan
            </Link>
            <Link href="/admin/chat" className="link-sidebar-aktif">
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
            <h1 className="judul-topbar-admin">Konsultasi & Chat Pelanggan</h1>
            <p className="sub-topbar-admin">
              Balas pertanyaan pelanggan seputar stok, dosis, dan layanan apotek
            </p>
          </div>
        </header>

        {error && <div className="pesan-error">{error}</div>}

        <section
          className="wadah-chat-admin"
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "20px",
            boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
            display: "grid",
            gridTemplateColumns: "290px 1fr",
            minHeight: "540px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              borderRight: "1px solid #e2e8f0",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              backgroundColor: "#f8fafc",
            }}
          >
            <input
              type="text"
              value={kataCari}
              onChange={(e) => setKataCari(e.target.value)}
              className="input-admin"
              placeholder="Cari nama pelanggan..."
            />

            {sedangMemuat ? (
              <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                Memuat percakapan...
              </p>
            ) : percakapanTersaring.length === 0 ? (
              <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>
                Belum ada pesan masuk dari pelanggan.
              </p>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  overflowY: "auto",
                }}
              >
                {percakapanTersaring.map((item) => {
                  const aktif = item.pelangganId === pelangganAktifId;
                  const perluDibalas = item.peranTerakhir === "pelanggan";

                  return (
                    <button
                      key={item.pelangganId}
                      type="button"
                      onClick={() => setPelangganAktifId(item.pelangganId)}
                      style={{
                        textAlign: "left",
                        padding: "12px 14px",
                        borderRadius: "14px",
                        border: aktif
                          ? "1.5px solid #059669"
                          : "1px solid #e2e8f0",
                        backgroundColor: aktif ? "#ecfdf5" : "#ffffff",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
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
                          fontSize: "14px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {item.nama.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "14px",
                              fontWeight: 700,
                              color: "#0f172a",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {item.nama}
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              color: "#64748b",
                              flexShrink: 0,
                            }}
                          >
                            {new Date(item.waktuTerakhir).toLocaleTimeString(
                              "id-ID",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </span>
                        </div>
                        <p
                          style={{
                            margin: "3px 0 0 0",
                            fontSize: "12px",
                            color: "#64748b",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {item.pesanTerakhir}
                        </p>
                        {perluDibalas && (
                          <span
                            style={{
                              display: "inline-block",
                              marginTop: "5px",
                              backgroundColor: "#fef9c3",
                              color: "#a16207",
                              border: "1px solid #fde047",
                              fontSize: "10px",
                              fontWeight: 700,
                              padding: "1px 8px",
                              borderRadius: "999px",
                            }}
                          >
                            Perlu dibalas
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              height: "540px",
            }}
          >
            {!percakapanAktif ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#64748b",
                  fontSize: "14px",
                }}
              >
                Pilih percakapan pelanggan di sebelah kiri untuk mulai membalas.
              </div>
            ) : (
              <>
                <div
                  style={{
                    padding: "16px 22px",
                    borderBottom: "1px solid #e2e8f0",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      width: "38px",
                      height: "38px",
                      borderRadius: "50%",
                      backgroundColor: "#059669",
                      color: "#ffffff",
                      fontWeight: 800,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {percakapanAktif.nama.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "15px",
                        fontWeight: 800,
                        color: "#0f172a",
                      }}
                    >
                      {percakapanAktif.nama}
                    </p>
                    {percakapanAktif.email && (
                      <p
                        style={{
                          margin: "2px 0 0 0",
                          fontSize: "12px",
                          color: "#64748b",
                        }}
                      >
                        {percakapanAktif.email}
                      </p>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    flex: 1,
                    padding: "20px",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    backgroundColor: "#f8fafc",
                  }}
                >
                  {percakapanAktif.daftarPesan.map((msg) => {
                    const dariAdmin = msg.pengirim_peran === "admin";
                    const jam = new Date(msg.created_at).toLocaleTimeString(
                      "id-ID",
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    );

                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: "flex",
                          justifyContent: dariAdmin ? "flex-end" : "flex-start",
                        }}
                      >
                        <div
                          style={{
                            maxWidth: "72%",
                            padding: "11px 15px",
                            borderRadius: "16px",
                            backgroundColor: dariAdmin ? "#059669" : "#ffffff",
                            color: dariAdmin ? "#ffffff" : "#0f172a",
                            border: dariAdmin ? "none" : "1px solid #e2e8f0",
                            fontSize: "14px",
                            lineHeight: 1.45,
                            boxShadow: "0 2px 6px rgba(15, 23, 42, 0.04)",
                          }}
                        >
                          <div>{msg.isi_pesan}</div>
                          <div
                            style={{
                              fontSize: "11px",
                              marginTop: "4px",
                              textAlign: "right",
                              color: dariAdmin ? "#d1fae5" : "#94a3b8",
                            }}
                          >
                            {jam}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bawahChatRef} />
                </div>

                <form
                  onSubmit={handleKirimBalasan}
                  style={{
                    padding: "14px 18px",
                    borderTop: "1px solid #e2e8f0",
                    display: "flex",
                    gap: "10px",
                    backgroundColor: "#ffffff",
                  }}
                >
                  <input
                    type="text"
                    value={teksBalasan}
                    onChange={(e) => setTeksBalasan(e.target.value)}
                    className="input-admin"
                    style={{ flex: 1 }}
                    placeholder={`Balas pesan ke ${percakapanAktif.nama}...`}
                  />
                  <button
                    type="submit"
                    disabled={sedangKirim || !teksBalasan.trim()}
                    className="tombol-simpan-admin"
                  >
                    {sedangKirim ? "Mengirim..." : "Kirim"}
                  </button>
                </form>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
