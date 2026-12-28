import crypto from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createMidtransSnapTransaction } from '@/lib/midtrans/snap'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  getInvoiceTypeLabel,
  getTodayWibIso,
  type InvoiceWithDetails,
  type Profile,
} from '@/lib/types'

function generateVoluntaryInvoiceNumber(): string {
  const datePart = getTodayWibIso().replace(/-/g, '')
  const rand = crypto.randomInt(1000, 9999)
  return `INV-VOL-${datePart}-${rand}`
}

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
      .select('*')
      .eq('id', user.id)
      .single<Profile>()

    if (!profile || !profile.is_active) {
      return NextResponse.json(
        { error: 'Profil pengguna tidak aktif atau tidak ditemukan.' },
        { status: 403 }
      )
    }

    const body = (await request.json().catch(() => ({}))) as {
      invoiceId?: string
      voluntaryAmount?: number
    }

    const admin = createAdminClient()

    // Skenario A: Bayar tagihan yang sudah ada (invoiceId)
    if (body.invoiceId) {
      const { data: invoice, error: invError } = await admin
        .from('invoices')
        .select(
          `
          *,
          branches (id, name),
          leases (id, billing_cycle_months, rooms (id, room_number, floor))
        `
        )
        .eq('id', body.invoiceId)
        .single<InvoiceWithDetails>()

      if (invError || !invoice) {
        return NextResponse.json(
          { error: 'Tagihan tidak ditemukan.' },
          { status: 404 }
        )
      }

      // Validasi ketat: hanya pemilik invoice tersebut yang boleh membayar
      if (invoice.tenant_id !== user.id) {
        return NextResponse.json(
          { error: 'Anda tidak memiliki akses untuk membayar tagihan ini.' },
          { status: 403 }
        )
      }

      if (invoice.status === 'PAID') {
        return NextResponse.json(
          { error: 'Tagihan ini sudah lunas.' },
          { status: 400 }
        )
      }

      if (invoice.status === 'EXPIRED') {
        return NextResponse.json(
          { error: 'Tagihan ini sudah kedaluwarsa.' },
          { status: 400 }
        )
      }

      // Jika Snap token sudah pernah dibuat dan masih UNPAID, gunakan kembali agar tidak bentrok order_id di Midtrans
      if (invoice.payment_gateway_ref && invoice.payment_url) {
        return NextResponse.json({
          snapToken: invoice.payment_gateway_ref,
          redirectUrl: invoice.payment_url,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoice_number,
        })
      }

      const roomNumber = invoice.leases?.rooms?.room_number
      const branchName = invoice.branches?.name ?? 'Kost SCI Putri'
      const itemName = roomNumber
        ? `${getInvoiceTypeLabel(invoice.type)} Kamar ${roomNumber} - ${branchName}`
        : `${getInvoiceTypeLabel(invoice.type)} - ${branchName}`

      const snap = await createMidtransSnapTransaction({
        orderId: invoice.invoice_number,
        grossAmount: invoice.amount,
        itemId: invoice.type,
        itemName,
        customer: {
          firstName: profile.full_name || profile.email,
          email: profile.email,
          phone: profile.phone,
        },
      })

      const { error: updateError } = await admin
        .from('invoices')
        .update({
          payment_gateway_ref: snap.token,
          payment_url: snap.redirect_url,
        })
        .eq('id', invoice.id)

      if (updateError) {
        return NextResponse.json(
          { error: 'Gagal menyimpan tautan pembayaran ke database.' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        snapToken: snap.token,
        redirectUrl: snap.redirect_url,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoice_number,
      })
    }

    // Skenario B: Buat & bayar Iuran Sukarela (Dispenser & Gas)
    if (body.voluntaryAmount !== undefined) {
      const amount = Math.floor(Number(body.voluntaryAmount))
      if (!Number.isFinite(amount) || amount < 1000) {
        return NextResponse.json(
          { error: 'Nominal iuran sukarela minimal Rp1.000.' },
          { status: 400 }
        )
      }
      if (amount > 50_000_000) {
        return NextResponse.json(
          { error: 'Nominal terlalu besar. Periksa kembali angka yang dimasukkan.' },
          { status: 400 }
        )
      }

      // Cari branch_id dari profil atau kontrak aktif penghuni
      let branchId = profile.branch_id
      if (!branchId) {
        const { data: activeLease } = await admin
          .from('leases')
          .select('branch_id')
          .eq('tenant_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<{ branch_id: string }>()
        branchId = activeLease?.branch_id ?? null
      }

      if (!branchId) {
        return NextResponse.json(
          {
            error:
              'Akun Anda belum terhubung ke cabang kost. Hubungi Pengelola.',
          },
          { status: 400 }
        )
      }

      const invoiceNumber = generateVoluntaryInvoiceNumber()
      const todayIso = getTodayWibIso()

      const { data: createdInvoice, error: createError } = await admin
        .from('invoices')
        .insert({
          invoice_number: invoiceNumber,
          lease_id: null,
          tenant_id: user.id,
          branch_id: branchId,
          type: 'VOLUNTARY_FEE',
          amount,
          due_date: todayIso,
          status: 'UNPAID',
        })
        .select('id, invoice_number')
        .single<{ id: string; invoice_number: string }>()

      if (createError || !createdInvoice) {
        return NextResponse.json(
          { error: createError?.message || 'Gagal membuat tagihan iuran sukarela.' },
          { status: 500 }
        )
      }

      try {
        const snap = await createMidtransSnapTransaction({
          orderId: createdInvoice.invoice_number,
          grossAmount: amount,
          itemId: 'VOLUNTARY_FEE',
          itemName: 'Iuran Sukarela Dispenser & Gas - Kost SCI',
          customer: {
            firstName: profile.full_name || profile.email,
            email: profile.email,
            phone: profile.phone,
          },
        })

        await admin
          .from('invoices')
          .update({
            payment_gateway_ref: snap.token,
            payment_url: snap.redirect_url,
          })
          .eq('id', createdInvoice.id)

        return NextResponse.json({
          snapToken: snap.token,
          redirectUrl: snap.redirect_url,
          invoiceId: createdInvoice.id,
          invoiceNumber: createdInvoice.invoice_number,
        })
      } catch (snapErr) {
        // Bersihkan invoice iuran sukarela yang gagal dibuatkan Snap-nya
        await admin.from('invoices').delete().eq('id', createdInvoice.id)
        throw snapErr
      }
    }

    return NextResponse.json(
      { error: 'Kirimkan invoiceId atau voluntaryAmount.' },
      { status: 400 }
    )
  } catch (err) {
    console.error('[POST /api/payments/create-snap]', err)
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memulai pembayaran Midtrans Snap.',
      },
      { status: 500 }
    )
  }
}
