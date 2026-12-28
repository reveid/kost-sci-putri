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

export interface MidtransStatusResponse {
  status_code?: string
  status_message?: string
  transaction_id?: string
  order_id?: string
  gross_amount?: string
  transaction_status?: string
  fraud_status?: string
  payment_type?: string
}

function getServerKey(): string {
  return (process.env.MIDTRANS_SERVER_KEY || '').trim()
}

function getSignatureSecretKey(): string {
  return (
    process.env.MIDTRANS_SIGNATURE_KEY ||
    process.env.MIDTRANS_SERVER_KEY ||
    ''
  ).trim()
}

function getSnapEndpoint(): string {
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === 'true'
  return isProd
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions'
}

function getStatusApiBase(): string {
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === 'true'
  return isProd
    ? 'https://api.midtrans.com/v2'
    : 'https://api.sandbox.midtrans.com/v2'
}

export async function createMidtransSnapTransaction(
  payload: CreateSnapPayload
): Promise<SnapTransactionResult> {
  const serverKey = getServerKey()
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

export async function getMidtransTransactionStatus(
  orderId: string
): Promise<{
  found: boolean
  httpStatus: number
  data: MidtransStatusResponse
}> {
  const serverKey = getServerKey()
  if (!serverKey) {
    throw new Error(
      'MIDTRANS_SERVER_KEY belum dikonfigurasi pada environment server.'
    )
  }

  const basicAuth = Buffer.from(`${serverKey}:`).toString('base64')
  const url = `${getStatusApiBase()}/${encodeURIComponent(orderId)}/status`

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Basic ${basicAuth}`,
    },
    cache: 'no-store',
  })

  const data = (await response.json().catch(() => ({}))) as MidtransStatusResponse

  // Midtrans mengembalikan status_code "404" di body jika user belum memilih metode bayar
  if (response.status === 404 || data.status_code === '404') {
    return {
      found: false,
      httpStatus: 404,
      data,
    }
  }

  if (!response.ok) {
    throw new Error(
      data.status_message || `Midtrans Status API error (HTTP ${response.status})`
    )
  }

  return {
    found: true,
    httpStatus: response.status,
    data,
  }
}

/**
 * Verifikasi signature_key Midtrans menggunakan SHA-512:
 * SHA512(order_id + status_code + gross_amount + signatureSecretKey)
 * Menggunakan MIDTRANS_SIGNATURE_KEY jika disetel, atau fallback ke MIDTRANS_SERVER_KEY.
 */
export function verifyMidtransSignature(params: {
  orderId: string
  statusCode: string
  grossAmount: string
  signatureKey: string
  signatureSecretKey?: string
}): { valid: boolean; reason?: string; expectedPrefix?: string } {
  const secretKey = (
    params.signatureSecretKey ?? getSignatureSecretKey()
  ).trim()
  if (!secretKey) {
    return {
      valid: false,
      reason: 'MIDTRANS_SIGNATURE_KEY / MIDTRANS_SERVER_KEY kosong di server',
    }
  }
  if (!params.signatureKey) {
    return { valid: false, reason: 'signature_key kosong pada payload' }
  }

  const expectedHash = crypto
    .createHash('sha512')
    .update(
      `${params.orderId}${params.statusCode}${params.grossAmount}${secretKey}`
    )
    .digest('hex')

  const normalizedActual = params.signatureKey.trim().toLowerCase()
  const expectedBuf = Buffer.from(expectedHash, 'utf8')
  const actualBuf = Buffer.from(normalizedActual, 'utf8')

  if (expectedBuf.length !== actualBuf.length) {
    return {
      valid: false,
      reason: `Panjang signature tidak cocok (expected ${expectedBuf.length}, got ${actualBuf.length})`,
      expectedPrefix: expectedHash.slice(0, 12),
    }
  }

  const isMatch = crypto.timingSafeEqual(expectedBuf, actualBuf)
  if (!isMatch) {
    return {
      valid: false,
      reason:
        'Hash SHA-512 tidak cocok dengan MIDTRANS_SIGNATURE_KEY / MIDTRANS_SERVER_KEY server',
      expectedPrefix: expectedHash.slice(0, 12),
    }
  }

  return { valid: true }
}
