import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowUpRight,
  BedDouble,
  CalendarClock,
  FileText,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  formatDateId,
  formatRupiah,
  getLeaseStatusBadgeClass,
  getLeaseStatusLabel,
  getRoomPriceByCycle,
  type LeaseWithDetails,
} from '@/lib/types'

export const metadata: Metadata = {
  title: 'Beranda Penghuni',
}

export default async function TenantDashboardPage() {
  const { profile, branch } = await requireRole(['TENANT'])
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
    .in('status', ['ACTIVE', 'CHECKOUT_REQUESTED'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle<LeaseWithDetails>()

  const activeAmount =
    lease && lease.rooms
      ? getRoomPriceByCycle(lease.rooms, lease.billing_cycle_months)
      : 0

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Hunian Anda
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Selamat Datang, {profile.full_name || 'Penghuni'}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Ringkasan informasi kamar dan masa sewa Anda di Kost SCI Putri.
        </p>
      </div>

      {lease && lease.rooms ? (
        <div className="grid gap-5 lg:grid-cols-3">
          {/* Hero Residency Card */}
          <div className="rounded-2xl bg-[#132147] p-6 text-white shadow-sm lg:col-span-2 flex flex-col justify-between">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#E8D296]">
                  <MapPin className="size-3.5 text-[#CBAB58]" />
                  {lease.branches?.name ?? branch?.name ?? 'Kost SCI Putri'}
                </span>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">
                  Kamar {lease.rooms.room_number}
                </h2>
                <p className="mt-1 text-sm text-slate-300">
                  Lantai {lease.rooms.floor} • Paket Sewa{' '}
                  {lease.billing_cycle_months} Bulan (All-In)
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${getLeaseStatusBadgeClass(
                  lease.status
                )}`}
              >
                {getLeaseStatusLabel(lease.status)}
              </span>
            </div>

            <div className="mt-8 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-400">Tanggal Masuk</p>
                <p className="mt-1 text-sm font-medium text-white tabular-nums">
                  {formatDateId(lease.start_date)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Jatuh Tempo Berikutnya</p>
                <p className="mt-1 text-sm font-semibold text-[#CBAB58] tabular-nums">
                  {formatDateId(lease.next_due_date)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Tarif Paket</p>
                <p className="mt-1 text-sm font-semibold text-white tabular-nums">
                  {formatRupiah(activeAmount)}
                </p>
              </div>
            </div>
          </div>

          {/* Contract Quick Card */}
          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm flex flex-col justify-between transition-all hover:shadow-md">
            <div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
                <FileText className="size-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#132147]">
                Surat Perjanjian Sewa
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5B6478]">
                Lihat detail peraturan kost, rincian masa sewa, dan unduh salinan
                resmi kontrak dalam format PDF kapan saja.
              </p>
            </div>

            <Link
              href="/tenant/contract"
              className="mt-6 inline-flex items-center justify-between rounded-xl bg-[#132147] px-4 py-3 text-sm font-medium text-white transition-all hover:bg-[#1c2f61]"
            >
              <span>Buka Kontrak Sewa</span>
              <ArrowUpRight className="size-4 text-[#CBAB58]" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#132147]">
            <BedDouble className="size-7 text-[#CBAB58]" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-[#132147]">
            Belum Ada Kontrak Sewa Aktif
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5B6478]">
            Akun Anda sudah aktif, namun belum terhubung ke kontrak kamar.
            Hubungi Pengelola cabang Kost SCI Putri jika Anda baru saja
            melakukan check-in.
          </p>
        </div>
      )}

      {/* Info cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm flex items-start gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#132147]">
              Sewa All-In Tanpa Biaya Tersembunyi
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5B6478]">
              Tarif sewa kamar sudah mencakup fasilitas air, listrik, WiFi, dan
              pengelolaan sampah bulanan.
            </p>
          </div>
        </div>

        <Link
          href="/tenant/billing"
          className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm flex items-start justify-between gap-3.5 transition-all hover:shadow-md hover:border-[#CBAB58]/60"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#132147]">
                Tagihan Sewa &amp; Iuran Sukarela
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5B6478]">
                Bayar tagihan berkala, ikut iuran dispenser &amp; gas, serta
                lihat kuitansi digital melalui Midtrans.
              </p>
            </div>
          </div>
          <ArrowUpRight className="size-4 shrink-0 text-[#CBAB58] mt-1" />
        </Link>
      </div>
    </div>
  )
}
