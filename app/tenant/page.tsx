import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowUpRight,
  BedDouble,
  CalendarClock,
  FileText,
  MapPin,
  Megaphone,
  Store,
  Wrench,
} from 'lucide-react'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  formatDateId,
  formatDateTimeId,
  formatRupiah,
  getLeaseStatusBadgeClass,
  getLeaseStatusLabel,
  getRoomPriceByCycle,
  type AnnouncementWithDetails,
  type LeaseWithDetails,
} from '@/lib/types'

export const metadata: Metadata = {
  title: 'Beranda Penghuni',
}

export default async function TenantDashboardPage() {
  const { profile, branch } = await requireRole(['TENANT'])
  const supabase = await createClient()

  const [{ data: lease }, { data: recentAnnouncements }] = await Promise.all([
    supabase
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
      .maybeSingle<LeaseWithDetails>(),
    supabase
      .from('announcements')
      .select('*, branches (id, name)')
      .order('created_at', { ascending: false })
      .limit(2)
      .returns<AnnouncementWithDetails[]>(),
  ])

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
          Ringkasan informasi kamar, pengumuman terbaru, dan layanan harian di
          Kost SCI Putri.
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
                Lihat detail peraturan kost, unduh salinan kontrak PDF, atau
                ajukan rencana checkout.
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

      {/* Pengumuman Terbaru (1-2 item) */}
      {recentAnnouncements && recentAnnouncements.length > 0 && (
        <section className="rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
                <Megaphone className="size-4.5" />
              </div>
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#132147]">
                  Pengumuman Terbaru
                </h2>
                <p className="text-xs text-[#5B6478]">
                  Informasi penting dari pengelola Kost SCI Putri.
                </p>
              </div>
            </div>
            <Link
              href="/tenant/announcements"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#132147] hover:text-[#9A7D2E]"
            >
              <span>Lihat Semua</span>
              <ArrowUpRight className="size-3.5 text-[#CBAB58]" />
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {recentAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-xl border border-slate-100 bg-[#F8F8F6] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#5B6478]">
                  <span className="font-semibold text-[#9A7D2E]">
                    {ann.branch_id === null
                      ? 'Semua Cabang'
                      : (ann.branches?.name ?? 'Cabang')}
                  </span>
                  <span className="tabular-nums">
                    {formatDateTimeId(ann.created_at)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#132147]">
                  {ann.title}
                </p>
                <p className="line-clamp-2 text-xs leading-relaxed text-[#5B6478]">
                  {ann.content}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Action Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/tenant/billing"
          className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm flex items-start justify-between gap-3 transition-all hover:shadow-md hover:border-[#CBAB58]/60"
        >
          <div className="space-y-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#CBAB58]/15 text-[#9A7D2E]">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#132147]">
                Tagihan &amp; Iuran
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#5B6478]">
                Bayar sewa kamar, iuran dispenser &amp; gas, dan cek kuitansi.
              </p>
            </div>
          </div>
          <ArrowUpRight className="size-4 shrink-0 text-[#CBAB58]" />
        </Link>

        <Link
          href="/tenant/complaints"
          className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm flex items-start justify-between gap-3 transition-all hover:shadow-md hover:border-[#CBAB58]/60"
        >
          <div className="space-y-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Wrench className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#132147]">
                Lapor Kerusakan
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#5B6478]">
                Buat tiket komplain fasilitas beserta foto dan pantau progres.
              </p>
            </div>
          </div>
          <ArrowUpRight className="size-4 shrink-0 text-[#CBAB58]" />
        </Link>

        <Link
          href="/tenant/umkm"
          className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm flex items-start justify-between gap-3 transition-all hover:shadow-md hover:border-[#CBAB58]/60"
        >
          <div className="space-y-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Store className="size-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#132147]">
                Direktori UMKM
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#5B6478]">
                Laundry, warung makan, apotek, &amp; fotokopi terdekat via WA.
              </p>
            </div>
          </div>
          <ArrowUpRight className="size-4 shrink-0 text-[#CBAB58]" />
        </Link>
      </div>
    </div>
  )
}
