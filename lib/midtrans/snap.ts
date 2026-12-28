import 'server-only'
import crypto from 'node:crypto'

export interface CreateSnapPayload {
  orderId: string
  grossAmount: number
  itemName: string
  itemId: string
  customer: {
    firstName: string
    email: string
    phone?: string | null
  }
}

export interface SnapTransactionResult {
  token: string
  redirect_url: string
}

function getSnapEndpoint(): string {
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === 'true'
  return isProd
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions'
}

export async function createMidtransSnapTransaction(
  payload: CreateSnapPayload
): Promise<SnapTransactionResult> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY
  if (!serverKey) {
    throw new Error(
      'MIDTRANS_SERVER_KEY belum dikonfigurasi pada environment server.'
    )
  }

  const basicAuth = Buffer.from(`${serverKey}:`).toString('base64')
  const sanitizedItemName = payload.itemName.slice(0, 50)
  const grossAmount = Math.round(payload.grossAmount)

  const response = await fetch(getSnapEndpoint(), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Basic ${basicAuth}`,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: payload.orderId,
        gross_amount: grossAmount,
      },
      item_details: [
        {
          id: payload.itemId,
          price: grossAmount,
          quantity: 1,
          name: sanitizedItemName,
        },
      ],
      customer_details: {
        first_name: payload.customer.firstName || 'Penghuni Kost SCI',
        email: payload.customer.email,
        phone: payload.customer.phone || undefined,
      },
    }),
    cache: 'no-store',
  })

  const data = (await response.json().catch(() => ({}))) as {
    token?: string
    redirect_url?: string
    error_messages?: string[]
  }

  if (!response.ok || !data.token || !data.redirect_url) {
    const errText =
      data.error_messages?.join(', ') ||
      `Midtrans API error (HTTP ${response.status})`
    throw new Error(errText)
  }

  return {
    token: data.token,
    redirect_url: data.redirect_url,
  }
}

/**
 * Verifikasi signature_key Midtrans menggunakan SHA-512:
 * SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)
 */
export function verifyMidtransSignature(params: {
  orderId: string
  statusCode: string
  grossAmount: string
  signatureKey: string
}): boolean {
  const serverKey = process.env.MIDTRANS_SERVER_KEY
  if (!serverKey || !params.signatureKey) return false

  const expectedHash = crypto
    .createHash('sha512')
    .update(
      `${params.orderId}${params.statusCode}${params.grossAmount}${serverKey}`
    )
    .digest('hex')

  const expectedBuf = Buffer.from(expectedHash, 'utf8')
  const actualBuf = Buffer.from(params.signatureKey.toLowerCase(), 'utf8')

  if (expectedBuf.length !== actualBuf.length) {
    return false
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf)
}
