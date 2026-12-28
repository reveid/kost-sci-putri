'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export interface ActionResult {
  success: boolean
  error?: string
}

async function assertAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { supabase, error: 'Sesi telah berakhir. Silakan login kembali.' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single()

  if (!profile || !profile.is_active || profile.role !== 'ADMIN') {
    return { supabase, error: 'Hanya Admin yang dapat mengubah data cabang.' }
  }

  return { supabase, error: null }
}

export async function updateBranchAction(input: {
  id: string
  name: string
  address: string
  is_deposit_enabled: boolean
}): Promise<ActionResult> {
  const { supabase, error: authError } = await assertAdmin()
  if (authError) return { success: false, error: authError }

  const name = input.name.trim()
  const address = input.address.trim()

  if (!name) {
    return { success: false, error: 'Nama cabang tidak boleh kosong.' }
  }

  const { error } = await supabase
    .from('branches')
    .update({
      name,
      address: address || null,
      is_deposit_enabled: input.is_deposit_enabled,
    })
    .eq('id', input.id)

  if (error) {
    if (error.code === '23505') {
      return { success: false, error: 'Nama cabang sudah digunakan.' }
    }
    return { success: false, error: error.message || 'Gagal memperbarui cabang.' }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/branches')
  revalidatePath('/admin/rooms')
  revalidatePath('/admin/tenants')
  revalidatePath('/manager')
  revalidatePath('/manager/rooms')
  revalidatePath('/manager/tenants')

  return { success: true }
}

export async function toggleBranchDepositAction(
  branchId: string,
  enabled: boolean
): Promise<ActionResult> {
  const { supabase, error: authError } = await assertAdmin()
  if (authError) return { success: false, error: authError }

  const { error } = await supabase
    .from('branches')
    .update({ is_deposit_enabled: enabled })
    .eq('id', branchId)

  if (error) {
    return {
      success: false,
      error: error.message || 'Gagal mengubah pengaturan deposit.',
    }
  }

  revalidatePath('/admin/branches')
  revalidatePath('/admin/tenants')
  revalidatePath('/manager/tenants')

  return { success: true }
}
