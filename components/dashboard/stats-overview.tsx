'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight,
  BedDouble,
  Building2,
  CheckCircle2,
  DoorOpen,
  Receipt,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react'
import type { Branch, Room } from '@/lib/types'

interface ActiveLeaseSummary {
  id: string
  branch_id: string
  status: string
}

interface StatsOverviewProps {
  basePath: '/admin' | '/manager'
  branches: Branch[]
  rooms: Room[]
  activeLeases: ActiveLeaseSummary[]
  showAllBranchesFilter: boolean
}

export function StatsOverview({
  basePath,
  branches,
  rooms,
  activeLeases,
  showAllBranchesFilter,
}: StatsOverviewProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    showAllBranchesFilter ? 'ALL' : (branches[0]?.id ?? 'ALL')
  )

  const filteredRooms = useMemo(() => {
    if (selectedBranchId === 'ALL') return rooms
    return rooms.filter((r) => r.branch_id === selectedBranchId)
  }, [rooms, selectedBranchId])

  const filteredLeases = useMemo(() => {
    if (selectedBranchId === 'ALL') return activeLeases
    return activeLeases.filter((l) => l.branch_id === selectedBranchId)
  }, [activeLeases, selectedBranchId])

  const totalRooms = filteredRooms.length
  const occupiedRooms = filteredRooms.filter(
    (r) => r.status === 'OCCUPIED'
  ).length
  const availableRooms = filteredRooms.filter(
    (r) => r.status === 'AVAILABLE'
  ).length
  const maintenanceRooms = filteredRooms.filter(
    (r) => r.status === 'MAINTENANCE'
  ).length
  const activeTenants = filteredLeases.length
  const occupancyRate =
    totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0

  const statCards = [
    {
      label: 'Total Kamar',
      value: totalRooms,
      sub:
        maintenanceRooms > 0
          ? `${maintenanceRooms} dalam perbaikan`
          : 'Siap operasional',
      icon: BedDouble,
      iconBg: 'bg-[#132147]/8 text-[#132147]',
    },
    {
      label: 'Kamar Terisi',
      value: occupiedRooms,
      sub: `Okupansi ${occupancyRate}%`,
      icon: CheckCircle2,
      iconBg: 'bg-slate-100 text-[#132147]',
    },
    {
      label: 'Kamar Kosong',
      value: availableRooms,
      sub: 'Tersedia untuk check-in',
      icon: DoorOpen,
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total Penghuni Aktif',
      value: activeTenants,
      sub: 'Kontrak berjalan',
      icon: UserCheck,
      iconBg: 'bg-[#CBAB58]/15 text-[#9A7D2E]',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Quick Branch Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {showAllBranchesFilter && (
          <button
            type="button"
            onClick={() => setSelectedBranchId('ALL')}
            className={`rounded-full px-4 py-2 text-xs font-medium transition-all ${
              selectedBranchId === 'ALL'
                ? 'bg-[#132147] text-white shadow-sm'
                : 'border border-slate-200/80 bg-white text-[#5B6478] hover:border-[#CBAB58]/60 hover:text-[#132147]'
            }`}
          >
            Semua Cabang
          </button>
        )}
        {branches.map((branch) => {
          const active = selectedBranchId === branch.id
          return (
            <button
              key={branch.id}
              type="button"
              onClick={() => setSelectedBranchId(branch.id)}
              className={`rounded-full px-4 py-2 text-xs font-medium transition-all ${
                active
                  ? 'bg-[#132147] text-white shadow-sm'
                  : 'border border-slate-200/80 bg-white text-[#5B6478] hover:border-[#CBAB58]/60 hover:text-[#132147]'
              }`}
            >
              {branch.name}
            </button>
          )
        })}
      </div>

      {/* 4 KPI Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-all hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-[#5B6478]">
                  {card.label}
                </p>
                <div
                  className={`flex size-9 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="size-4.5" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-[#132147]">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#5B6478] tabular-nums">
                {card.sub}
              </p>
            </div>
          )
        })}
      </div>

      {/* Occupancy Progress + Quick Navigation */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#132147]">
                Ringkasan Hunian per Cabang
              </h2>
              <p className="text-xs text-[#5B6478]">
                Distribusi status kamar secara real-time di Kost SCI Putri.
              </p>
            </div>
            <span className="rounded-full bg-[#CBAB58]/15 px-3 py-1 text-xs font-semibold tabular-nums text-[#132147]">
              {occupancyRate}% Terisi
            </span>
          </div>

          <div className="mt-5 space-y-3.5">
            {branches.length === 0 ? (
              <p className="text-sm text-[#5B6478]">
                Belum ada cabang terdaftar.
              </p>
            ) : (
              branches
                .filter(
                  (b) =>
                    selectedBranchId === 'ALL' || b.id === selectedBranchId
                )
                .map((branch) => {
                  const bRooms = rooms.filter((r) => r.branch_id === branch.id)
                  const bOccupied = bRooms.filter(
                    (r) => r.status === 'OCCUPIED'
                  ).length
                  const bAvailable = bRooms.filter(
                    (r) => r.status === 'AVAILABLE'
                  ).length
                  const bMaint = bRooms.filter(
                    (r) => r.status === 'MAINTENANCE'
                  ).length
                  const pct =
                    bRooms.length > 0
                      ? Math.round((bOccupied / bRooms.length) * 100)
                      : 0

                  return (
                    <div
                      key={branch.id}
                      className="rounded-xl border border-slate-100 bg-[#F8F8F6] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Building2 className="size-4 text-[#CBAB58]" />
                          <span className="text-sm font-semibold text-[#132147]">
                            {branch.name}
                          </span>
                        </div>
                        <span className="text-xs font-medium tabular-nums text-[#5B6478]">
                          {bOccupied}/{bRooms.length} terisi
                        </span>
                      </div>

                      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className="h-full rounded-full bg-[#132147] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
                        <span className="text-emerald-700 font-medium">
                          {bAvailable} Kosong
                        </span>
                        <span className="text-[#132147] font-medium">
                          {bOccupied} Terisi
                        </span>
                        {bMaint > 0 && (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <Wrench className="size-3" />
                            {bMaint} Perbaikan
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })
            )}
          </div>
        </div>

        {/* Quick Actions Card */}
        <div className="rounded-2xl border border-slate-200/70 bg-[#132147] p-6 text-white shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
              Akses Cepat
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">
              Operasional Harian
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Kelola ketersediaan kamar, onboarding penghuni baru, dan pengaturan
              properti dengan cepat.
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            <Link
              href={`${basePath}/tenants`}
              className="flex items-center justify-between rounded-xl bg-[#CBAB58] px-4 py-3 text-sm font-semibold text-[#132147] transition-all hover:bg-[#d8bc70]"
            >
              <span className="flex items-center gap-2">
                <Users className="size-4" />
                Kelola &amp; Tambah Penghuni
              </span>
              <ArrowUpRight className="size-4" />
            </Link>

            <Link
              href={`${basePath}/rooms`}
              className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-white/15"
            >
              <span className="flex items-center gap-2">
                <BedDouble className="size-4 text-[#CBAB58]" />
                Kelola Daftar Kamar
              </span>
              <ArrowUpRight className="size-4 text-slate-300" />
            </Link>

            <Link
              href={`${basePath}/billing`}
              className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-white/15"
            >
              <span className="flex items-center gap-2">
                <Receipt className="size-4 text-[#CBAB58]" />
                Pantau Tagihan &amp; Bayar
              </span>
              <ArrowUpRight className="size-4 text-slate-300" />
            </Link>

            {basePath === '/admin' && (
              <Link
                href="/admin/branches"
                className="flex items-center justify-between rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-white/15"
              >
                <span className="flex items-center gap-2">
                  <Building2 className="size-4 text-[#CBAB58]" />
                  Pengaturan Cabang
                </span>
                <ArrowUpRight className="size-4 text-slate-300" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
