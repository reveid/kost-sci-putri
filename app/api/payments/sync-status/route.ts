import { NextResponse, type NextRequest } from 'next/server'
import { applyMidtransTransactionStatus } from '@/lib/midtrans/settlement'
import { getMidtransTransactionStatus } from '@/lib/midtrans/snap'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { Invoice, UserRole } from '@/lib/types'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Silakan login terlebih dahulu.' },
        { status: 401 }
      )
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, role, branch_id, is_active')
      .eq('id', user.id)
      .single<{
        id: string
        role: UserRole
        branch_id: string | null
        is_active: boolean
      }>()

    if (!profile || !profile.is_active) {
      return NextResponse.json(
        { error: 'Akun tidak aktif.' },
        { status: 403 }
      )
    }

    const body = (await request.json().catch(() => ({}))) as {
      orderId?: string
      invoiceId?: string
    }

    const orderId = body.orderId?.trim()
    const invoiceId = body.invoiceId?.trim()

    if (!orderId && !invoiceId) {
      return NextResponse.json(
        { error: 'Parameter orderId atau invoiceId wajib diisi.' },
        { status: 400 }
      )
    }

    const admin = createAdminClient()

    let invoiceQuery = admin.from('invoices').select('*')
    if (orderId) {
      invoiceQuery = invoiceQuery.eq('invoice_number', orderId)
    } else if (invoiceId) {
      invoiceQuery = invoiceQuery.eq('id', invoiceId)
    }

    const { data: invoice, error: invError } =
      await invoiceQuery.maybeSingle<Invoice>()

    if (invError || !invoice) {
      return NextResponse.json(
        { error: 'Tagihan tidak ditemukan.' },
        { status: 404 }
      )
    }

    // Validasi kepemilikan / hak akses
    if (profile.role === 'TENANT' && invoice.tenant_id !== user.id) {
      return NextResponse.json(
        { error: 'Anda tidak memiliki izin memeriksa status tagihan ini.' },
        { status: 403 }
      )
    }
    if (
      profile.role === 'MANAGER' &&
      (!profile.branch_id || invoice.branch_id !== profile.branch_id)
    ) {
      return NextResponse.json(
        { error: 'Tagihan ini bukan milik cabang Anda.' },
        { status: 403 }
      )
    }

    // Jika sudah lunas di Supabase, langsung kembalikan PAID
    if (invoice.status === 'PAID') {
      return NextResponse.json({
        success: true,
        invoiceNumber: invoice.invoice_number,
        status: 'PAID',
        transactionStatus: 'settlement',
        alreadyPaid: true,
        updated: false,
        message: 'Tagihan sudah berstatus Lunas.',
      })
    }

    // Cek status langsung ke Midtrans Status API (/v2/{order_id}/status)
    const midtransCheck = await getMidtransTransactionStatus(
      invoice.invoice_number
    )

    if (!midtransCheck.found) {
      return NextResponse.json({
        success: true,
        invoiceNumber: invoice.invoice_number,
        status: invoice.status,
        transactionStatus: 'not_found',
        updated: false,
        message:
          'Transaksi belum tercatat di Midtrans. Silakan klik "Bayar Sekarang" dan selesaikan pembayaran terlebih dahulu.',
      })
    }

    const txStatus = String(midtransCheck.data.transaction_status ?? 'pending')
    const fraudStatus = midtransCheck.data.fraud_status
      ? String(midtransCheck.data.fraud_status)
      : ''
    const transactionId = midtransCheck.data.transaction_id
      ? String(midtransCheck.data.transaction_id)
      : undefined

    const settlement = await applyMidtransTransactionStatus({
      orderId: invoice.invoice_number,
      transactionStatus: txStatus,
      fraudStatus,
      transactionId,
      source: 'sync-status',
    })

    let message = 'Status pembayaran masih menunggu penyelesaian (pending).'
    if (settlement.status === 'PAID') {
      message = 'Pembayaran terkonfirmasi Lunas! Status tagihan telah diperbarui.'
    } else if (settlement.status === 'EXPIRED') {
      message = 'Transaksi di Midtrans sudah kedaluwarsa atau dibatalkan.'
    }

    return NextResponse.json({
      success: true,
      invoiceNumber: settlement.invoiceNumber ?? invoice.invoice_number,
      status: settlement.status ?? invoice.status,
      transactionStatus: txStatus,
      updated: settlement.updated,
      message,
    })
  } catch (err) {
    console.error('[POST /api/payments/sync-status]', err)
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menyinkronkan status pembayaran dari Midtrans.',
      },
      { status: 500 }
    )
  }
}
