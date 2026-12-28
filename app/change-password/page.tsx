import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ShieldAlert } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { LogoutButton } from '@/components/auth/logout-button'
import { ChangePasswordForm } from './change-password-form'

export const metadata: Metadata = {
  title: 'Ganti Kata Sandi',
}

export default async function ChangePasswordPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#F0EFEB] px-5 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-[#132147] text-[#CBAB58] shadow-md">
            <ShieldAlert className="size-7" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#132147]">
              Wajib Ganti Kata Sandi
            </h1>
            <p className="mt-0.5 text-sm text-[#5B6478]">{user.email}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-7 sm:p-8 shadow-sm">
          <div className="mb-6 space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
              Keamanan Akun
            </p>
            <h2 className="text-xl font-semibold tracking-tight text-[#132147]">
              Buat Kata Sandi Pribadi
            </h2>
            <p className="text-sm text-[#5B6478]">
              Anda masuk menggunakan kata sandi sementara. Buat kata sandi baru
              minimal 8 karakter sebelum membuka dashboard.
            </p>
          </div>

          <ChangePasswordForm />

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-xs text-[#5B6478]">Ingin ganti akun?</span>
            <LogoutButton variant="ghost" size="sm" label="Keluar" />
          </div>
        </div>
      </div>
    </main>
  )
}
