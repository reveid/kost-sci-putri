import { NextResponse, type NextRequest } from 'next/server'
import { applyMidtransTransactionStatus } from '@/lib/midtrans/settlement'
import { verifyMidtransSignature } from '@/lib/midtrans/snap'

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
    const body = (await request.json().catch(() => null)) as MidtransWebhookBody | null

    if (!body || typeof body !== 'object') {
      console.error('[Webhook Midtrans] Body JSON tidak valid atau kosong.')
      return NextResponse.json(
        { error: 'Body JSON webhook tidak valid.' },
        { status: 400 }
      )
    }

    const orderId = String(body.order_id ?? '').trim()
    const statusCode = String(body.status_code ?? '').trim()
    const grossAmount = String(body.gross_amount ?? '').trim()
    const signatureKey = String(body.signature_key ?? '').trim()
    const transactionStatus = String(body.transaction_status ?? '').trim()
    const fraudStatus = body.fraud_status ? String(body.fraud_status).trim() : ''
    const transactionId = body.transaction_id
      ? String(body.transaction_id).trim()
      : undefined

    console.log('[Webhook Midtrans] Notifikasi diterima:', {
      orderId,
      statusCode,
      grossAmount,
      transactionStatus,
      fraudStatus,
      hasSignature: Boolean(signatureKey),
    })

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      console.error('[Webhook Midtrans] Payload tidak lengkap:', {
        orderId,
        statusCode,
        grossAmount,
        hasSignature: Boolean(signatureKey),
      })
      return NextResponse.json(
        { error: 'Payload webhook Midtrans tidak lengkap.' },
        { status: 400 }
      )
    }

    // 1. Verifikasi signature_key secara kriptografis (SHA-512)
    //    Mendukung Signature Secret Key terpisah (Midtrans Dashboard terbaru) dengan fallback ke Server Key
    const signatureSecretKey = (
      process.env.MIDTRANS_SIGNATURE_KEY ||
      process.env.MIDTRANS_SERVER_KEY ||
      ''
    ).trim()

    const verification = verifyMidtransSignature({
      orderId,
      statusCode,
      grossAmount,
      signatureKey,
      signatureSecretKey,
    })

    if (!verification.valid) {
      console.error('[Webhook Midtrans] Verifikasi signature SHA-512 GAGAL:', {
        orderId,
        statusCode,
        grossAmount,
        reason: verification.reason,
        keySource: process.env.MIDTRANS_SIGNATURE_KEY
          ? 'MIDTRANS_SIGNATURE_KEY'
          : 'MIDTRANS_SERVER_KEY',
        receivedPrefix: signatureKey.slice(0, 12),
        expectedPrefix: verification.expectedPrefix,
        isProductionEnv: process.env.MIDTRANS_IS_PRODUCTION ?? 'unset',
      })
      return NextResponse.json(
        { error: 'Signature key Midtrans tidak valid.' },
        { status: 403 }
      )
    }

    // Tangani tombol "Test Notification" bawaan Dashboard Midtrans dengan 200 OK
    if (orderId.startsWith('payment_notif_test_')) {
      console.log('[Webhook Midtrans] Test notification Midtrans berhasil diverifikasi.')
      return NextResponse.json({
        received: true,
        testNotification: true,
        orderId,
      })
    }

    // 2. Cocokkan berdasarkan `invoice_number` & terapkan status transaksi
    const result = await applyMidtransTransactionStatus({
      orderId,
      transactionStatus,
      fraudStatus,
      transactionId,
      source: 'webhook',
    })

    if (!result.found) {
      return NextResponse.json(
        { error: `Invoice dengan invoice_number ${orderId} tidak ditemukan.` },
        { status: 404 }
      )
    }

    return NextResponse.json({
      received: true,
      invoiceNumber: result.invoiceNumber,
      status: result.status,
      alreadyPaid: result.alreadyPaid ?? false,
      updated: result.updated,
    })
  } catch (err) {
    console.error('[Webhook Midtrans] Unhandled error:', err)
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses webhook Midtrans.' },
      { status: 500 }
    )
  }
}
