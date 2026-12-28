import type { Metadata } from 'next'
import {
  BedDouble,
  Building2,
  Calendar,
  Download,
  FileText,
  MapPin,
  ScrollText,
  ShieldCheck,
} from 'lucide-react'
import { CheckoutRequestCard } from '@/components/contract/checkout-request-card'
import { requireRole } from '@/lib/auth'
import { KOST_RULES } from '@/lib/pdf/lease-contract'
import { createClient } from '@/lib/supabase/server'
import {
  formatDateId,
  formatRupiah,
  getLeaseStatusBadgeClass,
  getLeaseStatusLabel,
  getRoomPriceByCycle,
  getTodayWibIso,
  type LeaseWithDetails,
} from '@/lib/types'

export const metadata: Metadata = {
  title: 'Kontrak Sewa',
}

export default async function TenantContractPage() {
  const { profile } = await requireRole(['TENANT'])
  const supabase = await createClient()

  const { data: lease } = await supabase
    .from('leases')
    .select(
      `
      *,
      branches (id, name, address, is_deposit_enabled),
      rooms (id, room_number, floor, price_1m, price_3m, price_6m, price_12m, status)
    `
    )
    .eq('tenant_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<LeaseWithDetails>()

  if (!lease || !lease.rooms || !lease.branches) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
            Dokumen Resmi
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
            Kontrak Sewa
          </h1>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <FileText className="size-7" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#132147]">
            Kontrak Sewa Belum Tersedia
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5B6478]">
            Anda belum memiliki data kontrak sewa yang terdaftar. Silakan
            hubungi Pengelola cabang Kost SCI Putri untuk verifikasi kamar.
          </p>
        </div>
      </div>
    )
  }

  const rentAmount = getRoomPriceByCycle(
    lease.rooms,
    lease.billing_cycle_months
  )
  const pdfDownloadUrl = `/api/contracts/${lease.id}/pdf`
  const contractCode = `SCI-${lease.id.slice(0, 8).toUpperCase()}`

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
            Dokumen Resmi • {contractCode}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
            Kontrak Sewa Kamar
          </h1>
          <p className="mt-1 text-sm text-[#5B6478]">
            Ringkasan masa sewa aktif, ketentuan hunian, dan unduhan resmi PDF.
          </p>
        </div>

        <a
          href={pdfDownloadUrl}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#132147] px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1c2f61] hover:shadow-md"
        >
          <Download className="size-4 text-[#CBAB58]" />
          <span>Download Kontrak (PDF)</span>
        </a>
      </div>

      {/* Hero Summary Card */}
      <div className="rounded-2xl bg-[#132147] p-6 sm:p-7 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#E8D296]">
              <Building2 className="size-3.5 text-[#CBAB58]" />
              <span>{lease.branches.name}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums">
              Kamar {lease.rooms.room_number} • Lantai {lease.rooms.floor}
            </h2>
            {lease.branches.address && (
              <p className="flex items-center gap-1.5 text-xs text-slate-300">
                <MapPin className="size-3.5 shrink-0 text-[#CBAB58]" />
                <span>{lease.branches.address}</span>
              </p>
            )}
          </div>

          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getLeaseStatusBadgeClass(
              lease.status
            )}`}
          >
            {getLeaseStatusLabel(lease.status)}
          </span>
        </div>

        <div className="mt-7 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-slate-400">Paket Durasi</p>
            <p className="mt-1 text-base font-semibold text-white tabular-nums">
              {lease.billing_cycle_months} Bulan
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Nominal Paket (All-In)</p>
            <p className="mt-1 text-base font-semibold text-[#CBAB58] tabular-nums">
              {formatRupiah(rentAmount)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Tanggal Mulai</p>
            <p className="mt-1 text-sm font-medium text-white tabular-nums">
              {formatDateId(lease.start_date)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Jatuh Tempo Berikutnya</p>
            <p className="mt-1 text-sm font-semibold text-white tabular-nums">
              {formatDateId(lease.next_due_date)}
            </p>
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-[#132147]/8 text-[#132147]">
              <BedDouble className="size-4.5" />
            </div>
            <h3 className="text-base font-semibold tracking-tight text-[#132147]">
              Detail Penghuni &amp; Deposit
            </h3>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2.5">
              <dt className="text-[#5B6478]">Nama Penghuni</dt>
              <dd className="font-medium text-[#132147] text-right">
                {profile.full_name || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2.5">
              <dt className="text-[#5B6478]">Email</dt>
              <dd className="font-medium text-[#132147] text-right break-all">
                {profile.email}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2.5">
              <dt className="text-[#5B6478]">No. WhatsApp</dt>
              <dd className="font-medium text-[#132147] tabular-nums">
                {profile.phone || '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-slate-100 pb-2.5">
              <dt className="text-[#5B6478]">Uang Deposit</dt>
              <dd className="font-semibold text-[#132147] tabular-nums">
                {formatRupiah(lease.deposit_amount)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#5B6478] flex items-center gap-1">
                <ShieldCheck className="size-3.5 text-[#CBAB58]" />
                Status Deposit
              </dt>
              <dd className="font-medium text-[#132147]">
                {lease.deposit_status === 'NONE'
                  ? 'Tidak Berlaku'
                  : lease.deposit_status}
              </dd>
            </div>
          </dl>

          <div className="pt-2">
            <a
              href={pdfDownloadUrl}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#CBAB58]/60 bg-[#CBAB58]/15 text-xs font-semibold text-[#132147] transition-colors hover:bg-[#CBAB58]/25"
            >
              <Download className="size-3.5" />
              <span>Unduh Salinan PDF Resmi</span>
            </a>
          </div>
        </div>

        {/* Rules Card */}
        <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
                <ScrollText className="size-4.5" />
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-tight text-[#132147]">
                  Peraturan &amp; Tata Tertib Kost SCI Putri
                </h3>
                <p className="text-xs text-[#5B6478]">
                  Termuat resmi di dalam Surat Perjanjian Sewa (PDF) Anda.
                </p>
              </div>
            </div>
            <Calendar className="hidden sm:block size-4 text-slate-300" />
          </div>

          <ol className="mt-5 space-y-3">
            {KOST_RULES.map((rule, index) => (
              <li
                key={index}
                className="flex items-start gap-3 rounded-xl bg-[#F8F8F6] p-3.5 text-sm leading-relaxed text-[#132147]"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#132147] text-xs font-semibold text-[#CBAB58] tabular-nums">
                  {index + 1}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Bagian Pengajuan Berhenti Sewa (Checkout) */}
      <CheckoutRequestCard
        leaseId={lease.id}
        status={lease.status}
        checkoutRequestedDate={lease.checkout_requested_date}
        minDateIso={getTodayWibIso()}
      />
    </div>
  )
}
