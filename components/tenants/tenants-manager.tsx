'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  CalendarOff,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  IdCard,
  Loader2,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { approveCheckoutAction } from '@/app/actions/checkout'
import {
  getKtpSignedUrlAction,
  onboardTenantAction,
  type OnboardTenantCredentials,
} from '@/app/actions/tenants'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  addMonthsToDateString,
  formatDateId,
  formatRupiah,
  getLeaseStatusBadgeClass,
  getLeaseStatusLabel,
  getRoomPriceByCycle,
  normalizeWhatsAppNumber,
  type BillingCycleMonths,
  type Branch,
  type LeaseStatus,
  type LeaseWithDetails,
  type Room,
} from '@/lib/types'

interface TenantsManagerProps {
  branches: Branch[]
  availableRooms: Room[]
  leases: LeaseWithDetails[]
  lockedBranchId?: string | null
}

const BILLING_CYCLES: BillingCycleMonths[] = [1, 3, 6, 12]

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('8')) return `62${digits}`
  return digits
}

function buildWhatsAppMessage(
  creds: OnboardTenantCredentials,
  loginUrl: string
): string {
  return [
    `Halo Kak ${creds.fullName}, selamat datang di *Kost SCI Putri*!`,
    '',
    `Akun portal penghuni Anda untuk *${creds.branchName} — Kamar ${creds.roomNumber}* sudah aktif.`,
    '',
    `*Akses Portal Penghuni:*`,
    `Link Login: ${loginUrl}`,
    `Email: ${creds.email}`,
    `Password Sementara: *${creds.tempPassword}*`,
    '',
    `*Ringkasan Sewa:*`,
    `• Paket Durasi: ${creds.billingCycleMonths} Bulan (Lunas periode pertama)`,
    `• Tanggal Masuk: ${formatDateId(creds.startDate)}`,
    `• Jatuh Tempo Berikutnya: ${formatDateId(creds.nextDueDate)}`,
    '',
    `Demi keamanan, saat login pertama kali sistem akan meminta Kakak mengganti password sementara tersebut. Surat Perjanjian Sewa (PDF) juga dapat langsung diunduh di menu *Kontrak Sewa*.`,
    '',
    `Terima kasih — Pengelola Kost SCI Putri`,
  ].join('\n')
}

export function TenantsManager({
  branches,
  availableRooms,
  leases,
  lockedBranchId,
}: TenantsManagerProps) {
  const router = useRouter()

  // Filter state
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>(
    branches.length > 1 ? 'ALL' : (branches[0]?.id ?? 'ALL')
  )
  const [selectedStatusTab, setSelectedStatusTab] = useState<
    'ALL' | LeaseStatus
  >('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [loadingKtpId, setLoadingKtpId] = useState<string | null>(null)

  // Checkout approval modal state
  const [checkoutLease, setCheckoutLease] = useState<LeaseWithDetails | null>(
    null
  )
  const [depositResolution, setDepositResolution] = useState<
    'NONE' | 'REFUNDED' | 'DEDUCTED'
  >('NONE')
  const [isApprovingCheckout, startCheckoutTransition] = useTransition()

  // Modal Onboarding state
  const [modalOpen, setModalOpen] = useState(false)
  const [step, setStep] = useState<1 | 2 | 3>(1)

  // Step 1 fields
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [ktpFile, setKtpFile] = useState<File | null>(null)

  // Step 2 fields
  const [branchId, setBranchId] = useState<string>(
    lockedBranchId ?? branches[0]?.id ?? ''
  )
  const [roomId, setRoomId] = useState<string>('')
  const [checkInDate, setCheckInDate] = useState<string>(getTodayIso())
  const [billingCycle, setBillingCycle] = useState<BillingCycleMonths>(1)
  const [depositAmount, setDepositAmount] = useState<string>('0')

  // Step 3 (Success credentials)
  const [credentials, setCredentials] =
    useState<OnboardTenantCredentials | null>(null)
  const [copiedWa, setCopiedWa] = useState(false)
  const [isSubmitting, startSubmitTransition] = useTransition()

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === branchId) ?? null,
    [branches, branchId]
  )

  const branchAvailableRooms = useMemo(
    () => availableRooms.filter((r) => r.branch_id === branchId),
    [availableRooms, branchId]
  )

  const selectedRoom = useMemo(
    () => branchAvailableRooms.find((r) => r.id === roomId) ?? null,
    [branchAvailableRooms, roomId]
  )

  const checkoutPendingCount = useMemo(() => {
    return leases.filter((lease) => {
      if (
        selectedBranchFilter !== 'ALL' &&
        lease.branch_id !== selectedBranchFilter
      ) {
        return false
      }
      return lease.status === 'CHECKOUT_REQUESTED'
    }).length
  }, [leases, selectedBranchFilter])

  const filteredLeases = useMemo(() => {
    return leases.filter((lease) => {
      if (
        selectedBranchFilter !== 'ALL' &&
        lease.branch_id !== selectedBranchFilter
      ) {
        return false
      }
      if (selectedStatusTab !== 'ALL' && lease.status !== selectedStatusTab) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const tenantName = lease.profiles?.full_name?.toLowerCase() ?? ''
        const tenantEmail = lease.profiles?.email?.toLowerCase() ?? ''
        const roomNumber = lease.rooms?.room_number?.toLowerCase() ?? ''
        const bName = lease.branches?.name?.toLowerCase() ?? ''
        return (
          tenantName.includes(q) ||
          tenantEmail.includes(q) ||
          roomNumber.includes(q) ||
          bName.includes(q)
        )
      }
      return true
    })
  }, [leases, selectedBranchFilter, selectedStatusTab, searchQuery])

  function openCheckoutModal(lease: LeaseWithDetails) {
    setCheckoutLease(lease)
    const hasDeposit =
      lease.deposit_amount > 0 || Boolean(lease.branches?.is_deposit_enabled)
    setDepositResolution(hasDeposit ? 'REFUNDED' : 'NONE')
  }

  function handleApproveCheckout() {
    if (!checkoutLease) return
    startCheckoutTransition(async () => {
      const result = await approveCheckoutAction({
        leaseId: checkoutLease.id,
        depositResolution,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal menyelesaikan proses checkout.')
        return
      }

      toast.success(
        `Checkout ${checkoutLease.profiles?.full_name || 'penghuni'} selesai! Kamar ${checkoutLease.rooms?.room_number ?? ''} kini tersedia (AVAILABLE).`
      )
      setCheckoutLease(null)
      router.refresh()
    })
  }

  function resetModal() {
    const initialBranch = lockedBranchId ?? branches[0]?.id ?? ''
    const firstRoom = availableRooms.find((r) => r.branch_id === initialBranch)
    setStep(1)
    setFullName('')
    setEmail('')
    setPhone('')
    setKtpFile(null)
    setBranchId(initialBranch)
    setRoomId(firstRoom?.id ?? '')
    setCheckInDate(getTodayIso())
    setBillingCycle(1)
    setDepositAmount('0')
    setCredentials(null)
    setCopiedWa(false)
  }

  function openOnboardingModal() {
    resetModal()
    setModalOpen(true)
  }

  function handleBranchChange(newBranchId: string) {
    setBranchId(newBranchId)
    const firstRoom = availableRooms.find((r) => r.branch_id === newBranchId)
    setRoomId(firstRoom?.id ?? '')
    setDepositAmount('0')
  }

  function handleNextToStep2() {
    if (!fullName.trim()) {
      toast.error('Nama lengkap penghuni wajib diisi.')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      toast.error('Alamat email penghuni tidak valid.')
      return
    }
    if (!phone.trim()) {
      toast.error('Nomor WhatsApp penghuni wajib diisi.')
      return
    }
    if (!roomId && branchAvailableRooms.length > 0) {
      setRoomId(branchAvailableRooms[0].id)
    }
    setStep(2)
  }

  function handleSubmitOnboarding(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!branchId || !roomId) {
      toast.error('Pilih cabang dan kamar yang berstatus Kosong terlebih dahulu.')
      return
    }

    const formData = new FormData()
    formData.set('full_name', fullName.trim())
    formData.set('email', email.trim().toLowerCase())
    formData.set('phone', phone.trim())
    formData.set('branch_id', branchId)
    formData.set('room_id', roomId)
    formData.set('check_in_date', checkInDate)
    formData.set('billing_cycle_months', String(billingCycle))
    formData.set(
      'deposit_amount',
      selectedBranch?.is_deposit_enabled ? depositAmount || '0' : '0'
    )
    if (ktpFile) {
      formData.set('ktp_file', ktpFile)
    }

    startSubmitTransition(async () => {
      const result = await onboardTenantAction(formData)

      if (!result.success || !result.credentials) {
        toast.error(result.error ?? 'Gagal mendaftarkan penghuni baru.')
        return
      }

      setCredentials(result.credentials)
      setStep(3)
      toast.success(
        `Akun ${result.credentials.fullName} & kontrak kamar berhasil dibuat!`
      )
      router.refresh()
    })
  }

  async function handleCopyWhatsAppMessage() {
    if (!credentials) return
    const loginUrl = `${window.location.origin}/login`
    const message = buildWhatsAppMessage(credentials, loginUrl)
    try {
      await navigator.clipboard.writeText(message)
      setCopiedWa(true)
      toast.success('Pesan WhatsApp berhasil disalin!')
      setTimeout(() => setCopiedWa(false), 3000)
    } catch {
      toast.error('Gagal menyalin otomatis. Silakan salin manual.')
    }
  }

  async function handleCopyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} disalin.`)
    } catch {
      toast.error(`Gagal menyalin ${label}.`)
    }
  }

  async function handleOpenKtp(leaseId: string, ktpPath: string) {
    setLoadingKtpId(leaseId)
    const result = await getKtpSignedUrlAction(ktpPath)
    setLoadingKtpId(null)

    if (!result.success || !result.url) {
      toast.error(result.error ?? 'Gagal membuka dokumen KTP.')
      return
    }

    window.open(result.url, '_blank', 'noopener,noreferrer')
  }

  const previewRent = selectedRoom
    ? getRoomPriceByCycle(selectedRoom, billingCycle)
    : 0
  const previewDeposit = selectedBranch?.is_deposit_enabled
    ? Math.max(0, Number(depositAmount) || 0)
    : 0
  const previewNextDue = checkInDate
    ? addMonthsToDateString(checkInDate, billingCycle)
    : '-'

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, email, atau kamar..."
              className="h-10 rounded-xl border-slate-200 pl-9"
            />
          </div>

          <Button
            type="button"
            onClick={openOnboardingModal}
            className="h-10 rounded-xl bg-[#132147] px-4 text-white shadow-sm hover:bg-[#1c2f61]"
          >
            <Plus className="size-4 text-[#CBAB58]" />
            <span>Tambah Penghuni Baru</span>
          </Button>
        </div>

        {/* Status Tabs (termasuk Pengajuan Checkout) */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
          {(
            [
              { v: 'ALL', label: 'Semua Penghuni' },
              { v: 'ACTIVE', label: 'Aktif' },
              { v: 'CHECKOUT_REQUESTED', label: 'Pengajuan Checkout' },
              { v: 'ENDED', label: 'Selesai' },
            ] as const
          ).map((tab) => {
            const active = selectedStatusTab === tab.v
            return (
              <button
                key={tab.v}
                type="button"
                onClick={() => setSelectedStatusTab(tab.v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                    : 'border border-slate-200/70 bg-white text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.v === 'CHECKOUT_REQUESTED' && checkoutPendingCount > 0 && (
                  <span className="inline-flex min-w-4.5 h-4.5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold tabular-nums text-white">
                    {checkoutPendingCount}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {branches.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={() => setSelectedBranchFilter('ALL')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                selectedBranchFilter === 'ALL'
                  ? 'bg-[#132147] text-white shadow-2xs'
                  : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
              }`}
            >
              Semua Cabang
            </button>
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBranchFilter(b.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  selectedBranchFilter === b.id
                    ? 'bg-[#132147] text-white shadow-2xs'
                    : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tenant Cards Grid */}
      {filteredLeases.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <Users className="size-7" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#132147]">
            Belum Ada Penghuni Terdaftar
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B6478]">
            {leases.length === 0
              ? 'Daftarkan penghuni baru untuk membuat akun otomatis, mengunci status kamar, dan menerbitkan kontrak sewa PDF.'
              : 'Tidak ada penghuni yang sesuai dengan pencarian atau filter cabang Anda.'}
          </p>
          {leases.length === 0 && (
            <Button
              type="button"
              onClick={openOnboardingModal}
              className="mt-5 h-10 rounded-xl bg-[#132147] px-5 text-white hover:bg-[#1c2f61]"
            >
              <Plus className="size-4 text-[#CBAB58]" />
              <span>Tambah Penghuni Baru</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredLeases.map((lease) => {
            const tenant = lease.profiles
            const room = lease.rooms
            const branch = lease.branches
            const rentPrice = room
              ? getRoomPriceByCycle(room, lease.billing_cycle_months)
              : 0

            return (
              <div
                key={lease.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-all hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold tracking-tight text-[#132147]">
                        {tenant?.full_name || 'Penghuni Kost'}
                      </h3>
                      <p className="truncate text-xs text-[#5B6478]">
                        {tenant?.email || '-'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getLeaseStatusBadgeClass(
                        lease.status
                      )}`}
                    >
                      {getLeaseStatusLabel(lease.status)}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F8F8F6] p-3.5 text-xs">
                    <div>
                      <p className="text-[#5B6478] flex items-center gap-1">
                        <Building2 className="size-3 text-[#CBAB58]" />
                        Cabang &amp; Kamar
                      </p>
                      <p className="mt-0.5 font-semibold text-[#132147] tabular-nums">
                        {branch?.name ?? '-'} • Kamar {room?.room_number ?? '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5B6478] flex items-center gap-1">
                        <Phone className="size-3 text-[#CBAB58]" />
                        WhatsApp
                      </p>
                      <p className="mt-0.5 font-medium text-[#132147] tabular-nums">
                        {tenant?.phone || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5B6478] flex items-center gap-1">
                        <Calendar className="size-3 text-[#CBAB58]" />
                        Jatuh Tempo
                      </p>
                      <p className="mt-0.5 font-semibold text-[#132147] tabular-nums">
                        {formatDateId(lease.next_due_date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#5B6478]">Paket Sewa</p>
                      <p className="mt-0.5 font-semibold text-[#132147] tabular-nums">
                        {lease.billing_cycle_months} Bln (
                        {formatRupiah(rentPrice)})
                      </p>
                    </div>
                  </div>
                  {lease.status === 'CHECKOUT_REQUESTED' && (
                    <div className="mt-3 flex flex-col gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-xs text-amber-900">
                        <p className="font-semibold flex items-center gap-1.5">
                          <CalendarOff className="size-3.5 text-amber-700" />
                          <span>Pengajuan Berhenti Sewa</span>
                        </p>
                        <p className="mt-0.5 tabular-nums">
                          Rencana keluar:{' '}
                          <strong>
                            {formatDateId(lease.checkout_requested_date)}
                          </strong>
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openCheckoutModal(lease)}
                        className="h-9 shrink-0 rounded-xl bg-[#132147] px-3.5 text-xs font-semibold text-white hover:bg-[#1c2f61]"
                      >
                        <LogOut className="size-3.5 text-[#CBAB58]" />
                        <span>Proses &amp; Selesaikan Checkout</span>
                      </Button>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
                  {tenant?.ktp_url ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingKtpId === lease.id}
                      onClick={() => handleOpenKtp(lease.id, tenant.ktp_url!)}
                      className="h-9 rounded-xl border-slate-200 text-xs text-[#132147] hover:border-[#CBAB58]"
                    >
                      {loadingKtpId === lease.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <IdCard className="size-3.5 text-[#CBAB58]" />
                      )}
                      <span>Lihat KTP</span>
                    </Button>
                  ) : (
                    <span className="text-[11px] text-slate-400 px-2">
                      KTP belum diunggah
                    </span>
                  )}

                  <a
                    href={`/api/contracts/${lease.id}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#132147] transition-colors hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
                  >
                    <FileText className="size-3.5 text-[#CBAB58]" />
                    <span>Kontrak PDF</span>
                  </a>

                  {tenant?.phone && (
                    <a
                      href={`https://wa.me/${normalizeWhatsAppNumber(tenant.phone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-xs font-medium text-emerald-700 border border-emerald-200 transition-colors hover:bg-emerald-100"
                    >
                      <MessageCircle className="size-3.5" />
                      <span>Chat WA</span>
                    </a>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Verifikasi & Penyelesaian Checkout */}
      <Dialog
        open={Boolean(checkoutLease)}
        onOpenChange={(open) => {
          if (!open && !isApprovingCheckout) setCheckoutLease(null)
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-md bg-white p-6">
          {checkoutLease && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-semibold text-[#132147]">
                  Verifikasi &amp; Selesaikan Checkout
                </DialogTitle>
                <DialogDescription>
                  Pastikan pemeriksaan kondisi kamar telah selesai sebelum
                  mengakhiri kontrak sewa.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-xl bg-[#F8F8F6] p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5B6478]">Penghuni</span>
                    <span className="font-semibold text-[#132147]">
                      {checkoutLease.profiles?.full_name || '-'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5B6478]">Unit Kamar</span>
                    <span className="font-semibold text-[#132147]">
                      {checkoutLease.branches?.name} • Kamar{' '}
                      {checkoutLease.rooms?.room_number}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5B6478]">Rencana Keluar</span>
                    <span className="font-semibold text-[#132147] tabular-nums">
                      {formatDateId(checkoutLease.checkout_requested_date)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#5B6478]">Nominal Deposit</span>
                    <span className="font-semibold text-[#132147] tabular-nums">
                      {formatRupiah(checkoutLease.deposit_amount)}
                    </span>
                  </div>
                </div>

                {checkoutLease.deposit_amount > 0 ||
                checkoutLease.branches?.is_deposit_enabled ? (
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-[#132147]">
                      Penyelesaian Uang Deposit
                    </Label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={isApprovingCheckout}
                        onClick={() => setDepositResolution('REFUNDED')}
                        className={`rounded-xl border p-3 text-left text-xs transition-all ${
                          depositResolution === 'REFUNDED'
                            ? 'border-[#132147] bg-[#132147] text-white'
                            : 'border-slate-200 bg-white text-[#132147] hover:border-[#CBAB58]'
                        }`}
                      >
                        <p className="font-semibold">Dikembalikan</p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            depositResolution === 'REFUNDED'
                              ? 'text-[#E8D296]'
                              : 'text-[#5B6478]'
                          }`}
                        >
                          Status: REFUNDED
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={isApprovingCheckout}
                        onClick={() => setDepositResolution('DEDUCTED')}
                        className={`rounded-xl border p-3 text-left text-xs transition-all ${
                          depositResolution === 'DEDUCTED'
                            ? 'border-[#132147] bg-[#132147] text-white'
                            : 'border-slate-200 bg-white text-[#132147] hover:border-[#CBAB58]'
                        }`}
                      >
                        <p className="font-semibold">Dipotong</p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            depositResolution === 'DEDUCTED'
                              ? 'text-[#E8D296]'
                              : 'text-[#5B6478]'
                          }`}
                        >
                          Status: DEDUCTED
                        </p>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-[#F8F8F6] px-3.5 py-2.5 text-xs text-[#5B6478]">
                    <ShieldCheck className="size-4 text-[#CBAB58]" />
                    <span>
                      Cabang ini tidak memberlakukan deposit (status tetap{' '}
                      <strong>NONE</strong>).
                    </span>
                  </div>
                )}

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                  Menyetujui checkout akan mengubah kontrak menjadi{' '}
                  <strong>ENDED</strong>, mengembalikan kamar menjadi{' '}
                  <strong>AVAILABLE</strong>, dan menonaktifkan akun penghuni (
                  <code className="font-mono">is_active = false</code>).
                </div>

                <DialogFooter className="-mx-6 -mb-6 rounded-b-2xl bg-[#F8F8F6] px-6 py-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCheckoutLease(null)}
                    disabled={isApprovingCheckout}
                    className="rounded-xl"
                  >
                    Batal
                  </Button>
                  <Button
                    type="button"
                    disabled={isApprovingCheckout}
                    onClick={handleApproveCheckout}
                    className="rounded-xl bg-[#132147] text-white hover:bg-[#1c2f61]"
                  >
                    {isApprovingCheckout ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Memproses...</span>
                      </>
                    ) : (
                      'Selesaikan Checkout'
                    )}
                  </Button>
                </DialogFooter>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Multi-Step Onboarding Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setModalOpen(false)
          }
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-xl bg-white p-6 max-h-[92dvh] overflow-y-auto">
          {step !== 3 ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
                  <span>Onboarding Penghuni</span>
                  <span>•</span>
                  <span>Langkah {step} dari 2</span>
                </div>
                <DialogTitle className="text-xl font-semibold text-[#132147]">
                  {step === 1
                    ? 'Data Pribadi & Dokumen KTP'
                    : 'Pilih Unit Kamar & Paket Sewa'}
                </DialogTitle>
                <DialogDescription>
                  {step === 1
                    ? 'Masukkan identitas calon penghuni yang telah menyelesaikan pembayaran awal via WhatsApp.'
                    : 'Pilih kamar berstatus Kosong, tanggal mulai masuk, dan paket durasi sewa.'}
                </DialogDescription>
              </DialogHeader>

              {/* Step Progress Bar */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="h-1.5 rounded-full bg-[#132147]" />
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    step >= 2 ? 'bg-[#CBAB58]' : 'bg-slate-200'
                  }`}
                />
              </div>

              {step === 1 && (
                <div className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-name">Nama Lengkap</Label>
                    <Input
                      id="tenant-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Sesuai KTP penghuni"
                      required
                      className="h-10 rounded-xl"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="tenant-email">Email Login</Label>
                      <Input
                        id="tenant-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="penghuni@email.com"
                        required
                        className="h-10 rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="tenant-phone">No. WhatsApp</Label>
                      <Input
                        id="tenant-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        required
                        className="h-10 rounded-xl tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="tenant-ktp">
                      Upload Foto KTP (Private Bucket)
                    </Label>
                    <label
                      htmlFor="tenant-ktp"
                      className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-[#F8F8F6] px-4 py-6 text-center transition-colors hover:border-[#CBAB58] hover:bg-[#CBAB58]/5"
                    >
                      <Upload className="size-6 text-[#CBAB58]" />
                      <p className="mt-2 text-sm font-medium text-[#132147]">
                        {ktpFile
                          ? ktpFile.name
                          : 'Klik untuk pilih foto KTP (JPG, PNG, WebP, PDF)'}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5B6478]">
                        {ktpFile
                          ? `${(ktpFile.size / 1024).toFixed(0)} KB — Disimpan aman di bucket private`
                          : 'Maksimal 5 MB • Hanya dapat diakses oleh Admin & Pengelola cabang'}
                      </p>
                      <input
                        id="tenant-ktp"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        onChange={(e) =>
                          setKtpFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setModalOpen(false)}
                      className="rounded-xl"
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      onClick={handleNextToStep2}
                      className="rounded-xl bg-[#132147] text-white hover:bg-[#1c2f61]"
                    >
                      <span>Lanjut Pilih Kamar</span>
                      <ArrowRight className="size-4 text-[#CBAB58]" />
                    </Button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <form
                  onSubmit={handleSubmitOnboarding}
                  className="space-y-4 pt-2"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="onboard-branch">Cabang Kost</Label>
                      <select
                        id="onboard-branch"
                        value={branchId}
                        onChange={(e) => handleBranchChange(e.target.value)}
                        disabled={Boolean(lockedBranchId) || isSubmitting}
                        required
                        className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58] disabled:bg-slate-50"
                      >
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="onboard-room">
                        Kamar Kosong (AVAILABLE)
                      </Label>
                      <select
                        id="onboard-room"
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        disabled={
                          branchAvailableRooms.length === 0 || isSubmitting
                        }
                        required
                        className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58] disabled:bg-slate-50"
                      >
                        {branchAvailableRooms.length === 0 ? (
                          <option value="">
                            Tidak ada kamar kosong di cabang ini
                          </option>
                        ) : (
                          branchAvailableRooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              Kamar {r.room_number} (Lt. {r.floor}) —{' '}
                              {formatRupiah(r.price_1m)}/bln
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>

                  {branchAvailableRooms.length === 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      Cabang ini belum memiliki kamar berstatus{' '}
                      <strong>Kosong (AVAILABLE)</strong>. Tambahkan kamar baru
                      atau ubah status kamar di menu <strong>Kamar</strong>.
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="onboard-checkin">
                      Tanggal Mulai Masuk (Check-in)
                    </Label>
                    <Input
                      id="onboard-checkin"
                      type="date"
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      required
                      disabled={isSubmitting}
                      className="h-10 rounded-xl tabular-nums"
                    />
                  </div>

                  {/* Billing Cycle Selector */}
                  <div className="space-y-2">
                    <Label>Paket Durasi Sewa</Label>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {BILLING_CYCLES.map((months) => {
                        const active = billingCycle === months
                        const price = selectedRoom
                          ? getRoomPriceByCycle(selectedRoom, months)
                          : 0
                        return (
                          <button
                            key={months}
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => setBillingCycle(months)}
                            className={`rounded-xl border p-3 text-left transition-all ${
                              active
                                ? 'border-[#132147] bg-[#132147] text-white shadow-sm'
                                : 'border-slate-200 bg-white text-[#132147] hover:border-[#CBAB58]'
                            }`}
                          >
                            <p className="text-xs font-semibold">
                              {months} Bulan
                            </p>
                            <p
                              className={`mt-1 text-[11px] font-medium tabular-nums ${
                                active ? 'text-[#E8D296]' : 'text-[#5B6478]'
                              }`}
                            >
                              {selectedRoom ? formatRupiah(price) : '-'}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Conditional Deposit Field */}
                  {selectedBranch?.is_deposit_enabled ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="onboard-deposit">
                        Uang Deposit (Opsional — Rp)
                      </Label>
                      <Input
                        id="onboard-deposit"
                        type="number"
                        min={0}
                        step={50000}
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(e.target.value)}
                        disabled={isSubmitting}
                        className="h-10 rounded-xl tabular-nums"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-[#F8F8F6] px-3.5 py-2.5 text-xs text-[#5B6478]">
                      <span>Uang Deposit Cabang</span>
                      <span className="font-medium text-[#132147]">
                        Nonaktif (Rp0)
                      </span>
                    </div>
                  )}

                  {/* Summary Preview */}
                  {selectedRoom && (
                    <div className="rounded-xl border border-[#CBAB58]/40 bg-[#CBAB58]/10 p-4 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[#5B6478]">
                          Tagihan Periode 1 (Dicatat Lunas)
                        </span>
                        <span className="font-semibold text-[#132147] tabular-nums">
                          {formatRupiah(previewRent + previewDeposit)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#5B6478]">
                          Jatuh Tempo Berikutnya
                        </span>
                        <span className="font-semibold text-[#132147] tabular-nums">
                          {formatDateId(previewNextDue)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(1)}
                      disabled={isSubmitting}
                      className="rounded-xl"
                    >
                      <ArrowLeft className="size-4" />
                      <span>Kembali</span>
                    </Button>
                    <Button
                      type="submit"
                      disabled={
                        isSubmitting || branchAvailableRooms.length === 0
                      }
                      className="rounded-xl bg-[#132147] px-5 text-white hover:bg-[#1c2f61]"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Membuat Akun &amp; Kontrak...</span>
                        </>
                      ) : (
                        <>
                          <BedDouble className="size-4 text-[#CBAB58]" />
                          <span>Daftarkan Penghuni</span>
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </>
          ) : (
            /* Step 3: Success Credentials Card */
            credentials && (
              <div className="space-y-5">
                <div className="flex flex-col items-center text-center">
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                    <CheckCircle2 className="size-7" />
                  </div>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#132147]">
                    Penghuni Berhasil Didaftarkan!
                  </h3>
                  <p className="mt-1 text-sm text-[#5B6478]">
                    Kamar {credentials.roomNumber} ({credentials.branchName})
                    kini berstatus <strong>Terisi</strong> dan invoice periode
                    pertama telah dicatat lunas.
                  </p>
                </div>

                {/* Deep Navy Credential Box */}
                <div className="rounded-2xl bg-[#132147] p-5 text-white space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-widest text-[#CBAB58]">
                        Kredensial Login Penghuni
                      </p>
                      <p className="mt-0.5 text-sm font-semibold">
                        {credentials.fullName}
                      </p>
                    </div>
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[#E8D296]">
                      Tampil Sekali
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.07] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-300">Email</p>
                        <p className="truncate font-mono text-sm font-medium text-white">
                          {credentials.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText('Email', credentials.email)
                        }
                        className="rounded-lg bg-white/10 p-2 text-slate-200 hover:bg-white/20"
                        aria-label="Salin Email"
                      >
                        <Copy className="size-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.07] px-3.5 py-2.5">
                      <div>
                        <p className="text-[11px] text-slate-300">
                          Password Sementara
                        </p>
                        <p className="font-mono text-lg font-bold tracking-wider text-[#CBAB58] tabular-nums">
                          {credentials.tempPassword}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            'Password Sementara',
                            credentials.tempPassword
                          )
                        }
                        className="rounded-lg bg-white/10 p-2 text-slate-200 hover:bg-white/20"
                        aria-label="Salin Password"
                      >
                        <Copy className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* WhatsApp Copy CTA */}
                <div className="space-y-2.5">
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleCopyWhatsAppMessage}
                    className="h-11 w-full rounded-xl bg-[#CBAB58] font-semibold text-[#132147] shadow-sm hover:bg-[#d8bc70]"
                  >
                    {copiedWa ? (
                      <>
                        <Check className="size-4" />
                        <span>Pesan WhatsApp Disalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-4" />
                        <span>Salin Pesan untuk WhatsApp</span>
                      </>
                    )}
                  </Button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={`https://wa.me/${normalizeWaPhone(credentials.phone)}?text=${encodeURIComponent(
                        buildWhatsAppMessage(
                          credentials,
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/login`
                            : '/login'
                        )
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                    >
                      <MessageCircle className="size-4" />
                      <span>Kirim via WA</span>
                    </a>

                    <a
                      href={`/api/contracts/${credentials.leaseId}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#132147] transition-colors hover:border-[#CBAB58]"
                    >
                      <FileText className="size-4 text-[#CBAB58]" />
                      <span>Unduh Kontrak PDF</span>
                    </a>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setModalOpen(false)}
                    className="h-10 w-full rounded-xl"
                  >
                    Selesai &amp; Tutup
                  </Button>
                </div>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
