'use client'

import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Clock,
  Download,
  HeartHandshake,
  Printer,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  formatDateId,
  formatDateTimeId,
  formatRupiah,
  getInvoiceTypeLabel,
  type Branch,
  type InvoiceWithDetails,
} from '@/lib/types'

interface HeldDepositLease {
  id: string
  branch_id: string
  deposit_amount: number
  deposit_status: string
}

interface FinancialReportsClientProps {
  branches: Branch[]
  invoices: InvoiceWithDetails[]
  heldDepositLeases: HeldDepositLease[]
  currentYear: number
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

function formatCompactRupiah(val: number): string {
  if (val >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(val % 1_000_000 === 0 ? 0 : 1)} jt`
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)} rb`
  }
  return String(val)
}

function getInvoiceEffectiveDateIso(inv: InvoiceWithDetails): string {
  if (inv.status === 'PAID' && inv.paid_at) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(inv.paid_at))
  }
  return inv.due_date.split('T')[0]
}

export function FinancialReportsClient({
  branches,
  invoices,
  heldDepositLeases,
  currentYear,
}: FinancialReportsClientProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL')
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear))
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL')
  const [startDate, setStartDate] = useState<string>('')
  const [endDate, setEndDate] = useState<string>('')

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear])
    invoices.forEach((inv) => {
      const iso = getInvoiceEffectiveDateIso(inv)
      const y = Number(iso.slice(0, 4))
      if (!Number.isNaN(y) && y > 2020) years.add(y)
    })
    return Array.from(years).sort((a, b) => b - a)
  }, [invoices, currentYear])

  // Filter invoice berdasarkan cabang & periode
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (selectedBranchId !== 'ALL' && inv.branch_id !== selectedBranchId) {
        return false
      }
      const isoDate = getInvoiceEffectiveDateIso(inv)
      if (startDate && isoDate < startDate) return false
      if (endDate && isoDate > endDate) return false

      // Jika rentang tanggal custom tidak dipakai, gunakan filter Tahun & Bulan
      if (!startDate && !endDate) {
        if (selectedYear !== 'ALL' && !isoDate.startsWith(selectedYear)) {
          return false
        }
        if (selectedMonth !== 'ALL') {
          const monthStr = isoDate.slice(5, 7)
          if (monthStr !== selectedMonth) return false
        }
      }
      return true
    })
  }, [
    invoices,
    selectedBranchId,
    selectedYear,
    selectedMonth,
    startDate,
    endDate,
  ])

  const paidInvoices = useMemo(
    () => filteredInvoices.filter((i) => i.status === 'PAID'),
    [filteredInvoices]
  )

  const unpaidInvoices = useMemo(
    () => filteredInvoices.filter((i) => i.status === 'UNPAID'),
    [filteredInvoices]
  )

  // 4 Metrik Pemisahan Arus Kas
  const rentRevenue = useMemo(
    () =>
      paidInvoices
        .filter((i) => i.type === 'RENT')
        .reduce((sum, i) => sum + i.amount, 0),
    [paidInvoices]
  )

  const voluntaryRevenue = useMemo(
    () =>
      paidInvoices
        .filter((i) => i.type === 'VOLUNTARY_FEE')
        .reduce((sum, i) => sum + i.amount, 0),
    [paidInvoices]
  )

  const unpaidTotal = useMemo(
    () => unpaidInvoices.reduce((sum, i) => sum + i.amount, 0),
    [unpaidInvoices]
  )

  const heldDepositTotal = useMemo(() => {
    return heldDepositLeases
      .filter(
        (l) => selectedBranchId === 'ALL' || l.branch_id === selectedBranchId
      )
      .reduce((sum, l) => sum + l.deposit_amount, 0)
  }, [heldDepositLeases, selectedBranchId])

  // Data Grafik 1: Pendapatan Sewa vs Iuran Sukarela per Bulan (untuk tahun terpilih / semua)
  const monthlyChartData = useMemo(() => {
    const buckets = MONTH_NAMES.map((name, idx) => ({
      month: name,
      monthIndex: idx + 1,
      sewa: 0,
      iuran: 0,
    }))

    paidInvoices.forEach((inv) => {
      const iso = getInvoiceEffectiveDateIso(inv)
      const monthNum = Number(iso.slice(5, 7))
      if (monthNum >= 1 && monthNum <= 12) {
        if (inv.type === 'RENT') {
          buckets[monthNum - 1].sewa += inv.amount
        } else if (inv.type === 'VOLUNTARY_FEE') {
          buckets[monthNum - 1].iuran += inv.amount
        }
      }
    })

    return buckets
  }, [paidInvoices])

  // Data Grafik 2: Perbandingan per Cabang SCI 1-4
  const branchChartData = useMemo(() => {
    return branches.map((b) => {
      const bPaid = paidInvoices.filter((i) => i.branch_id === b.id)
      const sewa = bPaid
        .filter((i) => i.type === 'RENT')
        .reduce((s, i) => s + i.amount, 0)
      const iuran = bPaid
        .filter((i) => i.type === 'VOLUNTARY_FEE')
        .reduce((s, i) => s + i.amount, 0)
      return {
        name: b.name.replace(/^Kost\s+/i, ''),
        sewa,
        iuran,
      }
    })
  }, [branches, paidInvoices])

  function handleExportCsv() {
    if (paidInvoices.length === 0) {
      toast.error('Tidak ada transaksi lunas untuk diekspor pada filter ini.')
      return
    }

    const headers = [
      'No Invoice',
      'Tanggal Lunas',
      'Cabang',
      'Kamar',
      'Nama Penghuni',
      'Tipe Transaksi',
      'Nominal (Rp)',
      'Referensi Gateway',
    ]

    const escapeCsv = (val: string | number) => {
      const str = String(val).replace(/"/g, '""')
      return `"${str}"`
    }

    const rows = paidInvoices.map((inv) => [
      inv.invoice_number,
      inv.paid_at ? getInvoiceEffectiveDateIso(inv) : inv.due_date,
      inv.branches?.name ?? '-',
      inv.leases?.rooms?.room_number ?? '-',
      inv.profiles?.full_name ?? '-',
      getInvoiceTypeLabel(inv.type),
      inv.amount,
      inv.payment_gateway_ref ?? 'MANUAL',
    ])

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const periodLabel =
      startDate || endDate
        ? `${startDate || 'awal'}_${endDate || 'akhir'}`
        : `${selectedYear}-${selectedMonth}`
    link.download = `Laporan-Keuangan-Kost-SCI-${periodLabel}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('File CSV laporan keuangan berhasil diunduh.')
  }

  function handlePrintReport() {
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Header khusus saat print */}
      <div className="hidden print:block border-b-2 border-[#132147] pb-4 mb-4">
        <h1 className="text-xl font-bold text-[#132147]">
          Laporan Keuangan — Kost SCI Putri
        </h1>
        <p className="text-xs text-[#5B6478] mt-1">
          Periode:{' '}
          {startDate || endDate
            ? `${startDate ? formatDateId(startDate) : 'Awal'} s/d ${endDate ? formatDateId(endDate) : 'Sekarang'}`
            : `${selectedMonth === 'ALL' ? 'Semua Bulan' : MONTH_NAMES[Number(selectedMonth) - 1]} ${selectedYear === 'ALL' ? 'Semua Tahun' : selectedYear}`}
        </p>
      </div>

      {/* Filter & Export Controls (disembunyikan saat print) */}
      <div className="print:hidden rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 flex-1">
            <div className="space-y-1">
              <Label htmlFor="report-year" className="text-xs text-[#5B6478]">
                Tahun
              </Label>
              <select
                id="report-year"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value)
                  setStartDate('')
                  setEndDate('')
                }}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58]"
              >
                <option value="ALL">Semua Tahun</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="report-month" className="text-xs text-[#5B6478]">
                Bulan
              </Label>
              <select
                id="report-month"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value)
                  setStartDate('')
                  setEndDate('')
                }}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58]"
              >
                <option value="ALL">Semua Bulan</option>
                {MONTH_NAMES.map((m, idx) => (
                  <option
                    key={m}
                    value={String(idx + 1).padStart(2, '0')}
                  >
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="report-start" className="text-xs text-[#5B6478]">
                Dari Tanggal
              </Label>
              <Input
                id="report-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-10 rounded-xl tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="report-end" className="text-xs text-[#5B6478]">
                Sampai Tanggal
              </Label>
              <Input
                id="report-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-10 rounded-xl tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              className="h-10 rounded-xl border-slate-200 text-xs font-semibold text-[#132147] hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
            >
              <Download className="size-4 text-[#CBAB58]" />
              <span>Export CSV</span>
            </Button>
            <Button
              type="button"
              onClick={handlePrintReport}
              className="h-10 rounded-xl bg-[#132147] px-4 text-xs font-semibold text-white hover:bg-[#1c2f61]"
            >
              <Printer className="size-4 text-[#CBAB58]" />
              <span>Cetak / Simpan PDF</span>
            </Button>
          </div>
        </div>

        {/* Filter Cabang Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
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
      </div>

      {/* 4 KPI Cards — Pemisahan Arus Kas */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#5B6478]">
              Pendapatan Sewa Utama
            </p>
            <div className="flex size-9 items-center justify-center rounded-xl bg-[#132147]/8 text-[#132147]">
              <Wallet className="size-4.5" />
            </div>
          </div>
          <p className="mt-3 text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#132147]">
            {formatRupiah(rentRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#5B6478]">
            Invoice RENT berstatus PAID
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#5B6478]">
              Iuran Sukarela (Dispenser &amp; Gas)
            </p>
            <div className="flex size-9 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
              <HeartHandshake className="size-4.5" />
            </div>
          </div>
          <p className="mt-3 text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#132147]">
            {formatRupiah(voluntaryRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#5B6478]">
            Invoice VOLUNTARY_FEE (terpisah)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#5B6478]">
              Total Tagihan Belum Lunas
            </p>
            <div className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Clock className="size-4.5" />
            </div>
          </div>
          <p className="mt-3 text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-amber-700">
            {formatRupiah(unpaidTotal)}
          </p>
          <p className="mt-1 text-xs text-[#5B6478] tabular-nums">
            {unpaidInvoices.length} tagihan UNPAID
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#5B6478]">
              Deposit Aktif / Ditahan
            </p>
            <div className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="size-4.5" />
            </div>
          </div>
          <p className="mt-3 text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#132147]">
            {formatRupiah(heldDepositTotal)}
          </p>
          <p className="mt-1 text-xs text-[#5B6478]">
            Dana jaminan HELD (bukan pendapatan)
          </p>
        </div>
      </div>

      {/* 2 Recharts Visual Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Chart 1: Sewa vs Iuran Sukarela per Bulan */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold tracking-tight text-[#132147]">
              Sewa Utama vs Iuran Sukarela per Bulan
            </h2>
            <p className="text-xs text-[#5B6478]">
              Perbandingan arus kas masuk bulanan (transaksi lunas).
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E4EA"
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#5B6478', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactRupiah}
                  tick={{ fill: '#5B6478', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: '#E2E4EA',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="sewa"
                  name="Sewa Kamar"
                  fill="#132147"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="iuran"
                  name="Iuran Sukarela"
                  fill="#CBAB58"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Perbandingan per Cabang SCI 1-4 */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold tracking-tight text-[#132147]">
              Perbandingan Pendapatan per Cabang
            </h2>
            <p className="text-xs text-[#5B6478]">
              Distribusi pemasukan Sewa Utama dan Iuran Sukarela SCI 1 – 4.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={branchChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E4EA"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#5B6478', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactRupiah}
                  tick={{ fill: '#5B6478', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value ?? 0))}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: '#E2E4EA',
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="sewa"
                  name="Sewa Kamar"
                  fill="#132147"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="iuran"
                  name="Iuran Sukarela"
                  fill="#CBAB58"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabel Rincian Transaksi Lunas */}
      <div className="rounded-2xl border border-slate-200/70 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#132147]">
              Rincian Transaksi Lunas ({paidInvoices.length})
            </h2>
            <p className="text-xs text-[#5B6478]">
              Seluruh invoice berstatus PAID sesuai filter cabang dan periode.
            </p>
          </div>
        </div>

        {paidInvoices.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#5B6478]">
            Belum ada transaksi lunas pada periode dan cabang yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F8F8F6] text-[11px] uppercase tracking-wider text-[#5B6478]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Invoice</th>
                  <th className="px-5 py-3 font-semibold">Penghuni</th>
                  <th className="px-5 py-3 font-semibold">Cabang / Kamar</th>
                  <th className="px-5 py-3 font-semibold">Tipe</th>
                  <th className="px-5 py-3 font-semibold">Waktu Lunas</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Nominal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paidInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className="transition-colors hover:bg-[#F8F8F6]/70"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs text-[#132147] whitespace-nowrap">
                      {inv.invoice_number}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#132147]">
                      {inv.profiles?.full_name || '-'}
                    </td>
                    <td className="px-5 py-3.5 text-[#5B6478] whitespace-nowrap">
                      {inv.branches?.name ?? '-'}
                      {inv.leases?.rooms?.room_number
                        ? ` • Km. ${inv.leases.rooms.room_number}`
                        : ''}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          inv.type === 'RENT'
                            ? 'bg-slate-100 text-[#132147]'
                            : inv.type === 'VOLUNTARY_FEE'
                              ? 'bg-[#CBAB58]/20 text-[#856A24]'
                              : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {getInvoiceTypeLabel(inv.type)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#5B6478] tabular-nums whitespace-nowrap">
                      {formatDateTimeId(inv.paid_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#132147] tabular-nums whitespace-nowrap">
                      {formatRupiah(inv.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
