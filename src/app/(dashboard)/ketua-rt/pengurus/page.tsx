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
import { Plus, Trash2, Users, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { RoleName } from '@/lib/auth/types'
import { formatRoleName } from '@/lib/auth/helpers'

interface RoleRow {
  id: string
  nama: RoleName
  rtId: string | null
  user?: { id: string; nama: string; email: string }
}

const SUB_ROLES: RoleName[] = ['sekretaris_rt', 'bendahara_rt', 'ketua_lorong']

const ROLE_BADGE: Record<string, string> = {
  sekretaris_rt: 'bg-cyan-100 text-cyan-700',
  bendahara_rt: 'bg-green-100 text-green-700',
  ketua_lorong: 'bg-orange-100 text-orange-700',
}

export default function KetuaRtPengurusPage() {
  const { data: session } = useSession()
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [wargaSearch, setWargaSearch] = useState('')
  const [wargaResults, setWargaResults] = useState<{ wargaId: string; nama: string; nomorRumah: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ wargaId: '', roleName: '' as RoleName | '' })

  const myRtRole = session?.user?.roles?.find((r) => r.nama === 'ketua_rt')
  const rtId = myRtRole?.rtId
  const isKetuaRt = !!myRtRole

  const fetchData = useCallback(async () => {
    if (!rtId) return
    setLoading(true)
    const res = await fetch(`/api/pengurus?rt_id=${rtId}`)
    const json = await res.json()
    if (json.success) setRoles(json.data.filter((r: RoleRow) => SUB_ROLES.includes(r.nama)))
    setLoading(false)
  }, [rtId])

  useEffect(() => { if (isKetuaRt) fetchData() }, [isKetuaRt, fetchData])

  async function searchWarga(q: string) {
    if (q.length < 2) { setWargaResults([]); return }
    const res = await fetch(`/api/warga?search=${encodeURIComponent(q)}&rt_id=${rtId}&limit=10`)
    const json = await res.json()
    if (json.success) {
      setWargaResults(json.data.data.map((w: any) => ({
        wargaId: w.id, nama: w.nama, nomorRumah: w.nomorRumah,
      })))
    }
  }

  async function handleAssign() {
    if (!form.wargaId || !form.roleName || !rtId) { toast.error('Pilih warga dan jabatan'); return }
    setSubmitting(true)
    try {
      const res = await fetch('/api/pengurus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wargaId: form.wargaId, roleName: form.roleName, rtId }),
      })
      const json = await res.json()
      if (json.success) { toast.success('Pengurus berhasil diangkat'); setOpen(false); fetchData() }
      else toast.error(json.error)
    } finally { setSubmitting(false) }
  }

  async function handleRevoke(roleId: string) {
    if (!confirm('Cabut jabatan ini?')) return
    const res = await fetch(`/api/pengurus/${roleId}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) { toast.success('Jabatan dicabut'); fetchData() }
    else toast.error(json.error)
  }

  if (!isKetuaRt) return <div className="text-center py-16 text-gray-400">Hanya Ketua RT yang dapat mengakses halaman ini</div>

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Pengurus RT</h2>
          <p className="text-sm text-gray-500">Kelola Sekretaris, Bendahara, dan Ketua Lorong</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700" onClick={() => { setForm({ wargaId: '', roleName: '' }); setWargaSearch(''); setOpen(true) }}>
          <Plus className="h-4 w-4 mr-2" />Angkat Pengurus
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
      ) : roles.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Users className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada pengurus RT yang diangkat</p>
        </div>
      ) : (
        <div className="space-y-2">
          {roles.map((r) => (
            <Card key={r.id} className="border-0 shadow-sm">
              <CardContent className="p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gray-900 text-sm">{r.user?.nama ?? '—'}</p>
                    <Badge className={`${ROLE_BADGE[r.nama] ?? ''} text-xs`}>{formatRoleName(r.nama)}</Badge>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Angkat Pengurus RT</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Cari Warga RT Ini</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  className="pl-9"
                  placeholder="Ketik nama warga..."
                  value={wargaSearch}
                  onChange={(e) => { setWargaSearch(e.target.value); searchWarga(e.target.value) }}
                />
              </div>
              {wargaResults.length > 0 && (
                <div className="border rounded-lg overflow-hidden mt-1">
                  {wargaResults.map((w) => (
                    <button
                      key={w.wargaId}
                      type="button"
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-b last:border-0 ${form.wargaId === w.wargaId ? 'bg-green-50 text-green-700' : ''}`}
                      onClick={() => { setForm((f) => ({ ...f, wargaId: w.wargaId })); setWargaSearch(w.nama) }}
                    >
                      <span className="font-medium">{w.nama}</span>
                      <span className="text-gray-400 ml-2">No. {w.nomorRumah}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-1">
              <Label>Jabatan</Label>
              <Select onValueChange={(v) => setForm((f) => ({ ...f, roleName: v as RoleName }))}>
                <SelectTrigger><SelectValue placeholder="Pilih jabatan" /></SelectTrigger>
                <SelectContent>
                  {SUB_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{formatRoleName(r)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-3 pt-2">
              <Button className="bg-green-600 hover:bg-green-700" onClick={handleAssign} disabled={submitting}>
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
