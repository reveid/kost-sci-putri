'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { RoomStatus, UserRole } from '@/lib/types'

export interface RoomActionResult {
  success: boolean
  error?: string
}

async function getActor() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { supabase, profile: null, error: 'Sesi berakhir. Silakan login kembali.' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, branch_id, is_active')
    .eq('id', user.id)
    .single<{
      id: string
      role: UserRole
      branch_id: string | null
      is_active: boolean
    }>()

  if (!profile || !profile.is_active) {
    return { supabase, profile: null, error: 'Akun Anda tidak aktif.' }
  }

  return { supabase, profile, error: null }
}

function revalidateRoomViews() {
  revalidatePath('/admin')
  revalidatePath('/admin/branches')
  revalidatePath('/admin/rooms')
  revalidatePath('/admin/tenants')
  revalidatePath('/manager')
  revalidatePath('/manager/rooms')
  revalidatePath('/manager/tenants')
}

export async function upsertRoomAction(input: {
  id?: string
  branch_id: string
  room_number: string
  floor: number
  price_1m: number
  price_3m: number
  price_6m: number
  price_12m: number
  status: RoomStatus
}): Promise<RoomActionResult> {
  const { supabase, profile, error: authError } = await getActor()
  if (authError || !profile) {
    return { success: false, error: authError ?? 'Tidak memiliki akses.' }
  }

  if (profile.role !== 'ADMIN') {
    return {
      success: false,
      error: 'Hanya Admin yang dapat menambah atau mengubah tarif kamar.',
    }
  }

  const roomNumber = input.room_number.trim()
  if (!roomNumber) {
    return { success: false, error: 'Nomor kamar wajib diisi.' }
  }
  if (!input.branch_id) {
    return { success: false, error: 'Cabang wajib dipilih.' }
  }

  const payload = {
    branch_id: input.branch_id,
    room_number: roomNumber,
    floor: Math.max(1, Math.floor(Number(input.floor) || 1)),
    price_1m: Math.max(0, Math.floor(Number(input.price_1m) || 0)),
    price_3m: Math.max(0, Math.floor(Number(input.price_3m) || 0)),
    price_6m: Math.max(0, Math.floor(Number(input.price_6m) || 0)),
    price_12m: Math.max(0, Math.floor(Number(input.price_12m) || 0)),
    status: input.status,
  }

  if (input.id) {
    const { error } = await supabase
      .from('rooms')
      .update(payload)
      .eq('id', input.id)

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `Nomor kamar ${roomNumber} sudah terdaftar di cabang ini.`,
        }
      }
      return { success: false, error: error.message || 'Gagal mengubah kamar.' }
    }
  } else {
    const { error } = await supabase.from('rooms').insert(payload)

    if (error) {
      if (error.code === '23505') {
        return {
          success: false,
          error: `Nomor kamar ${roomNumber} sudah terdaftar di cabang ini.`,
        }
      }
      return { success: false, error: error.message || 'Gagal menambah kamar.' }
    }
  }

  revalidateRoomViews()
  return { success: true }
}

export async function updateRoomStatusAction(
  roomId: string,
  status: RoomStatus
): Promise<RoomActionResult> {
  const { supabase, profile, error: authError } = await getActor()
  if (authError || !profile) {
    return { success: false, error: authError ?? 'Tidak memiliki akses.' }
  }

  if (profile.role !== 'ADMIN' && profile.role !== 'MANAGER') {
    return {
      success: false,
      error: 'Anda tidak memiliki izin mengubah status kamar.',
    }
  }

  const validStatuses: RoomStatus[] = ['AVAILABLE', 'OCCUPIED', 'MAINTENANCE']
  if (!validStatuses.includes(status)) {
    return { success: false, error: 'Status kamar tidak valid.' }
  }

  let query = supabase.from('rooms').update({ status }).eq('id', roomId)

  if (profile.role === 'MANAGER') {
    if (!profile.branch_id) {
      return {
        success: false,
        error: 'Akun pengelola belum terhubung ke cabang mana pun.',
      }
    }
    query = query.eq('branch_id', profile.branch_id)
  }

  const { error } = await query
  if (error) {
    return {
      success: false,
      error: error.message || 'Gagal memperbarui status kamar.',
    }
  }

  revalidateRoomViews()
  return { success: true }
}
