'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  BedDouble,
  Building2,
  Calculator,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { updateRoomStatusAction, upsertRoomAction } from '@/app/actions/rooms'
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
import {
  formatRupiah,
  getRoomStatusBadgeClass,
  getRoomStatusLabel,
  type Branch,
  type Room,
  type RoomStatus,
} from '@/lib/types'

interface RoomsGridProps {
  branches: Branch[]
  rooms: Room[]
  canManageTariff: boolean
}

const STATUS_OPTIONS: { value: 'ALL' | RoomStatus; label: string }[] = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'AVAILABLE', label: 'Kosong' },
  { value: 'OCCUPIED', label: 'Terisi' },
  { value: 'MAINTENANCE', label: 'Perbaikan' },
]

export function RoomsGrid({
  branches,
  rooms,
  canManageTariff,
}: RoomsGridProps) {
  const router = useRouter()
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    branches.length > 1 ? 'ALL' : (branches[0]?.id ?? 'ALL')
  )
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | RoomStatus>(
    'ALL'
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)

  // Modal state (Admin Add/Edit)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState<Room | null>(null)
  const [formBranchId, setFormBranchId] = useState(branches[0]?.id ?? '')
  const [formRoomNumber, setFormRoomNumber] = useState('')
  const [formFloor, setFormFloor] = useState('1')
  const [formStatus, setFormStatus] = useState<RoomStatus>('AVAILABLE')
  const [formPrice1m, setFormPrice1m] = useState('')
  const [formPrice3m, setFormPrice3m] = useState('')
  const [formPrice6m, setFormPrice6m] = useState('')
  const [formPrice12m, setFormPrice12m] = useState('')
  const [isSaving, startSaveTransition] = useTransition()

  const branchMap = useMemo(() => {
    const map = new Map<string, Branch>()
    branches.forEach((b) => map.set(b.id, b))
    return map
  }, [branches])

  const filteredRooms = useMemo(() => {
    return rooms.filter((room) => {
      if (selectedBranchId !== 'ALL' && room.branch_id !== selectedBranchId) {
        return false
      }
      if (selectedStatus !== 'ALL' && room.status !== selectedStatus) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const bName = branchMap.get(room.branch_id)?.name.toLowerCase() ?? ''
        return (
          room.room_number.toLowerCase().includes(q) || bName.includes(q)
        )
      }
      return true
    })
  }, [rooms, selectedBranchId, selectedStatus, searchQuery, branchMap])

  function openCreateModal() {
    setEditingRoom(null)
    setFormBranchId(
      selectedBranchId !== 'ALL'
        ? selectedBranchId
        : (branches[0]?.id ?? '')
    )
    setFormRoomNumber('')
    setFormFloor('1')
    setFormStatus('AVAILABLE')
    setFormPrice1m('1200000')
    setFormPrice3m('3500000')
    setFormPrice6m('6800000')
    setFormPrice12m('13200000')
    setModalOpen(true)
  }

  function openEditModal(room: Room) {
    setEditingRoom(room)
    setFormBranchId(room.branch_id)
    setFormRoomNumber(room.room_number)
    setFormFloor(String(room.floor))
    setFormStatus(room.status)
    setFormPrice1m(String(room.price_1m))
    setFormPrice3m(String(room.price_3m))
    setFormPrice6m(String(room.price_6m))
    setFormPrice12m(String(room.price_12m))
    setModalOpen(true)
  }

  function autoFillMultiMonthPrices() {
    const base = Number(formPrice1m) || 0
    if (base <= 0) {
      toast.error('Isi tarif 1 bulan terlebih dahulu.')
      return
    }
    setFormPrice3m(String(base * 3))
    setFormPrice6m(String(base * 6))
    setFormPrice12m(String(base * 12))
    toast.success('Tarif 3, 6, dan 12 bulan diisi otomatis.')
  }

  function handleSaveRoom(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    startSaveTransition(async () => {
      const result = await upsertRoomAction({
        id: editingRoom?.id,
        branch_id: formBranchId,
        room_number: formRoomNumber,
        floor: Number(formFloor) || 1,
        price_1m: Number(formPrice1m) || 0,
        price_3m: Number(formPrice3m) || 0,
        price_6m: Number(formPrice6m) || 0,
        price_12m: Number(formPrice12m) || 0,
        status: formStatus,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal menyimpan data kamar.')
        return
      }

      toast.success(
        editingRoom
          ? `Kamar ${formRoomNumber} berhasil diperbarui.`
          : `Kamar ${formRoomNumber} berhasil ditambahkan.`
      )
      setModalOpen(false)
      router.refresh()
    })
  }

  async function handleStatusChange(room: Room, newStatus: RoomStatus) {
    if (room.status === newStatus) return
    setUpdatingStatusId(room.id)
    const result = await updateRoomStatusAction(room.id, newStatus)
    setUpdatingStatusId(null)

    if (!result.success) {
      toast.error(result.error ?? 'Gagal mengubah status kamar.')
      return
    }

    toast.success(
      `Status Kamar ${room.room_number} diubah menjadi ${getRoomStatusLabel(newStatus)}.`
    )
    router.refresh()
  }

  return (
    <div className="space-y-6">
      {/* Filter & Action Toolbar */}
      <div className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor kamar..."
              className="h-10 rounded-xl border-slate-200 pl-9"
            />
          </div>

          {canManageTariff && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-10 rounded-xl bg-[#132147] px-4 text-white shadow-sm hover:bg-[#1c2f61]"
            >
              <Plus className="size-4 text-[#CBAB58]" />
              <span>Tambah Kamar</span>
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 pt-3.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Branch Pills */}
          {branches.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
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
              {branches.map((branch) => (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => setSelectedBranchId(branch.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    selectedBranchId === branch.id
                      ? 'bg-[#132147] text-white shadow-2xs'
                      : 'bg-[#F0EFEB] text-[#5B6478] hover:text-[#132147]'
                  }`}
                >
                  {branch.name}
                </button>
              ))}
            </div>
          )}

          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelectedStatus(opt.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  selectedStatus === opt.value
                    ? 'bg-[#CBAB58]/25 text-[#132147] ring-1 ring-[#CBAB58]/60'
                    : 'border border-slate-200/70 bg-white text-[#5B6478] hover:text-[#132147]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Visual Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#F0EFEB] text-[#CBAB58]">
            <BedDouble className="size-7" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#132147]">
            Belum Ada Kamar Ditemukan
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-[#5B6478]">
            {rooms.length === 0
              ? 'Tambahkan unit kamar pertama beserta tarif paket 1, 3, 6, dan 12 bulan.'
              : 'Tidak ada kamar yang cocok dengan filter cabang atau status saat ini.'}
          </p>
          {canManageTariff && rooms.length === 0 && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="mt-5 h-10 rounded-xl bg-[#132147] px-5 text-white hover:bg-[#1c2f61]"
            >
              <Plus className="size-4 text-[#CBAB58]" />
              <span>Tambah Kamar Pertama</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredRooms.map((room) => {
            const branchName =
              branchMap.get(room.branch_id)?.name ?? 'Cabang Kost'
            const isUpdating = updatingStatusId === room.id

            return (
              <div
                key={room.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-all hover:shadow-md"
              >
                <div>
                  {/* Card Top: Branch & Pastel Status Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B6478]">
                      <Building2 className="size-3.5 text-[#CBAB58]" />
                      {branchName}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getRoomStatusBadgeClass(
                        room.status
                      )}`}
                    >
                      {getRoomStatusLabel(room.status)}
                    </span>
                  </div>

                  {/* Room Number & Floor */}
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-xl font-semibold tracking-tight text-[#132147] tabular-nums">
                      Kamar {room.room_number}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-xs text-[#5B6478] tabular-nums">
                      <Layers className="size-3.5 text-slate-400" />
                      Lantai {room.floor}
                    </span>
                  </div>

                  {/* 1-Month Starting Price */}
                  <div className="mt-4 rounded-xl bg-[#F8F8F6] p-3.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#5B6478]">
                      Tarif Mulai 1 Bulan (All-In)
                    </p>
                    <p className="mt-0.5 text-lg font-semibold tracking-tight text-[#132147] tabular-nums">
                      {formatRupiah(room.price_1m)}
                      <span className="text-xs font-normal text-[#5B6478]">
                        {' '}
                        / bln
                      </span>
                    </p>

                    <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] tabular-nums">
                      <div>
                        <p className="text-[#5B6478]">3 Bln</p>
                        <p className="font-semibold text-[#132147]">
                          {formatRupiah(room.price_3m)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5B6478]">6 Bln</p>
                        <p className="font-semibold text-[#132147]">
                          {formatRupiah(room.price_6m)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5B6478]">12 Bln</p>
                        <p className="font-semibold text-[#132147]">
                          {formatRupiah(room.price_12m)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer: Quick Status Change & Admin Edit */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <div className="flex items-center gap-1.5 flex-1">
                    <label
                      htmlFor={`status-${room.id}`}
                      className="sr-only"
                    >
                      Ubah status kamar {room.room_number}
                    </label>
                    <select
                      id={`status-${room.id}`}
                      value={room.status}
                      disabled={isUpdating}
                      onChange={(e) =>
                        handleStatusChange(room, e.target.value as RoomStatus)
                      }
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#132147] outline-none transition-colors focus:border-[#CBAB58] disabled:opacity-50"
                    >
                      <option value="AVAILABLE">Status: Kosong</option>
                      <option value="OCCUPIED">Status: Terisi</option>
                      <option value="MAINTENANCE">Status: Perbaikan</option>
                    </select>
                    {isUpdating && (
                      <Loader2 className="size-4 shrink-0 animate-spin text-[#5B6478]" />
                    )}
                  </div>

                  {canManageTariff && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(room)}
                      className="h-9 rounded-xl border-slate-200 px-3 text-xs text-[#132147] hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
                    >
                      <Pencil className="size-3.5" />
                      <span>Edit</span>
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Admin Add / Edit Room Dialog */}
      {canManageTariff && (
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="rounded-2xl sm:max-w-lg bg-white p-6 max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold text-[#132147]">
                {editingRoom
                  ? `Edit Kamar ${editingRoom.room_number}`
                  : 'Tambah Kamar Baru'}
              </DialogTitle>
              <DialogDescription>
                Atur detail unit kamar dan tarif sewa All-In untuk paket 1, 3,
                6, dan 12 bulan.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveRoom} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="room-branch">Cabang</Label>
                  <select
                    id="room-branch"
                    value={formBranchId}
                    onChange={(e) => setFormBranchId(e.target.value)}
                    disabled={isSaving}
                    required
                    className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="room-status">Status Awal</Label>
                  <select
                    id="room-status"
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as RoomStatus)
                    }
                    disabled={isSaving}
                    className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#132147] outline-none focus:border-[#CBAB58]"
                  >
                    <option value="AVAILABLE">Kosong (AVAILABLE)</option>
                    <option value="OCCUPIED">Terisi (OCCUPIED)</option>
                    <option value="MAINTENANCE">Perbaikan (MAINTENANCE)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="room-number">Nomor Kamar</Label>
                  <Input
                    id="room-number"
                    value={formRoomNumber}
                    onChange={(e) => setFormRoomNumber(e.target.value)}
                    placeholder="Contoh: 101 atau A-01"
                    required
                    disabled={isSaving}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="room-floor">Lantai</Label>
                  <Input
                    id="room-floor"
                    type="number"
                    min={1}
                    max={20}
                    value={formFloor}
                    onChange={(e) => setFormFloor(e.target.value)}
                    required
                    disabled={isSaving}
                    className="h-10 rounded-xl tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F8F8F6] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#132147]">
                    Tarif Paket Sewa (Rp)
                  </p>
                  <button
                    type="button"
                    onClick={autoFillMultiMonthPrices}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-medium text-[#132147] shadow-2xs ring-1 ring-slate-200 hover:bg-[#CBAB58]/15"
                  >
                    <Calculator className="size-3 text-[#CBAB58]" />
                    <span>Hitung Kelipatan</span>
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="price-1m" className="text-xs">
                      Paket 1 Bulan
                    </Label>
                    <Input
                      id="price-1m"
                      type="number"
                      min={0}
                      step={50000}
                      value={formPrice1m}
                      onChange={(e) => setFormPrice1m(e.target.value)}
                      required
                      disabled={isSaving}
                      className="h-10 rounded-xl bg-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="price-3m" className="text-xs">
                      Paket 3 Bulan
                    </Label>
                    <Input
                      id="price-3m"
                      type="number"
                      min={0}
                      step={50000}
                      value={formPrice3m}
                      onChange={(e) => setFormPrice3m(e.target.value)}
                      required
                      disabled={isSaving}
                      className="h-10 rounded-xl bg-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="price-6m" className="text-xs">
                      Paket 6 Bulan
                    </Label>
                    <Input
                      id="price-6m"
                      type="number"
                      min={0}
                      step={50000}
                      value={formPrice6m}
                      onChange={(e) => setFormPrice6m(e.target.value)}
                      required
                      disabled={isSaving}
                      className="h-10 rounded-xl bg-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="price-12m" className="text-xs">
                      Paket 12 Bulan
                    </Label>
                    <Input
                      id="price-12m"
                      type="number"
                      min={0}
                      step={50000}
                      value={formPrice12m}
                      onChange={(e) => setFormPrice12m(e.target.value)}
                      required
                      disabled={isSaving}
                      className="h-10 rounded-xl bg-white tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="mt-2 -mx-6 -mb-6 rounded-b-2xl bg-[#F8F8F6] px-6 py-4">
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
                  ) : editingRoom ? (
                    'Simpan Perubahan'
                  ) : (
                    'Tambah Kamar'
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
