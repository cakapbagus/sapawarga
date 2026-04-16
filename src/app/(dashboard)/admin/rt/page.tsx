'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Plus, Pencil, Trash2, Home } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const schema = z.object({
  nomorRt: z.string().min(1, 'Nomor RT wajib diisi'),
  nama: z.string().min(2, 'Nama wajib diisi'),
  rwId: z.string().uuid('Pilih RW'),
})
type FormData = z.infer<typeof schema>

interface RwOption { id: string; nomorRw: string; nama: string }
interface RtRow { id: string; nomorRt: string; nama: string; rwId: string; rw?: { nomorRw: string; nama: string } }

export default function AdminRtPage() {
  const { data: session } = useSession()
  const [rows, setRows] = useState<RtRow[]>([])
  const [rwList, setRwList] = useState<RwOption[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<RtRow | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [selectedRwId, setSelectedRwId] = useState('')

  const isAdmin = session?.user?.roles?.some((r) => r.nama === 'admin')
  const isKetuaRw = session?.user?.roles?.some((r) => r.nama === 'ketua_rw')
  const canAccess = isAdmin || isKetuaRw

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [rtRes, rwRes] = await Promise.all([
      fetch('/api/admin/rt'),
      fetch('/api/admin/rw'),
    ])
    const [rtJson, rwJson] = await Promise.all([rtRes.json(), rwRes.json()])
    if (rtJson.success) setRows(rtJson.data)
    if (rwJson.success) setRwList(rwJson.data)
    setLoading(false)
  }, [])

  useEffect(() => { if (canAccess) fetchData() }, [canAccess, fetchData])

  // Default rwId for ketua_rw (only their RW)
  const defaultRwId = isKetuaRw && !isAdmin
    ? session?.user?.roles?.find((r) => r.nama === 'ketua_rw')?.rwId ?? ''
    : ''

  function openCreate() {
    setEditing(null)
    setSelectedRwId(defaultRwId)
    reset({ nomorRt: '', nama: '', rwId: defaultRwId })
    setOpen(true)
  }

  function openEdit(row: RtRow) {
    setEditing(row)
    setSelectedRwId(row.rwId)
    setValue('nomorRt', row.nomorRt)
    setValue('nama', row.nama)
    setValue('rwId', row.rwId)
    setOpen(true)
  }

  async function onSubmit(data: FormData) {
    setSubmitting(true)
    try {
      const url = editing ? `/api/admin/rt/${editing.id}` : '/api/admin/rt'
      const method = editing ? 'PATCH' : 'POST'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      const json = await res.json()
      if (json.success) { toast.success(editing ? 'RT diperbarui' : 'RT berhasil dibuat'); setOpen(false); fetchData() }
      else toast.error(json.error)
    } finally { setSubmitting(false) }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus RT ini?')) return
    const res = await fetch(`/api/admin/rt/${id}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) { toast.success('RT dihapus'); fetchData() }
    else toast.error(json.error)
  }

  if (!canAccess) return <div className="text-center py-16 text-gray-400">Akses ditolak</div>

  // Group by RW
  const grouped = rows.reduce<Record<string, RtRow[]>>((acc, row) => {
    const key = row.rwId
    if (!acc[key]) acc[key] = []
    acc[key].push(row)
    return acc
  }, {})

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Kelola RT</h2>
          <p className="text-sm text-gray-500">{rows.length} RT terdaftar</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />Tambah RT
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Home className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada RT</p>
        </div>
      ) : (
        Object.entries(grouped).map(([rwId, rts]) => {
          const rwInfo = rts[0]?.rw
          return (
            <div key={rwId}>
              <h3 className="text-sm font-semibold text-gray-500 mb-2">
                RW {rwInfo?.nomorRw} — {rwInfo?.nama}
              </h3>
              <div className="space-y-2">
                {rts.map((row) => (
                  <Card key={row.id} className="border-0 shadow-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-900">RT {row.nomorRt} — {row.nama}</p>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(row)}>
                            <Pencil className="h-4 w-4 text-gray-500" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(row.id)}>
                            <Trash2 className="h-4 w-4 text-red-400" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )
        })
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit RT' : 'Tambah RT'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            {isAdmin && (
              <div className="space-y-1">
                <Label>RW</Label>
                <Select
                  value={selectedRwId}
                  onValueChange={(v) => { setSelectedRwId(v); setValue('rwId', v) }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih RW">
                      {(() => {
                        const rw = rwList.find((r) => r.id === selectedRwId)
                        return rw ? `RW ${rw.nomorRw} — ${rw.nama}` : ''
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {rwList.map((rw) => (
                      <SelectItem key={rw.id} value={rw.id}>RW {rw.nomorRw} — {rw.nama}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.rwId && <p className="text-xs text-red-500">{errors.rwId.message}</p>}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Nomor RT</Label>
                <Input placeholder="01" {...register('nomorRt')} />
                {errors.nomorRt && <p className="text-xs text-red-500">{errors.nomorRt.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Nama RT</Label>
                <Input placeholder="RT Mawar" {...register('nama')} />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Simpan'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
