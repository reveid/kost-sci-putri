'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  BedDouble,
  Building2,
  Loader2,
  MapPin,
  Pencil,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  toggleBranchDepositAction,
  updateBranchAction,
} from '@/app/actions/branches'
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
import type { Branch, Room } from '@/lib/types'

interface BranchesManagerProps {
  branches: Branch[]
  rooms: Room[]
}

export function BranchesManager({ branches, rooms }: BranchesManagerProps) {
  const router = useRouter()
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [isDepositEnabled, setIsDepositEnabled] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [isSaving, startSaveTransition] = useTransition()

  function openEditModal(branch: Branch) {
    setEditingBranch(branch)
    setName(branch.name)
    setAddress(branch.address ?? '')
    setIsDepositEnabled(branch.is_deposit_enabled)
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editingBranch) return

    startSaveTransition(async () => {
      const result = await updateBranchAction({
        id: editingBranch.id,
        name,
        address,
        is_deposit_enabled: isDepositEnabled,
      })

      if (!result.success) {
        toast.error(result.error ?? 'Gagal menyimpan perubahan cabang.')
        return
      }

      toast.success(`Data ${name} berhasil diperbarui.`)
      setEditingBranch(null)
      router.refresh()
    })
  }

  async function handleQuickToggleDeposit(branch: Branch, checked: boolean) {
    setTogglingId(branch.id)
    const result = await toggleBranchDepositAction(branch.id, checked)
    setTogglingId(null)

    if (!result.success) {
      toast.error(result.error ?? 'Gagal mengubah status deposit.')
      return
    }

    toast.success(
      `Uang deposit di ${branch.name} ${checked ? 'diaktifkan' : 'dinonaktifkan'}.`
    )
    router.refresh()
  }

  if (branches.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/70 bg-white p-10 text-center shadow-sm">
        <Building2 className="mx-auto size-10 text-[#CBAB58]" />
        <h3 className="mt-3 text-base font-semibold text-[#132147]">
          Belum Ada Data Cabang
        </h3>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pastikan migrasi SQL awal sudah dijalankan untuk membuat Kost SCI 1 –
          4.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid gap-5 md:grid-cols-2">
        {branches.map((branch) => {
          const branchRooms = rooms.filter((r) => r.branch_id === branch.id)
          const availableCount = branchRooms.filter(
            (r) => r.status === 'AVAILABLE'
          ).length
          const occupiedCount = branchRooms.filter(
            (r) => r.status === 'OCCUPIED'
          ).length
          const maintenanceCount = branchRooms.filter(
            (r) => r.status === 'MAINTENANCE'
          ).length

          return (
            <div
              key={branch.id}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm transition-all hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#132147] text-[#CBAB58] shadow-xs">
                      <Building2 className="size-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold tracking-tight text-[#132147]">
                        {branch.name}
                      </h2>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#5B6478]">
                        <BedDouble className="size-3.5 text-[#CBAB58]" />
                        <span className="tabular-nums">
                          {branchRooms.length} Total Kamar
                        </span>
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditModal(branch)}
                    className="rounded-xl border-slate-200 text-[#132147] hover:border-[#CBAB58] hover:bg-[#CBAB58]/10"
                  >
                    <Pencil className="size-3.5" />
                    <span>Edit</span>
                  </Button>
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#F8F8F6] p-3.5 text-sm text-[#5B6478]">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-[#CBAB58]" />
                  <p className="leading-relaxed">
                    {branch.address || 'Alamat lengkap cabang belum diisi.'}
                  </p>
                </div>

                {/* Room Status Pills */}
                <div className="mt-4 flex flex-wrap gap-2 text-xs tabular-nums">
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                    {availableCount} Kosong
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 font-medium text-[#132147]">
                    {occupiedCount} Terisi
                  </span>
                  {maintenanceCount > 0 && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                      {maintenanceCount} Perbaikan
                    </span>
                  )}
                </div>
              </div>

              {/* Deposit Toggle Footer */}
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck
                    className={`size-4 ${
                      branch.is_deposit_enabled
                        ? 'text-[#CBAB58]'
                        : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#132147]">
                      Uang Deposit (Security Deposit)
                    </p>
                    <p className="text-[11px] text-[#5B6478]">
                      {branch.is_deposit_enabled
                        ? 'Aktif saat onboarding penghuni baru'
                        : 'Nonaktif (default Rp0)'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {togglingId === branch.id && (
                    <Loader2 className="size-3.5 animate-spin text-[#5B6478]" />
                  )}
                  <Switch
                    checked={branch.is_deposit_enabled}
                    disabled={togglingId === branch.id}
                    onCheckedChange={(checked) =>
                      handleQuickToggleDeposit(branch, Boolean(checked))
                    }
                    aria-label={`Toggle deposit ${branch.name}`}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Edit Branch Modal */}
      <Dialog
        open={Boolean(editingBranch)}
        onOpenChange={(open) => {
          if (!open) setEditingBranch(null)
        }}
      >
        <DialogContent className="rounded-2xl sm:max-w-md bg-white p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold text-[#132147]">
              Edit Data Cabang
            </DialogTitle>
            <DialogDescription>
              Perbarui nama, alamat properti, dan pengaturan uang deposit untuk
              cabang ini.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="branch-name">Nama Cabang</Label>
              <Input
                id="branch-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={isSaving}
                className="h-10 rounded-xl"
                placeholder="Contoh: Kost SCI 1"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="branch-address">Alamat Lengkap</Label>
              <Textarea
                id="branch-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={3}
                disabled={isSaving}
                className="rounded-xl resize-none"
                placeholder="Masukkan alamat lengkap cabang kost..."
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8F8F6] p-3.5">
              <div>
                <p className="text-sm font-medium text-[#132147]">
                  Aktifkan Uang Deposit
                </p>
                <p className="text-xs text-[#5B6478]">
                  Tampilkan kolom deposit saat pendaftaran penghuni baru.
                </p>
              </div>
              <Switch
                checked={isDepositEnabled}
                disabled={isSaving}
                onCheckedChange={(checked) =>
                  setIsDepositEnabled(Boolean(checked))
                }
              />
            </div>

            <DialogFooter className="mt-2 -mx-6 -mb-6 rounded-b-2xl bg-[#F8F8F6] px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBranch(null)}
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
                  'Simpan Perubahan'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
