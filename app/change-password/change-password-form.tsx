'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { changePasswordAction } from '@/app/actions/auth'

export function ChangePasswordForm() {
  const router = useRouter()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (newPassword.length < 8) {
      toast.error('Kata sandi baru minimal 8 karakter.')
      return
    }

    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi kata sandi tidak cocok.')
      return
    }

    startTransition(async () => {
      const result = await changePasswordAction({
        newPassword,
        confirmPassword,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal mengganti kata sandi.')
        return
      }

      toast.success('Kata sandi berhasil diperbarui! Selamat datang.')
      router.push(result.redirectTo ?? '/')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="newPassword" className="text-[#132147] font-medium">
          Kata Sandi Baru
        </Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="newPassword"
            name="newPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Minimal 8 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={isPending}
            minLength={8}
            required
            className="h-11 rounded-xl border-slate-200 bg-white pl-10 pr-10 text-sm focus-visible:border-[#CBAB58] focus-visible:ring-[#CBAB58]/25"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#132147]"
            aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirmPassword" className="text-[#132147] font-medium">
          Konfirmasi Kata Sandi Baru
        </Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Ulangi kata sandi baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isPending}
            minLength={8}
            required
            className="h-11 rounded-xl border-slate-200 bg-white pl-10 text-sm focus-visible:border-[#CBAB58] focus-visible:ring-[#CBAB58]/25"
          />
        </div>
      </div>

      <Button
        type="submit"
        size="lg"
        className="mt-2 h-11 w-full rounded-xl bg-[#132147] text-white shadow-sm hover:bg-[#1b2e63]"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>Menyimpan...</span>
          </>
        ) : (
          <>
            <KeyRound className="size-4 text-[#CBAB58]" />
            <span>Simpan Kata Sandi Baru</span>
          </>
        )}
      </Button>
    </form>
  )
}
