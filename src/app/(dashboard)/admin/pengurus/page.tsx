'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Plus, Trash2, UserCog, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { RoleName } from '@/lib/auth/types'
import { formatRoleName } from '@/lib/auth/helpers'

interface RoleRow {
  id: string
  nama: RoleName
  rtId: string | null
  rwId: string | null
  user?: { id: string; nama: string; email: string }
}

interface WargaOption { wargaId: string; nama: string; nomorRumah: string }
interface RtOption { id: string; nomorRt: string; nama: string; rwId: string }
interface RwOption { id: string; nomorRw: string; nama: string }

const ROLE_BADGE: Record<string, string> = {
  ketua_rw: 'bg-purple-100 text-purple-700',
  ketua_rt: 'bg-blue-100 text-blue-700',
  sekretaris_rt: 'bg-cyan-100 text-cyan-700',
  bendahara_rt: 'bg-green-100 text-green-700',
  ketua_lorong: 'bg-orange-100 text-orange-700',
}

const RT_ROLES: RoleName[] = ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']

function emptyForm() {
  return { roleName: '' as RoleName | '', rwId: '', rtId: '', wargaId: '', wargaName: '' }
}

export default function AdminPengurusPage() {
  const { data: session } = useSession()
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [rtList, setRtList] = useState<RtOption[]>([])
  const [rwList, setRwList] = useState<RwOption[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [form, setForm] = useState(emptyForm())
  const [wargaSearch, setWargaSearch] = useState('')
  const [wargaResults, setWargaResults] = useState<WargaOption[]>([])
  const [searchLoading, setSearchLoading] = useState(false)

  const isAdmin = session?.user?.roles?.some((r) => r.nama === 'admin')
  const isKetuaRw = session?.user?.roles?.some((r) => r.nama === 'ketua_rw')
  const canAccess = isAdmin || isKetuaRw

  const myRwIds = session?.user?.roles?.filter((r) => r.nama === 'ketua_rw').map((r) => r.rwId) ?? []

  const availableRoles: RoleName[] = isAdmin
    ? ['ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']
    : ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong']

  // RW options scoped to caller
  const scopedRwList = isAdmin ? rwList : rwList.filter((rw) => myRwIds.includes(rw.id))

  // RT options filtered by selected RW
  const filteredRtList = form.rwId ? rtList.filter((rt) => rt.rwId === form.rwId) : []

  const isRtRole = RT_ROLES.includes(form.roleName as RoleName)
  const isRwRole = form.roleName === 'ketua_rw'

  // Whether warga search is unlocked
  const canSearchWarga = isRwRole ? !!form.rwId : (isRtRole ? !!form.rtId : false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [rolesRes, rtRes, rwRes] = await Promise.all([
      fetch('/api/pengurus'),
      fetch('/api/admin/rt'),
      fetch('/api/admin/rw'),
    ])
    const [rolesJson, rtJson, rwJson] = await Promise.all([rolesRes.json(), rtRes.json(), rwRes.json()])
    if (rolesJson.success) setRoles(rolesJson.data)
    if (rtJson.success) setRtList(rtJson.data)
    if (rwJson.success) setRwList(rwJson.data)
    setLoading(false)
  }, [])

  useEffect(() => { if (canAccess) fetchData() }, [canAccess, fetchData])

  // Reset downstream when role changes
  function handleRoleChange(v: RoleName) {
    setForm({ ...emptyForm(), roleName: v })
    setWargaSearch('')
    setWargaResults([])
  }

  // Reset RT + warga when RW changes
  function handleRwChange(rwId: string) {
    setForm((f) => ({ ...f, rwId, rtId: '', wargaId: '', wargaName: '' }))
    setWargaSearch('')
    setWargaResults([])
  }

  // Reset warga when RT changes
  function handleRtChange(rtId: string) {
    setForm((f) => ({ ...f, rtId, wargaId: '', wargaName: '' }))
    setWargaSearch('')
    setWargaResults([])
  }

  async function searchWarga(q: string) {
    setWargaSearch(q)
    if (!canSearchWarga || q.length < 2) { setWargaResults([]); return }

    setSearchLoading(true)
    try {
      const params = new URLSearchParams({ search: q, limit: '10' })
      if (form.rtId) params.set('rt_id', form.rtId)
      else if (form.rwId) params.set('rw_id', form.rwId)

      const res = await fetch(`/api/warga?${params}`)
      const json = await res.json()
      if (json.success) {
        setWargaResults(
          (json.data.data ?? []).map((w: any) => ({
            wargaId: w.id,
            nama: w.nama,
            nomorRumah: w.nomorRumah,
          }))
        )
      }
    } finally {
      setSearchLoading(false)
    }
  }

  function selectWarga(w: WargaOption) {
    setForm((f) => ({ ...f, wargaId: w.wargaId, wargaName: w.nama }))
    setWargaSearch(w.nama)
    setWargaResults([])
  }

  async function handleAssign() {
    if (!form.wargaId || !form.roleName) { toast.error('Pilih warga dan jabatan'); return }
    if (isRtRole && !form.rtId) { toast.error('Pilih RT terlebih dahulu'); return }
    if (isRwRole && !form.rwId) { toast.error('Pilih RW terlebih dahulu'); return }

    setSubmitting(true)
    try {
      const res = await fetch('/api/pengurus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wargaId: form.wargaId,
          roleName: form.roleName,
          rtId: form.rtId || undefined,
          rwId: form.rwId || undefined,
        }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success('Pengurus berhasil diangkat')
        setOpen(false)
        setForm(emptyForm())
        fetchData()
      } else {
        toast.error(json.error)
      }
    } finally {
      setSubmitting(false)
    }
  }

  function openDialog() {
    setForm(emptyForm())
    setWargaSearch('')
    setWargaResults([])
    setOpen(true)
  }

  async function handleRevoke(roleId: string) {
    if (!confirm('Cabut jabatan ini?')) return
    const res = await fetch(`/api/pengurus/${roleId}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) { toast.success('Jabatan dicabut'); fetchData() }
    else toast.error(json.error)
  }

  if (!canAccess) return <div className="text-center py-16 text-gray-400">Akses ditolak</div>

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Kelola Pengurus</h2>
          <p className="text-sm text-gray-500">{roles.length} jabatan aktif</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700" onClick={openDialog}>
          <Plus className="h-4 w-4 mr-2" />Angkat Pengurus
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : roles.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <UserCog className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada pengurus</p>
        </div>
      ) : (
        <div className="space-y-3">
          {roles.map((r) => (
            <Card key={r.id} className="border-0 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-gray-900">{r.user?.nama ?? '—'}</p>
                      <Badge className={`${ROLE_BADGE[r.nama] ?? 'bg-gray-100 text-gray-600'} text-xs`}>
                        {formatRoleName(r.nama)}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {r.user?.email}
                      {r.rtId && ` · RT ${rtList.find((t) => t.id === r.rtId)?.nomorRt ?? ''}`}
                      {r.rwId && ` · RW ${rwList.find((w) => w.id === r.rwId)?.nomorRw ?? ''}`}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleRevoke(r.id)}>
                    <Trash2 className="h-4 w-4 text-red-400" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(emptyForm()) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Angkat Pengurus</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">

            {/* Step 1: Jabatan */}
            <div className="space-y-1">
              <Label>1. Pilih Jabatan</Label>
              <Select value={form.roleName} onValueChange={(v) => handleRoleChange(v as RoleName)}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih jabatan">
                    {form.roleName ? formatRoleName(form.roleName as RoleName) : ''}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {availableRoles.map((r) => (
                    <SelectItem key={r} value={r}>{formatRoleName(r)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Step 2: RW (always required once role is chosen) */}
            {form.roleName && (
              <div className="space-y-1">
                <Label>2. Pilih RW</Label>
                <Select value={form.rwId} onValueChange={handleRwChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih RW">
                      {(() => {
                        const rw = scopedRwList.find((r) => r.id === form.rwId)
                        return rw ? `RW ${rw.nomorRw} — ${rw.nama}` : ''
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {scopedRwList.map((rw) => (
                      <SelectItem key={rw.id} value={rw.id}>RW {rw.nomorRw} — {rw.nama}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Step 3: RT (only for RT-level roles) */}
            {isRtRole && form.rwId && (
              <div className="space-y-1">
                <Label>3. Pilih RT</Label>
                {filteredRtList.length === 0 ? (
                  <p className="text-xs text-gray-400 py-2">Tidak ada RT di RW ini</p>
                ) : (
                  <Select value={form.rtId} onValueChange={handleRtChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih RT">
                        {(() => {
                          const rt = filteredRtList.find((r) => r.id === form.rtId)
                          return rt ? `RT ${rt.nomorRt} — ${rt.nama}` : ''
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {filteredRtList.map((rt) => (
                        <SelectItem key={rt.id} value={rt.id}>RT {rt.nomorRt} — {rt.nama}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Step final: Cari Warga (unlocked after RT/RW selected) */}
            {canSearchWarga && (
              <div className="space-y-1">
                <Label>{isRtRole ? '4.' : '3.'} Cari Warga</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    className="pl-9"
                    placeholder="Ketik nama warga..."
                    value={wargaSearch}
                    onChange={(e) => searchWarga(e.target.value)}
                  />
                </div>
                {searchLoading && <p className="text-xs text-gray-400">Mencari...</p>}
                {!searchLoading && wargaSearch.length >= 2 && wargaResults.length === 0 && (
                  <p className="text-xs text-gray-400">Tidak ada warga ditemukan</p>
                )}
                {wargaResults.length > 0 && (
                  <div className="border rounded-lg overflow-hidden mt-1 max-h-48 overflow-y-auto">
                    {wargaResults.map((w) => (
                      <button
                        key={w.wargaId}
                        type="button"
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-b last:border-0 ${form.wargaId === w.wargaId ? 'bg-green-50 text-green-700 font-medium' : ''}`}
                        onClick={() => selectWarga(w)}
                      >
                        {w.nama}
                        <span className="text-gray-400 ml-2 font-normal">No. {w.nomorRumah}</span>
                      </button>
                    ))}
                  </div>
                )}
                {form.wargaId && (
                  <p className="text-xs text-green-600">✓ Dipilih: {form.wargaName}</p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                className="bg-green-600 hover:bg-green-700"
                onClick={handleAssign}
                disabled={submitting || !form.wargaId || !form.roleName}
              >
                {submitting ? 'Menyimpan...' : 'Angkat'}
              </Button>
              <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
