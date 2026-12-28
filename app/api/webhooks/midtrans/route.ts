import { NextResponse, type NextRequest } from 'next/server'
import { verifyMidtransSignature } from '@/lib/midtrans/snap'
import { sendNotification } from '@/lib/notifications/adapter'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  addMonthsToDateString,
  formatRupiah,
  getInvoiceTypeLabel,
  type BillingCycleMonths,
  type Invoice,
} from '@/lib/types'

interface MidtransWebhookBody {
  order_id?: string
  status_code?: string
  gross_amount?: string
  signature_key?: string
  transaction_status?: string
  fraud_status?: string
  transaction_id?: string
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as MidtransWebhookBody

    const orderId = String(body.order_id ?? '')
    const statusCode = String(body.status_code ?? '')
    const grossAmount = String(body.gross_amount ?? '')
    const signatureKey = String(body.signature_key ?? '')
    const transactionStatus = String(body.transaction_status ?? '')
    const fraudStatus = body.fraud_status ? String(body.fraud_status) : ''

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return NextResponse.json(
        { error: 'Payload webhook Midtrans tidak lengkap.' },
        { status: 400 }
      )
    }

    // 1. Verifikasi signature_key secara kriptografis (SHA-512)
    const isValid = verifyMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      signatureKey,
    })

    if (!isValid) {
      return NextResponse.json(
        { error: 'Signature key Midtrans tidak valid.' },
        { status: 403 }
      )
    }

    const admin = createAdminClient()

    const { data: invoice, error: invoiceError } = await admin
      .from('invoices')
      .select('*')
      .eq('invoice_number', orderId)
      .single<Invoice>()

    if (invoiceError || !invoice) {
      return NextResponse.json(
        { error: `Invoice ${orderId} tidak ditemukan.` },
        { status: 404 }
      )
    }

    // Idempotency: jangan proses ulang invoice yang sudah PAID
    if (invoice.status === 'PAID') {
      return NextResponse.json({
        received: true,
        alreadyPaid: true,
        invoiceNumber: invoice.invoice_number,
      })
    }

    const isPaidStatus =
      transactionStatus === 'settlement' ||
      (transactionStatus === 'capture' &&
        (!fraudStatus || fraudStatus === 'accept'))

    const isFailedOrExpired = ['expire', 'cancel', 'deny'].includes(
      transactionStatus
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
            body.transaction_id || invoice.payment_gateway_ref,
        })
        .eq('id', invoice.id)

      if (updateInvError) {
        throw new Error(
          `Gagal memperbarui status invoice: ${updateInvError.message}`
        )
      }

      // b. Jika tipe invoice adalah RENT, majukan next_due_date pada leases sesuai billing_cycle_months
      if (invoice.type === 'RENT' && invoice.lease_id) {
        const { data: lease } = await admin
          .from('leases')
          .select('id, billing_cycle_months, next_due_date')
          .eq('id', invoice.lease_id)
          .single<{
            id: string
            billing_cycle_months: BillingCycleMonths
            next_due_date: string
          }>()

        if (lease) {
          // Gunakan tanggal jatuh tempo terbesar antara invoice.due_date dan lease.next_due_date
          const baseDate =
            lease.next_due_date >= invoice.due_date
              ? lease.next_due_date
              : invoice.due_date
          const updatedNextDueDate = addMonthsToDateString(
            baseDate,
            lease.billing_cycle_months
          )

          await admin
            .from('leases')
            .update({ next_due_date: updatedNextDueDate })
            .eq('id', lease.id)
        }
      }

      // c. Kirim notifikasi In-App (+ WA opsional via adapter)
      const { data: tenantProfile } = await admin
        .from('profiles')
        .select('phone')
        .eq('id', invoice.tenant_id)
        .single<{ phone: string | null }>()

      await sendNotification({
        userId: invoice.tenant_id,
        phone: tenantProfile?.phone,
        title: 'Pembayaran Berhasil',
        message: `Terima kasih, tagihan ${getInvoiceTypeLabel(invoice.type)} (${invoice.invoice_number}) sebesar ${formatRupiah(invoice.amount)} telah lunas.`,
      })

      return NextResponse.json({
        received: true,
        status: 'PAID',
        invoiceNumber: invoice.invoice_number,
      })
    }

    if (isFailedOrExpired) {
      if (invoice.type === 'VOLUNTARY_FEE') {
        await admin
          .from('invoices')
          .update({ status: 'EXPIRED' })
          .eq('id', invoice.id)
      } else {
        // Untuk tagihan sewa, reset token agar penghuni bisa mengulang pembayaran bila Snap kedaluwarsa
        await admin
          .from('invoices')
          .update({
            status: 'EXPIRED',
            payment_gateway_ref: null,
            payment_url: null,
          })
          .eq('id', invoice.id)
      }
    }

    return NextResponse.json({
      received: true,
      transactionStatus,
      invoiceNumber: invoice.invoice_number,
    })
  } catch (err) {
    console.error('[POST /api/webhooks/midtrans]', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses webhook Midtrans.' },
      { status: 500 }
    )
  }
}
