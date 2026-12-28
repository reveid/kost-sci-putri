'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { loginAction } from '@/app/actions/auth'

export function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    startTransition(async () => {
      const result = await loginAction({ email, password })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal masuk ke akun.')
        return
      }

      toast.success('Selamat datang kembali di Kost SCI Putri.')
      router.push(result.redirectTo ?? '/')
      router.refresh()
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email" className="text-[#132147] font-medium">
          Alamat Email
        </Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nama@kostsci.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isPending}
            required
            className="h-11 rounded-xl border-slate-200 bg-white pl-10 text-sm focus-visible:border-[#CBAB58] focus-visible:ring-[#CBAB58]/25"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="text-[#132147] font-medium">
          Kata Sandi
        </Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi Anda"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isPending}
            required
            className="h-11 rounded-xl border-slate-200 bg-white pl-10 pr-10 text-sm focus-visible:border-[#CBAB58] focus-visible:ring-[#CBAB58]/25"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-[#132147]"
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

      <Button
        type="submit"
        size="lg"
        className="mt-2 h-11 w-full rounded-xl bg-[#132147] text-white shadow-sm transition-all hover:bg-[#1b2e63] hover:shadow-md"
        disabled={isPending}
      >
        {isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>Memverifikasi Akun...</span>
          </>
        ) : (
          <>
            <span>Masuk ke Portal</span>
            <ArrowRight className="size-4 text-[#CBAB58]" />
          </>
        )}
      </Button>
    </form>
  )
}
