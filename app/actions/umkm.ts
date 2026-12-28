'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import {
  isValidHttpUrl,
  normalizeWhatsAppNumber,
  type UserRole,
} from '@/lib/types'

export interface UmkmActionResult {
  success: boolean
  error?: string
}

async function getStaffActor() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      supabase,
      actor: null,
      error: 'Sesi berakhir. Silakan login kembali.',
    }
  }

  const { data: actor } = await supabase
    .from('profiles')
    .select('id, role, branch_id, is_active')
    .eq('id', user.id)
    .single<{
      id: string
      role: UserRole
      branch_id: string | null
      is_active: boolean
    }>()

  if (
    !actor ||
    !actor.is_active ||
    (actor.role !== 'ADMIN' && actor.role !== 'MANAGER')
  ) {
    return {
      supabase,
      actor: null,
      error: 'Anda tidak memiliki izin mengelola direktori UMKM.',
    }
  }

  return { supabase, actor, error: null }
}

function revalidateUmkmViews() {
  revalidatePath('/admin/umkm')
  revalidatePath('/manager/umkm')
  revalidatePath('/tenant/umkm')
}

export async function upsertUmkmAction(input: {
  id?: string
  branchId: string
  name: string
  category: string
  address: string
  whatsappNumber: string
  mapsUrl: string
}): Promise<UmkmActionResult> {
  const { supabase, actor, error: authError } = await getStaffActor()
  if (authError || !actor) {
    return { success: false, error: authError ?? 'Tidak memiliki akses.' }
  }

  const name = input.name.trim()
  const category = input.category.trim()
  const address = input.address.trim()
  const normalizedWa = normalizeWhatsAppNumber(input.whatsappNumber)
  const cleanMapsUrl = input.mapsUrl.trim()

  if (!name) {
    return { success: false, error: 'Nama usaha wajib diisi.' }
  }
  if (!category) {
    return { success: false, error: 'Kategori usaha wajib dipilih.' }
  }

  // Validasi protokol aman untuk Link Google Maps (hanya http:// atau https://)
  if (cleanMapsUrl && !isValidHttpUrl(cleanMapsUrl)) {
    return {
      success: false,
      error:
        'Link Google Maps tidak valid. Pastikan diawali dengan https:// atau http://.',
    }
  }

  // Minimal salah satu dari No. WhatsApp atau Link Google Maps wajib diisi
  if (!normalizedWa && !cleanMapsUrl) {
    return {
      success: false,
      error:
        'Minimal salah satu dari No. WhatsApp atau Link Google Maps wajib diisi.',
    }
  }

  const branchId =
    actor.role === 'MANAGER' ? (actor.branch_id ?? '') : input.branchId

  if (!branchId) {
    return { success: false, error: 'Cabang kost wajib dipilih.' }
  }

  const payload = {
    branch_id: branchId,
    name,
    category,
    address: address || null,
    whatsapp_number: normalizedWa || null,
    maps_url: cleanMapsUrl || null,
  }

  if (input.id) {
    let query = supabase.from('local_umkm').update(payload).eq('id', input.id)

    if (actor.role === 'MANAGER' && actor.branch_id) {
      query = query.eq('branch_id', actor.branch_id)
    }

    const { error } = await query
    if (error) {
      return {
        success: false,
        error: error.message || 'Gagal memperbarui data UMKM.',
      }
    }
  } else {
    const { error } = await supabase.from('local_umkm').insert(payload)
    if (error) {
      return {
        success: false,
        error: error.message || 'Gagal menambahkan data UMKM.',
      }
    }
  }

  revalidateUmkmViews()
  return { success: true }
}

export async function deleteUmkmAction(id: string): Promise<UmkmActionResult> {
  const { supabase, actor, error: authError } = await getStaffActor()
  if (authError || !actor) {
    return { success: false, error: authError ?? 'Tidak memiliki akses.' }
  }

  let query = supabase.from('local_umkm').delete().eq('id', id)
  if (actor.role === 'MANAGER' && actor.branch_id) {
    query = query.eq('branch_id', actor.branch_id)
  }

  const { error } = await query
  if (error) {
    return {
      success: false,
      error: error.message || 'Gagal menghapus data UMKM.',
    }
  }

  revalidateUmkmViews()
  return { success: true }
}
