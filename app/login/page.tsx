import type { Metadata } from 'next'
import {
  AlertCircle,
  Building2,
  FileCheck2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { LoginForm } from './login-form'

export const metadata: Metadata = {
  title: 'Masuk',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams
  const isEnvMissing =
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  return (
    <main className="grid min-h-dvh lg:grid-cols-12 bg-[#F0EFEB]">
      {/* Desktop Left Visual Panel — Deep Navy & Warm Gold */}
      <section className="relative hidden lg:col-span-6 xl:col-span-7 lg:flex flex-col justify-between overflow-hidden bg-[#132147] p-12 xl:p-16 text-white">
        {/* Subtle decorative ambient accents */}
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-[#CBAB58]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-white/5 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(#CBAB58 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Top Brand Mark */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-[#CBAB58]/40 backdrop-blur-sm">
            <Building2 className="size-5 text-[#CBAB58]" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">
              Kost SCI Putri
            </p>
            <p className="text-xs tracking-wide text-slate-300">
              BOUTIQUE RESIDENCE MANAGEMENT
            </p>
          </div>
        </div>

        {/* Center Hero Typography */}
        <div className="relative z-10 max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#CBAB58]/35 bg-[#CBAB58]/10 px-3.5 py-1.5 text-xs font-medium text-[#E8D296]">
            <Sparkles className="size-3.5 text-[#CBAB58]" />
            <span>Kost SCI 1 • SCI 2 • SCI 3 • SCI 4</span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-semibold tracking-tight leading-[1.15] text-white">
            Kost SCI Putri —{' '}
            <span className="text-[#CBAB58]">Hunian Nyaman &amp; Terpadu</span>
          </h1>

          <p className="text-base leading-relaxed text-slate-300">
            Platform manajemen hunian modern untuk mengelola kamar, kontrak sewa
            digital, penagihan berkala, dan layanan penghuni di seluruh cabang
            Kost SCI Putri dalam satu ekosistem yang elegan.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xs">
              <FileCheck2 className="size-5 text-[#CBAB58] mb-2.5" />
              <p className="text-sm font-medium text-white">
                Kontrak Sewa Digital
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Penerbitan perjanjian sewa PDF otomatis yang transparan bagi
                setiap penghuni.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xs">
              <ShieldCheck className="size-5 text-[#CBAB58] mb-2.5" />
              <p className="text-sm font-medium text-white">
                Akses Terisolasi &amp; Aman
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Hak akses terpisah untuk Pemilik, Pengelola cabang, dan Penghuni
                aktif.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Legal / Brand Line */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-slate-400">
          <span>© {new Date().getFullYear()} Kost SCI Putri</span>
          <span className="text-[#CBAB58]/90">Progressive Web App</span>
        </div>
      </section>

      {/* Right Form Panel — Soft Cloud background + Crisp White Card */}
      <section className="lg:col-span-6 xl:col-span-5 flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3 lg:hidden">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-[#132147] text-[#CBAB58] shadow-md">
              <Building2 className="size-7" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#132147]">
                Kost SCI Putri
              </h1>
              <p className="mt-0.5 text-sm text-[#5B6478]">
                Hunian Nyaman &amp; Terpadu • SCI 1 – 4
              </p>
            </div>
          </div>

          {isEnvMissing && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <p className="font-semibold">Konfigurasi Supabase belum diisi</p>
                <p className="mt-0.5 text-amber-800">
                  Salin <code className="font-mono">.env.example</code> menjadi{' '}
                  <code className="font-mono">.env.local</code> dan isi kredensial
                  Supabase Anda.
                </p>
              </div>
            </div>
          )}

          {params.error === 'inactive' && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <p>
                Akun Anda sedang nonaktif atau profil belum tersedia. Silakan
                hubungi Pengelola Kost SCI Putri.
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200/70 bg-white p-7 sm:p-8 shadow-sm transition-all hover:shadow-md">
            <div className="mb-6 space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
                Portal Akses
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#132147]">
                Selamat Datang
              </h2>
              <p className="text-sm text-[#5B6478]">
                Masuk dengan email dan kata sandi akun Kost SCI Putri Anda.
              </p>
            </div>

            <LoginForm />
          </div>

          <p className="text-center text-xs leading-relaxed text-[#5B6478]">
            Penghuni baru? Akun Anda dibuat langsung oleh Pengelola cabang saat
            proses check-in.
          </p>
        </div>
      </section>
    </main>
  )
}
