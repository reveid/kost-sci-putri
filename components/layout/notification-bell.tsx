'use client'

import { useState, useTransition } from 'react'
import { Bell, CheckCheck, Clock, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/app/actions/notifications'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDateTimeId, type NotificationItem } from '@/lib/types'

interface NotificationBellProps {
  initialNotifications: NotificationItem[]
}

export function NotificationBell({
  initialNotifications,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications)
  const [isPending, startTransition] = useTransition()

  const unreadCount = notifications.filter((n) => !n.is_read).length

  function handleMarkRead(id: string) {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
    )
    startTransition(async () => {
      await markNotificationReadAction(id)
    })
  }

  function handleMarkAllRead() {
    if (unreadCount === 0) return
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, is_read: true }))
    )
    startTransition(async () => {
      const res = await markAllNotificationsReadAction()
      if (res.success) {
        toast.success('Semua notifikasi ditandai sudah dibaca.')
      }
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex size-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-[#132147] shadow-2xs transition-all hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
        aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
      >
        <Bell className="size-4.5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-4.5 h-4.5 items-center justify-center rounded-full bg-[#CBAB58] px-1 text-[10px] font-bold tabular-nums text-[#132147] ring-2 ring-[#F0EFEB]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md bg-white p-0 overflow-hidden max-h-[85dvh] flex flex-col">
          <div className="border-b border-slate-100 px-6 py-5">
            <DialogHeader>
              <div className="flex items-center justify-between gap-2 pr-8">
                <div>
                  <DialogTitle className="text-lg font-semibold text-[#132147] flex items-center gap-2">
                    <Bell className="size-4.5 text-[#CBAB58]" />
                    <span>Notifikasi</span>
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    {unreadCount > 0
                      ? `${unreadCount} notifikasi belum dibaca`
                      : 'Semua notifikasi telah dibaca'}
                  </DialogDescription>
                </div>
                {unreadCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={handleMarkAllRead}
                    className="h-8 rounded-xl border-slate-200 text-xs text-[#132147] hover:border-[#CBAB58]"
                  >
                    <CheckCheck className="size-3.5 text-[#CBAB58]" />
                    <span>Baca Semua</span>
                  </Button>
                )}
              </div>
            </DialogHeader>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
            {notifications.length === 0 ? (
              <div className="py-10 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
                  <Sparkles className="size-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#132147]">
                  Belum Ada Notifikasi
                </p>
                <p className="mt-1 text-xs text-[#5B6478]">
                  Pengingat jatuh tempo H-3/H-2/H-1 dan konfirmasi pembayaran
                  akan tampil di sini.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!item.is_read) handleMarkRead(item.id)
                  }}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    item.is_read
                      ? 'border-slate-100 bg-[#F8F8F6]/70 text-[#5B6478]'
                      : 'border-[#CBAB58]/45 bg-[#CBAB58]/10 text-[#132147] shadow-2xs hover:bg-[#CBAB58]/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#132147]">
                      {item.title}
                    </p>
                    {!item.is_read && (
                      <span className="mt-1 size-2 shrink-0 rounded-full bg-[#CBAB58]" />
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5B6478]">
                    {item.message}
                  </p>
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400 tabular-nums">
                    <Clock className="size-3" />
                    <span>{formatDateTimeId(item.created_at)}</span>
                  </p>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
