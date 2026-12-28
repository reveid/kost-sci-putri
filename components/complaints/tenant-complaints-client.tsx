'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Clock,
  Image as ImageIcon,
  Loader2,
  MessageSquareText,
  Plus,
  Send,
  Upload,
  Wrench,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createComplaintAction,
  getComplaintPhotoUrlAction,
} from '@/app/actions/complaints'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  type ComplaintWithDetails,
} from '@/lib/types'

interface TenantComplaintsClientProps {
  complaints: ComplaintWithDetails[]
  hasActiveLease: boolean
}

export function TenantComplaintsClient({
  complaints,
  hasActiveLease,
}: TenantComplaintsClientProps) {
  const router = useRouter()
  const [createOpen, setCreateOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [isSubmitting, startSubmitTransition] = useTransition()

  // Signed photo preview state
  const [loadingPhotoId, setLoadingPhotoId] = useState<string | null>(null)
  const [previewPhoto, setPreviewPhoto] = useState<{
    title: string
    url: string
  } | null>(null)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const formData = new FormData()
    formData.set('title', title.trim())
    formData.set('description', description.trim())
    if (photoFile) {
      formData.set('photo_file', photoFile)
    }

    startSubmitTransition(async () => {
      const result = await createComplaintAction(formData)
      if (!result.success) {
        toast.error(result.error ?? 'Gagal mengirim laporan kerusakan.')
        return
      }

      toast.success(
        'Tiket komplain berhasil dikirim! Pengelola akan segera menindaklanjuti.'
      )
      setTitle('')
      setDescription('')
      setPhotoFile(null)
      setCreateOpen(false)
      router.refresh()
    })
  }

  async function handleViewPhoto(complaint: ComplaintWithDetails) {
    if (!complaint.photo_url) return
    setLoadingPhotoId(complaint.id)
    const res = await getComplaintPhotoUrlAction(complaint.photo_url)
    setLoadingPhotoId(null)

    if (!res.success || !res.url) {
      toast.error(res.error ?? 'Gagal memuat foto kerusakan.')
      return
    }
    setPreviewPhoto({ title: complaint.title, url: res.url })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
            Layanan Fasilitas
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
            Lapor Kerusakan &amp; Komplain
          </h1>
          <p className="mt-1 text-sm text-[#5B6478]">
            Laporkan kendala kamar atau fasilitas bersama, lalu pantau progres
            penanganannya secara langsung.
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          disabled={!hasActiveLease}
          onClick={() => setCreateOpen(true)}
          className="h-11 shrink-0 rounded-xl bg-[#132147] px-5 font-semibold text-white shadow-sm hover:bg-[#1c2f61]"
        >
          <Plus className="size-4 text-[#CBAB58]" />
          <span>Buat Laporan Baru</span>
        </Button>
      </div>

      {!hasActiveLease && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          Anda belum memiliki kontrak kamar aktif, sehingga belum dapat membuat
          tiket komplain baru.
        </div>
      )}

      {complaints.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <Wrench className="size-7" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#132147]">
            Belum Ada Tiket Komplain
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B6478]">
            Semua fasilitas kamar dalam kondisi baik? Jika ada keran bocor, AC
            bermasalah, atau kendala WiFi, buat laporan agar cepat ditangani.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200/70 bg-white p-5 sm:p-6 shadow-sm transition-all hover:shadow-md space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold tracking-tight text-[#132147]">
                      {item.title}
                    </h3>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getComplaintStatusBadgeClass(
                        item.status
                      )}`}
                    >
                      {getComplaintStatusLabel(item.status)}
                    </span>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-[#5B6478] tabular-nums">
                    <Clock className="size-3.5 text-[#CBAB58]" />
                    <span>Dilaporkan {formatDateTimeId(item.created_at)}</span>
                    {item.rooms?.room_number && (
                      <span>• Kamar {item.rooms.room_number}</span>
                    )}
                  </p>
                </div>

                {item.photo_url && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingPhotoId === item.id}
                    onClick={() => handleViewPhoto(item)}
                    className="h-9 rounded-xl border-slate-200 text-xs font-medium text-[#132147] hover:border-[#CBAB58]"
                  >
                    {loadingPhotoId === item.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ImageIcon className="size-3.5 text-[#CBAB58]" />
                    )}
                    <span>Lihat Foto</span>
                  </Button>
                )}
              </div>

              <p className="text-sm leading-relaxed text-[#5B6478] whitespace-pre-line">
                {item.description}
              </p>

              {item.manager_note && (
                <div className="rounded-xl border border-[#CBAB58]/35 bg-[#CBAB58]/10 p-4 space-y-1">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#132147]">
                    <MessageSquareText className="size-3.5 text-[#9A7D2E]" />
                    <span>Catatan Penanganan Pengelola</span>
                  </p>
                  <p className="text-sm leading-relaxed text-[#132147] whitespace-pre-line">
                    {item.manager_note}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Buat Laporan */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="rounded-2xl sm:max-w-lg bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-[#132147]">
              Buat Tiket Komplain Baru
            </DialogTitle>
            <DialogDescription>
              Jelaskan kendala fasilitas secara singkat dan lampirkan foto jika
              diperlukan agar tim pengelola cepat membantu.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="complaint-title">Judul Masalah</Label>
              <Input
                id="complaint-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Keran kamar mandi menetes"
                required
                disabled={isSubmitting}
                className="h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="complaint-desc">Deskripsi Lengkap</Label>
              <Textarea
                id="complaint-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ceritakan lokasi & detail kerusakan yang dialami..."
                rows={4}
                required
                disabled={isSubmitting}
                className="rounded-xl resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="complaint-photo">
                Foto Kerusakan (Opsional — Maks. 5 MB)
              </Label>
              <label
                htmlFor="complaint-photo"
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-[#F8F8F6] px-4 py-5 text-center transition-colors hover:border-[#CBAB58] hover:bg-[#CBAB58]/5"
              >
                <Upload className="size-5 text-[#CBAB58]" />
                <p className="mt-1.5 text-sm font-medium text-[#132147]">
                  {photoFile
                    ? photoFile.name
                    : 'Klik untuk pilih foto (JPG, PNG, WebP)'}
                </p>
                <p className="mt-0.5 text-xs text-[#5B6478]">
                  {photoFile
                    ? `${(photoFile.size / 1024).toFixed(0)} KB siap diunggah`
                    : 'Foto tersimpan aman di penyimpanan privat'}
                </p>
                <input
                  id="complaint-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={isSubmitting}
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={isSubmitting}
                className="rounded-xl"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-[#132147] text-white hover:bg-[#1c2f61]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <Send className="size-4 text-[#CBAB58]" />
                    <span>Kirim Laporan</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Pratinjau Foto */}
      <Dialog
        open={Boolean(previewPhoto)}
        onOpenChange={(open) => {
          if (!open) setPreviewPhoto(null)
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-xl bg-white p-5">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-[#132147]">
              Foto Laporan: {previewPhoto?.title}
            </DialogTitle>
          </DialogHeader>
          {previewPhoto && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8F8F6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="max-h-[65dvh] w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
