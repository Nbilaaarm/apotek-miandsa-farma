import Link from "next/link";

export default function BerandaPublikPage() {
  return (
    <div id="beranda" className="beranda-publik">
      <header className="nav-publik">
        <div className="isi-nav-publik">
          <a href="#beranda" className="merek-apotek">
            <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
              <rect x="13" y="4" width="10" height="28" rx="3" fill="#059669" />
              <rect x="4" y="13" width="28" height="10" rx="3" fill="#10b981" />
            </svg>
            <span>
              Miandsa
              <br />
              Farma
            </span>
          </a>

          <nav className="menu-tengah-publik">
            <a href="#beranda" className="link-nav-publik">
              Beranda
            </a>
            <a href="#layanan" className="link-nav-publik">
              Layanan
            </a>
            <a href="#tentang" className="link-nav-publik">
              Tentang
            </a>
            <a href="#kontak" className="link-nav-publik">
              Kontak
            </a>
          </nav>

          <div className="aksi-nav-publik">
            <Link href="/login" className="tombol-masuk-nav">
              Masuk
            </Link>
            <Link href="/register" className="tombol-daftar-nav">
              Daftar
            </Link>
          </div>
        </div>
      </header>

      <section className="hero-publik">
        <div className="isi-hero-publik">
          <div>
            <h1 className="judul-hero-publik">Cek Obat Sebelum ke Apotek</h1>
            <p className="subjudul-hero-publik">
              Lihat ketersediaan obat, pesan, dan tanya apoteker secara online
              sebelum berkunjung ke Apotek Miandsa Farma.
            </p>

            <div className="grup-tombol-hero">
              <Link href="/login" className="tombol-utama-hero">
                Lihat Katalog Obat
              </Link>
              <Link href="/login" className="tombol-sekunder-hero">
                Tanya Apoteker
              </Link>
            </div>

            <div className="lencana-jam-hero">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Buka Setiap Hari 08.00 - 22.00 WIB</span>
            </div>
          </div>

          <div className="kolom-visual-hero">
            <div className="kartu-visual-apoteker">
              <svg width="180" height="180" viewBox="0 0 200 200" fill="none">
                <circle cx="100" cy="100" r="88" fill="#ECFDF5" />
                <circle cx="100" cy="70" r="28" fill="#FDE68A" />
                <path
                  d="M72 68C72 50 84 40 100 40C116 40 128 50 128 68"
                  fill="#1E293B"
                />
                <path
                  d="M56 172C56 134 74 114 100 114C126 114 144 134 144 172"
                  fill="#FFFFFF"
                  stroke="#059669"
                  strokeWidth="4"
                />
                <path d="M88 114L100 138L112 114" fill="#10B981" />
                <rect
                  x="86"
                  y="144"
                  width="28"
                  height="20"
                  rx="4"
                  fill="#D1FAE5"
                />
                <path
                  d="M100 149V159M95 154H105"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
              <p
                style={{
                  margin: "8px 0 0 0",
                  fontWeight: 700,
                  color: "#059669",
                  fontSize: "14px",
                }}
              >
                Pelayanan Apoteker Terpercaya
              </p>
            </div>

            <div className="kartu-melayang-kiri">
              <strong style={{ color: "#0f172a" }}>Paracetamol</strong>
              <br />
              <span style={{ color: "#059669", fontWeight: 700 }}>
                500mg - Tersedia
              </span>
            </div>

            <div className="kartu-melayang-kanan">
              <strong style={{ fontSize: "18px", color: "#0f172a" }}>
                1.200+
              </strong>
              <br />
              <span style={{ fontSize: "12px", color: "#64748b" }}>
                Produk Obat
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="wadah-kategori">
        <div className="grid-kategori">
          <Link href="/login" className="kartu-kategori kat-hijau">
            <div className="ikon-kategori">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="5" y="4" width="14" height="16" rx="3" />
                <path d="M12 9v6M9 12h6" />
              </svg>
            </div>
            <span>Obat Bebas</span>
          </Link>

          <Link href="/login" className="kartu-kategori kat-mint">
            <div className="ikon-kategori">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M9 3h6v4H9z" />
                <rect x="6" y="7" width="12" height="14" rx="2" />
              </svg>
            </div>
            <span>Obat Keras</span>
          </Link>

          <Link href="/login" className="kartu-kategori kat-kuning">
            <div className="ikon-kategori">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M6 12h12l-2 7H8l-2-7z" />
                <path d="M14 5l4 7" />
              </svg>
            </div>
            <span>Obat Racikan</span>
          </Link>

          <Link href="/login" className="kartu-kategori kat-toska">
            <div className="ikon-kategori">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 14a4 4 0 0 0 8 0V6H4v8z" />
                <path d="M12 10h4a4 4 0 0 1 4 4v2" />
              </svg>
            </div>
            <span>Alat Kesehatan</span>
          </Link>
        </div>
      </div>

      <section
        id="layanan"
        className="seksi-publik"
        style={{ scrollMarginTop: "88px" }}
      >
        <h2 className="judul-seksi-publik">Layanan Kami</h2>
        <div className="grid-layanan">
          <div className="kartu-layanan">
            <div className="ikon-layanan">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <h3 className="judul-layanan">Cek Stok Real-time</h3>
            <p className="teks-layanan">
              Pantau ketersediaan obat bebas, obat keras, maupun alat kesehatan
              di apotek sebelum datang langsung.
            </p>
          </div>

          <div className="kartu-layanan">
            <div className="ikon-layanan">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h3 className="judul-layanan">Konsultasi Chat</h3>
            <p className="teks-layanan">
              Tanyakan ketersediaan obat, aturan pakai, atau informasi produk
              langsung kepada apoteker kami.
            </p>
          </div>

          <div className="kartu-layanan">
            <div className="ikon-layanan">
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
            </div>
            <h3 className="judul-layanan">Pesan Lewat Keranjang</h3>
            <p className="teks-layanan">
              Simpan daftar kebutuhan obat ke keranjang agar proses pengambilan
              dan pembayaran di kasir lebih cepat.
            </p>
          </div>
        </div>
      </section>

      <section
        id="tentang"
        className="seksi-publik"
        style={{ scrollMarginTop: "88px" }}
      >
        <h2 className="judul-seksi-publik">Tentang Kami</h2>
        <div
          style={{
            backgroundColor: "#ffffff",
            borderRadius: "24px",
            padding: "32px",
            boxShadow: "0 10px 25px rgba(15, 23, 42, 0.05)",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: "28px",
            alignItems: "center",
          }}
        >
          <div>
            <span
              style={{
                display: "inline-block",
                backgroundColor: "#ecfdf5",
                color: "#047857",
                fontSize: "12px",
                fontWeight: 700,
                padding: "6px 14px",
                borderRadius: "999px",
                marginBottom: "12px",
              }}
            >
              Apotek Miandsa Farma • Tabek Panjang, Baso
            </span>
            <h3
              style={{
                margin: "0 0 12px 0",
                fontSize: "22px",
                fontWeight: 800,
                color: "#0f172a",
                lineHeight: 1.3,
              }}
            >
              Mitra Kesehatan Keluarga dengan Pelayanan Cepat & Terpercaya
            </h3>
            <p
              style={{
                margin: "0 0 14px 0",
                fontSize: "14px",
                color: "#475569",
                lineHeight: 1.65,
              }}
            >
              Apotek Miandsa Farma hadir melayani kebutuhan obat bebas, obat
              resep, vitamin, serta alat kesehatan bagi masyarakat di kawasan
              Tabek Panjang, Kec. Baso, Kab. Agam dan sekitarnya.
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                color: "#475569",
                lineHeight: 1.65,
              }}
            >
              Melalui layanan digital ini, pelanggan dapat memeriksa
              ketersediaan stok obat secara langsung, berkonsultasi dengan
              apoteker, dan menyiapkan pesanan lebih awal sebelum datang
              mengambilnya di apotek.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "16px 18px",
                display: "flex",
                gap: "14px",
                alignItems: "flex-start",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  backgroundColor: "#d1fae5",
                  color: "#059669",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontWeight: 800,
                }}
              >
                ✓
              </div>
              <div>
                <h4
                  style={{
                    margin: "0 0 4px 0",
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  Produk Resmi & Masa Berlaku Terpantau
                </h4>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: "#64748b",
                    lineHeight: 1.5,
                  }}
                >
                  Seluruh persediaan obat dipantau secara berkala dengan sistem
                  FEFO untuk menjamin kualitas dan keamanan konsumsi.
                </p>
              </div>
            </div>

            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "16px 18px",
                display: "flex",
                gap: "14px",
                alignItems: "flex-start",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  backgroundColor: "#d1fae5",
                  color: "#059669",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontWeight: 800,
                }}
              >
                ✓
              </div>
              <div>
                <h4
                  style={{
                    margin: "0 0 4px 0",
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  Pendampingan Apoteker Profesional
                </h4>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: "#64748b",
                    lineHeight: 1.5,
                  }}
                >
                  Dapatkan informasi dosis, aturan minum, dan rekomendasi obat
                  yang tepat sebelum maupun saat berkunjung ke apotek.
                </p>
              </div>
            </div>

            <div
              style={{
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "16px 18px",
                display: "flex",
                gap: "14px",
                alignItems: "flex-start",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "10px",
                  backgroundColor: "#d1fae5",
                  color: "#059669",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontWeight: 800,
                }}
              >
                ✓
              </div>
              <div>
                <h4
                  style={{
                    margin: "0 0 4px 0",
                    fontSize: "15px",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  Pesan Online, Bayar & Ambil di Tempat
                </h4>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: "#64748b",
                    lineHeight: 1.5,
                  }}
                >
                  Pesanan disiapkan lebih dulu oleh petugas sehingga waktu
                  tunggu di kasir apotek menjadi jauh lebih singkat.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="ulasan" className="seksi-publik">
        <h2 className="judul-seksi-publik">Kata Pelanggan</h2>
        <div className="grid-ulasan">
          <div className="kartu-ulasan">
            <div className="header-ulasan">
              <div className="avatar-ulasan">R</div>
              <div>
                <p className="nama-ulasan">Rahma Putri</p>
                <span className="bintang-ulasan">★★★★★</span>
              </div>
            </div>
            <p className="isi-ulasan">
              Sangat terbantu karena bisa cek stok vitamin dan obat demam dulu
              dari rumah sebelum ke apotek.
            </p>
          </div>

          <div className="kartu-ulasan">
            <div className="header-ulasan">
              <div className="avatar-ulasan">A</div>
              <div>
                <p className="nama-ulasan">Andi Pratama</p>
                <span className="bintang-ulasan">★★★★★</span>
              </div>
            </div>
            <p className="isi-ulasan">
              Respon chat apotekernya ramah dan cepat, harga obat juga tertera
              jelas di katalog.
            </p>
          </div>

          <div className="kartu-ulasan">
            <div className="header-ulasan">
              <div className="avatar-ulasan">S</div>
              <div>
                <p className="nama-ulasan">Siti Aminah</p>
                <span className="bintang-ulasan">★★★★★</span>
              </div>
            </div>
            <p className="isi-ulasan">
              Tinggal masukkan ke keranjang lalu ambil di kasir apotek tanpa
              perlu antre lama.
            </p>
          </div>
        </div>
      </section>

      <section
        id="kontak"
        className="seksi-publik"
        style={{ scrollMarginTop: "88px" }}
      >
        <h2 className="judul-seksi-publik" style={{ textAlign: "left" }}>
          Lokasi & Kontak Apotek
        </h2>
        <div className="kartu-lokasi-publik">
          <div className="peta-publik">
            <iframe
              title="Lokasi Apotek Miandsa Farma"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d249.36079994775423!2d100.48699831459119!3d-0.2736958638719846!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2fd549001d7ccd17%3A0xf2f9b9deecf3a1b2!2sApotek%20Miandsa%20Farma!5e0!3m2!1sid!2sid!4v1795485940712!5m2!1sid!2sid"
              className="iframe-peta"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>

          <div className="info-lokasi-publik">
            <div className="baris-info-lokasi">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
              >
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <span>Tabek Panjang, Kec. Baso, Kab. Agam</span>
            </div>

            <div className="baris-info-lokasi">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
              >
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              <span>0812-0000-0000</span>
            </div>

            <div className="baris-info-lokasi">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Buka Setiap Hari: 08.00 – 22.00 WIB</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer-publik">
        <div className="isi-footer-publik">
          <div>
            <h4 className="judul-footer">Apotek Miandsa Farma</h4>
            <div className="daftar-footer">
              <span>
                Layanan informasi stok obat dan konsultasi apoteker terpercaya.
              </span>
            </div>
          </div>

          <div>
            <h4 className="judul-footer">Katalog Obat</h4>
            <div className="daftar-footer">
              <Link href="/login">Obat Bebas</Link>
              <Link href="/login">Obat Keras</Link>
              <Link href="/login">Obat Racikan</Link>
              <Link href="/login">Alat Kesehatan</Link>
            </div>
          </div>

          <div>
            <h4 className="judul-footer">Navigasi</h4>
            <div className="daftar-footer">
              <a href="#beranda">Beranda</a>
              <a href="#layanan">Layanan</a>
              <a href="#tentang">Tentang Kami</a>
              <a href="#kontak">Lokasi & Kontak</a>
            </div>
          </div>

          <div>
            <h4 className="judul-footer">Kontak</h4>
            <div className="daftar-footer">
              <span>Tabek Panjang, Kec. Baso</span>
              <span>Buka 08.00 – 22.00 WIB</span>
              <span>Telp: 0812-0000-0000</span>
            </div>
          </div>
        </div>

        <div className="bawah-footer">
          © 2026 Apotek Miandsa Farma. Seluruh hak cipta dilindungi.
        </div>
      </footer>
    </div>
  );
}
