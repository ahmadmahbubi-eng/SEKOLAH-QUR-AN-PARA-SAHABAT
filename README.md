# SQPS Digital Ecosystem V1.0 — Centralized Multi-Campus Edition

**Sekolah Qur'an Para Sahabat (SQPS)**  
*Motto:* "Mencintai Allah dan Rasul Sekokoh Para Sahabat."  
*Tagline:* "Tumbuh dengan Adab, Cerdas dengan Ilmu, Mulia dengan Al-Qur'an."  
*Visi Sistem:* One Education Network. Multiple Campuses. One Integrated Digital Ecosystem. One Central Management System.

---

## 1. Arsitektur & Data Awal Resmi

- **3 Kampus Awal**:
  1. **SQPS Pelayangan** (`SQPS-001`, `/kampus/pelayangan`) — TK, SD, SMP, SMA  
     - Admin 1: `0822-9916-5290` (`https://wa.me/6282299165290`)  
     - Admin 2: `0857-6343-1971` (`https://wa.me/6285763431971`)
  2. **SQPS Kampung Baru** (`SQPS-002`, `/kampus/kampungbaru`) — TK, SD, SMP, SMA  
     - Admin 1: `0812-6175-7985` (`https://wa.me/6281261757985`)  
     - Admin 2: `0858-4082-9386` (`https://wa.me/6285840829386`)
  3. **SQPS Muara Bulian** (`SQPS-003`, `/kampus/muarabulian`) — TK, SD, SMP, SMA  
     - Admin 1: `0882-6712-3258` (`https://wa.me/6288267123258`)
- **Total Data Awal**: 3 Kampus · 12 Unit Pendidikan (3 TK, 3 SD, 3 SMP, 3 SMA) · 5 Kontak Resmi · 5 Akun Media Sosial Referensi.
- **Stack Produksi**: React + TypeScript + Vite + Tailwind CSS + Lucide React + Express/Vercel Serverless (`/api/*`) + Supabase (Auth, PostgreSQL + RLS, Storage).

---

## 2. Panduan Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env` (lokal) atau masukkan pada **Vercel Environment Variables**:

| Variabel | Lingkup | Fungsi |
| :--- | :--- | :--- |
| `SUPABASE_URL` | Server-only | URL Project Supabase khusus SQPS (project baru, terpisah dari PQPS/SAKITA). |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only (Secret) | Kunci privileged khusus backend (`/api/*`) setelah verifikasi JWT & RBAC. **Dilarang keras** menggunakan prefix `VITE_`. |
| `VITE_SUPABASE_URL` | Browser (Public) | URL Project Supabase untuk Supabase Auth di browser. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser (Public) | Publishable / Anon key yang dilindungi penuh oleh PostgreSQL RLS. |
| `APP_URL` | Server | URL produksi publik (untuk `sitemap.xml`, `robots.txt`, dan canonical URL). |
| `ENABLE_PREVIEW_MODE` | Dev only | Set `false` di production. Mode preview otomatis terkunci nonaktif di Vercel/production. |

---

## 3. Setup Database Supabase (`supabase/setup.sql`)

1. Buat project Supabase baru yang independen khusus SQPS.
2. Buka **SQL Editor** di Dashboard Supabase.
3. Jalankan seluruh isi file `supabase/setup.sql`.
   - File bersifat **100% idempotent** (tidak memakai `DROP TABLE` atau `TRUNCATE`, sehingga aman dijalankan ulang tanpa menimpa perubahan admin).
   - Membuat seluruh 43 tabel, relasi integritas kampus–unit, index, fungsi keamanan, kebijakan **Row Level Security (RLS)** untuk `SELECT/INSERT/UPDATE/DELETE`, storage buckets (`sqps-public-media`, `sqps-private-media`), serta seed data resmi 3 kampus, 12 unit pendidikan, 5 kontak, dan 5 akun media sosial.
4. Untuk perubahan skema di masa depan, tambahkan file migrasi baru di `supabase/migrations/`.

---

## 4. Panduan Bootstrap Super Admin Pertama (Aman)

Tidak ada endpoint setup publik dan tidak ada password default publik.

1. Di Dashboard Supabase → **Authentication → Users → Add User**, buat akun email resmi Super Admin Pusat dan aktifkan MFA (TOTP).
2. Di **SQL Editor**, jalankan query bootstrap (lihat juga `supabase/migrations/20261203_0001_baseline_notes.sql`):

```sql
INSERT INTO public.profiles (id, email, full_name, account_status, mfa_enforced)
SELECT id, email, 'Super Admin Pusat SQPS', 'ACTIVE', TRUE
FROM auth.users
WHERE email = 'superadmin@domain-resmi-sqps.sch.id'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_assignments (user_id, role_id, campus_id, education_unit_id, is_active)
SELECT p.id, r.id, NULL, NULL, TRUE
FROM public.profiles p
JOIN public.roles r ON r.code = 'SUPER_ADMIN'
WHERE p.email = 'superadmin@domain-resmi-sqps.sch.id'
AND NOT EXISTS (
  SELECT 1 FROM public.admin_assignments aa
  WHERE aa.user_id = p.id AND aa.role_id = r.id
);
```

3. Login melalui `/admin/login` untuk masuk ke **SQPS Central Command Center** (`/admin`).

---

## 5. Panduan Membuat Admin Kampus & Mengatur Hak Akses

1. Masuk sebagai **Super Admin Pusat** di `/admin/login`.
2. Buka menu **Manajemen Admin & RBAC**.
3. Masukkan nama, email resmi, pilih role (`CAMPUS_ADMIN`, `EDUCATION_ADMIN`, `CONTENT_EDITOR`, atau `PPDB_ADMIN`), lalu pilih kampus tujuan.
4. Buat akun email yang sama pada Supabase Auth (atau undang via Supabase Dashboard) agar admin tersebut mengatur password pribadinya secara aman.
5. Untuk menonaktifkan akun atau mencabut akses kampus, ubah status menjadi `SUSPENDED` / `INACTIVE` atau klik **Cabut Akses** — berlaku langsung pada request berikutnya tanpa menunggu logout.

---

## 6. Panduan Menambah Kampus Baru Tanpa Coding

1. Masuk sebagai **Super Admin Pusat** → buka **Manajemen Kampus → Tambah Kampus Baru**.
2. Isi Nama Pendek, Nama Lengkap, Kode Kampus (misal `SQPS-004`), Slug URL unik, lokasi, kontak WhatsApp awal, serta centang jenjang pendidikan yang tersedia.
3. Simpan sebagai `Draft` untuk persiapan atau `Published` agar langsung muncul di:
   - Homepage & Campus Selector
   - Rute dinamis `/kampus/:slug` dan `/kampus/:slug/:educationSlug`
   - Smart Floating WhatsApp & Contact Center
   - Portal PPDB Multi-Kampus
   - Campus Switcher Super Admin
   - Sitemap dinamis `/sitemap.xml`
4. Tidak memerlukan perubahan kode maupun deployment ulang.

---

## 7. Panduan Deployment ke Vercel

1. Hubungkan repository GitHub SQPS ke proyek Vercel baru.
2. Tambahkan seluruh environment variables produksi (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `APP_URL`).
3. Pastikan `vercel.json` aktif:
   - `/api/*`, `/sitemap.xml`, dan `/robots.txt` diarahkan ke Serverless Function `api/index.ts`.
   - Rute SPA lain diarahkan ke `index.html`.
   - `/admin/*` dilengkapi header `X-Robots-Tag: noindex, nofollow, noarchive`.
4. Verifikasi endpoint `GET /api/health` hingga mengembalikan `"status": "ready"`.

---

## 8. Panduan Keamanan & Backup/Restore

- **Cross-Campus Isolation**: Diverifikasi berlapis pada UI route guard, middleware backend API (`/api/admin/*` mengembalikan HTTP 403), PostgreSQL RLS (`USING` & `WITH CHECK`), dan Storage Policies.
- **Privasi PPDB**: Dokumen pendaftar wajib di bucket privat `sqps-private-media`; cek status pendaftaran memerlukan kombinasi Nomor Pendaftaran + Kode Verifikasi SHA-256; tidak ada PII siswa di URL WhatsApp.
- **Backup & Restore**: Gunakan jadwal backup otomatis / Point-in-Time Recovery (PITR) bawaan paket Supabase Anda atau `pg_dump` terkontrol. Ekspor JSON di menu Audit Logs hanya mengekspor konfigurasi non-rahasia.
