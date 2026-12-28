'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getDashboardPathByRole, type UserRole } from '@/lib/types'

export interface AuthActionResult {
  success: boolean
  error?: string
  redirectTo?: string
}

export async function loginAction(formData: {
  email: string
  password: string
}): Promise<AuthActionResult> {
  const email = formData.email.trim().toLowerCase()
  const password = formData.password

  if (!email || !password) {
    return {
      success: false,
      error: 'Email dan kata sandi wajib diisi.',
    }
  }

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      success: false,
      error:
        'Konfigurasi Supabase belum diatur. Pastikan file .env.local sudah diisi.',
    }
  }

  const supabase = await createClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error || !data.user) {
    return {
      success: false,
      error: 'Email atau kata sandi salah. Silakan periksa kembali.',
    }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, must_change_password, is_active')
    .eq('id', data.user.id)
    .single()

  if (profileError || !profile) {
    await supabase.auth.signOut()
    return {
      success: false,
      error:
        'Profil akun tidak ditemukan. Pastikan migrasi database sudah dijalankan.',
    }
  }

  if (!profile.is_active) {
    await supabase.auth.signOut()
    return {
      success: false,
      error: 'Akun Anda sedang dinonaktifkan. Hubungi pengelola kost.',
    }
  }

  const redirectTo = profile.must_change_password
    ? '/change-password'
    : getDashboardPathByRole(profile.role as UserRole)

  return {
    success: true,
    redirectTo,
  }
}

export async function changePasswordAction(formData: {
  newPassword: string
  confirmPassword: string
}): Promise<AuthActionResult> {
  const { newPassword, confirmPassword } = formData

  if (!newPassword || newPassword.length < 8) {
    return {
      success: false,
      error: 'Kata sandi baru minimal 8 karakter.',
    }
  }

  if (newPassword !== confirmPassword) {
    return {
      success: false,
      error: 'Konfirmasi kata sandi tidak cocok.',
    }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      success: false,
      error: 'Sesi Anda telah berakhir. Silakan login kembali.',
    }
  }

  const { error: updateAuthError } = await supabase.auth.updateUser({
    password: newPassword,
  })

  if (updateAuthError) {
    return {
      success: false,
      error: updateAuthError.message || 'Gagal memperbarui kata sandi.',
    }
  }

  const { error: updateProfileError } = await supabase
    .from('profiles')
    .update({ must_change_password: false })
    .eq('id', user.id)

  if (updateProfileError) {
    return {
      success: false,
      error:
        'Kata sandi diperbarui, tetapi gagal menyimpan status profil. Silakan coba lagi.',
    }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const role = (profile?.role as UserRole) ?? 'TENANT'

  return {
    success: true,
    redirectTo: getDashboardPathByRole(role),
  }
}

export async function logoutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
