# **Product Requirements Document (PRD): Sistem Manajemen Kost Terpadu — Kost SCI Putri**

Spesifikasi teknis dan fungsional terpadu untuk platform Progressive Web App (PWA) Kost SCI Putri, dirancang sebagai acuan implementasi coding agent (Antigravity).

# **1\. Ringkasan Produk**

Aplikasi web berbasis Progressive Web App (PWA) yang responsif untuk mengelola operasional 4 cabang kost milik satu brand (**Kost SCI Putri**: Kost SCI 1, SCI 2, SCI 3, dan SCI 4\) dalam satu sistem terpusat. Aplikasi ini mengintegrasikan manajemen kamar, pembuatan akun penghuni oleh pengelola, penerbitan kontrak sewa PDF otomatis, penagihan berkala, pembayaran terintegrasi payment gateway (mode sandbox/demo untuk tahap pengembangan), hingga layanan operasional harian dan direktori UMKM sekitar.

**Tujuan Utama:**

* Memusatkan pengelolaan 4 cabang Kost SCI Putri dalam satu platform web yang bisa diinstal ke layar utama HP (Add to Home Screen / PWA).  
* Mengotomatisasi pencatatan tagihan sewa, pengingat jatuh tempo (H-3, H-2, H-1), dan rekonsiliasi pembayaran digital.  
* Menyediakan isolasi hak akses yang ketat antara Pemilik (Admin), Penjaga/Staff (Pengelola), dan Penghuni (Tenant).  
* Merancang arsitektur database berbasis `branch_id` yang siap berkembang jika di masa depan sistem ingin di-upgrade ke model SaaS multi-tenant.

# **2\. Arsitektur Role & Hak Akses (RBAC)**

Sistem memiliki 3 role utama dengan batasan akses yang ditegakkan di level UI, API, dan Database (Supabase Row Level Security / RLS):

| Modul / Fitur | Admin (Owner) | Pengelola (Staff) | Penghuni (Tenant) |
| :---- | :---- | :---- | :---- |
| Kelola Cabang (SCI 1–4) & Akun Pengelola | Penuh (CRUD) | Tidak ada akses | Tidak ada akses |
| Atur Tarif Kamar & Pengaturan Deposit | Penuh (CRUD) | Lihat saja (Read) | Tidak ada akses |
| Laporan Keuangan & Arus Kas (Sewa \+ Iuran) | Penuh | Tidak ada akses | Tidak ada akses |
| Kelola Status Kamar (Kosong / Terisi / Perbaikan) | Penuh | Penuh (Cabang terkait) | Tidak ada akses |
| Buat Akun Penghuni & Verifikasi Data (KTP) | Penuh | Penuh | Tidak ada akses |
| Tiket Komplain & Pengajuan Checkout | Penuh | Penuh (Tangani & Update) | Buat & Pantau miliknya |
| Pengumuman Kost & Direktori UMKM Sekitar | Penuh (CRUD) | Penuh (CRUD) | Lihat saja (Read) |
| Bayar Tagihan, Iuran Sukarela & Unduh Kontrak PDF | Pantau | Pantau status bayar | Penuh (Data miliknya) |

# **3\. Alur Inti & Spesifikasi Fungsional**

## **3.1. Onboarding Penghuni (Alur Dibantu Pengelola)**

Karena kesepakatan awal dan pembayaran pertama calon penghuni biasanya dilakukan melalui WhatsApp secara langsung dengan pengelola, sistem menggunakan alur pembuatan akun oleh pengelola:

* Calon penghuni menghubungi pengelola via WhatsApp, memilih kamar, dan melakukan pembayaran pertama secara manual.  
* Pengelola login ke aplikasi dan membuka menu **Tambah Penghuni**, lalu menginput:  
  * Data pribadi: Nama lengkap, nomor WhatsApp, email, dan upload foto KTP (disimpan di Supabase Storage private bucket).  
  * Data hunian: Cabang (Kost SCI 1–4), nomor kamar yang berstatus `AVAILABLE`, tanggal mulai masuk (`check_in_date`), dan paket durasi sewa (**1 bulan, 3 bulan, 6 bulan, atau 12 bulan**).  
  * Data pembayaran awal: Pencatatan bahwa tagihan periode pertama sudah lunas, serta input deposit (opsional, default Rp0).  
* Sistem secara otomatis menjalankan aksi berikut dalam satu transaksi:  
  * Membuat akun Supabase Auth untuk penghuni dengan password sementara (ditampilkan sekali agar pengelola bisa menyalin dan mengirimkannya ke WhatsApp penghuni).  
  * Menyetel flag `must_change_password = true` pada profil penghuni.  
  * Mengubah status kamar dari `AVAILABLE` menjadi `OCCUPIED`.  
  * Membuat record kontrak sewa aktif (`leases`) dan menghitung `next_due_date` sesuai durasi paket.  
  * Menghasilkan **Surat Perjanjian Sewa (PDF)** otomatis berdasarkan data penghuni dan template resmi Kost SCI Putri.  
* Saat penghuni login pertama kali menggunakan email dan password sementara, middleware aplikasi memaksa penghuni diarahkan ke halaman **Ganti Password** sebelum bisa membuka dashboard.

## **3.2. Struktur Kamar, Tarif & Biaya Tambahan**

* **Paket Durasi Sewa:** Setiap kamar memiliki kolom tarif eksplisit untuk durasi 1 bulan (`price_1m`), 3 bulan (`price_3m`), 6 bulan (`price_6m`), dan 12 bulan (`price_12m`).  
* **Tagihan Sewa All-In:** Harga sewa sudah mencakup air, WiFi, listrik, dan sampah tanpa pencatatan meteran bulanan.  
* **Fitur Iuran Sukarela (Dispenser & Gas):**  
  * Tersedia menu khusus di dashboard penghuni bagi yang menggunakan air galon dispenser dan gas bersama untuk menyumbang iuran seikhlasnya.  
  * Sifatnya tidak wajib, nominal bebas diinput penghuni, dan dapat dibayar lewat payment gateway.  
  * Dicatat dengan tipe transaksi terpisah (`VOLUNTARY_FEE`) agar tidak tercampur dengan pendapatan sewa utama di laporan keuangan Admin.  
* **Fitur Uang Deposit (Security Deposit — Opsional):**  
  * Saat ini Kost SCI belum memberlakukan uang deposit, sehingga pengaturan cabang (`is_deposit_enabled`) default bernilai `false` dan nominal Rp0.  
  * Struktur database dan UI tetap disiapkan (`deposit_amount`, `deposit_status`: `NONE`, `HELD`, `REFUNDED`, `DEDUCTED`) agar sewaktu-waktu mudah diaktifkan tanpa migrasi ulang.

## **3.3. Sistem Penagihan & Pembayaran Otomatis**

* **Siklus Tagihan (Billing Cycle):**  
  * Jatuh tempo mengikuti tanggal masuk (`check_in_date`) masing-masing penghuni dan kelipatan durasi paketnya.  
  * Contoh: Masuk tanggal 10 Januari paket 1 bulan \-\> tagihan berikutnya jatuh tempo 10 Februari. Masuk tanggal 10 Januari paket 6 bulan \-\> tagihan berikutnya jatuh tempo 10 Juli (masuk bulan ke-7).  
* **Integrasi Payment Gateway (Sandbox / Demo Mode):**  
  * Menggunakan **Midtrans Snap Sandbox** (atau Duitku/Tripay Sandbox) yang mendukung metode pembayaran QRIS dan Virtual Account.  
  * Selama masa pengembangan/demo sebelum rilis ke publik, seluruh transaksi berjalan menggunakan kredensial Sandbox/Demo.  
  * Endpoint **Webhook** (`/api/webhooks/payment`) wajib memverifikasi signature key dari payment gateway secara kriptografis sebelum mengubah status invoice menjadi `PAID`, mencatat `paid_at`, memperbarui `next_due_date` pada kontrak, dan menerbitkan kuitansi digital.  
* **Pengingat Tagihan Otomatis (Scheduled Cron Job):**  
  * Berjalan otomatis setiap hari pukul 08.00 WIB untuk menerbitkan invoice yang mendekati jatuh tempo dan mengirim pengingat pada **H-3, H-2, dan H-1** sebelum tanggal jatuh tempo.  
  * Saluran notifikasi menggunakan pola **Notification Adapter**:  
    * **In-App Notification** (wajib aktif, tersimpan di tabel `notifications` dengan status baca).  
    * **WhatsApp API Adapter** (opsional, dikendalikan lewat environment variable `WA_ENABLED=true/false`, siap disambungkan ke Fonnte atau Meta WhatsApp Cloud API).

## **3.4. Halaman Kontrak Sewa (PDF)**

* Penghuni dapat membuka menu **Kontrak Sewa** di dashboard untuk melihat ringkasan masa sewa, peraturan kost, dan tombol **Download PDF**.  
* Dokumen PDF di-generate secara dinamis (menggunakan `@react-pdf/renderer` atau `pdf-lib`) memuat nama cabang, nomor kamar, nama penghuni, paket durasi, nominal, tanggal mulai, dan pasal peraturan kost.

## **3.5. Fitur Operasional & Direktori Komunitas**

* **Tiket Komplain / Lapor Kerusakan Fasilitas:** Penghuni membuat laporan dengan judul, deskripsi, dan upload foto kerusakan. Alur status: `OPEN` \-\> `IN_PROGRESS` \-\> `RESOLVED`. Pengelola dapat menambahkan catatan penanganan (`manager_note`).  
* **Pengajuan Berhenti Sewa (Checkout):** Penghuni mengajukan tanggal rencana keluar dari dashboard. Status kontrak berubah menjadi `CHECKOUT_REQUESTED`. Pengelola memeriksa kondisi kamar dan menyelesaikan pengembalian/potongan deposit (jika ada), lalu menyetujui checkout sehingga status kontrak menjadi `ENDED` dan kamar kembali `AVAILABLE`.  
* **Pengumuman Kost:** Admin dan Pengelola dapat menerbitkan pengumuman (jadwal kuras tandon, perbaikan WiFi, dll.) untuk cabang tertentu atau seluruh cabang sekaligus (`branch_id = NULL`).  
* **Direktori UMKM Sekitar:** Daftar usaha lokal di sekitar masing-masing cabang kost (Laundry, Warung Makan, Fotokopi, Apotek, dll.) berisi nama usaha, kategori, alamat singkat, dan tombol pintas chat WhatsApp (`https://wa.me/...`).

# **4\. Rancangan Database (PostgreSQL / Supabase)**

## **4.1. Daftar Tabel Utama**

| Nama Tabel | Deskripsi & Skema Kolom |
| :---- | :---- |
| `branches` | `id` (UUID, PK), `name` (TEXT: Kost SCI 1–4), `address` (TEXT), `is_deposit_enabled` (BOOLEAN, default false), `created_at` (TIMESTAMPTZ) |
| `profiles` | `id` (UUID, PK, FK \-\> auth.users), `full_name` (TEXT), `email` (TEXT), `phone` (TEXT), `role` (ENUM: `ADMIN`, `MANAGER`, `TENANT`), `branch_id` (UUID, FK \-\> branches, nullable untuk Admin), `ktp_url` (TEXT), `must_change_password` (BOOLEAN, default true), `is_active` (BOOLEAN, default true), `created_at` (TIMESTAMPTZ) |
| `rooms` | `id` (UUID, PK), `branch_id` (UUID, FK \-\> branches), `room_number` (TEXT), `floor` (INT), `price_1m` (INT), `price_3m` (INT), `price_6m` (INT), `price_12m` (INT), `status` (ENUM: `AVAILABLE`, `OCCUPIED`, `MAINTENANCE`), `created_at` (TIMESTAMPTZ) |
| `leases` | `id` (UUID, PK), `tenant_id` (UUID, FK \-\> profiles), `room_id` (UUID, FK \-\> rooms), `branch_id` (UUID, FK \-\> branches), `billing_cycle_months` (INT: 1, 3, 6, 12), `start_date` (DATE), `next_due_date` (DATE), `deposit_amount` (INT, default 0), `deposit_status` (ENUM: `NONE`, `HELD`, `REFUNDED`, `DEDUCTED`), `contract_pdf_url` (TEXT), `status` (ENUM: `ACTIVE`, `CHECKOUT_REQUESTED`, `ENDED`), `checkout_requested_date` (DATE, nullable), `created_at` (TIMESTAMPTZ) |
| `invoices` | `id` (UUID, PK), `invoice_number` (TEXT, UNIQUE), `lease_id` (UUID, FK \-\> leases, nullable untuk iuran sukarela), `tenant_id` (UUID, FK \-\> profiles), `branch_id` (UUID, FK \-\> branches), `type` (ENUM: `RENT`, `VOLUNTARY_FEE`, `DEPOSIT`), `amount` (INT), `due_date` (DATE), `status` (ENUM: `UNPAID`, `PAID`, `EXPIRED`), `payment_gateway_ref` (TEXT), `payment_url` (TEXT), `paid_at` (TIMESTAMPTZ), `created_at` (TIMESTAMPTZ) |
| `complaints` | `id` (UUID, PK), `tenant_id` (UUID, FK \-\> profiles), `room_id` (UUID, FK \-\> rooms), `branch_id` (UUID, FK \-\> branches), `title` (TEXT), `description` (TEXT), `photo_url` (TEXT), `status` (ENUM: `OPEN`, `IN_PROGRESS`, `RESOLVED`), `manager_note` (TEXT), `created_at` (TIMESTAMPTZ), `updated_at` (TIMESTAMPTZ) |
| `announcements` | `id` (UUID, PK), `branch_id` (UUID, FK \-\> branches, nullable \= semua cabang), `title` (TEXT), `content` (TEXT), `created_by` (UUID, FK \-\> profiles), `created_at` (TIMESTAMPTZ) |
| `local_umkm` | `id` (UUID, PK), `branch_id` (UUID, FK \-\> branches), `name` (TEXT), `category` (TEXT), `address` (TEXT), `whatsapp_number` (TEXT, nullable), `maps_url` (TEXT, nullable), `created_at` (TIMESTAMPTZ) |
| `notifications` | `id` (UUID, PK), `user_id` (UUID, FK \-\> profiles), `title` (TEXT), `message` (TEXT), `is_read` (BOOLEAN, default false), `wa_sent` (BOOLEAN, default false), `created_at` (TIMESTAMPTZ) |

## **4.2. Kebijakan Keamanan (Row Level Security / RLS)**

* **Admin:** Memiliki akses baca dan tulis ke seluruh baris pada semua tabel.  
* **Pengelola (Manager):** Hanya dapat mengakses data kamar, penghuni, kontrak, komplain, pengumuman, dan UMKM sesuai cabang yang ditugaskan (`branch_id`), serta tidak memiliki akses ke endpoint atau view laporan agregasi keuangan Admin.  
* **Penghuni (Tenant):** Hanya dapat membaca dan memperbarui data yang terkait langsung dengan `auth.uid()` miliknya (profil sendiri, kontrak sendiri, invoice sendiri, komplain sendiri, notifikasi sendiri). Untuk `announcements`, penghuni hanya dapat membaca pengumuman untuk cabangnya (`branch_id` miliknya atau `NULL`). Khusus **`local_umkm`**, seluruh penghuni dari Kost SCI 1–4 dapat membaca daftar UMKM lintas cabang di area sekitar (dengan urutan prioritas cabang tempat tinggalnya), sementara hak `INSERT`/`UPDATE`/`DELETE` tetap khusus Admin dan Pengelola.  
* **Storage Bucket (`ktp-documents` & `complaint-photos`):** Disetel sebagai Private Bucket dengan akses berbasis signed URL agar foto KTP penghuni tidak dapat diakses publik secara sembarangan.

# **5\. Spesifikasi Teknis & Arsitektur**

* **Framework:** Next.js (App Router, TypeScript) — ringan, modern, mendukung Server Actions & API Routes dalam satu proyek.  
* **Styling & UI:** Tailwind CSS \+ shadcn/ui (komponen modern, aksesibel, mobile-first).  
* **PWA (Progressive Web App):** Menggunakan `manifest.ts` / `manifest.json` dan ikon aplikasi agar pengguna Android/iOS dapat memasang aplikasi lewat "Add to Home Screen".  
* **Database, Auth & Storage:** Supabase (PostgreSQL, Supabase Auth, Supabase Storage).  
* **Payment Gateway:** Midtrans Snap API (Sandbox Mode untuk pengembangan & demo).  
* **PDF Generator:** `@react-pdf/renderer` atau `pdf-lib` untuk membuat Surat Perjanjian Sewa secara dinamis.  
* **Scheduled Jobs:** Vercel Cron Jobs atau Supabase `pg_cron` (jalan setiap pukul 08.00 WIB).  
* **Deployment:** Vercel (Frontend & API) \+ Supabase Cloud (Free Tier untuk tahap demo, mudah dimigrasi ke VPS/hosting pemilik kost saat rilis produksi).

# **6\. Roadmap Pengembangan (4 Fase untuk Antigravity)**

## **Fase 1 — Pondasi, PWA, Database & Multi-Role Auth**

* Inisialisasi proyek Next.js \+ Tailwind CSS \+ shadcn/ui \+ konfigurasi PWA.  
* Setup migrasi skema SQL Supabase, Enum, Trigger pembuatan profil otomatis, dan kebijakan RLS.  
* Implementasi halaman Login, Middleware proteksi rute berbasis role (`/admin`, `/manager`, `/tenant`), dan mekanisme paksa ganti password saat login pertama.  
* Seeding data awal 4 cabang (Kost SCI 1, 2, 3, 4\) dan akun Admin demo.

## **Fase 2 — Master Data, Onboarding Penghuni & Kontrak PDF**

* CRUD Cabang dan Kamar (tarif 1/3/6/12 bulan & status kamar).  
* Fitur Tambah Penghuni oleh Pengelola (termasuk upload KTP, pembuatan akun via Supabase Admin API, dan tampilan password sementara).  
* Generator Surat Perjanjian Sewa (PDF) dan halaman Kontrak Sewa di dashboard penghuni.

## **Fase 3 — Billing Otomatis, Payment Gateway & Notifikasi**

* Pembuatan invoice sewa otomatis sesuai siklus bayar dan fitur Iuran Sukarela (Dispenser & Gas).  
* Integrasi Midtrans Snap Sandbox \+ endpoint Webhook verifikasi pembayaran otomatis.  
* Pembuatan Cron Job pengingat H-3, H-2, H-1 (In-App Notification \+ Adapter WhatsApp API).

## **Fase 4 — Modul Operasional, Direktori UMKM & Laporan Keuangan**

* Sistem Tiket Komplain dengan upload foto & update status.  
* Alur Pengajuan Checkout oleh penghuni & persetujuan pengelola.  
* Modul Pengumuman Kost dan Direktori UMKM Sekitar dengan tombol chat WA.  
* Dashboard Laporan Keuangan khusus Admin (pemisahan arus kas Sewa vs Iuran Sukarela vs Deposit).

