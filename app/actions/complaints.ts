'use server'

import crypto from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { sendNotification } from '@/lib/notifications/adapter'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  getComplaintStatusLabel,
  type ComplaintStatus,
  type UserRole,
} from '@/lib/types'

export interface ComplaintActionResult {
  success: boolean
  error?: string
}

function getSafeImageExt(filename: string, mimeType: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  if (ext && ['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return ext === 'jpeg' ? 'jpg' : ext
  }
  if (mimeType === 'image/png') return 'png'
  if (mimeType === 'image/webp') return 'webp'
  return 'jpg'
}

function revalidateComplaintViews() {
  revalidatePath('/tenant/complaints')
  revalidatePath('/manager/complaints')
  revalidatePath('/admin/complaints')
  revalidatePath('/tenant')
  revalidatePath('/manager')
  revalidatePath('/admin')
}

export async function createComplaintAction(
  formData: FormData
): Promise<ComplaintActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, branch_id, is_active')
    .eq('id', user.id)
    .single<{
      id: string
      full_name: string
      role: UserRole
      branch_id: string | null
      is_active: boolean
    }>()

  if (!profile || !profile.is_active || profile.role !== 'TENANT') {
    return {
      success: false,
      error: 'Hanya penghuni aktif yang dapat membuat tiket komplain.',
    }
  }

  const title = String(formData.get('title') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const photoFile = formData.get('photo_file') as File | null

  if (!title || title.length < 3) {
    return { success: false, error: 'Judul laporan minimal 3 karakter.' }
  }
  if (!description || description.length < 5) {
    return { success: false, error: 'Deskripsi kerusakan minimal 5 karakter.' }
  }

  // Ambil kontrak aktif penghuni untuk mendapatkan room_id dan branch_id
  const { data: activeLease } = await supabase
    .from('leases')
    .select('id, room_id, branch_id, rooms (room_number), branches (name)')
    .eq('tenant_id', user.id)
    .in('status', ['ACTIVE', 'CHECKOUT_REQUESTED'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<{
      id: string
      room_id: string
      branch_id: string
      rooms: { room_number: string } | null
      branches: { name: string } | null
    }>()

  if (!activeLease) {
    return {
      success: false,
      error: 'Anda belum memiliki kontrak kamar aktif untuk melapor kerusakan.',
    }
  }

  if (photoFile && photoFile.size > 0) {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowedMimes.includes(photoFile.type)) {
      return {
        success: false,
        error: 'Format foto kerusakan harus JPG, PNG, atau WebP.',
      }
    }
    if (photoFile.size > 5 * 1024 * 1024) {
      return { success: false, error: 'Ukuran foto maksimal 5 MB.' }
    }
  }

  const admin = createAdminClient()
  let uploadedPhotoPath: string | null = null

  try {
    if (photoFile && photoFile.size > 0) {
      const ext = getSafeImageExt(photoFile.name, photoFile.type)
      const rand = crypto.randomInt(1000, 9999)
      const storagePath = `${user.id}/${Date.now()}-${rand}.${ext}`
      const buffer = Buffer.from(await photoFile.arrayBuffer())

      const { error: uploadError } = await admin.storage
        .from('complaint-photos')
        .upload(storagePath, buffer, {
          contentType: photoFile.type,
          upsert: false,
        })

      if (uploadError) {
        throw new Error(
          `Gagal mengunggah foto ke complaint-photos: ${uploadError.message}`
        )
      }
      uploadedPhotoPath = storagePath
    }

    const { error: insertError } = await admin.from('complaints').insert({
      tenant_id: user.id,
      room_id: activeLease.room_id,
      branch_id: activeLease.branch_id,
      title,
      description,
      photo_url: uploadedPhotoPath,
      status: 'OPEN',
    })

    if (insertError) {
      throw new Error(`Gagal menyimpan tiket komplain: ${insertError.message}`)
    }

    // Kirim notifikasi In-App ke semua ADMIN & MANAGER cabang terkait
    const { data: staffList } = await admin
      .from('profiles')
      .select('id, phone, role, branch_id')
      .eq('is_active', true)
      .in('role', ['ADMIN', 'MANAGER'])

    const recipients = (staffList ?? []).filter(
      (s) =>
        s.role === 'ADMIN' ||
        (s.role === 'MANAGER' && s.branch_id === activeLease.branch_id)
    )

    const branchName = activeLease.branches?.name ?? 'Kost SCI'
    const roomNum = activeLease.rooms?.room_number ?? '-'

    await Promise.all(
      recipients.map((staff) =>
        sendNotification({
          userId: staff.id,
          phone: staff.phone,
          title: `Laporan Kerusakan Baru — Kamar ${roomNum}`,
          message: `${profile.full_name || 'Penghuni'} (${branchName} Kamar ${roomNum}) melaporkan: "${title}".`,
        })
      )
    )

    revalidateComplaintViews()
    return { success: true }
  } catch (err) {
    if (uploadedPhotoPath) {
      await admin.storage.from('complaint-photos').remove([uploadedPhotoPath])
    }
    return {
      success: false,
      error:
        err instanceof Error ? err.message : 'Gagal membuat tiket komplain.',
    }
  }
}

export async function updateComplaintAction(input: {
  complaintId: string
  status: ComplaintStatus
  managerNote: string
}): Promise<ComplaintActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' }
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
      success: false,
      error: 'Anda tidak memiliki izin memperbarui status komplain.',
    }
  }

  const validStatuses: ComplaintStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED']
  if (!validStatuses.includes(input.status)) {
    return { success: false, error: 'Status komplain tidak valid.' }
  }

  const admin = createAdminClient()

  const { data: complaint, error: fetchError } = await admin
    .from('complaints')
    .select('id, tenant_id, branch_id, title')
    .eq('id', input.complaintId)
    .single<{
      id: string
      tenant_id: string
      branch_id: string
      title: string
    }>()

  if (fetchError || !complaint) {
    return { success: false, error: 'Tiket komplain tidak ditemukan.' }
  }

  if (
    actor.role === 'MANAGER' &&
    (!actor.branch_id || complaint.branch_id !== actor.branch_id)
  ) {
    return {
      success: false,
      error: 'Anda hanya dapat menangani komplain di cabang Anda.',
    }
  }

  const trimmedNote = input.managerNote.trim()

  const { error: updateError } = await admin
    .from('complaints')
    .update({
      status: input.status,
      manager_note: trimmedNote || null,
    })
    .eq('id', complaint.id)

  if (updateError) {
    return {
      success: false,
      error: updateError.message || 'Gagal memperbarui tiket komplain.',
    }
  }

  // Kirim notifikasi In-App ke penghuni terkait
  const { data: tenantProfile } = await admin
    .from('profiles')
    .select('phone')
    .eq('id', complaint.tenant_id)
    .maybeSingle<{ phone: string | null }>()

  const statusText = getComplaintStatusLabel(input.status)
  const notePart = trimmedNote ? ` Catatan pengelola: "${trimmedNote}"` : ''

  await sendNotification({
    userId: complaint.tenant_id,
    phone: tenantProfile?.phone,
    title: `Update Komplain: ${statusText}`,
    message: `Tiket "${complaint.title}" kini berstatus ${statusText}.${notePart}`,
  })

  revalidateComplaintViews()
  return { success: true }
}

export async function getComplaintPhotoUrlAction(
  photoPath: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Sesi berakhir.' }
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
    return { success: false, error: 'Akun tidak aktif.' }
  }

  const admin = createAdminClient()

  if (profile.role === 'TENANT' && !photoPath.startsWith(`${user.id}/`)) {
    return { success: false, error: 'Akses foto ditolak.' }
  }

  if (profile.role === 'MANAGER') {
    const { data: matchingComplaint } = await admin
      .from('complaints')
      .select('id, branch_id')
      .eq('photo_url', photoPath)
      .limit(1)
      .maybeSingle<{ id: string; branch_id: string }>()

    if (
      !matchingComplaint ||
      !profile.branch_id ||
      matchingComplaint.branch_id !== profile.branch_id
    ) {
      return {
        success: false,
        error: 'Anda hanya dapat melihat foto komplain di cabang Anda.',
      }
    }
  }

  const { data, error } = await admin.storage
    .from('complaint-photos')
    .createSignedUrl(photoPath, 300)

  if (error || !data?.signedUrl) {
    return {
      success: false,
      error: error?.message || 'Gagal memuat foto komplain.',
    }
  }

  return { success: true, url: data.signedUrl }
}
