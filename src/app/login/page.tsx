"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

export default function LoginPage() {
  const supabase = createClient();
  const [peranDipilih, setPeranDipilih] = useState<"pelanggan" | "admin">(
    "pelanggan",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lihatSandi, setLihatSandi] = useState(false);
  const [ingatSaya, setIngatSaya] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data, error: signInError } = await supabase.auth.signInWithPassword(
      {
        email,
        password,
      },
    );

    if (signInError || !data.user) {
      setLoading(false);
      setError("Email atau kata sandi salah.");
      return;
    }

    const { data: profil, error: profilError } = await supabase
      .from("pengguna")
      .select("peran")
      .eq("id", data.user.id)
      .single();

    if (profilError || !profil) {
      setLoading(false);
      setError("Gagal memuat data peran akun.");
      return;
    }

    if (peranDipilih === "admin" && profil.peran !== "admin") {
      await supabase.auth.signOut();
      setLoading(false);
      setError("Akun ini terdaftar sebagai Pelanggan, bukan Admin.");
      return;
    }

    if (peranDipilih === "pelanggan" && profil.peran === "admin") {
      await supabase.auth.signOut();
      setLoading(false);
      setError(
        "Akun ini adalah akun Admin. Silakan pilih tombol Admin di atas.",
      );
      return;
    }

    setLoading(false);

    if (profil.peran === "admin") {
      window.location.href = "/admin";
    } else {
      window.location.href = "/dashboard";
    }
  };

  return (
    <div className="layar-auth">
      <div className="panel-kiri">
        <svg
          className="ilustrasi-apotek"
          viewBox="0 0 320 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="160" cy="130" r="102" fill="#FFFFFF" fillOpacity="0.12" />
          <path
            d="M72 162C52 150 48 128 64 114C76 128 78 146 72 162Z"
            fill="#A7F3D0"
            fillOpacity="0.5"
          />
          <path
            d="M248 166C268 154 272 132 256 118C244 132 242 150 248 166Z"
            fill="#A7F3D0"
            fillOpacity="0.5"
          />
          <rect x="86" y="42" width="52" height="14" rx="5" fill="#E2E8F0" />
          <rect x="80" y="56" width="64" height="84" rx="12" fill="#FFFFFF" />
          <rect x="80" y="76" width="64" height="36" fill="#D1FAE5" />
          <path
            d="M112 85V103M103 94H121"
            stroke="#059669"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="162" cy="132" r="52" fill="#FFFFFF" />
          <rect x="152" y="106" width="20" height="52" rx="6" fill="#059669" />
          <rect x="136" y="122" width="52" height="20" rx="6" fill="#059669" />
          <rect x="192" y="114" width="44" height="12" rx="4" fill="#E2E8F0" />
          <rect x="186" y="126" width="56" height="72" rx="10" fill="#FFFFFF" />
          <rect x="186" y="144" width="56" height="30" fill="#A7F3D0" />
          <path
            d="M214 152V166M207 159H221"
            stroke="#047857"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <g transform="rotate(-32 212 66)">
            <rect x="194" y="56" width="36" height="18" rx="9" fill="#FFFFFF" />
            <path
              d="M212 56H221C225.971 56 230 60.0294 230 65C230 69.9706 225.971 74 221 74H212V56Z"
              fill="#6EE7B7"
            />
          </g>
          <g transform="rotate(28 96 196)">
            <rect x="78" y="187" width="36" height="18" rx="9" fill="#FFFFFF" />
            <path
              d="M96 187H105C109.971 187 114 191.029 114 196C114 200.971 109.971 205 105 205H96V187Z"
              fill="#6EE7B7"
            />
          </g>
          <circle cx="256" cy="84" r="18" fill="#047857" fillOpacity="0.45" />
          <path
            d="M244 84H250L253 77L258 91L261 84H268"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <h1 className="judul-sambutan">Selamat Datang di Miandsa Farma</h1>
        <p className="subjudul-sambutan">
          Cek obat, pesan, dan konsultasi lebih mudah
        </p>
      </div>

      <div className="panel-kanan">
        <div className="kartu-auth">
          <h2 className="judul-kartu-auth">Masuk ke Akun</h2>

          <div className="tab-auth">
            <Link href="/login" className="tab-item-aktif">
              Masuk
            </Link>
            <Link href="/register" className="tab-item">
              Daftar
            </Link>
          </div>

          <div className="pilih-peran">
            <button
              type="button"
              onClick={() => setPeranDipilih("pelanggan")}
              className={
                peranDipilih === "pelanggan"
                  ? "tombol-peran-aktif"
                  : "tombol-peran"
              }
            >
              Pelanggan
            </button>
            <button
              type="button"
              onClick={() => setPeranDipilih("admin")}
              className={
                peranDipilih === "admin" ? "tombol-peran-aktif" : "tombol-peran"
              }
            >
              Admin
            </button>
          </div>

          {error && <div className="pesan-error">{error}</div>}

          <form onSubmit={handleLogin} className="form-auth">
            <div className="kotak-input">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-auth"
                placeholder="Email"
              />
            </div>

            <div className="kotak-input">
              <input
                type={lihatSandi ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-auth-sandi"
                placeholder="Kata Sandi"
              />
              <button
                type="button"
                onClick={() => setLihatSandi(!lihatSandi)}
                className="tombol-mata"
                aria-label="Tampilkan kata sandi"
              >
                {lihatSandi ? (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                )}
              </button>
            </div>

            <div className="baris-opsi">
              <label className="label-ingat">
                <input
                  type="checkbox"
                  checked={ingatSaya}
                  onChange={(e) => setIngatSaya(e.target.checked)}
                  className="checkbox-hijau"
                />
                <span>Ingat saya</span>
              </label>
              <Link href="/register" className="link-hijau">
                Lupa kata sandi?
              </Link>
            </div>

            <button type="submit" disabled={loading} className="tombol-hijau">
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          <p className="catatan-bawah">
            Belum punya akun?{" "}
            <Link href="/register" className="link-hijau">
              Daftar sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
