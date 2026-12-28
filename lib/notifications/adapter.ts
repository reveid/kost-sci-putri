import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

export interface SendNotificationInput {
  userId: string
  phone?: string | null
  title: string
  message: string
}

export interface SendNotificationResult {
  notificationId: string | null
  inAppSaved: boolean
  waSent: boolean
}

function normalizeWaTarget(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('8')) return `62${digits}`
  return digits
}

/**
 * Notification Adapter:
 * 1. Selalu menyimpan notifikasi In-App ke tabel `public.notifications`.
 * 2. Jika WA_ENABLED === 'true', mengirim pesan WhatsApp via WA_API_URL (kompatibel Fonnte)
 *    dan memperbarui kolom `wa_sent = true`. Jika tidak aktif, log ke console server.
 */
export async function sendNotification(
  input: SendNotificationInput
): Promise<SendNotificationResult> {
  const admin = createAdminClient()

  // 1. Wajib simpan In-App Notification
  const { data: inserted, error: insertError } = await admin
    .from('notifications')
    .insert({
      user_id: input.userId,
      title: input.title,
      message: input.message,
      is_read: false,
      wa_sent: false,
    })
    .select('id')
    .single<{ id: string }>()

  if (insertError) {
    console.error('[NotificationAdapter] Gagal menyimpan notifikasi In-App:', insertError)
    return { notificationId: null, inAppSaved: false, waSent: false }
  }

  const notificationId = inserted.id
  const waEnabled = process.env.WA_ENABLED === 'true'
  const waApiUrl = process.env.WA_API_URL || 'https://api.fonnte.com/send'
  const waApiToken = process.env.WA_API_TOKEN || ''
  const waText = `*${input.title}*\n\n${input.message}`

  // 2. Saluran WhatsApp Opsional (Adapter kompatibel Fonnte)
  if (!waEnabled) {
    console.log(
      `[NotificationAdapter][WA_DISABLED] target=${input.phone ?? 'N/A'} | title="${input.title}" | message="${input.message}"`
    )
    return { notificationId, inAppSaved: true, waSent: false }
  }

  if (!input.phone || !waApiToken) {
    console.warn(
      `[NotificationAdapter][WA_SKIPPED] Nomor HP atau WA_API_TOKEN kosong untuk user=${input.userId}`
    )
    return { notificationId, inAppSaved: true, waSent: false }
  }

  try {
    const target = normalizeWaTarget(input.phone)
    const response = await fetch(waApiUrl, {
      method: 'POST',
      headers: {
        Authorization: waApiToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target,
        message: waText,
        countryCode: '62',
      }),
      cache: 'no-store',
    })

    if (response.ok) {
      await admin
        .from('notifications')
        .update({ wa_sent: true })
        .eq('id', notificationId)
      return { notificationId, inAppSaved: true, waSent: true }
    }

    const errBody = await response.text().catch(() => '')
    console.error(
      `[NotificationAdapter][WA_ERROR] HTTP ${response.status}: ${errBody}`
    )
    return { notificationId, inAppSaved: true, waSent: false }
  } catch (err) {
    console.error('[NotificationAdapter][WA_EXCEPTION]', err)
    return { notificationId, inAppSaved: true, waSent: false }
  }
}
