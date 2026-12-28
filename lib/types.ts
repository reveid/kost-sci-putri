export type UserRole = 'ADMIN' | 'MANAGER' | 'TENANT'

export type RoomStatus = 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE'

export type DepositStatus = 'NONE' | 'HELD' | 'REFUNDED' | 'DEDUCTED'

export type LeaseStatus = 'ACTIVE' | 'CHECKOUT_REQUESTED' | 'ENDED'

export type InvoiceType = 'RENT' | 'VOLUNTARY_FEE' | 'DEPOSIT'

export type InvoiceStatus = 'UNPAID' | 'PAID' | 'EXPIRED'

export type ComplaintStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'

export type BillingCycleMonths = 1 | 3 | 6 | 12

export interface Branch {
  id: string
  name: string
  address: string | null
  is_deposit_enabled: boolean
  created_at: string
}

export interface Profile {
  id: string
  full_name: string
  email: string
  phone: string | null
  role: UserRole
  branch_id: string | null
  ktp_url: string | null
  must_change_password: boolean
  is_active: boolean
  created_at: string
}

export interface Room {
  id: string
  branch_id: string
  room_number: string
  floor: number
  price_1m: number
  price_3m: number
  price_6m: number
  price_12m: number
  status: RoomStatus
  created_at: string
}

export interface RoomWithBranch extends Room {
  branches?: Pick<Branch, 'id' | 'name' | 'is_deposit_enabled'> | null
}

export interface Lease {
  id: string
  tenant_id: string
  room_id: string
  branch_id: string
  billing_cycle_months: BillingCycleMonths
  start_date: string
  next_due_date: string
  deposit_amount: number
  deposit_status: DepositStatus
  contract_pdf_url: string | null
  status: LeaseStatus
  checkout_requested_date: string | null
  created_at: string
}

export interface LeaseWithDetails extends Lease {
  branches?: Pick<Branch, 'id' | 'name' | 'address' | 'is_deposit_enabled'> | null
  rooms?: Pick<
    Room,
    'id' | 'room_number' | 'floor' | 'price_1m' | 'price_3m' | 'price_6m' | 'price_12m' | 'status'
  > | null
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone' | 'ktp_url' | 'is_active'> | null
}

export interface Invoice {
  id: string
  invoice_number: string
  lease_id: string | null
  tenant_id: string
  branch_id: string
  type: InvoiceType
  amount: number
  due_date: string
  status: InvoiceStatus
  payment_gateway_ref: string | null
  payment_url: string | null
  paid_at: string | null
  created_at: string
}

export interface InvoiceWithDetails extends Invoice {
  branches?: Pick<Branch, 'id' | 'name'> | null
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'> | null
  leases?: {
    id: string
    billing_cycle_months: BillingCycleMonths
    rooms?: Pick<Room, 'id' | 'room_number' | 'floor'> | null
  } | null
}

export interface NotificationItem {
  id: string
  user_id: string
  title: string
  message: string
  is_read: boolean
  wa_sent: boolean
  created_at: string
}

export interface Complaint {
  id: string
  tenant_id: string
  room_id: string
  branch_id: string
  title: string
  description: string
  photo_url: string | null
  status: ComplaintStatus
  manager_note: string | null
  created_at: string
  updated_at: string
}

export interface ComplaintWithDetails extends Complaint {
  branches?: Pick<Branch, 'id' | 'name'> | null
  rooms?: Pick<Room, 'id' | 'room_number' | 'floor'> | null
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'> | null
}

export interface Announcement {
  id: string
  branch_id: string | null
  title: string
  content: string
  created_by: string | null
  created_at: string
}

export interface AnnouncementWithDetails extends Announcement {
  branches?: Pick<Branch, 'id' | 'name'> | null
  author?: Pick<Profile, 'id' | 'full_name' | 'role'> | null
}

export type UmkmCategory =
  | 'Laundry'
  | 'Warung Makan'
  | 'Fotokopi'
  | 'Apotek'
  | 'Lainnya'

export const UMKM_CATEGORIES: UmkmCategory[] = [
  'Laundry',
  'Warung Makan',
  'Fotokopi',
  'Apotek',
  'Lainnya',
]

export interface LocalUmkm {
  id: string
  branch_id: string
  name: string
  category: string
  address: string | null
  whatsapp_number: string | null
  maps_url: string | null
  created_at: string
}

export interface LocalUmkmWithBranch extends LocalUmkm {
  branches?: Pick<Branch, 'id' | 'name'> | null
}

export function getDashboardPathByRole(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin'
    case 'MANAGER':
      return '/manager'
    case 'TENANT':
    default:
      return '/tenant'
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return 'Admin (Pemilik)'
    case 'MANAGER':
      return 'Pengelola (Staff)'
    case 'TENANT':
      return 'Penghuni'
  }
}

export function getRoomStatusLabel(status: RoomStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Kosong'
    case 'OCCUPIED':
      return 'Terisi'
    case 'MAINTENANCE':
      return 'Perbaikan'
  }
}

export function getRoomStatusBadgeClass(status: RoomStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'OCCUPIED':
      return 'bg-slate-100 text-[#132147] border-slate-200'
    case 'MAINTENANCE':
      return 'bg-amber-50 text-amber-700 border-amber-200'
  }
}

export function getLeaseStatusLabel(status: LeaseStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'Aktif'
    case 'CHECKOUT_REQUESTED':
      return 'Ajuan Checkout'
    case 'ENDED':
      return 'Selesai'
  }
}

export function getLeaseStatusBadgeClass(status: LeaseStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'CHECKOUT_REQUESTED':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'ENDED':
      return 'bg-slate-100 text-slate-600 border-slate-200'
  }
}

export function getRoomPriceByCycle(
  room: Pick<Room, 'price_1m' | 'price_3m' | 'price_6m' | 'price_12m'>,
  months: BillingCycleMonths
): number {
  switch (months) {
    case 1:
      return room.price_1m
    case 3:
      return room.price_3m
    case 6:
      return room.price_6m
    case 12:
      return room.price_12m
  }
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatDateId(dateString: string | null | undefined): string {
  if (!dateString) return '-'
  const parts = dateString.split('T')[0].split('-').map(Number)
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateString
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function addMonthsToDateString(
  isoDate: string,
  months: number
): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const targetYear = y + Math.floor((m - 1 + months) / 12)
  const targetMonthIndex = (m - 1 + months) % 12
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate()
  const clampedDay = Math.min(d, lastDayOfTargetMonth)
  const mm = String(targetMonthIndex + 1).padStart(2, '0')
  const dd = String(clampedDay).padStart(2, '0')
  return `${targetYear}-${mm}-${dd}`
}

export function getInvoiceStatusLabel(status: InvoiceStatus): string {
  switch (status) {
    case 'PAID':
      return 'Lunas'
    case 'UNPAID':
      return 'Belum Bayar'
    case 'EXPIRED':
      return 'Kedaluwarsa'
  }
}

export function getInvoiceStatusBadgeClass(status: InvoiceStatus): string {
  switch (status) {
    case 'PAID':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'UNPAID':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'EXPIRED':
      return 'bg-slate-100 text-slate-500 border-slate-200'
  }
}

export function getInvoiceTypeLabel(type: InvoiceType): string {
  switch (type) {
    case 'RENT':
      return 'Sewa Kamar'
    case 'VOLUNTARY_FEE':
      return 'Iuran Sukarela'
    case 'DEPOSIT':
      return 'Uang Deposit'
  }
}

export function getTodayWibIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('T')[0].split('-').map(Number)
  const [ty, tm, td] = toIso.split('T')[0].split('-').map(Number)
  const fromUtc = Date.UTC(fy, fm - 1, fd)
  const toUtc = Date.UTC(ty, tm - 1, td)
  return Math.round((toUtc - fromUtc) / 86_400_000)
}

export function formatDateTimeId(isoString: string | null | undefined): string {
  if (!isoString) return '-'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date) + ' WIB'
}

export function getComplaintStatusLabel(status: ComplaintStatus): string {
  switch (status) {
    case 'OPEN':
      return 'Baru (Open)'
    case 'IN_PROGRESS':
      return 'Diproses'
    case 'RESOLVED':
      return 'Selesai'
  }
}

export function getComplaintStatusBadgeClass(status: ComplaintStatus): string {
  switch (status) {
    case 'OPEN':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'IN_PROGRESS':
      return 'bg-slate-100 text-[#132147] border-slate-200'
    case 'RESOLVED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
}

/**
 * Normalisasi nomor WhatsApp ke format internasional Indonesia (628...).
 * Menghapus spasi, strip, tanda +, dan simbol non-digit lainnya.
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string {
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('8')) return `62${digits}`
  return digits
}

/**
 * Validasi aman URL: hanya menerima protokol http:// atau https://
 * untuk mencegah skema berbahaya seperti javascript: atau data:.
 */
export function isValidHttpUrl(raw: string | null | undefined): boolean {
  if (!raw) return false
  const trimmed = raw.trim()
  if (!trimmed) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}
