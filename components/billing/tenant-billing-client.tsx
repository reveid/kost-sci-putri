'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Script from 'next/script'
import {
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Droplets,
  HeartHandshake,
  Loader2,
  Receipt,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { ReceiptModal } from '@/components/billing/receipt-modal'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  diffDaysIso,
  formatDateId,
  formatDateTimeId,
  formatRupiah,
  getInvoiceStatusBadgeClass,
  getInvoiceStatusLabel,
  getInvoiceTypeLabel,
  type InvoiceWithDetails,
} from '@/lib/types'

declare global {
  interface Window {
    snap?: {
      pay: (
        snapToken: string,
        callbacks?: {
          onSuccess?: (result: unknown) => void
          onPending?: (result: unknown) => void
          onError?: (result: unknown) => void
          onClose?: () => void
        }
      ) => void
    }
  }
}

interface TenantBillingClientProps {
  invoices: InvoiceWithDetails[]
  tenantName: string
  tenantEmail: string
  todayWibIso: string
  midtransClientKey: string
  midtransIsProduction: boolean
  initialOrderId?: string | null
}

const VOLUNTARY_PRESETS = [10000, 20000, 50000]

export function TenantBillingClient({
  invoices,
  tenantName,
  tenantEmail,
  todayWibIso,
  midtransClientKey,
  midtransIsProduction,
  initialOrderId,
}: TenantBillingClientProps) {
  const router = useRouter()
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null)
  const [syncingKey, setSyncingKey] = useState<string | null>(null)
  const [isAutoSyncing, setIsAutoSyncing] = useState(false)
  const [voluntaryAmount, setVoluntaryAmount] = useState<string>('20000')
  const [isPayingVoluntary, setIsPayingVoluntary] = useState(false)
  const [selectedReceipt, setSelectedReceipt] =
    useState<InvoiceWithDetails | null>(null)
  const hasAutoSyncedRef = useRef(false)

  const unpaidInvoices = invoices.filter((inv) => inv.status === 'UNPAID')
  const paidInvoices = invoices.filter((inv) => inv.status === 'PAID')

  const snapScriptSrc = midtransIsProduction
    ? 'https://app.midtrans.com/snap/snap.js'
    : 'https://app.sandbox.midtrans.com/snap/snap.js'

  const syncPaymentStatus = useCallback(
    async (
      payload: { orderId?: string; invoiceId?: string },
      options?: { silentIfPending?: boolean }
    ) => {
      const key = payload.invoiceId ?? payload.orderId ?? 'auto'
      setSyncingKey(key)
      try {
        const response = await fetch('/api/payments/sync-status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })

        const data = (await response.json()) as {
          success?: boolean
          status?: string
          message?: string
          error?: string
        }

        if (!response.ok || !data.success) {
          toast.error(
            data.error || 'Gagal memeriksa status pembayaran ke Midtrans.'
          )
          return
        }

        if (data.status === 'PAID') {
          toast.success(
            data.message || 'Pembayaran terkonfirmasi Lunas! Status diperbarui.'
          )
        } else if (data.status === 'EXPIRED') {
          toast.warning(
            data.message || 'Transaksi sudah kedaluwarsa atau dibatalkan.'
          )
        } else if (!options?.silentIfPending) {
          toast.info(
            data.message || 'Status pembayaran masih menunggu penyelesaian.'
          )
        }

        router.refresh()
      } catch {
        toast.error('Gagal menghubungi server untuk menyinkronkan status.')
      } finally {
        setSyncingKey(null)
      }
    },
    [router]
  )

  // Otomatis sinkronisasi status jika URL memiliki parameter ?order_id=... setelah redirect dari Midtrans
  useEffect(() => {
    if (!initialOrderId || hasAutoSyncedRef.current) return
    hasAutoSyncedRef.current = true

    setIsAutoSyncing(true)
    syncPaymentStatus({ orderId: initialOrderId })
      .finally(() => {
        setIsAutoSyncing(false)
        router.replace('/tenant/billing')
      })
  }, [initialOrderId, router, syncPaymentStatus])

  function openMidtransSnap(
    snapToken: string,
    redirectUrl: string,
    invoiceNumber?: string
  ) {
    if (typeof window !== 'undefined' && window.snap) {
      window.snap.pay(snapToken, {
        onSuccess: () => {
          if (invoiceNumber) {
            void syncPaymentStatus({ orderId: invoiceNumber })
          } else {
            toast.success(
              'Pembayaran berhasil diproses! Status tagihan akan segera diperbarui.'
            )
            router.refresh()
          }
        },
        onPending: () => {
          toast.info(
            'Menunggu penyelesaian pembayaran. Gunakan tombol "Cek Status" setelah selesai membayar.'
          )
          router.refresh()
        },
        onError: () => {
          toast.error('Pembayaran gagal diproses. Silakan coba lagi.')
        },
        onClose: () => {
          if (invoiceNumber) {
            void syncPaymentStatus(
              { orderId: invoiceNumber },
              { silentIfPending: true }
            )
          } else {
            router.refresh()
          }
        },
      })
      return
    }

    // Fallback bila script Snap belum termuat
    if (redirectUrl) {
      toast.info('Membuka halaman pembayaran Midtrans...')
      window.open(redirectUrl, '_blank', 'noopener,noreferrer')
    } else {
      toast.error(
        'Midtrans Snap belum siap. Pastikan NEXT_PUBLIC_MIDTRANS_CLIENT_KEY sudah diisi.'
      )
    }
  }

  async function handlePayInvoice(invoiceId: string) {
    setPayingInvoiceId(invoiceId)
    try {
      const response = await fetch('/api/payments/create-snap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId }),
      })

      const data = (await response.json()) as {
        snapToken?: string
        redirectUrl?: string
        invoiceNumber?: string
        error?: string
      }

      if (!response.ok || !data.snapToken) {
        toast.error(data.error || 'Gagal membuat transaksi Midtrans Snap.')
        return
      }

      openMidtransSnap(
        data.snapToken,
        data.redirectUrl ?? '',
        data.invoiceNumber
      )
    } catch {
      toast.error(
        'Terjadi kesalahan jaringan saat menghubungi server pembayaran.'
      )
    } finally {
      setPayingInvoiceId(null)
    }
  }

  async function handlePayVoluntary(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const parsedAmount = Math.floor(Number(voluntaryAmount))
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1000) {
      toast.error('Masukkan nominal iuran sukarela minimal Rp1.000.')
      return
    }

    setIsPayingVoluntary(true)
    try {
      const response = await fetch('/api/payments/create-snap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voluntaryAmount: parsedAmount }),
      })

      const data = (await response.json()) as {
        snapToken?: string
        redirectUrl?: string
        invoiceNumber?: string
        error?: string
      }

      if (!response.ok || !data.snapToken) {
        toast.error(data.error || 'Gagal memulai pembayaran iuran sukarela.')
        return
      }

      openMidtransSnap(
        data.snapToken,
        data.redirectUrl ?? '',
        data.invoiceNumber
      )
    } catch {
      toast.error(
        'Terjadi kesalahan jaringan saat menghubungi server pembayaran.'
      )
    } finally {
      setIsPayingVoluntary(false)
    }
  }

  return (
    <>
      <Script
        src={snapScriptSrc}
        data-client-key={midtransClientKey}
        strategy="afterInteractive"
      />

      <div className="space-y-8">
        {isAutoSyncing && (
          <div className="flex items-center gap-3 rounded-2xl border border-[#CBAB58]/50 bg-[#CBAB58]/15 px-4 py-3 text-sm font-medium text-[#132147]">
            <Loader2 className="size-4 animate-spin text-[#132147]" />
            <span>
              Menyinkronkan status pembayaran dari Midtrans untuk{' '}
              <code className="font-mono font-semibold">{initialOrderId}</code>
              ...
            </span>
          </div>
        )}

        {/* SECTION 1: TAGIHAN AKTIF (UNPAID) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#132147]">
                Tagihan Aktif
              </h2>
              <p className="text-xs text-[#5B6478]">
                Selesaikan tagihan secara instan via QRIS atau Virtual Account
                Midtrans.
              </p>
            </div>
            {unpaidInvoices.length > 0 && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold tabular-nums text-amber-700">
                {unpaidInvoices.length} Menunggu
              </span>
            )}
          </div>

          {unpaidInvoices.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-7 shadow-sm flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-6" />
              </div>
              <div>
                <p className="text-base font-semibold text-[#132147]">
                  Tidak Ada Tagihan Tertunggak
                </p>
                <p className="mt-0.5 text-sm text-[#5B6478]">
                  Semua tagihan sewa kamar Anda sudah lunas. Tagihan periode
                  berikutnya akan diterbitkan otomatis 7 hari sebelum jatuh
                  tempo.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {unpaidInvoices.map((inv) => {
                const daysLeft = diffDaysIso(todayWibIso, inv.due_date)
                const isPaying = payingInvoiceId === inv.id
                const isSyncing =
                  syncingKey === inv.id || syncingKey === inv.invoice_number
                const roomNum = inv.leases?.rooms?.room_number

                let dueBadgeText = `Jatuh tempo ${formatDateId(inv.due_date)}`
                let dueBadgeClass =
                  'bg-slate-100 text-[#132147] border-slate-200'
                if (daysLeft < 0) {
                  dueBadgeText = `Lewat ${Math.abs(daysLeft)} hari`
                  dueBadgeClass = 'bg-red-50 text-red-700 border-red-200'
                } else if (daysLeft === 0) {
                  dueBadgeText = 'Jatuh tempo hari ini'
                  dueBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200'
                } else if (daysLeft <= 3) {
                  dueBadgeText = `H-${daysLeft} jatuh tempo`
                  dueBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200'
                }

                return (
                  <div
                    key={inv.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm transition-all hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-[#5B6478]">
                          {inv.invoice_number}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${dueBadgeClass}`}
                        >
                          {dueBadgeText}
                        </span>
                      </div>

                      <div className="mt-3">
                        <p className="text-sm font-semibold text-[#132147]">
                          {getInvoiceTypeLabel(inv.type)}
                          {roomNum ? ` — Kamar ${roomNum}` : ''}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#5B6478]">
                          <CalendarClock className="size-3.5 text-[#CBAB58]" />
                          <span>Jatuh Tempo: {formatDateId(inv.due_date)}</span>
                        </p>
                      </div>

                      <div className="mt-5 rounded-xl bg-[#F8F8F6] p-4">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-[#5B6478]">
                          Total Tagihan
                        </p>
                        <p className="mt-1 text-2xl font-bold tracking-tight text-[#132147] tabular-nums">
                          {formatRupiah(inv.amount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-2">
                      <Button
                        type="button"
                        size="lg"
                        disabled={isPaying || isSyncing}
                        onClick={() => handlePayInvoice(inv.id)}
                        className="h-11 flex-1 rounded-xl bg-[#132147] font-semibold text-white shadow-sm hover:bg-[#1c2f61]"
                      >
                        {isPaying ? (
                          <>
                            <Loader2 className="size-4 animate-spin" />
                            <span>Membuka Snap...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="size-4 text-[#CBAB58]" />
                            <span>Bayar Sekarang</span>
                          </>
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        disabled={isPaying || isSyncing}
                        onClick={() =>
                          syncPaymentStatus({
                            invoiceId: inv.id,
                            orderId: inv.invoice_number,
                          })
                        }
                        className="h-11 shrink-0 rounded-xl border-slate-200 px-3.5 text-xs font-medium text-[#132147] hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
                        title="Periksa status pembayaran langsung ke Midtrans"
                      >
                        <RefreshCw
                          className={`size-3.5 text-[#CBAB58] ${
                            isSyncing ? 'animate-spin' : ''
                          }`}
                        />
                        <span>{isSyncing ? 'Cek...' : 'Cek Status'}</span>
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: IURAN SUKARELA (DISPENSER & GAS) */}
        <section className="rounded-2xl bg-[#132147] p-6 sm:p-7 text-white shadow-sm">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#CBAB58]/40 bg-[#CBAB58]/15 px-3 py-1 text-xs font-medium text-[#E8D296]">
                <HeartHandshake className="size-3.5 text-[#CBAB58]" />
                <span>Gotong Royong Fasilitas Bersama</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                Iuran Sukarela (Dispenser &amp; Gas)
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Bagi penghuni yang memanfaatkan air galon dispenser dan gas
                dapur bersama, Anda dapat berpartisipasi menyumbang iuran
                seikhlasnya. Sifatnya{' '}
                <strong className="text-white">tidak wajib</strong> dan dicatat
                terpisah dari sewa kamar.
              </p>
              <div className="flex items-center gap-2 text-xs text-[#E8D296]">
                <Droplets className="size-4 text-[#CBAB58]" />
                <span>
                  Mendukung ketersediaan air minum &amp; gas dapur 24 jam
                </span>
              </div>
            </div>

            <form
              onSubmit={handlePayVoluntary}
              className="lg:col-span-6 rounded-2xl bg-white p-5 text-[#132147] space-y-4 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5B6478]">
                  Pilih Nominal Cepat
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {VOLUNTARY_PRESETS.map((preset) => {
                    const active = Number(voluntaryAmount) === preset
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={isPayingVoluntary}
                        onClick={() => setVoluntaryAmount(String(preset))}
                        className={`rounded-xl border py-2.5 text-xs sm:text-sm font-semibold tabular-nums transition-all ${
                          active
                            ? 'border-[#132147] bg-[#132147] text-[#CBAB58] shadow-xs'
                            : 'border-slate-200 bg-[#F8F8F6] text-[#132147] hover:border-[#CBAB58]'
                        }`}
                      >
                        {formatRupiah(preset)}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="voluntary-amount"
                  className="text-xs font-medium text-[#5B6478]"
                >
                  Atau Masukkan Nominal Bebas (Rp)
                </Label>
                <Input
                  id="voluntary-amount"
                  type="number"
                  min={1000}
                  step={1000}
                  value={voluntaryAmount}
                  onChange={(e) => setVoluntaryAmount(e.target.value)}
                  disabled={isPayingVoluntary}
                  required
                  className="h-11 rounded-xl border-slate-200 text-base font-semibold tabular-nums focus-visible:border-[#CBAB58]"
                  placeholder="Contoh: 25000"
                />
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isPayingVoluntary}
                className="h-11 w-full rounded-xl bg-[#CBAB58] font-semibold text-[#132147] shadow-sm hover:bg-[#d8bc70]"
              >
                {isPayingVoluntary ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Menyiapkan Pembayaran...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    <span>Bayar Iuran Sukarela</span>
                  </>
                )}
              </Button>
            </form>
          </div>
        </section>

        {/* SECTION 3: RIWAYAT & KUITANSI (PAID) */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#132147]">
              Riwayat Pembayaran &amp; Kuitansi
            </h2>
            <p className="text-xs text-[#5B6478]">
              Daftar transaksi yang telah lunas beserta kuitansi digital resmi.
            </p>
          </div>

          {paidInvoices.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/70 bg-white p-8 text-center shadow-sm">
              <Receipt className="mx-auto size-9 text-[#CBAB58]" />
              <p className="mt-3 text-sm font-semibold text-[#132147]">
                Belum Ada Riwayat Pembayaran
              </p>
              <p className="mt-1 text-xs text-[#5B6478]">
                Setelah Anda menyelesaikan pembayaran, kuitansi digital akan
                otomatis muncul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {paidInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm transition-all hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#132147]">
                        {getInvoiceTypeLabel(inv.type)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getInvoiceStatusBadgeClass(
                          inv.status
                        )}`}
                      >
                        {getInvoiceStatusLabel(inv.status)}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-[#5B6478]">
                      {inv.invoice_number}
                    </p>
                    <p className="text-xs text-[#5B6478] tabular-nums">
                      Dibayar: {formatDateTimeId(inv.paid_at)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:border-t-0 sm:pt-0">
                    <p className="text-base font-bold text-[#132147] tabular-nums">
                      {formatRupiah(inv.amount)}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedReceipt(inv)}
                      className="h-9 rounded-xl border-slate-200 text-xs font-medium text-[#132147] hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
                    >
                      <Receipt className="size-3.5 text-[#CBAB58]" />
                      <span>Lihat Kuitansi</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ReceiptModal
        invoice={selectedReceipt}
        tenantName={tenantName}
        tenantEmail={tenantEmail}
        onClose={() => setSelectedReceipt(null)}
      />
    </>
  )
}
