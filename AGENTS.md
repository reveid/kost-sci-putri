<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Design System & Estetika UI (Boutique Living Modern)
- **Konsep Visual:** Bersih, elegan, lapang (*generous whitespace*), bergaya aplikasi manajemen properti/hotel butik modern. Hindari tampilan dashboard admin standar yang kaku dan penuh garis tebal.
- **Palet Warna:**
  - Primary (Brand & Sidebar/Header): Deep Navy `#132147`
  - Accent (Highlight, Badge Premium, CTA Sekunder): Warm Gold `#CBAB58`
  - Background Halaman: Soft Cloud `#F0EFEB` (jangan pakai putih polos `#FFFFFF` untuk background utama)
  - Surface / Card: Crisp White `#FFFFFF` dengan `rounded-2xl`, border sangat tipis (`border-slate-200/70`), dan shadow halus (`shadow-sm hover:shadow-md transition-all`).
  - Status Badge (Pastel lembut, bukan warna solid mencolok):
    - `AVAILABLE` (Kosong): Emerald pastel (`bg-emerald-50 text-emerald-700 border-emerald-200`)
    - `OCCUPIED` (Terisi): Navy pastel (`bg-slate-100 text-[#132147] border-slate-200`)
    - `MAINTENANCE` (Perbaikan): Amber pastel (`bg-amber-50 text-amber-700 border-amber-200`)
- **Tipografi:** Gunakan `Plus Jakarta Sans` (dari `next/font/google`) untuk seluruh teks. Heading tegas (`tracking-tight font-semibold`), angka harga/statistik wajib pakai `tabular-nums`.
- **Layout Responsif (PWA-First):**
  - **Desktop:** Floating/clean sidebar di kiri (warna Deep Navy `#132147` dengan aksen aktif Warm Gold `#CBAB58`) + top bar minimalis dengan salam personal dan indikator cabang aktif.
  - **Mobile (HP):** Otomatis berubah menjadi **Bottom Navigation Bar** yang nyaman dijempol (seperti aplikasi native), tanpa sidebar yang sempit.
- **Detail Interaksi:** Gunakan `lucide-react` untuk ikon, *skeleton loading* saat ambil data, *empty state* yang rapi dengan ilustrasi/ikon, dan animasi transisi halus pada modal/drawer.