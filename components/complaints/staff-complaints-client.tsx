'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2,
  Clock,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  Search,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  getComplaintPhotoUrlAction,
  updateComplaintAction,
} from '@/app/actions/complaints'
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
import { Textarea } from '@/components/ui/textarea'
import {
  formatDateTimeId,
  getComplaintStatusBadgeClass,
  getComplaintStatusLabel,
  type Branch,
  type ComplaintStatus,
  type ComplaintWithDetails,
} from '@/lib/types'

interface StaffComplaintsClientProps {
  branches: Branch[]
  complaints: ComplaintWithDetails[]
}

export function StaffComplaintsClient({
  branches,
  complaints,
}: StaffComplaintsClientProps) {
  const router = useRouter()
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches.length > 1 ? 'ALL' : (branches[0]?.id ?? 'ALL')
  )
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | ComplaintStatus>(
    'ALL'
  )
  const [searchQuery, setSearchQuery] = useState('')

  // Detail modal state
  const [activeComplaint, setActiveComplaint] =
    useState<ComplaintWithDetails | null>(null)
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('OPEN')
  const [editNote, setEditNote] = useState('')
  const [photoSignedUrl, setPhotoSignedUrl] = useState<string | null>(null)
  const [isLoadingPhoto, setIsLoadingPhoto] = useState(false)
  const [isSaving, startSaveTransition] = useTransition()

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (selectedBranchId !== 'ALL' && c.branch_id !== selectedBranchId) {
        return false
      }
      if (selectedStatus !== 'ALL' && c.status !== selectedStatus) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        return (
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          (c.profiles?.full_name?.toLowerCase().includes(q) ?? false) ||
          (c.rooms?.room_number?.toLowerCase().includes(q) ?? false)
        )
      }
      return true
    })
  }, [complaints, selectedBranchId, selectedStatus, searchQuery])

  async function openDetailModal(complaint: ComplaintWithDetails) {
    setActiveComplaint(complaint)
    setEditStatus(complaint.status)
    setEditNote(complaint.manager_note ?? '')
    setPhotoSignedUrl(null)

    if (complaint.photo_url) {
      setIsLoadingPhoto(true)
      const res = await getComplaintPhotoUrlAction(complaint.photo_url)
      setIsLoadingPhoto(false)
      if (res.success && res.url) {
        setPhotoSignedUrl(res.url)
      }
    }
  }

  function handleSaveUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!activeComplaint) return

    startSaveTransition(async () => {
      const result = await updateComplaintAction({
        complaintId: activeComplaint.id,
        status: editStatus,
        managerNote: editNote,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal memperbarui tiket komplain.')
        return
      }

      toast.success(
        'Status komplain diperbarui & notifikasi dikirim ke penghuni.'
      )
      setActiveComplaint(null)
      router.refresh()
    })
  }

  const openCount = complaints.filter((c) => c.status === 'OPEN').length
  const progressCount = complaints.filter(
    (c) => c.status === 'IN_PROGRESS'
  ).length

  return (
    <div className="space-y-6">
      {/* Mini Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-[#5B6478]">Tiket Baru (Open)</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-700">
            {openCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-[#5B6478]">Sedang Diproses</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#132147]">
            {progressCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-[#5B6478]">Total Laporan</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[#132147]">
            {complaints.length}
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, penghuni, kamar..."
              className="h-10 rounded-xl border-slate-200 pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { v: 'ALL', label: 'Semua Status' },
                { v: 'OPEN', label: 'Baru' },
                { v: 'IN_PROGRESS', label: 'Diproses' },
                { v: 'RESOLVED', label: 'Selesai' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setSelectedStatus(opt.v)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  selectedStatus === opt.v
                    ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                    : 'border border-slate-200/70 bg-white text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {branches.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={() => setSelectedBranchId('ALL')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                selectedBranchId === 'ALL'
                  ? 'bg-[#132147] text-white shadow-2xs'
                  : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
              }`}
            >
              Semua Cabang
            </button>
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBranchId(b.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  selectedBranchId === b.id
                    ? 'bg-[#132147] text-white shadow-2xs'
                    : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Complaint Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <Wrench className="size-7" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#132147]">
            Tidak Ada Tiket Komplain
          </h3>
          <p className="mt-1 text-sm text-[#5B6478]">
            Belum ada laporan kerusakan yang cocok dengan filter saat ini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-all hover:shadow-md"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold tracking-tight text-[#132147]">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5B6478]">
                      <Building2 className="size-3.5 text-[#CBAB58]" />
                      <span>
                        {item.branches?.name ?? '-'} • Kamar{' '}
                        {item.rooms?.room_number ?? '-'}
                      </span>
                      <span>• {item.profiles?.full_name || 'Penghuni'}</span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getComplaintStatusBadgeClass(
                      item.status
                    )}`}
                  >
                    {getComplaintStatusLabel(item.status)}
                  </span>
                </div>

                <p className="line-clamp-3 text-sm leading-relaxed text-[#5B6478]">
                  {item.description}
                </p>

                {item.manager_note && (
                  <div className="rounded-xl bg-[#F8F8F6] px-3.5 py-2.5 text-xs text-[#132147]">
                    <span className="font-semibold text-[#9A7D2E]">
                      Catatan:
                    </span>{' '}
                    {item.manager_note}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                <div className="flex items-center gap-2 text-[11px] text-[#5B6478] tabular-nums">
                  <Clock className="size-3.5 text-slate-400" />
                  <span>{formatDateTimeId(item.created_at)}</span>
                  {item.photo_url && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F0EFEB] px-2 py-0.5 font-medium text-[#132147]">
                      <ImageIcon className="size-3 text-[#CBAB58]" />
                      Foto
                    </span>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => openDetailModal(item)}
                  className="h-9 rounded-xl bg-[#132147] px-3.5 text-xs text-white hover:bg-[#1c2f61]"
                >
                  <MessageSquareText className="size-3.5 text-[#CBAB58]" />
                  <span>Tangani</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail & Update Modal */}
      <Dialog
        open={Boolean(activeComplaint)}
        onOpenChange={(open) => {
          if (!open && !isSaving) setActiveComplaint(null)
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-lg bg-white p-6 max-h-[90dvh] overflow-y-auto">
          {activeComplaint && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#CBAB58]">
                  <span>{activeComplaint.branches?.name}</span>
                  <span>•</span>
                  <span>Kamar {activeComplaint.rooms?.room_number}</span>
                </div>
                <DialogTitle className="text-lg font-semibold text-[#132147]">
                  {activeComplaint.title}
                </DialogTitle>
                <DialogDescription>
                  Dilaporkan oleh {activeComplaint.profiles?.full_name || 'Penghuni'} pada{' '}
                  {formatDateTimeId(activeComplaint.created_at)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-xl bg-[#F8F8F6] p-4 text-sm leading-relaxed text-[#132147] whitespace-pre-line">
                  {activeComplaint.description}
                </div>

                {activeComplaint.photo_url && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#5B6478]">
                      Foto Lampiran Kerusakan
                    </p>
                    {isLoadingPhoto ? (
                      <div className="flex h-40 items-center justify-center rounded-xl border border-slate-200 bg-[#F8F8F6]">
                        <Loader2 className="size-5 animate-spin text-[#CBAB58]" />
                      </div>
                    ) : photoSignedUrl ? (
                      <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8F8F6]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoSignedUrl}
                          alt={activeComplaint.title}
                          className="max-h-64 w-full object-contain"
                        />
                      </div>
                    ) : (
                      <p className="text-xs text-red-600">
                        Foto tidak dapat dimuat.
                      </p>
                    )}
                  </div>
                )}

                <form onSubmit={handleSaveUpdate} className="space-y-4 pt-1">
                  <div className="space-y-1.5">
                    <Label htmlFor="update-complaint-status">
                      Status Penanganan
                    </Label>
                    <select
                      id="update-complaint-status"
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as ComplaintStatus)
                      }
                      disabled={isSaving}
                      className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58]"
                    >
                      <option value="OPEN">Baru (OPEN)</option>
                      <option value="IN_PROGRESS">
                        Sedang Diproses (IN_PROGRESS)
                      </option>
                      <option value="RESOLVED">Selesai (RESOLVED)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="update-complaint-note">
                      Catatan Penanganan (Terlihat oleh Penghuni)
                    </Label>
                    <Textarea
                      id="update-complaint-note"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      rows={3}
                      disabled={isSaving}
                      placeholder="Contoh: Teknisi dijadwalkan datang besok pukul 10.00 WIB..."
                      className="rounded-xl resize-none"
                    />
                  </div>

                  <DialogFooter className="-mx-6 -mb-6 rounded-b-2xl bg-[#F8F8F6] px-6 py-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveComplaint(null)}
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
                      ) : (
                        'Simpan & Kirim Notif'
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
