# IMPLEMENTATION STATUS — SQPS DIGITAL ECOSYSTEM V1.0

Dokumen ini memisahkan secara jujur antara fitur yang telah selesai diimplementasikan, hasil verifikasi aktual pada lingkungan build/preview, serta pengujian yang masih menunggu kredensial project Supabase produksi.

---

## 1. Fitur yang Selesai Diimplementasikan

- **Website Pusat SQPS** (`/`): Cinematic Hero, motto & identitas resmi, KPI aktual dari database/store, interactive Multi-Campus Selector, jenjang berkesinambungan TK–SMA, seksi Pendidikan Al-Qur'an & Adab, Our School Our Stories, Berita & Pengumuman, Contact Center, dan Footer.
- **3 Kampus Awal & 12 Unit Pendidikan Dinamis**:
  - `SQPS Pelayangan` (`SQPS-001`, `/kampus/pelayangan`) — TK, SD, SMP, SMA
  - `SQPS Kampung Baru` (`SQPS-002`, `/kampus/kampungbaru`) — TK, SD, SMP, SMA
  - `SQPS Muara Bulian` (`SQPS-003`, `/kampus/muarabulian`) — TK, SD, SMP, SMA
- **Halaman Independen Kampus & Jenjang**: `/kampus/:campusSlug` dan `/kampus/:campusSlug/:educationSlug` dengan karakter usia berbeda per jenjang serta transparansi biaya (`Hubungi Admin untuk Informasi Biaya`).
- **Dynamic Multi-Campus Contact Center & Smart Floating WhatsApp**: 5 nomor kontak resmi dari data terstruktur (bukan hardcode komponen), pemilihan kampus otomatis di website pusat, isolasi kontak pada halaman kampus, dan URL WhatsApp tanpa data sensitif siswa.
- **Smart PPDB Multi-Kampus** (`/ppdb`): Formulir bertahap dengan validasi server-side (kampus, unit milik kampus, kuota), metadata dokumen privat (`sqps-private-media`), persetujuan orang tua wajib, nomor pendaftaran + kode verifikasi acak SHA-256, dan pelacakan status terverifikasi.
- **Super Admin Central Command Center (`/admin`) & Campus Admin Dashboard (`/admin/kampus/:campusSlug`)**:
  - Satu halaman login `/admin/login` dengan pengalihan otomatis sesuai role.
  - Campus Switcher dinamis untuk Super Admin tanpa login ulang.
  - Form Tambah Kampus tanpa coding/redeployment.
  - Manajemen Unit Pendidikan dinamis & status operasional independen.
  - Manajemen Akun Admin & RBAC (5 role, status ACTIVE/SUSPENDED/INACTIVE, pencabutan penugasan real-time).
  - Full Visual Smart CMS & Live Theme Editor (draft terpisah dari published, preview Desktop/Tablet/Mobile, riwayat revisi & restore, sanitasi HTML tanpa custom JS).
  - Smart Media Center (bucket separation `sqps-public-media` vs `sqps-private-media`, direct signed upload/read API).
  - Smart Social Media Center & Post Manager (5 akun resmi referensi, validasi domain HTTPS allowlist, status Meta Graph API jujur `manual_mode`).
  - News Center & 18 Kategori Program Pendidikan (status draft/published independen).
  - PPDB Admin Center terisolasi per kampus + Ekspor CSV terotorisasi (dilindungi dari formula injection).
  - Audit Logs & Ekspor Konfigurasi JSON non-rahasia.
- **Arsitektur Produksi & SEO**:
  - `supabase/setup.sql` lengkap (43 tabel, RLS, storage buckets & policies, seed idempotent).
  - `api/index.ts` & `vercel.json` siap Vercel Serverless.
  - `GET /api/health`, `GET /sitemap.xml` dinamis, `GET /robots.txt`.

---

## 2. Pengujian Aktual yang Dijalankan di Lingkungan Build Ini

1. **TypeScript Type-Checking (`npm run lint`)**: Akan diverifikasi pada langkah akhir build.
2. **Production Bundle Build (`npm run build`)**: Akan diverifikasi pada langkah akhir build.
3. **Verifikasi Runtime API & Isolasi Cross-Campus (Preview Mode)**:
   - `GET /api/health` mengembalikan `env_incomplete` secara aman tanpa membocorkan secret.
   - `GET /api/public/bootstrap` memverifikasi 3 kampus, 12 unit pendidikan (Pelayangan/Kampung Baru/Muara Bulian masing-masing memiliki TK, SD, SMP, SMA), 5 kontak resmi, dan 5 akun sosial referensi.
   - Uji API `HTTP 403` untuk percobaan Admin Pelayangan mengakses data/kontak/PPDB Kampung Baru, mengakses website pusat, atau membuat akun admin.
   - Uji PPDB end-to-end (pendaftaran, verifikasi dual-key status, isolasi tampilan per kampus, dan ekspor CSV).
   - Uji keamanan bundle (zero `SUPABASE_SERVICE_ROLE_KEY` pada bundle frontend `dist/`).

---

## 3. Pengujian yang Masih Tertunda (Menunggu Kredensial Supabase Produksi)

Pengujian berikut **belum dijalankan terhadap instance PostgreSQL langsung** karena project Supabase produksi SQPS belum dihubungkan ke environment ini:

- Eksekusi `supabase/setup.sql` sebanyak 2 kali berturut-turut di Supabase SQL Editor untuk verifikasi idempotency langsung pada live PostgreSQL.
- Pengujian live login Supabase Auth + MFA Super Admin + reset password email.
- Pengujian live PostgreSQL RLS & Supabase Storage Policies via direct Supabase client SDK menggunakan JWT Campus Admin.
- Pengujian live upload & download signed URL ke bucket `sqps-public-media` dan `sqps-private-media`.

---

## 4. Daftar Konfigurasi yang Diperlukan Sebelum Go-Live

1. Buat project Supabase baru khusus SQPS dan jalankan `supabase/setup.sql`.
2. Konfigurasikan `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, dan `APP_URL` di Vercel.
3. Bootstrap akun Super Admin pertama melalui Supabase Dashboard + SQL terkontrol (`supabase/migrations/20261203_0001_baseline_notes.sql`).
4. Unggah logo resmi SQPS dan foto asli gedung/kegiatan masing-masing kampus melalui **Smart Media Center** untuk menggantikan ilustrasi editorial placeholder.
5. Konfirmasikan nama kepala sekolah, alamat lengkap, rincian biaya resmi, dan kepemilikan akun Instagram/Facebook per kampus melalui dashboard.
