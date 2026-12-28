'use server'

import crypto from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  addMonthsToDateString,
  getRoomPriceByCycle,
  type BillingCycleMonths,
  type Branch,
  type Room,
  type UserRole,
} from '@/lib/types'

export interface OnboardTenantCredentials {
  fullName: string
  email: string
  phone: string
  tempPassword: string
  branchName: string
  roomNumber: string
  billingCycleMonths: BillingCycleMonths
  startDate: string
  nextDueDate: string
  rentAmount: number
  depositAmount: number
  leaseId: string
}

export interface OnboardTenantResult {
  success: boolean
  error?: string
  credentials?: OnboardTenantCredentials
}

function generateTempPassword(): string {
  const digits = crypto.randomInt(1000, 9999)
  return `SCI-${digits}`
}

function generateInvoiceNumber(prefix: 'RENT' | 'DEP'): string {
  const now = new Date()
  const y = now.getUTCFullYear()
  const m = String(now.getUTCMonth() + 1).padStart(2, '0')
  const d = String(now.getUTCDate()).padStart(2, '0')
  const rand = crypto.randomInt(1000, 9999)
  return `INV-${prefix}-${y}${m}${d}-${rand}`
}

function getSafeExtension(filename: string, mimeType: string): string {
  const fromName = filename.split('.').pop()?.toLowerCase()
  if (fromName && ['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(fromName)) {
    return fromName === 'jpeg' ? 'jpg' : fromName
  }
  switch (mimeType) {
    case 'image/png':
      return 'png'
    case 'image/webp':
      return 'webp'
    case 'application/pdf':
      return 'pdf'
    default:
      return 'jpg'
  }
}

export async function onboardTenantAction(
  formData: FormData
): Promise<OnboardTenantResult> {
  // 1. Verifikasi hak akses pemanggil (Admin atau Manager)
  const supabase = await createClient()
  const {
    data: { user: actor },
  } = await supabase.auth.getUser()

  if (!actor) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' }
  }

  const { data: actorProfile } = await supabase
    .from('profiles')
    .select('id, role, branch_id, is_active')
    .eq('id', actor.id)
    .single<{
      id: string
      role: UserRole
      branch_id: string | null
      is_active: boolean
    }>()

  if (
    !actorProfile ||
    !actorProfile.is_active ||
    (actorProfile.role !== 'ADMIN' && actorProfile.role !== 'MANAGER')
  ) {
    return {
      success: false,
      error: 'Anda tidak memiliki izin mendaftarkan penghuni baru.',
    }
  }

  // 2. Parsing & validasi input form
  const fullName = String(formData.get('full_name') ?? '').trim()
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
  const phone = String(formData.get('phone') ?? '').trim()
  const requestedBranchId = String(formData.get('branch_id') ?? '').trim()
  const roomId = String(formData.get('room_id') ?? '').trim()
  const checkInDate = String(formData.get('check_in_date') ?? '').trim()
  const billingCycleRaw = Number(formData.get('billing_cycle_months') ?? 1)
  const depositRaw = Number(formData.get('deposit_amount') ?? 0)
  const ktpFile = formData.get('ktp_file') as File | null

  if (!fullName) {
    return { success: false, error: 'Nama lengkap penghuni wajib diisi.' }
  }
  if (!email || !email.includes('@')) {
    return { success: false, error: 'Alamat email tidak valid.' }
  }
  if (!phone) {
    return { success: false, error: 'Nomor WhatsApp wajib diisi.' }
  }
  if (!roomId || !checkInDate) {
    return {
      success: false,
      error: 'Cabang, kamar, dan tanggal masuk wajib dipilih.',
    }
  }
  if (![1, 3, 6, 12].includes(billingCycleRaw)) {
    return { success: false, error: 'Paket durasi sewa tidak valid.' }
  }
  const billingCycleMonths = billingCycleRaw as BillingCycleMonths

  // Pastikan Manager hanya mendaftarkan ke cabangnya sendiri
  const branchId =
    actorProfile.role === 'MANAGER'
      ? (actorProfile.branch_id ?? '')
      : requestedBranchId

  if (!branchId) {
    return { success: false, error: 'Cabang kost wajib ditentukan.' }
  }

  if (ktpFile && ktpFile.size > 0) {
    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
    ]
    if (!allowedMimeTypes.includes(ktpFile.type)) {
      return {
        success: false,
        error: 'Format foto KTP harus JPG, PNG, WebP, atau PDF.',
      }
    }
    if (ktpFile.size > 5 * 1024 * 1024) {
      return { success: false, error: 'Ukuran file KTP maksimal 5 MB.' }
    }
  }

  const admin = createAdminClient()

  // 3. Validasi cabang & kamar tersedia (AVAILABLE)
  const [{ data: branch }, { data: room }] = await Promise.all([
    admin.from('branches').select('*').eq('id', branchId).single<Branch>(),
    admin
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .eq('branch_id', branchId)
      .single<Room>(),
  ])

  if (!branch) {
    return { success: false, error: 'Data cabang tidak ditemukan.' }
  }
  if (!room) {
    return {
      success: false,
      error: 'Kamar tidak ditemukan pada cabang yang dipilih.',
    }
  }
  if (room.status !== 'AVAILABLE') {
    return {
      success: false,
      error: `Kamar ${room.room_number} sudah tidak berstatus Kosong (AVAILABLE).`,
    }
  }

  const rentAmount = getRoomPriceByCycle(room, billingCycleMonths)
  if (rentAmount <= 0) {
    return {
      success: false,
      error: `Tarif paket ${billingCycleMonths} bulan untuk Kamar ${room.room_number} belum diatur (> Rp0).`,
    }
  }

  const depositAmount = branch.is_deposit_enabled
    ? Math.max(0, Math.floor(depositRaw || 0))
    : 0
  const nextDueDate = addMonthsToDateString(checkInDate, billingCycleMonths)
  const tempPassword = generateTempPassword()

  // 4. Jalankan rangkaian onboarding dengan rollback jika terjadi kegagalan
  let createdUserId: string | null = null
  let uploadedKtpPath: string | null = null
  let createdLeaseId: string | null = null

  try {
    // a & b. Buat user baru di Supabase Auth
    const { data: authData, error: createUserError } =
      await admin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          role: 'TENANT',
          branch_id: branch.id,
          must_change_password: true,
        },
      })

    if (createUserError || !authData.user) {
      const msg = createUserError?.message?.toLowerCase().includes('already')
        ? 'Email tersebut sudah terdaftar di sistem. Gunakan alamat email lain.'
        : createUserError?.message || 'Gagal membuat akun autentikasi penghuni.'
      return { success: false, error: msg }
    }

    createdUserId = authData.user.id

    // Upload KTP ke private bucket `ktp-documents` (jika dilampirkan)
    if (ktpFile && ktpFile.size > 0) {
      const ext = getSafeExtension(ktpFile.name, ktpFile.type)
      const storagePath = `${branch.id}/${createdUserId}/ktp-${Date.now()}.${ext}`
      const arrayBuffer = await ktpFile.arrayBuffer()
      const fileBuffer = Buffer.from(arrayBuffer)

      const { error: uploadError } = await admin.storage
        .from('ktp-documents')
        .upload(storagePath, fileBuffer, {
          contentType: ktpFile.type,
          upsert: true,
        })

      if (uploadError) {
        throw new Error(
          `Gagal mengunggah foto KTP ke bucket ktp-documents: ${uploadError.message}`
        )
      }
      uploadedKtpPath = storagePath
    }

    // c. Update (atau upsert) tabel profiles
    const { error: profileError } = await admin.from('profiles').upsert(
      {
        id: createdUserId,
        full_name: fullName,
        email,
        phone,
        role: 'TENANT',
        branch_id: branch.id,
        ktp_url: uploadedKtpPath,
        must_change_password: true,
        is_active: true,
      },
      { onConflict: 'id' }
    )

    if (profileError) {
      throw new Error(`Gagal menyimpan profil penghuni: ${profileError.message}`)
    }

    // d. Insert kontrak sewa ke tabel leases
    const { data: leaseData, error: leaseError } = await admin
      .from('leases')
      .insert({
        tenant_id: createdUserId,
        room_id: room.id,
        branch_id: branch.id,
        billing_cycle_months: billingCycleMonths,
        start_date: checkInDate,
        next_due_date: nextDueDate,
        deposit_amount: depositAmount,
        deposit_status: depositAmount > 0 ? 'HELD' : 'NONE',
        status: 'ACTIVE',
      })
      .select('id')
      .single<{ id: string }>()

    if (leaseError || !leaseData) {
      throw new Error(
        `Gagal membuat kontrak sewa: ${leaseError?.message ?? 'Unknown error'}`
      )
    }

    createdLeaseId = leaseData.id

    // Simpan tautan generator kontrak PDF dinamis
    await admin
      .from('leases')
      .update({ contract_pdf_url: `/api/contracts/${createdLeaseId}/pdf` })
      .eq('id', createdLeaseId)

    // e. Insert invoice periode pertama berstatus PAID (lunas via WA)
    const nowIso = new Date().toISOString()
    const invoicesToInsert = [
      {
        invoice_number: generateInvoiceNumber('RENT'),
        lease_id: createdLeaseId,
        tenant_id: createdUserId,
        branch_id: branch.id,
        type: 'RENT',
        amount: rentAmount,
        due_date: checkInDate,
        status: 'PAID',
        payment_gateway_ref: 'MANUAL_ONBOARDING_WA',
        paid_at: nowIso,
      },
    ]

    if (depositAmount > 0) {
      invoicesToInsert.push({
        invoice_number: generateInvoiceNumber('DEP'),
        lease_id: createdLeaseId,
        tenant_id: createdUserId,
        branch_id: branch.id,
        type: 'DEPOSIT',
        amount: depositAmount,
        due_date: checkInDate,
        status: 'PAID',
        payment_gateway_ref: 'MANUAL_ONBOARDING_WA',
        paid_at: nowIso,
      })
    }

    const { error: invoiceError } = await admin
      .from('invoices')
      .insert(invoicesToInsert)

    if (invoiceError) {
      throw new Error(
        `Gagal mencatat invoice awal: ${invoiceError.message}`
      )
    }

    // f. Ubah status kamar menjadi OCCUPIED
    const { error: roomUpdateError } = await admin
      .from('rooms')
      .update({ status: 'OCCUPIED' })
      .eq('id', room.id)

    if (roomUpdateError) {
      throw new Error(
        `Gagal memperbarui status kamar: ${roomUpdateError.message}`
      )
    }

    revalidatePath('/admin')
    revalidatePath('/admin/branches')
    revalidatePath('/admin/rooms')
    revalidatePath('/admin/tenants')
    revalidatePath('/manager')
    revalidatePath('/manager/rooms')
    revalidatePath('/manager/tenants')

    return {
      success: true,
      credentials: {
        fullName,
        email,
        phone,
        tempPassword,
        branchName: branch.name,
        roomNumber: room.room_number,
        billingCycleMonths,
        startDate: checkInDate,
        nextDueDate,
        rentAmount,
        depositAmount,
        leaseId: createdLeaseId,
      },
    }
  } catch (err) {
    // Rollback aman bila terjadi error di tengah proses
    if (createdLeaseId) {
      await admin.from('invoices').delete().eq('lease_id', createdLeaseId)
      await admin.from('leases').delete().eq('id', createdLeaseId)
    }
    if (uploadedKtpPath) {
      await admin.storage.from('ktp-documents').remove([uploadedKtpPath])
    }
    if (createdUserId) {
      await admin.auth.admin.deleteUser(createdUserId)
    }

    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat mendaftarkan penghuni baru.',
    }
  }
}

export async function getKtpSignedUrlAction(
  ktpPath: string
): Promise<{ success: boolean; url?: string; error?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, branch_id, is_active')
    .eq('id', user.id)
    .single<{ role: UserRole; branch_id: string | null; is_active: boolean }>()

  if (
    !profile ||
    !profile.is_active ||
    (profile.role !== 'ADMIN' && profile.role !== 'MANAGER')
  ) {
    return { success: false, error: 'Tidak memiliki izin melihat dokumen KTP.' }
  }

  // Isolasi cabang untuk Manager
  if (
    profile.role === 'MANAGER' &&
    (!profile.branch_id || !ktpPath.startsWith(`${profile.branch_id}/`))
  ) {
    return {
      success: false,
      error: 'Anda hanya dapat melihat KTP penghuni di cabang Anda.',
    }
  }

  const admin = createAdminClient()
  const { data, error } = await admin.storage
    .from('ktp-documents')
    .createSignedUrl(ktpPath, 60)

  if (error || !data?.signedUrl) {
    return {
      success: false,
      error: error?.message || 'Gagal membuat tautan aman foto KTP.',
    }
  }

  return { success: true, url: data.signedUrl }
}
