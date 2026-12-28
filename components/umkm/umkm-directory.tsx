'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Store,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { deleteUmkmAction, upsertUmkmAction } from '@/app/actions/umkm'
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
  isValidHttpUrl,
  normalizeWhatsAppNumber,
  UMKM_CATEGORIES,
  type Branch,
  type LocalUmkmWithBranch,
} from '@/lib/types'

interface UmkmDirectoryProps {
  items: LocalUmkmWithBranch[]
  branches: Branch[]
  canManage: boolean
  lockedBranchId?: string | null
  highlightBranchId?: string | null
}

export function UmkmDirectory({
  items,
  branches,
  canManage,
  lockedBranchId,
  highlightBranchId,
}: UmkmDirectoryProps) {
  const router = useRouter()
  const [selectedBranchId, setSelectedBranchId] = useState<string>('ALL')
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')

  // Modal CRUD state
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<LocalUmkmWithBranch | null>(null)
  const [formBranchId, setFormBranchId] = useState<string>(
    lockedBranchId ?? branches[0]?.id ?? ''
  )
  const [formName, setFormName] = useState('')
  const [formCategory, setFormCategory] = useState<string>(UMKM_CATEGORIES[0])
  const [formAddress, setFormAddress] = useState('')
  const [formWa, setFormWa] = useState('')
  const [formMapsUrl, setFormMapsUrl] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [isSaving, startSaveTransition] = useTransition()

  const filtered = useMemo(() => {
    const matching = items.filter((item) => {
      if (selectedBranchId !== 'ALL' && item.branch_id !== selectedBranchId) {
        return false
      }
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.address?.toLowerCase().includes(q) ?? false) ||
          (item.branches?.name.toLowerCase().includes(q) ?? false)
        )
      }
      return true
    })

    // Prioritaskan UMKM yang berada di cabang penghuni paling atas, lalu urutkan berdasarkan nama usaha
    return [...matching].sort((a, b) => {
      if (highlightBranchId) {
        const aIsOwn = a.branch_id === highlightBranchId ? 0 : 1
        const bIsOwn = b.branch_id === highlightBranchId ? 0 : 1
        if (aIsOwn !== bIsOwn) return aIsOwn - bIsOwn
      }
      return a.name.localeCompare(b.name, 'id')
    })
  }, [
    items,
    selectedBranchId,
    selectedCategory,
    searchQuery,
    highlightBranchId,
  ])

  function openCreateModal() {
    setEditing(null)
    setFormBranchId(
      lockedBranchId ??
        (selectedBranchId !== 'ALL'
          ? selectedBranchId
          : (branches[0]?.id ?? ''))
    )
    setFormName('')
    setFormCategory(UMKM_CATEGORIES[0])
    setFormAddress('')
    setFormWa('')
    setFormMapsUrl('')
    setModalOpen(true)
  }

  function openEditModal(item: LocalUmkmWithBranch) {
    setEditing(item)
    setFormBranchId(item.branch_id)
    setFormName(item.name)
    setFormCategory(item.category)
    setFormAddress(item.address ?? '')
    setFormWa(item.whatsapp_number ?? '')
    setFormMapsUrl(item.maps_url ?? '')
    setModalOpen(true)
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const waDigits = normalizeWhatsAppNumber(formWa)
    const trimmedMaps = formMapsUrl.trim()

    if (trimmedMaps && !isValidHttpUrl(trimmedMaps)) {
      toast.error(
        'Link Google Maps harus berupa URL valid dengan awalan https:// atau http://.'
      )
      return
    }

    if (!waDigits && !trimmedMaps) {
      toast.error(
        'Minimal salah satu dari No. WhatsApp atau Link Google Maps wajib diisi.'
      )
      return
    }

    startSaveTransition(async () => {
      const result = await upsertUmkmAction({
        id: editing?.id,
        branchId: formBranchId,
        name: formName,
        category: formCategory,
        address: formAddress,
        whatsappNumber: formWa,
        mapsUrl: trimmedMaps,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal menyimpan data UMKM.')
        return
      }

      toast.success(
        editing
          ? `Data ${formName} berhasil diperbarui.`
          : `${formName} ditambahkan ke direktori UMKM.`
      )
      setModalOpen(false)
      router.refresh()
    })
  }

  async function handleDelete(item: LocalUmkmWithBranch) {
    setDeletingId(item.id)
    const res = await deleteUmkmAction(item.id)
    setDeletingId(null)
    if (!res.success) {
      toast.error(res.error ?? 'Gagal menghapus UMKM.')
      return
    }
    toast.success(`${item.name} dihapus dari direktori.`)
    router.refresh()
  }

  return (
    <div className="space-y-6">
      {/* Search, Category Chips, Branch Filter & Add Button */}
      <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari laundry, warung, apotek..."
              className="h-10 rounded-xl border-slate-200 pl-9"
            />
          </div>

          {canManage && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-10 rounded-xl bg-[#132147] px-4 text-white hover:bg-[#1c2f61]"
            >
              <Plus className="size-4 text-[#CBAB58]" />
              <span>Tambah UMKM</span>
            </Button>
          )}
        </div>

        {/* Category Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
              selectedCategory === 'ALL'
                ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                : 'border border-slate-200/70 bg-white text-[#5B6478] hover:text-[#132147]'
            }`}
          >
            Semua Kategori
          </button>
          {UMKM_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                selectedCategory === cat
                  ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                  : 'border border-slate-200/70 bg-white text-[#5B6478] hover:text-[#132147]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {branches.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={() => setSelectedBranchId('ALL')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                selectedBranchId === 'ALL'
                  ? 'bg-[#132147] text-white'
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
                    ? 'bg-[#132147] text-white'
                    : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                {b.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* UMKM Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <Store className="size-7" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#132147]">
            Belum Ada UMKM Terdaftar
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#5B6478]">
            Daftar laundry, warung makan, fotokopi, dan apotek rekomendasi di
            sekitar kost akan ditampilkan di sini.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const waDigits = normalizeWhatsAppNumber(item.whatsapp_number)
            const safeMapsUrl =
              item.maps_url && isValidHttpUrl(item.maps_url)
                ? item.maps_url.trim()
                : ''
            const hasWa = Boolean(waDigits)
            const hasMaps = Boolean(safeMapsUrl)
            const isOwnBranch =
              Boolean(highlightBranchId) &&
              item.branch_id === highlightBranchId
            const canEditThisItem =
              canManage &&
              (!lockedBranchId || item.branch_id === lockedBranchId)

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition-all hover:shadow-md ${
                  isOwnBranch
                    ? 'border-[#CBAB58]/60 ring-1 ring-[#CBAB58]/20'
                    : 'border-slate-200/70'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full border border-[#CBAB58]/40 bg-[#CBAB58]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#132147]">
                        {item.category}
                      </span>
                      {item.branches?.name && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isOwnBranch
                              ? 'border border-[#CBAB58]/50 bg-[#CBAB58]/15 text-[#132147]'
                              : 'text-[#5B6478]'
                          }`}
                        >
                          <Building2 className="size-3 text-[#CBAB58]" />
                          <span>{item.branches.name}</span>
                          {isOwnBranch && (
                            <span className="ml-0.5 font-semibold text-[#9A7D2E]">
                              • Cabangmu
                            </span>
                          )}
                        </span>
                      )}
                    </div>

                    {canEditThisItem && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(item)}
                          className="size-7 rounded-lg p-0 text-[#5B6478] hover:bg-slate-100 hover:text-[#132147]"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item)}
                          className="size-7 rounded-lg p-0 text-red-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Hapus ${item.name}`}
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

                  <h3 className="mt-3 text-lg font-semibold tracking-tight text-[#132147]">
                    {item.name}
                  </h3>

                  {item.address && (
                    <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-[#5B6478]">
                      <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#CBAB58]" />
                      <span>{item.address}</span>
                    </p>
                  )}
                </div>

                {/* Tombol Aksi Kondisional: WhatsApp / Google Maps / Keduanya */}
                <div className="mt-5 border-t border-slate-100 pt-3.5">
                  {hasWa && hasMaps ? (
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`https://wa.me/${waDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                      >
                        <MessageCircle className="size-3.5 shrink-0" />
                        <span className="truncate">WhatsApp</span>
                      </a>
                      <a
                        href={safeMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#CBAB58]/60 bg-[#CBAB58]/12 px-2.5 text-xs font-semibold text-[#132147] transition-colors hover:bg-[#CBAB58]/22"
                      >
                        <MapPin className="size-3.5 shrink-0 text-[#9A7D2E]" />
                        <span className="truncate">Google Maps</span>
                      </a>
                    </div>
                  ) : hasWa ? (
                    <a
                      href={`https://wa.me/${waDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                    >
                      <MessageCircle className="size-3.5" />
                      <span>Hubungi via WhatsApp</span>
                    </a>
                  ) : hasMaps ? (
                    <a
                      href={safeMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#CBAB58]/60 bg-[#CBAB58]/12 px-3 text-xs font-semibold text-[#132147] transition-colors hover:bg-[#CBAB58]/22"
                    >
                      <MapPin className="size-3.5 text-[#9A7D2E]" />
                      <span>Buka di Google Maps</span>
                      <ExternalLink className="size-3 text-[#5B6478]" />
                    </a>
                  ) : (
                    <p className="text-center text-xs text-slate-400">
                      Kontak &amp; tautan lokasi belum diatur
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Tambah / Edit UMKM */}
      {canManage && (
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="rounded-2xl sm:max-w-md bg-white p-6 max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold text-[#132147]">
                {editing ? 'Edit Direktori UMKM' : 'Tambah UMKM Sekitar'}
              </DialogTitle>
              <DialogDescription>
                Isi minimal salah satu dari No. WhatsApp atau Link Google Maps
                agar penghuni mudah menghubungi atau menemukan lokasi usaha.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="umkm-branch">Cabang Terdekat</Label>
                  <select
                    id="umkm-branch"
                    value={formBranchId}
                    onChange={(e) => setFormBranchId(e.target.value)}
                    disabled={Boolean(lockedBranchId) || isSaving}
                    required
                    className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58] disabled:bg-slate-50"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="umkm-category">Kategori</Label>
                  <select
                    id="umkm-category"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    disabled={isSaving}
                    className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58]"
                  >
                    {UMKM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="umkm-name">Nama Usaha</Label>
                <Input
                  id="umkm-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Laundry Bersih Kilat"
                  required
                  disabled={isSaving}
                  className="h-10 rounded-xl"
                />
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F8F8F6] p-3.5 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6478]">
                  Kontak / Lokasi (Isi Minimal Satu)
                </p>

                <div className="space-y-1.5">
                  <Label htmlFor="umkm-wa">No. WhatsApp (Opsional)</Label>
                  <Input
                    id="umkm-wa"
                    type="tel"
                    value={formWa}
                    onChange={(e) => setFormWa(e.target.value)}
                    placeholder="0812-3456-7890"
                    disabled={isSaving}
                    className="h-10 rounded-xl bg-white tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="umkm-maps">
                    Link Google Maps (Opsional)
                  </Label>
                  <Input
                    id="umkm-maps"
                    type="url"
                    value={formMapsUrl}
                    onChange={(e) => setFormMapsUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/..."
                    disabled={isSaving}
                    className="h-10 rounded-xl bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="umkm-address">
                  Alamat Singkat / Patokan (Opsional)
                </Label>
                <Textarea
                  id="umkm-address"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  rows={2}
                  placeholder="Contoh: 50 meter di sebelah kiri gerbang Kost SCI 1"
                  disabled={isSaving}
                  className="rounded-xl resize-none"
                />
              </div>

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
                    'Tambah UMKM'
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
