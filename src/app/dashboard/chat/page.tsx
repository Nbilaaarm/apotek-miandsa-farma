"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

type PesanChat = {
  id: string;
  pengguna_id: string;
  pengirim_peran: string;
  isi_pesan: string;
  created_at: string;
};

export default function ChatApotekerPage() {
  const router = useRouter();
  const supabase = createClient();
  const bawahChatRef = useRef<HTMLDivElement | null>(null);
  const sudahKirimOtomatisRef = useRef(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [namaPengguna, setNamaPengguna] = useState("Pelanggan");
  const [totalKeranjang, setTotalKeranjang] = useState(0);

  const [daftarPesan, setDaftarPesan] = useState<PesanChat[]>([]);
  const [teksPesan, setTeksPesan] = useState("");
  const [sedangKirim, setSedangKirim] = useState(false);
  const [error, setError] = useState("");

  const muatPesan = async (uid: string) => {
    const { data } = await supabase
      .from("pesan_chat")
      .select("id, pengguna_id, pengirim_peran, isi_pesan, created_at")
      .eq("pengguna_id", uid)
      .order("created_at", { ascending: true });

    if (data) {
      setDaftarPesan(data);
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

      setUserId(user.id);

      const { data: profil } = await supabase
        .from("pengguna")
        .select("nama")
        .eq("id", user.id)
        .maybeSingle();

      if (profil?.nama) {
        setNamaPengguna(profil.nama);
      }

      const { data: keranjangData } = await supabase
        .from("keranjang")
        .select("jumlah")
        .eq("pengguna_id", user.id);

      const total =
        keranjangData?.reduce((sum, item) => sum + (item.jumlah || 0), 0) || 0;
      setTotalKeranjang(total);

      const params = new URLSearchParams(window.location.search);
      const pesanAwal = params.get("pesan");

      if (pesanAwal && pesanAwal.trim() && !sudahKirimOtomatisRef.current) {
        sudahKirimOtomatisRef.current = true;
        const { error: autoErr } = await supabase.from("pesan_chat").insert([
          {
            pengguna_id: user.id,
            pengirim_id: user.id,
            pengirim_peran: "pelanggan",
            isi_pesan: pesanAwal.trim(),
          },
        ]);

        if (autoErr) {
          setError("Gagal mengirim pesan: " + autoErr.message);
        } else {
          window.history.replaceState({}, "", "/dashboard/chat");
        }
      }

      await muatPesan(user.id);

      intervalId = setInterval(() => {
        muatPesan(user.id);
      }, 5000);
    };

    inisialisasi();

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    bawahChatRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [daftarPesan]);

  const kirimPesanBaru = async (isi: string) => {
    if (!userId || !isi.trim()) return;
    setError("");
    setSedangKirim(true);

    const { error: insertError } = await supabase.from("pesan_chat").insert([
      {
        pengguna_id: userId,
        pengirim_id: userId,
        pengirim_peran: "pelanggan",
        isi_pesan: isi.trim(),
      },
    ]);

    setSedangKirim(false);

    if (insertError) {
      setError("Gagal mengirim pesan: " + insertError.message);
      return;
    }

    setTeksPesan("");
    await muatPesan(userId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await kirimPesanBaru(teksPesan);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const pertanyaanCepat = [
    "Apakah Amoxicillin tersedia?",
    "Jam buka apotek?",
    "Obat flu untuk anak?",
  ];

  return (
    <div className="halaman-chat">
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
            <Link href="/dashboard/chat" className="link-hijau">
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

      <main className="kontainer-chat">
        {error && <div className="pesan-error">{error}</div>}

        <div className="wadah-chat">
          <aside className="sidebar-chat">
            <div className="profil-apoteker-box">
              <div className="foto-apoteker-besar">AF</div>
              <h1 className="judul-apoteker-chat">Apoteker Miandsa Farma</h1>
              <p className="status-online-chat">
                <span className="titik-online" />
                <span>Online • Siap membantu</span>
              </p>
            </div>

            <div className="daftar-tanya-cepat">
              <p className="label-tanya-cepat">Pertanyaan Cepat</p>
              {pertanyaanCepat.map((tanya) => (
                <button
                  key={tanya}
                  type="button"
                  disabled={sedangKirim}
                  onClick={() => kirimPesanBaru(tanya)}
                  className="tombol-tanya-cepat"
                >
                  {tanya}
                </button>
              ))}
            </div>
          </aside>

          <section className="area-chat">
            <div className="header-area-chat">
              <div>
                <strong style={{ fontSize: "15px", color: "#0f172a" }}>
                  Konsultasi Obat & Resep
                </strong>
                <p
                  style={{
                    margin: "2px 0 0 0",
                    fontSize: "12px",
                    color: "#64748b",
                  }}
                >
                  Tanyakan ketersediaan stok, dosis, atau aturan pakai obat
                </p>
              </div>
            </div>

            <div className="daftar-pesan-chat">
              <div className="baris-pesan-kiri">
                <div className="gelembung-kiri">
                  Halo {namaPengguna}! Selamat datang di layanan konsultasi
                  Apotek Miandsa Farma. Ada obat atau keluhan yang ingin
                  ditanyakan?
                  <span className="waktu-pesan-kiri">Apoteker Miandsa</span>
                </div>
              </div>

              {daftarPesan.map((item) => {
                const dariPelanggan = item.pengirim_peran === "pelanggan";
                const jam = new Date(item.created_at).toLocaleTimeString(
                  "id-ID",
                  {
                    hour: "2-digit",
                    minute: "2-digit",
                  },
                );

                return (
                  <div
                    key={item.id}
                    className={
                      dariPelanggan ? "baris-pesan-kanan" : "baris-pesan-kiri"
                    }
                  >
                    <div
                      className={
                        dariPelanggan ? "gelembung-kanan" : "gelembung-kiri"
                      }
                    >
                      {item.isi_pesan}
                      <span
                        className={
                          dariPelanggan
                            ? "waktu-pesan-kanan"
                            : "waktu-pesan-kiri"
                        }
                      >
                        {jam}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={bawahChatRef} />
            </div>

            <form onSubmit={handleSubmit} className="form-kirim-chat">
              <input
                type="text"
                value={teksPesan}
                onChange={(e) => setTeksPesan(e.target.value)}
                className="input-pesan-chat"
                placeholder="Tulis pertanyaan tentang obat..."
              />
              <button
                type="submit"
                disabled={sedangKirim || !teksPesan.trim()}
                className="tombol-kirim-chat"
              >
                {sedangKirim ? "Mengirim..." : "Kirim"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
