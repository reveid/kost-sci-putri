'use server'

import { revalidatePath } from 'next/cache'
import { sendNotification } from '@/lib/notifications/adapter'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { UserRole } from '@/lib/types'

export interface AnnouncementActionResult {
  success: boolean
  error?: string
  notifiedCount?: number
}

async function getStaffActor() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { supabase, actor: null, error: 'Sesi berakhir. Silakan login kembali.' }
  }

  const { data: actor } = await supabase
    .from('profiles')
    .select('id, role, branch_id, is_active')
    .eq('id', user.id)
    .single<{
      id: string
      role: UserRole
      branch_id: string | null
      is_active: boolean
    }>()

  if (
    !actor ||
    !actor.is_active ||
    (actor.role !== 'ADMIN' && actor.role !== 'MANAGER')
  ) {
    return { supabase, actor: null, error: 'Anda tidak memiliki izin mengelola pengumuman.' }
  }

  return { supabase, actor, error: null }
}

function revalidateAnnouncementViews() {
  revalidatePath('/admin/announcements')
  revalidatePath('/manager/announcements')
  revalidatePath('/tenant/announcements')
  revalidatePath('/tenant')
}

export async function upsertAnnouncementAction(input: {
  id?: string
  branchId: string | null
  title: string
  content: string
  notifyTenants?: boolean
}): Promise<AnnouncementActionResult> {
  const { supabase, actor, error: authError } = await getStaffActor()
  if (authError || !actor) {
    return { success: false, error: authError ?? 'Tidak memiliki akses.' }
  }

  const title = input.title.trim()
  const content = input.content.trim()

  if (!title || title.length < 3) {
    return { success: false, error: 'Judul pengumuman minimal 3 karakter.' }
  }
  if (!content || content.length < 5) {
    return { success: false, error: 'Isi pengumuman minimal 5 karakter.' }
  }

  // Manager hanya boleh menerbitkan pengumuman untuk cabangnya sendiri
  let targetBranchId: string | null = input.branchId || null
  if (actor.role === 'MANAGER') {
    if (!actor.branch_id) {
      return {
        success: false,
        error: 'Akun pengelola belum terhubung ke cabang mana pun.',
      }
    }
    targetBranchId = actor.branch_id
  }

  if (input.id) {
    let query = supabase
      .from('announcements')
      .update({
        branch_id: targetBranchId,
        title,
        content,
      })
      .eq('id', input.id)

    if (actor.role === 'MANAGER' && actor.branch_id) {
      query = query.eq('branch_id', actor.branch_id)
    }

    const { error } = await query
    if (error) {
      return {
        success: false,
        error: error.message || 'Gagal memperbarui pengumuman.',
      }
    }

    revalidateAnnouncementViews()
    return { success: true }
  }

  // Insert pengumuman baru
  const { error: insertError } = await supabase.from('announcements').insert({
    branch_id: targetBranchId,
    title,
    content,
    created_by: actor.id,
  })

  if (insertError) {
    return {
      success: false,
      error: insertError.message || 'Gagal menerbitkan pengumuman.',
    }
  }

  let notifiedCount = 0

  if (input.notifyTenants) {
    const admin = createAdminClient()
    let tenantsQuery = admin
      .from('profiles')
      .select('id, phone')
      .eq('role', 'TENANT')
      .eq('is_active', true)

    if (targetBranchId) {
      tenantsQuery = tenantsQuery.eq('branch_id', targetBranchId)
    }

    const { data: tenants } = await tenantsQuery
    const snippet =
      content.length > 140 ? `${content.slice(0, 137)}...` : content

    await Promise.all(
      (tenants ?? []).map((t) =>
        sendNotification({
          userId: t.id,
          phone: t.phone,
          title: `Pengumuman: ${title}`,
          message: snippet,
        })
      )
    )
    notifiedCount = tenants?.length ?? 0
  }

  revalidateAnnouncementViews()
  return { success: true, notifiedCount }
}

export async function deleteAnnouncementAction(
  id: string
): Promise<AnnouncementActionResult> {
  const { supabase, actor, error: authError } = await getStaffActor()
  if (authError || !actor) {
    return { success: false, error: authError ?? 'Tidak memiliki akses.' }
  }

  let query = supabase.from('announcements').delete().eq('id', id)
  if (actor.role === 'MANAGER' && actor.branch_id) {
    query = query.eq('branch_id', actor.branch_id)
  }

  const { error } = await query
  if (error) {
    return {
      success: false,
      error: error.message || 'Gagal menghapus pengumuman.',
    }
  }

  revalidateAnnouncementViews()
  return { success: true }
}
