import 'server-only'
import { sendNotification } from '@/lib/notifications/adapter'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  addMonthsToDateString,
  formatRupiah,
  getInvoiceTypeLabel,
  type BillingCycleMonths,
  type Invoice,
  type InvoiceStatus,
} from '@/lib/types'

export interface SettlementInput {
  orderId: string
  transactionStatus: string
  fraudStatus?: string
  transactionId?: string
  source: 'webhook' | 'sync-status'
}

export interface SettlementResult {
  found: boolean
  invoiceId?: string
  invoiceNumber?: string
  status?: InvoiceStatus
  alreadyPaid?: boolean
  updated: boolean
  transactionStatus: string
}

/**
 * Memproses status transaksi Midtrans secara idempoten terhadap tabel `invoices`
 * (pencocokan berdasarkan `invoice_number`), `leases` (majukan `next_due_date`
 * untuk tipe `RENT`), dan `notifications`.
 */
export async function applyMidtransTransactionStatus(
  input: SettlementInput
): Promise<SettlementResult> {
  const admin = createAdminClient()

  const { data: invoice, error: invoiceError } = await admin
    .from('invoices')
    .select('*')
    .eq('invoice_number', input.orderId)
    .maybeSingle<Invoice>()

  if (invoiceError) {
    console.error(
      `[Midtrans:${input.source}] Error query invoice_number=${input.orderId}:`,
      invoiceError
    )
    throw new Error(`Gagal mencari invoice: ${invoiceError.message}`)
  }

  if (!invoice) {
    console.warn(
      `[Midtrans:${input.source}] Invoice tidak ditemukan untuk invoice_number=${input.orderId}`
    )
    return {
      found: false,
      updated: false,
      transactionStatus: input.transactionStatus,
    }
  }

  // Idempotency: jangan proses ulang invoice yang sudah PAID
  if (invoice.status === 'PAID') {
    return {
      found: true,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoice_number,
      status: 'PAID',
      alreadyPaid: true,
      updated: false,
      transactionStatus: input.transactionStatus,
    }
  }

  const normalizedTxStatus = input.transactionStatus.toLowerCase()
  const normalizedFraud = (input.fraudStatus ?? '').toLowerCase()

  const isPaidStatus =
    normalizedTxStatus === 'settlement' ||
    (normalizedTxStatus === 'capture' &&
      (!normalizedFraud || normalizedFraud === 'accept'))

  const isFailedOrExpired = ['expire', 'cancel', 'deny'].includes(
    normalizedTxStatus
  )

  if (isPaidStatus) {
    const paidAt = new Date().toISOString()

    // a. Update status invoice menjadi PAID dan isi paid_at
    const { error: updateInvError } = await admin
      .from('invoices')
      .update({
        status: 'PAID',
        paid_at: paidAt,
        payment_gateway_ref:
          input.transactionId || invoice.payment_gateway_ref,
      })
      .eq('id', invoice.id)

    if (updateInvError) {
      console.error(
        `[Midtrans:${input.source}] Gagal update invoice ${invoice.invoice_number} ke PAID:`,
        updateInvError
      )
      throw new Error(
        `Gagal memperbarui status invoice: ${updateInvError.message}`
      )
    }

    // b. Jika tipe invoice adalah RENT, majukan next_due_date pada tabel leases
    if (invoice.type === 'RENT' && invoice.lease_id) {
      const { data: lease, error: leaseError } = await admin
        .from('leases')
        .select('id, billing_cycle_months, next_due_date')
        .eq('id', invoice.lease_id)
        .maybeSingle<{
          id: string
          billing_cycle_months: BillingCycleMonths
          next_due_date: string
        }>()

      if (leaseError) {
        console.error(
          `[Midtrans:${input.source}] Gagal membaca lease ${invoice.lease_id}:`,
          leaseError
        )
      } else if (lease) {
        const baseDate =
          lease.next_due_date >= invoice.due_date
            ? lease.next_due_date
            : invoice.due_date
        const updatedNextDueDate = addMonthsToDateString(
          baseDate,
          lease.billing_cycle_months
        )

        const { error: leaseUpdateError } = await admin
          .from('leases')
          .update({ next_due_date: updatedNextDueDate })
          .eq('id', lease.id)

        if (leaseUpdateError) {
          console.error(
            `[Midtrans:${input.source}] Gagal memajukan next_due_date lease ${lease.id}:`,
            leaseUpdateError
          )
        } else {
          console.log(
            `[Midtrans:${input.source}] Lease ${lease.id} next_due_date dimajukan ke ${updatedNextDueDate}`
          )
        }
      }
    }

    // c. Insert notifikasi In-App (+ WA opsional via adapter)
    const { data: tenantProfile } = await admin
      .from('profiles')
      .select('phone')
      .eq('id', invoice.tenant_id)
      .maybeSingle<{ phone: string | null }>()

    await sendNotification({
      userId: invoice.tenant_id,
      phone: tenantProfile?.phone,
      title: 'Pembayaran Berhasil',
      message: `Terima kasih, tagihan ${getInvoiceTypeLabel(invoice.type)} (${invoice.invoice_number}) sebesar ${formatRupiah(invoice.amount)} telah lunas.`,
    })

    console.log(
      `[Midtrans:${input.source}] Invoice ${invoice.invoice_number} berhasil diperbarui menjadi PAID.`
    )

    return {
      found: true,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoice_number,
      status: 'PAID',
      alreadyPaid: false,
      updated: true,
      transactionStatus: normalizedTxStatus,
    }
  }

  if (isFailedOrExpired) {
    const updatePayload =
      invoice.type === 'VOLUNTARY_FEE'
        ? { status: 'EXPIRED' as const }
        : {
            status: 'EXPIRED' as const,
            payment_gateway_ref: null,
            payment_url: null,
          }

    await admin.from('invoices').update(updatePayload).eq('id', invoice.id)

    console.log(
      `[Midtrans:${input.source}] Invoice ${invoice.invoice_number} ditandai EXPIRED (tx=${normalizedTxStatus}).`
    )

    return {
      found: true,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoice_number,
      status: 'EXPIRED',
      updated: true,
      transactionStatus: normalizedTxStatus,
    }
  }

  return {
    found: true,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoice_number,
    status: invoice.status,
    updated: false,
    transactionStatus: normalizedTxStatus,
  }
}
