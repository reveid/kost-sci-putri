'use server'

import { revalidatePath } from 'next/cache'
import { sendNotification } from '@/lib/notifications/adapter'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  formatDateId,
  formatRupiah,
  getTodayWibIso,
  type DepositStatus,
  type UserRole,
} from '@/lib/types'

export interface CheckoutActionResult {
  success: boolean
  error?: string
}

function revalidateCheckoutViews() {
  revalidatePath('/tenant')
  revalidatePath('/tenant/contract')
  revalidatePath('/manager')
  revalidatePath('/manager/rooms')
  revalidatePath('/manager/tenants')
  revalidatePath('/admin')
  revalidatePath('/admin/rooms')
  revalidatePath('/admin/tenants')
  revalidatePath('/admin/reports')
}

/**
 * Penghuni mengajukan berhenti sewa (Checkout).
 * Hanya mengubah `status` -> 'CHECKOUT_REQUESTED' dan `checkout_requested_date`
 * melalui Server Action tervalidasi (tanpa izin UPDATE bebas di RLS untuk tenant).
 */
export async function requestCheckoutAction(input: {
  leaseId: string
  checkoutDate: string
}): Promise<CheckoutActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, role, is_active')
    .eq('id', user.id)
    .single<{
      id: string
      full_name: string
      role: UserRole
      is_active: boolean
    }>()

  if (!profile || !profile.is_active || profile.role !== 'TENANT') {
    return {
      success: false,
      error: 'Hanya penghuni aktif yang dapat mengajukan checkout.',
    }
  }

  const checkoutDate = input.checkoutDate.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkoutDate)) {
    return { success: false, error: 'Format tanggal rencana keluar tidak valid.' }
  }

  const todayWib = getTodayWibIso()
  if (checkoutDate < todayWib) {
    return {
      success: false,
      error: 'Tanggal rencana keluar tidak boleh sebelum hari ini.',
    }
  }

  const admin = createAdminClient()

  const { data: lease, error: leaseError } = await admin
    .from('leases')
    .select('id, tenant_id, branch_id, status, rooms (room_number), branches (name)')
    .eq('id', input.leaseId)
    .single<{
      id: string
      tenant_id: string
      branch_id: string
      status: string
      rooms: { room_number: string } | null
      branches: { name: string } | null
    }>()

  if (leaseError || !lease || lease.tenant_id !== user.id) {
    return { success: false, error: 'Kontrak sewa tidak ditemukan.' }
  }

  if (lease.status !== 'ACTIVE') {
    return {
      success: false,
      error: 'Kontrak ini sudah dalam proses checkout atau telah berakhir.',
    }
  }

  const { error: updateError } = await admin
    .from('leases')
    .update({
      status: 'CHECKOUT_REQUESTED',
      checkout_requested_date: checkoutDate,
    })
    .eq('id', lease.id)
    .eq('tenant_id', user.id)
    .eq('status', 'ACTIVE')

  if (updateError) {
    return {
      success: false,
      error: updateError.message || 'Gagal mengajukan berhenti sewa.',
    }
  }

  // Kirim notifikasi In-App ke Admin & Pengelola cabang terkait
  const { data: staffList } = await admin
    .from('profiles')
    .select('id, phone, role, branch_id')
    .eq('is_active', true)
    .in('role', ['ADMIN', 'MANAGER'])

  const recipients = (staffList ?? []).filter(
    (s) =>
      s.role === 'ADMIN' ||
      (s.role === 'MANAGER' && s.branch_id === lease.branch_id)
  )

  const branchName = lease.branches?.name ?? 'Kost SCI'
  const roomNum = lease.rooms?.room_number ?? '-'

  await Promise.all(
    recipients.map((staff) =>
      sendNotification({
        userId: staff.id,
        phone: staff.phone,
        title: `Pengajuan Checkout — Kamar ${roomNum}`,
        message: `${profile.full_name || 'Penghuni'} (${branchName} Kamar ${roomNum}) mengajukan berhenti sewa dengan rencana keluar pada ${formatDateId(checkoutDate)}.`,
      })
    )
  )

  revalidateCheckoutViews()
  return { success: true }
}

/**
 * Admin / Pengelola cabang memverifikasi dan menyelesaikan proses Checkout:
 * - leases.status -> 'ENDED' (+ deposit_status)
 * - rooms.status -> 'AVAILABLE'
 * - profiles.is_active -> false
 * - Kirim notifikasi In-App ke penghuni
 */
export async function approveCheckoutAction(input: {
  leaseId: string
  depositResolution: 'NONE' | 'REFUNDED' | 'DEDUCTED'
}): Promise<CheckoutActionResult> {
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
      error: 'Anda tidak memiliki izin menyetujui checkout.',
    }
  }

  const admin = createAdminClient()

  const { data: lease, error: leaseError } = await admin
    .from('leases')
    .select(
      `
      id,
      tenant_id,
      room_id,
      branch_id,
      status,
      deposit_amount,
      deposit_status,
      branches (name, is_deposit_enabled),
      rooms (room_number),
      profiles (full_name, phone)
    `
    )
    .eq('id', input.leaseId)
    .single<{
      id: string
      tenant_id: string
      room_id: string
      branch_id: string
      status: string
      deposit_amount: number
      deposit_status: DepositStatus
      branches: { name: string; is_deposit_enabled: boolean } | null
      rooms: { room_number: string } | null
      profiles: { full_name: string; phone: string | null } | null
    }>()

  if (leaseError || !lease) {
    return { success: false, error: 'Data kontrak tidak ditemukan.' }
  }

  if (
    actor.role === 'MANAGER' &&
    (!actor.branch_id || lease.branch_id !== actor.branch_id)
  ) {
    return {
      success: false,
      error: 'Anda hanya dapat memproses checkout penghuni di cabang Anda.',
    }
  }

  if (lease.status !== 'CHECKOUT_REQUESTED') {
    return {
      success: false,
      error: 'Kontrak ini tidak sedang dalam status Pengajuan Checkout.',
    }
  }

  const hasDeposit =
    lease.deposit_amount > 0 || Boolean(lease.branches?.is_deposit_enabled)

  let finalDepositStatus: DepositStatus = 'NONE'
  if (hasDeposit && lease.deposit_amount > 0) {
    if (
      input.depositResolution !== 'REFUNDED' &&
      input.depositResolution !== 'DEDUCTED'
    ) {
      return {
        success: false,
        error: 'Pilih penyelesaian deposit (Dikembalikan atau Dipotong).',
      }
    }
    finalDepositStatus = input.depositResolution
  } else if (
    hasDeposit &&
    (input.depositResolution === 'REFUNDED' ||
      input.depositResolution === 'DEDUCTED')
  ) {
    finalDepositStatus = input.depositResolution
  }

  // 1. Ubah status kontrak menjadi ENDED + deposit_status
  const { error: leaseUpdateError } = await admin
    .from('leases')
    .update({
      status: 'ENDED',
      deposit_status: finalDepositStatus,
    })
    .eq('id', lease.id)

  if (leaseUpdateError) {
    return {
      success: false,
      error: `Gagal mengakhiri kontrak: ${leaseUpdateError.message}`,
    }
  }

  // 2. Kembalikan status kamar menjadi AVAILABLE
  const { error: roomUpdateError } = await admin
    .from('rooms')
    .update({ status: 'AVAILABLE' })
    .eq('id', lease.room_id)

  if (roomUpdateError) {
    return {
      success: false,
      error: `Kontrak berakhir, tetapi gagal memperbarui status kamar: ${roomUpdateError.message}`,
    }
  }

  // 3. Nonaktifkan akun penghuni agar tidak ditagih lagi di periode berikutnya
  const { error: profileUpdateError } = await admin
    .from('profiles')
    .update({ is_active: false })
    .eq('id', lease.tenant_id)

  if (profileUpdateError) {
    return {
      success: false,
      error: `Kontrak & kamar diperbarui, tetapi gagal menonaktifkan profil: ${profileUpdateError.message}`,
    }
  }

  // 4. Kirim notifikasi In-App bahwa checkout selesai
  const branchName = lease.branches?.name ?? 'Kost SCI Putri'
  const roomNum = lease.rooms?.room_number ?? '-'
  let depositMsg = ''
  if (lease.deposit_amount > 0) {
    depositMsg =
      finalDepositStatus === 'REFUNDED'
        ? ` Uang deposit sebesar ${formatRupiah(lease.deposit_amount)} berstatus DIKEMBALIKAN.`
        : ` Uang deposit sebesar ${formatRupiah(lease.deposit_amount)} berstatus DIPOTONG sesuai pemeriksaan kamar.`
  }

  await sendNotification({
    userId: lease.tenant_id,
    phone: lease.profiles?.phone,
    title: 'Checkout Selesai — Terima Kasih',
    message: `Proses checkout Anda untuk ${branchName} Kamar ${roomNum} telah disetujui dan selesai.${depositMsg} Terima kasih telah tinggal bersama Kost SCI Putri.`,
  })

  revalidateCheckoutViews()
  return { success: true }
}
