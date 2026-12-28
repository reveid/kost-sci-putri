'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Loader2,
  Play,
  Receipt,
  Search,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { ReceiptModal } from '@/components/billing/receipt-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  diffDaysIso,
  formatDateId,
  formatDateTimeId,
  formatRupiah,
  getInvoiceStatusBadgeClass,
  getInvoiceStatusLabel,
  getInvoiceTypeLabel,
  type Branch,
  type InvoiceStatus,
  type InvoiceType,
  type InvoiceWithDetails,
} from '@/lib/types'

interface CronSimulationResult {
  dateWib: string
  generatedInvoicesCount: number
  remindersSentCount: number
  skippedDuplicateReminders: number
  generatedInvoices: string[]
  sentReminders: string[]
}

interface BillingMonitorProps {
  branches: Branch[]
  invoices: InvoiceWithDetails[]
  todayWibIso: string
  isAdminMode: boolean
}

export function BillingMonitor({
  branches,
  invoices,
  todayWibIso,
  isAdminMode,
}: BillingMonitorProps) {
  const router = useRouter()
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches.length > 1 ? 'ALL' : (branches[0]?.id ?? 'ALL')
  )
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | InvoiceStatus>(
    'ALL'
  )
  const [selectedType, setSelectedType] = useState<'ALL' | InvoiceType>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedReceipt, setSelectedReceipt] =
    useState<InvoiceWithDetails | null>(null)

  const [isRunningCron, setIsRunningCron] = useState(false)
  const [cronResult, setCronResult] = useState<CronSimulationResult | null>(
    null
  )

  const branchFilteredInvoices = useMemo(() => {
    if (selectedBranchId === 'ALL') return invoices
    return invoices.filter((inv) => inv.branch_id === selectedBranchId)
  }, [invoices, selectedBranchId])

  const filteredInvoices = useMemo(() => {
    return branchFilteredInvoices.filter((inv) => {
      if (selectedStatus !== 'ALL' && inv.status !== selectedStatus) {
        return false
      }
      if (selectedType !== 'ALL' && inv.type !== selectedType) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const tenantName = inv.profiles?.full_name?.toLowerCase() ?? ''
        const invNum = inv.invoice_number.toLowerCase()
        const roomNum = inv.leases?.rooms?.room_number?.toLowerCase() ?? ''
        const bName = inv.branches?.name?.toLowerCase() ?? ''
        return (
          tenantName.includes(q) ||
          invNum.includes(q) ||
          roomNum.includes(q) ||
          bName.includes(q)
        )
      }
      return true
    })
  }, [branchFilteredInvoices, selectedStatus, selectedType, searchQuery])

  // Ringkasan metrik
  const unpaidList = branchFilteredInvoices.filter((i) => i.status === 'UNPAID')
  const paidList = branchFilteredInvoices.filter((i) => i.status === 'PAID')
  const paidRentSum = paidList
    .filter((i) => i.type === 'RENT')
    .reduce((acc, cur) => acc + cur.amount, 0)
  const paidVoluntarySum = paidList
    .filter((i) => i.type === 'VOLUNTARY_FEE')
    .reduce((acc, cur) => acc + cur.amount, 0)
  const unpaidTotalSum = unpaidList.reduce((acc, cur) => acc + cur.amount, 0)

  async function handleRunCronSimulation() {
    setIsRunningCron(true)
    try {
      const response = await fetch('/api/cron/billing-reminders', {
        method: 'POST',
      })
      const data = (await response.json()) as CronSimulationResult & {
        success?: boolean
        error?: string
      }

      if (!response.ok || !data.success) {
        toast.error(data.error || 'Gagal menjalankan simulasi cek tagihan.')
        return
      }

      setCronResult(data)
      toast.success(
        `Selesai! ${data.generatedInvoicesCount} tagihan baru dibuat, ${data.remindersSentCount} pengingat H-3/H-2/H-1 dikirim.`
      )
      router.refresh()
    } catch {
      toast.error('Gagal menghubungi endpoint cron billing-reminders.')
    } finally {
      setIsRunningCron(false)
    }
  }

  return (
    <>
      <div className="space-y-6">
        {/* Admin Cron Simulation Action Banner */}
        {isAdminMode && (
          <div className="rounded-2xl bg-[#132147] p-5 sm:p-6 text-white shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
                  <BellRing className="size-3.5" />
                  <span>Otomasi Penagihan &amp; Pengingat</span>
                </div>
                <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                  Cek Tagihan H-7 &amp; Kirim Pengingat H-3 / H-2 / H-1
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                  Berjalan otomatis setiap hari pukul 08.00 WIB via Vercel Cron.
                  Anda dapat memicunya secara manual di sini untuk menguji
                  pembuatan invoice sewa otomatis dan pengiriman notifikasi.
                </p>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={isRunningCron}
                onClick={handleRunCronSimulation}
                className="h-11 shrink-0 rounded-xl bg-[#CBAB58] px-5 font-semibold text-[#132147] shadow-sm hover:bg-[#d8bc70]"
              >
                {isRunningCron ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Memproses Cron...</span>
                  </>
                ) : (
                  <>
                    <Play className="size-4" />
                    <span>Jalankan Cek Tagihan &amp; Pengingat (Simulasi Cron)</span>
                  </>
                )}
              </Button>
            </div>

            {cronResult && (
              <div className="mt-4 rounded-xl border border-white/15 bg-white/[0.07] p-4 text-xs space-y-2">
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span className="text-[#E8D296] font-semibold">
                    Tanggal WIB: {formatDateId(cronResult.dateWib)}
                  </span>
                  <span>
                    Invoice baru:{' '}
                    <strong>{cronResult.generatedInvoicesCount}</strong>
                  </span>
                  <span>
                    Pengingat terkirim:{' '}
                    <strong>{cronResult.remindersSentCount}</strong>
                  </span>
                  <span>
                    Duplikat dilewati:{' '}
                    <strong>{cronResult.skippedDuplicateReminders}</strong>
                  </span>
                </div>

                {cronResult.generatedInvoices.length > 0 && (
                  <div className="pt-1 text-slate-200">
                    <p className="font-semibold text-[#CBAB58]">
                      Invoice Diterbitkan:
                    </p>
                    <ul className="mt-1 list-disc list-inside space-y-0.5">
                      {cronResult.generatedInvoices.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {cronResult.sentReminders.length > 0 && (
                  <div className="pt-1 text-slate-200">
                    <p className="font-semibold text-[#CBAB58]">
                      Notifikasi Pengingat Terkirim:
                    </p>
                    <ul className="mt-1 list-disc list-inside space-y-0.5">
                      {cronResult.sentReminders.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* KPI Cards: Admin melihat agregasi nominal, Manager melihat hitungan status */}
        <div
          className={`grid gap-4 sm:grid-cols-2 ${
            isAdminMode ? 'xl:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#5B6478]">
                Menunggu Pembayaran
              </p>
              <div className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Clock className="size-4.5" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-[#132147]">
              {unpaidList.length}{' '}
              <span className="text-sm font-normal text-[#5B6478]">
                tagihan
              </span>
            </p>
            <p className="mt-1 text-xs text-[#5B6478] tabular-nums">
              {isAdminMode
                ? `Total ${formatRupiah(unpaidTotalSum)}`
                : 'Berstatus UNPAID'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#5B6478]">
                Tagihan Lunas
              </p>
              <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-4.5" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-[#132147]">
              {paidList.length}{' '}
              <span className="text-sm font-normal text-[#5B6478]">
                transaksi
              </span>
            </p>
            <p className="mt-1 text-xs text-[#5B6478]">
              Terverifikasi PAID
            </p>
          </div>

          {isAdminMode ? (
            <>
              <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#5B6478]">
                    Pendapatan Sewa Lunas
                  </p>
                  <div className="flex size-9 items-center justify-center rounded-xl bg-[#132147]/8 text-[#132147]">
                    <Wallet className="size-4.5" />
                  </div>
                </div>
                <p className="mt-3 text-xl font-semibold tracking-tight tabular-nums text-[#132147]">
                  {formatRupiah(paidRentSum)}
                </p>
                <p className="mt-1 text-xs text-[#5B6478]">
                  Khusus tipe RENT
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#5B6478]">
                    Iuran Sukarela Lunas
                  </p>
                  <div className="flex size-9 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
                    <HeartHandshake className="size-4.5" />
                  </div>
                </div>
                <p className="mt-3 text-xl font-semibold tracking-tight tabular-nums text-[#132147]">
                  {formatRupiah(paidVoluntarySum)}
                </p>
                <p className="mt-1 text-xs text-[#5B6478]">
                  Terpisah dari sewa kamar
                </p>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#5B6478]">
                  Total Tercatat
                </p>
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#132147]/8 text-[#132147]">
                  <Receipt className="size-4.5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-[#132147]">
                {branchFilteredInvoices.length}{' '}
                <span className="text-sm font-normal text-[#5B6478]">
                  invoice
                </span>
              </p>
              <p className="mt-1 text-xs text-[#5B6478]">
                Sewa, deposit &amp; iuran sukarela
              </p>
            </div>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari penghuni, kamar, no. invoice..."
                className="h-10 rounded-xl border-slate-200 pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { v: 'ALL', label: 'Semua Status' },
                  { v: 'UNPAID', label: 'Belum Bayar' },
                  { v: 'PAID', label: 'Lunas' },
                  { v: 'EXPIRED', label: 'Kedaluwarsa' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setSelectedStatus(opt.v)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                    selectedStatus === opt.v
                      ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                      : 'border border-slate-200/70 bg-white text-[#5B6478] hover:text-[#132147]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
            {branches.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedBranchId('ALL')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    selectedBranchId === 'ALL'
                      ? 'bg-[#132147] text-white shadow-2xs'
                      : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                  }`}
                >
                  Semua Cabang
                </button>
                {branches.map((branch) => (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setSelectedBranchId(branch.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                      selectedBranchId === branch.id
                        ? 'bg-[#132147] text-white shadow-2xs'
                        : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                    }`}
                  >
                    {branch.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { v: 'ALL', label: 'Semua Tipe' },
                  { v: 'RENT', label: 'Sewa Kamar' },
                  { v: 'VOLUNTARY_FEE', label: 'Iuran Sukarela' },
                  { v: 'DEPOSIT', label: 'Deposit' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setSelectedType(opt.v)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition-all ${
                    selectedType === opt.v
                      ? 'bg-[#132147] text-white'
                      : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Invoice List */}
        {filteredInvoices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
              <Receipt className="size-7" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-[#132147]">
              Tidak Ada Data Tagihan
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[#5B6478]">
              Belum ada tagihan yang sesuai dengan filter cabang, status, atau
              tipe transaksi yang dipilih.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInvoices.map((inv) => {
              const daysLeft = diffDaysIso(todayWibIso, inv.due_date)
              const roomNum = inv.leases?.rooms?.room_number

              return (
                <div
                  key={inv.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-all hover:shadow-md lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#132147]">
                        {inv.profiles?.full_name || 'Penghuni'}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getInvoiceStatusBadgeClass(
                          inv.status
                        )}`}
                      >
                        {getInvoiceStatusLabel(inv.status)}
                      </span>
                      <span className="rounded-full bg-[#F0EFEB] px-2.5 py-0.5 text-[11px] font-medium text-[#132147]">
                        {getInvoiceTypeLabel(inv.type)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5B6478]">
                      <span className="font-mono">{inv.invoice_number}</span>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="size-3.5 text-[#CBAB58]" />
                        {inv.branches?.name ?? '-'}
                        {roomNum ? ` • Kamar ${roomNum}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarClock className="size-3.5 text-[#CBAB58]" />
                        {inv.status === 'PAID'
                          ? `Lunas: ${formatDateTimeId(inv.paid_at)}`
                          : `Jatuh tempo: ${formatDateId(inv.due_date)}${
                              inv.status === 'UNPAID' && daysLeft >= 0 && daysLeft <= 3
                                ? ` (H-${daysLeft})`
                                : inv.status === 'UNPAID' && daysLeft < 0
                                  ? ` (Lewat ${Math.abs(daysLeft)} hr)`
                                  : ''
                            }`}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0 shrink-0">
                    <p className="text-base font-bold text-[#132147] tabular-nums">
                      {formatRupiah(inv.amount)}
                    </p>
                    {inv.status === 'PAID' ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedReceipt(inv)}
                        className="h-9 rounded-xl border-slate-200 text-xs font-medium text-[#132147] hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
                      >
                        <Receipt className="size-3.5 text-[#CBAB58]" />
                        <span>Kuitansi</span>
                      </Button>
                    ) : (
                      <span className="text-xs font-medium text-amber-700 px-2">
                        {inv.status === 'UNPAID'
                          ? 'Menunggu bayar'
                          : 'Kedaluwarsa'}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ReceiptModal
        invoice={selectedReceipt}
        onClose={() => setSelectedReceipt(null)}
      />
    </>
  )
}
