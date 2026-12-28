'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  ArrowLeftRight,
  BarChart3,
  BedDouble,
  Building2,
  FileText,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  MapPin,
  Megaphone,
  Receipt,
  Store,
  Users,
  Wrench,
} from 'lucide-react'
import { logoutAction } from '@/app/actions/auth'
import { NotificationBell } from '@/components/layout/notification-bell'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getRoleLabel, type NotificationItem, type Profile } from '@/lib/types'

export type ShellSection = 'admin' | 'manager' | 'tenant'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  exact?: boolean
  mobilePrimary?: boolean
}

const NAV_ITEMS: Record<ShellSection, NavItem[]> = {
  admin: [
    {
      label: 'Beranda',
      href: '/admin',
      icon: LayoutDashboard,
      exact: true,
      mobilePrimary: true,
    },
    { label: 'Cabang', href: '/admin/branches', icon: Building2 },
    {
      label: 'Kamar',
      href: '/admin/rooms',
      icon: BedDouble,
      mobilePrimary: true,
    },
    {
      label: 'Penghuni',
      href: '/admin/tenants',
      icon: Users,
      mobilePrimary: true,
    },
    { label: 'Tagihan', href: '/admin/billing', icon: Receipt },
    {
      label: 'Laporan',
      href: '/admin/reports',
      icon: BarChart3,
      mobilePrimary: true,
    },
    { label: 'Komplain', href: '/admin/complaints', icon: Wrench },
    { label: 'Pengumuman', href: '/admin/announcements', icon: Megaphone },
    { label: 'UMKM', href: '/admin/umkm', icon: Store },
  ],
  manager: [
    {
      label: 'Beranda',
      href: '/manager',
      icon: LayoutDashboard,
      exact: true,
      mobilePrimary: true,
    },
    {
      label: 'Kamar',
      href: '/manager/rooms',
      icon: BedDouble,
      mobilePrimary: true,
    },
    {
      label: 'Penghuni',
      href: '/manager/tenants',
      icon: Users,
      mobilePrimary: true,
    },
    {
      label: 'Komplain',
      href: '/manager/complaints',
      icon: Wrench,
      mobilePrimary: true,
    },
    { label: 'Tagihan', href: '/manager/billing', icon: Receipt },
    { label: 'Pengumuman', href: '/manager/announcements', icon: Megaphone },
    { label: 'UMKM', href: '/manager/umkm', icon: Store },
  ],
  tenant: [
    {
      label: 'Beranda',
      href: '/tenant',
      icon: Home,
      exact: true,
      mobilePrimary: true,
    },
    {
      label: 'Tagihan',
      href: '/tenant/billing',
      icon: Receipt,
      mobilePrimary: true,
    },
    {
      label: 'Komplain',
      href: '/tenant/complaints',
      icon: Wrench,
      mobilePrimary: true,
    },
    {
      label: 'Kontrak',
      href: '/tenant/contract',
      icon: FileText,
      mobilePrimary: true,
    },
    { label: 'Pengumuman', href: '/tenant/announcements', icon: Megaphone },
    { label: 'UMKM Sekitar', href: '/tenant/umkm', icon: Store },
  ],
}

interface AppShellProps {
  section: ShellSection
  profile: Profile
  branchName?: string | null
  notifications?: NotificationItem[]
  children: React.ReactNode
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split('@')[0] || 'KS'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

function getFirstName(name: string, email: string): string {
  const clean = name.trim()
  if (clean) return clean.split(/\s+/)[0]
  return email.split('@')[0] || 'Pengguna'
}

export function AppShell({
  section,
  profile,
  branchName,
  notifications,
  children,
}: AppShellProps) {
  const pathname = usePathname()
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const navItems = NAV_ITEMS[section]
  const mobilePrimaryItems = navItems.filter((i) => i.mobilePrimary)
  const mobileOverflowItems = navItems.filter((i) => !i.mobilePrimary)

  const firstName = getFirstName(profile.full_name, profile.email)
  const initials = getInitials(profile.full_name, profile.email)

  const branchIndicator =
    profile.role === 'ADMIN'
      ? 'Semua Cabang (SCI 1–4)'
      : branchName || 'Cabang belum diatur'

  function isActive(item: NavItem) {
    if (item.exact) {
      return pathname === item.href
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`)
  }

  const isOverflowActive = mobileOverflowItems.some((item) => isActive(item))

  function handleLogout() {
    startTransition(async () => {
      await logoutAction()
    })
  }

  return (
    <div className="flex min-h-dvh bg-[#F0EFEB] text-[#132147]">
      {/* Desktop Sidebar — Deep Navy #132147 with Warm Gold #CBAB58 accents */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-dvh bg-[#132147] text-white shadow-xl print:hidden">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-6 py-6 border-b border-white/10">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-[#CBAB58]/40">
            <Building2 className="size-5 text-[#CBAB58]" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-white">
              Kost SCI Putri
            </p>
            <p className="truncate text-[11px] font-medium uppercase tracking-wider text-[#CBAB58]">
              {getRoleLabel(profile.role)}
            </p>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-5">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
            Menu Utama
          </p>
          {navItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? 'bg-white/12 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#CBAB58]" />
                )}
                <Icon
                  className={`size-4.5 shrink-0 transition-colors ${
                    active
                      ? 'text-[#CBAB58]'
                      : 'text-slate-400 group-hover:text-white'
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            )
          })}

          {/* Switcher khusus Admin antara Panel Admin & Panel Pengelola */}
          {profile.role === 'ADMIN' && (
            <div className="pt-4 mt-4 border-t border-white/10">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                Pindah Panel
              </p>
              <Link
                href={section === 'admin' ? '/manager' : '/admin'}
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <ArrowLeftRight className="size-4 text-[#CBAB58]" />
                <span>
                  {section === 'admin' ? 'Mode Pengelola' : 'Kembali ke Admin'}
                </span>
              </Link>
            </div>
          )}
        </nav>

        {/* Bottom User Profile & Logout */}
        <div className="border-t border-white/10 p-4">
          <div className="rounded-2xl bg-white/[0.06] p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#CBAB58]/20 text-xs font-semibold text-[#E8D296] ring-1 ring-[#CBAB58]/40">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {profile.full_name || firstName}
                </p>
                <p className="truncate text-xs text-slate-300">
                  {profile.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isPending}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 hover:text-white disabled:opacity-50"
            >
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <LogOut className="size-3.5 text-[#CBAB58]" />
              )}
              <span>{isPending ? 'Keluar...' : 'Keluar Akun'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimalist Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#F0EFEB]/90 backdrop-blur-md print:hidden">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#132147] text-[#CBAB58] lg:hidden">
                <Building2 className="size-4.5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm sm:text-base font-semibold tracking-tight text-[#132147]">
                  Halo, {firstName}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-[#5B6478]">
                  <MapPin className="size-3 shrink-0 text-[#CBAB58]" />
                  <span className="truncate">{branchIndicator}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {notifications !== undefined && (
                <NotificationBell initialNotifications={notifications} />
              )}
              <span className="hidden sm:inline-flex items-center rounded-full border border-[#CBAB58]/40 bg-[#CBAB58]/10 px-3 py-1 text-xs font-medium text-[#132147]">
                {getRoleLabel(profile.role)}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isPending}
                className="inline-flex lg:hidden items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-[#132147] shadow-2xs transition-colors hover:bg-slate-50 disabled:opacity-50"
                aria-label="Keluar"
              >
                {isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <LogOut className="size-3.5 text-[#5B6478]" />
                )}
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar — 4 Primary + 1 "Lainnya" */}
      <nav
        aria-label="Navigasi Utama Mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md lg:hidden pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-1.5 py-1.5">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#132147]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {active && (
                  <span className="absolute top-0.5 h-1 w-6 rounded-full bg-[#CBAB58]" />
                )}
                <Icon
                  className={`size-5 transition-transform ${
                    active ? 'text-[#132147] scale-105' : ''
                  }`}
                />
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </Link>
            )
          })}

          <button
            type="button"
            onClick={() => setMoreMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors ${
              isOverflowActive
                ? 'text-[#132147]'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {isOverflowActive && (
              <span className="absolute top-0.5 h-1 w-6 rounded-full bg-[#CBAB58]" />
            )}
            <LayoutGrid
              className={`size-5 ${isOverflowActive ? 'text-[#132147]' : ''}`}
            />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Sheet / Modal */}
      <Dialog open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
        <DialogContent className="rounded-2xl sm:max-w-sm bg-white p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-[#132147]">
              Menu Lainnya
            </DialogTitle>
            <DialogDescription>
              Akses cepat fitur tambahan Kost SCI Putri.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {mobileOverflowItems.map((item) => {
              const Icon = item.icon
              const active = isActive(item)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreMenuOpen(false)}
                  className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-sm font-medium transition-all ${
                    active
                      ? 'border-[#132147] bg-[#132147] text-white'
                      : 'border-slate-200/80 bg-[#F8F8F6] text-[#132147] hover:border-[#CBAB58]'
                  }`}
                >
                  <Icon
                    className={`size-5 ${
                      active ? 'text-[#CBAB58]' : 'text-[#CBAB58]'
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </div>

          {profile.role === 'ADMIN' && (
            <Link
              href={section === 'admin' ? '/manager' : '/admin'}
              onClick={() => setMoreMenuOpen(false)}
              className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-[#CBAB58]/50 bg-[#CBAB58]/10 px-4 py-2.5 text-xs font-semibold text-[#132147]"
            >
              <ArrowLeftRight className="size-4 text-[#9A7D2E]" />
              <span>
                {section === 'admin'
                  ? 'Beralih ke Mode Pengelola'
                  : 'Kembali ke Panel Admin'}
              </span>
            </Link>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
