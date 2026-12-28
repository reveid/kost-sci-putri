'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Bell,
  Building2,
  Clock,
  Globe,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  deleteAnnouncementAction,
  upsertAnnouncementAction,
} from '@/app/actions/announcements'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  formatDateTimeId,
  type AnnouncementWithDetails,
  type Branch,
} from '@/lib/types'

interface AnnouncementsManagerProps {
  announcements: AnnouncementWithDetails[]
  branches: Branch[]
  canManage: boolean
  isAdmin: boolean
  lockedBranchId?: string | null
}

export function AnnouncementsManager({
  announcements,
  branches,
  canManage,
  isAdmin,
  lockedBranchId,
}: AnnouncementsManagerProps) {
  const router = useRouter()
  const [selectedBranchFilter, setSelectedBranchFilter] =
    useState<string>('ALL')

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AnnouncementWithDetails | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [targetBranchId, setTargetBranchId] = useState<string>(
    lockedBranchId ?? 'ALL_BRANCHES'
  )
  const [notifyTenants, setNotifyTenants] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isSaving, startSaveTransition] = useTransition()

  const filtered = useMemo(() => {
    if (selectedBranchFilter === 'ALL') return announcements
    if (selectedBranchFilter === 'GLOBAL') {
      return announcements.filter((a) => a.branch_id === null)
    }
    return announcements.filter(
      (a) => a.branch_id === selectedBranchFilter || a.branch_id === null
    )
  }, [announcements, selectedBranchFilter])

  function openCreateModal() {
    setEditing(null)
    setTitle('')
    setContent('')
    setTargetBranchId(
      isAdmin ? 'ALL_BRANCHES' : (lockedBranchId ?? branches[0]?.id ?? '')
    )
    setNotifyTenants(true)
    setModalOpen(true)
  }

  function openEditModal(item: AnnouncementWithDetails) {
    setEditing(item)
    setTitle(item.title)
    setContent(item.content)
    setTargetBranchId(item.branch_id ?? 'ALL_BRANCHES')
    setNotifyTenants(false)
    setModalOpen(true)
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    startSaveTransition(async () => {
      const resolvedBranchId =
        targetBranchId === 'ALL_BRANCHES' ? null : targetBranchId

      const result = await upsertAnnouncementAction({
        id: editing?.id,
        branchId: resolvedBranchId,
        title,
        content,
        notifyTenants: !editing && notifyTenants,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal menyimpan pengumuman.')
        return
      }

      if (editing) {
        toast.success('Pengumuman berhasil diperbarui.')
      } else if (result.notifiedCount && result.notifiedCount > 0) {
        toast.success(
          `Pengumuman diterbitkan & notifikasi dikirim ke ${result.notifiedCount} penghuni.`
        )
      } else {
        toast.success('Pengumuman baru berhasil diterbitkan.')
      }

      setModalOpen(false)
      router.refresh()
    })
  }

  async function handleDelete(item: AnnouncementWithDetails) {
    setDeletingId(item.id)
    const res = await deleteAnnouncementAction(item.id)
    setDeletingId(null)

    if (!res.success) {
      toast.error(res.error ?? 'Gagal menghapus pengumuman.')
      return
    }
    toast.success('Pengumuman dihapus.')
    router.refresh()
  }

  return (
    <div className="space-y-6">
      {(canManage || branches.length > 1) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          {branches.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedBranchFilter('ALL')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  selectedBranchFilter === 'ALL'
                    ? 'bg-[#132147] text-white'
                    : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setSelectedBranchFilter('GLOBAL')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  selectedBranchFilter === 'GLOBAL'
                    ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                    : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                Global (Semua Cabang)
              </button>
              {branches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBranchFilter(b.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    selectedBranchFilter === b.id
                      ? 'bg-[#132147] text-white'
                      : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#5B6478]">
              Pengumuman berlaku untuk cabang Anda dan seluruh cabang Kost SCI.
            </p>
          )}

          {canManage && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-10 shrink-0 rounded-xl bg-[#132147] px-4 text-white hover:bg-[#1c2f61]"
            >
              <Plus className="size-4 text-[#CBAB58]" />
              <span>Buat Pengumuman</span>
            </Button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <Megaphone className="size-7" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#132147]">
            Belum Ada Pengumuman
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B6478]">
            Informasi jadwal kuras tandon, pemeliharaan WiFi, atau kabar terbaru
            kost akan muncul di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const isGlobal = item.branch_id === null
            const canEditThis =
              canManage && (isAdmin || item.branch_id === lockedBranchId)

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-sm transition-all hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isGlobal ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#CBAB58]/50 bg-[#CBAB58]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#132147]">
                          <Globe className="size-3 text-[#9A7D2E]" />
                          Semua Cabang
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#132147]">
                          <Building2 className="size-3 text-[#CBAB58]" />
                          {item.branches?.name ?? 'Cabang'}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-xs text-[#5B6478] tabular-nums">
                        <Clock className="size-3.5 text-slate-400" />
                        {formatDateTimeId(item.created_at)}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold tracking-tight text-[#132147]">
                      {item.title}
                    </h2>
                  </div>

                  {canEditThis && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(item)}
                        className="h-8 rounded-xl border-slate-200 px-2.5 text-xs text-[#132147] hover:border-[#CBAB58]"
                      >
                        <Pencil className="size-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item)}
                        className="h-8 rounded-xl border-red-200 px-2.5 text-xs text-red-600 hover:bg-red-50"
                      >
                        {deletingId === item.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </Button>
                    </div>
                  )}
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#5B6478] whitespace-pre-line">
                  {item.content}
                </p>
              </article>
            )
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Pengumuman */}
      {canManage && (
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="rounded-2xl sm:max-w-lg bg-white p-6">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold text-[#132147]">
                {editing ? 'Edit Pengumuman' : 'Terbitkan Pengumuman Baru'}
              </DialogTitle>
              <DialogDescription>
                Sampaikan informasi operasional kepada penghuni cabang kost.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ann-branch">Target Cabang</Label>
                <select
                  id="ann-branch"
                  value={targetBranchId}
                  onChange={(e) => setTargetBranchId(e.target.value)}
                  disabled={!isAdmin || isSaving}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58] disabled:bg-slate-50"
                >
                  {isAdmin && (
                    <option value="ALL_BRANCHES">
                      Semua Cabang (Kost SCI 1 – 4)
                    </option>
                  )}
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ann-title">Judul Pengumuman</Label>
                <Input
                  id="ann-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Jadwal Kuras Tandon Air"
                  required
                  disabled={isSaving}
                  className="h-10 rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ann-content">Isi Pengumuman</Label>
                <Textarea
                  id="ann-content"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={5}
                  placeholder="Tulis informasi lengkap termasuk jadwal atau imbauan untuk penghuni..."
                  required
                  disabled={isSaving}
                  className="rounded-xl resize-none"
                />
              </div>

              {!editing && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8F8F6] p-3.5">
                  <div className="flex items-center gap-2.5">
                    <Bell className="size-4 text-[#CBAB58]" />
                    <div>
                      <p className="text-xs font-semibold text-[#132147]">
                        Kirim notifikasi In-App ke penghuni cabang terkait
                      </p>
                      <p className="text-[11px] text-[#5B6478]">
                        Muncul otomatis di ikon lonceng notifikasi penghuni.
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={notifyTenants}
                    disabled={isSaving}
                    onCheckedChange={(checked) =>
                      setNotifyTenants(Boolean(checked))
                    }
                  />
                </div>
              )}

              <DialogFooter className="-mx-6 -mb-6 rounded-b-2xl bg-[#F8F8F6] px-6 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                  disabled={isSaving}
                  className="rounded-xl"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-[#132147] text-white hover:bg-[#1c2f61]"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : editing ? (
                    'Simpan Perubahan'
                  ) : (
                    'Terbitkan Pengumuman'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
