'use client'

import { Building2, CheckCircle2, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  formatDateId,
  formatDateTimeId,
  formatRupiah,
  getInvoiceTypeLabel,
  type InvoiceWithDetails,
} from '@/lib/types'

interface ReceiptModalProps {
  invoice: InvoiceWithDetails | null
  tenantName?: string
  tenantEmail?: string
  onClose: () => void
}

export function ReceiptModal({
  invoice,
  tenantName,
  tenantEmail,
  onClose,
}: ReceiptModalProps) {
  function handlePrintReceipt() {
    if (!invoice) return
    const displayTenant =
      invoice.profiles?.full_name || tenantName || 'Penghuni Kost SCI'
    const displayEmail = invoice.profiles?.email || tenantEmail || '-'
    const branchName = invoice.branches?.name || 'Kost SCI Putri'
    const roomNum = invoice.leases?.rooms?.room_number
    const unitText = roomNum ? `${branchName} — Kamar ${roomNum}` : branchName

    const printWindow = window.open('', '_blank', 'width=760,height=900')
    if (!printWindow) {
      window.print()
      return
    }

    printWindow.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Kuitansi ${invoice.invoice_number} - Kost SCI Putri</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #F0EFEB;
      color: #132147;
      margin: 0;
      padding: 32px 16px;
    }
    .sheet {
      max-width: 600px;
      margin: 0 auto;
      background: #FFFFFF;
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid #E2E4EA;
    }
    .header {
      background: #132147;
      color: #FFFFFF;
      padding: 28px 32px;
      border-bottom: 4px solid #CBAB58;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand h1 { margin: 0; font-size: 20px; letter-spacing: -0.02em; }
    .brand p { margin: 4px 0 0; font-size: 11px; color: #CBAB58; letter-spacing: 0.08em; text-transform: uppercase; }
    .badge {
      background: rgba(16, 185, 129, 0.18);
      color: #6EE7B7;
      border: 1px solid rgba(110, 231, 183, 0.4);
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .body { padding: 28px 32px; }
    .amount-box {
      background: #F8F8F6;
      border: 1px solid #E2E4EA;
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 24px;
      text-align: center;
    }
    .amount-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #5B6478; margin: 0; }
    .amount-value { font-size: 28px; font-weight: 700; margin: 6px 0 0; font-variant-numeric: tabular-nums; color: #132147; }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 10px 0;
      border-bottom: 1px solid #F1F5F9;
      font-size: 13px;
    }
    .row:last-child { border-bottom: none; }
    .label { color: #5B6478; }
    .val { font-weight: 600; text-align: right; color: #132147; font-variant-numeric: tabular-nums; }
    .footer {
      padding: 18px 32px;
      background: #F8F8F6;
      border-top: 1px solid #E2E4EA;
      font-size: 11px;
      color: #5B6478;
      text-align: center;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <h1>Kost SCI Putri</h1>
        <p>Kuitansi Pembayaran Resmi</p>
      </div>
      <div class="badge">LUNAS</div>
    </div>
    <div class="body">
      <div class="amount-box">
        <p class="amount-label">Total Pembayaran Diterima</p>
        <p class="amount-value">${formatRupiah(invoice.amount)}</p>
      </div>
      <div class="row"><span class="label">No. Invoice</span><span class="val">${invoice.invoice_number}</span></div>
      <div class="row"><span class="label">Jenis Transaksi</span><span class="val">${getInvoiceTypeLabel(invoice.type)}</span></div>
      <div class="row"><span class="label">Nama Penghuni</span><span class="val">${displayTenant}</span></div>
      <div class="row"><span class="label">Email</span><span class="val">${displayEmail}</span></div>
      <div class="row"><span class="label">Cabang / Unit</span><span class="val">${unitText}</span></div>
      <div class="row"><span class="label">Tanggal Jatuh Tempo</span><span class="val">${formatDateId(invoice.due_date)}</span></div>
      <div class="row"><span class="label">Waktu Pembayaran</span><span class="val">${formatDateTimeId(invoice.paid_at)}</span></div>
      <div class="row"><span class="label">Referensi Pembayaran</span><span class="val">${invoice.payment_gateway_ref || 'MANUAL_VERIFIED'}</span></div>
    </div>
    <div class="footer">
      Kuitansi digital ini diterbitkan otomatis oleh Sistem Manajemen Kost SCI Putri dan sah tanpa tanda tangan basah.
    </div>
  </div>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`)
    printWindow.document.close()
  }

  return (
    <Dialog
      open={Boolean(invoice)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="rounded-2xl sm:max-w-md bg-white p-0 overflow-hidden">
        {invoice && (
          <>
            {/* Top Navy Header */}
            <div className="bg-[#132147] px-6 py-5 text-white border-b-4 border-[#CBAB58]">
              <DialogHeader>
                <div className="flex items-center justify-between gap-2 pr-7">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-9 items-center justify-center rounded-xl bg-white/10 text-[#CBAB58]">
                      <Building2 className="size-4.5" />
                    </div>
                    <div>
                      <DialogTitle className="text-base font-semibold text-white">
                        Kuitansi Digital
                      </DialogTitle>
                      <DialogDescription className="text-[11px] text-[#E8D296]">
                        Kost SCI Putri • Pembayaran Sah
                      </DialogDescription>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                    <CheckCircle2 className="size-3" />
                    LUNAS
                  </span>
                </div>
              </DialogHeader>
            </div>

            {/* Receipt Details */}
            <div className="p-6 space-y-5">
              <div className="rounded-2xl border border-slate-200/70 bg-[#F8F8F6] p-4 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#5B6478]">
                  Nominal Dibayarkan
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-[#132147] tabular-nums">
                  {formatRupiah(invoice.amount)}
                </p>
              </div>

              <dl className="space-y-2.5 text-xs sm:text-sm">
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <dt className="text-[#5B6478]">No. Invoice</dt>
                  <dd className="font-mono font-semibold text-[#132147]">
                    {invoice.invoice_number}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <dt className="text-[#5B6478]">Jenis Pembayaran</dt>
                  <dd className="font-medium text-[#132147]">
                    {getInvoiceTypeLabel(invoice.type)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <dt className="text-[#5B6478]">Penghuni</dt>
                  <dd className="font-medium text-[#132147] text-right">
                    {invoice.profiles?.full_name || tenantName || '-'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <dt className="text-[#5B6478]">Cabang / Unit</dt>
                  <dd className="font-medium text-[#132147] text-right">
                    {invoice.branches?.name || 'Kost SCI Putri'}
                    {invoice.leases?.rooms?.room_number
                      ? ` • Kamar ${invoice.leases.rooms.room_number}`
                      : ''}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                  <dt className="text-[#5B6478]">Waktu Lunas</dt>
                  <dd className="font-medium text-[#132147] tabular-nums text-right">
                    {formatDateTimeId(invoice.paid_at)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#5B6478]">Referensi</dt>
                  <dd className="font-mono text-xs text-[#5B6478] text-right truncate max-w-[190px]">
                    {invoice.payment_gateway_ref || 'MANUAL_VERIFIED'}
                  </dd>
                </div>
              </dl>

              <div className="flex items-center gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="h-10 flex-1 rounded-xl"
                >
                  Tutup
                </Button>
                <Button
                  type="button"
                  onClick={handlePrintReceipt}
                  className="h-10 flex-1 rounded-xl bg-[#132147] text-white hover:bg-[#1c2f61]"
                >
                  <Printer className="size-4 text-[#CBAB58]" />
                  <span>Cetak / Simpan PDF</span>
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
