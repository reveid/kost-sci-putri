'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
} from 'lucide-react'
import { toast } from 'sonner'
import { requestCheckoutAction } from '@/app/actions/checkout'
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
import { formatDateId, type LeaseStatus } from '@/lib/types'

interface CheckoutRequestCardProps {
  leaseId: string
  status: LeaseStatus
  checkoutRequestedDate: string | null
  minDateIso: string
}

export function CheckoutRequestCard({
  leaseId,
  status,
  checkoutRequestedDate,
  minDateIso,
}: CheckoutRequestCardProps) {
  const router = useRouter()
  const [plannedDate, setPlannedDate] = useState(minDateIso)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleConfirmCheckout() {
    startTransition(async () => {
      const result = await requestCheckoutAction({
        leaseId,
        checkoutDate: plannedDate,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal mengajukan berhenti sewa.')
        return
      }

      toast.success(
        'Pengajuan berhenti sewa berhasil dikirim! Menunggu verifikasi pengelola.'
      )
      setConfirmOpen(false)
      router.refresh()
    })
  }

  if (status === 'CHECKOUT_REQUESTED') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start gap-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <Clock className="size-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
            Status Pengajuan Checkout
          </p>
          <h3 className="text-base font-semibold text-amber-950">
            Menunggu Verifikasi Pengelola Cabang
          </h3>
          <p className="text-sm leading-relaxed text-amber-900">
            Anda telah mengajukan berhenti sewa dengan tanggal rencana keluar{' '}
            <strong className="tabular-nums">
              {formatDateId(checkoutRequestedDate)}
            </strong>
            . Pengelola akan memeriksa kondisi kamar dan menyelesaikan proses
            checkout Anda.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'ENDED') {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm flex items-start gap-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="size-5" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-[#132147]">
            Kontrak Sewa Telah Selesai
          </h3>
          <p className="mt-1 text-sm text-[#5B6478]">
            Proses checkout Anda telah diverifikasi dan diselesaikan oleh
            pengelola Kost SCI Putri.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#CBAB58]">
              <CalendarOff className="size-3.5" />
              <span>Pengakhiran Masa Sewa</span>
            </div>
            <h3 className="text-lg font-semibold tracking-tight text-[#132147]">
              Ajukan Berhenti Sewa (Checkout)
            </h3>
            <p className="text-sm leading-relaxed text-[#5B6478]">
              Berencana pindah atau tidak memperpanjang kamar? Ajukan tanggal
              rencana keluar minimal 14 hari sebelum tanggal keluar agar
              pengelola dapat menjadwalkan pemeriksaan kamar.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <Label
                htmlFor="checkout-date"
                className="text-xs font-medium text-[#5B6478]"
              >
                Tanggal Rencana Keluar
              </Label>
              <Input
                id="checkout-date"
                type="date"
                min={minDateIso}
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="h-10 rounded-xl tabular-nums sm:w-48"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (!plannedDate) {
                  toast.error('Pilih tanggal rencana keluar terlebih dahulu.')
                  return
                }
                setConfirmOpen(true)
              }}
              className="h-10 rounded-xl border-red-200 bg-red-50/70 px-4 font-semibold text-red-700 hover:bg-red-100 hover:text-red-800"
            >
              <LogOut className="size-4" />
              <span>Ajukan Checkout</span>
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md bg-white p-6">
          <DialogHeader>
            <div className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="size-5" />
              <DialogTitle className="text-lg font-semibold text-[#132147]">
                Konfirmasi Pengajuan Checkout
              </DialogTitle>
            </div>
            <DialogDescription className="pt-1 leading-relaxed">
              Anda akan mengajukan berhenti sewa dengan tanggal rencana keluar{' '}
              <strong className="text-[#132147]">
                {formatDateId(plannedDate)}
              </strong>
              . Pengelola cabang dan Admin akan menerima notifikasi untuk
              memverifikasi pengajuan Anda.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="-mx-6 -mb-6 mt-2 rounded-b-2xl bg-[#F8F8F6] px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={isPending}
              className="rounded-xl"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={handleConfirmCheckout}
              className="rounded-xl bg-[#132147] text-white hover:bg-[#1c2f61]"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Mengirim...</span>
                </>
              ) : (
                'Ya, Ajukan Checkout'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
