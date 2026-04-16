'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Plus, Pencil, Trash2, Building2 } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const schema = z.object({
  nomorRw: z.string().min(1, 'Nomor RW wajib diisi'),
  nama: z.string().min(2, 'Nama wajib diisi'),
  kelurahan: z.string().min(2),
  kecamatan: z.string().min(2),
  kota: z.string().min(2),
})
type FormData = z.infer<typeof schema>

interface RwRow { id: string; nomorRw: string; nama: string; kelurahan: string; kecamatan: string; kota: string }

export default function AdminRwPage() {
  const { data: session } = useSession()
  const [rows, setRows] = useState<RwRow[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<RwRow | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isAdmin = session?.user?.roles?.some((r) => r.nama === 'admin')

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const fetchData = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/rw')
    const json = await res.json()
    if (json.success) setRows(json.data)
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  function openCreate() {
    setEditing(null)
    reset({ nomorRw: '', nama: '', kelurahan: '', kecamatan: '', kota: '' })
    setOpen(true)
  }

  function openEdit(row: RwRow) {
    setEditing(row)
    setValue('nomorRw', row.nomorRw)
    setValue('nama', row.nama)
    setValue('kelurahan', row.kelurahan)
    setValue('kecamatan', row.kecamatan)
    setValue('kota', row.kota)
    setOpen(true)
  }

  async function onSubmit(data: FormData) {
    setSubmitting(true)
    try {
      const url = editing ? `/api/admin/rw/${editing.id}` : '/api/admin/rw'
      const method = editing ? 'PATCH' : 'POST'
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      const json = await res.json()
      if (json.success) {
        toast.success(editing ? 'RW diperbarui' : 'RW berhasil dibuat')
        setOpen(false)
        fetchData()
      } else toast.error(json.error)
    } finally { setSubmitting(false) }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus RW ini? Semua RT dan data di dalamnya akan ikut terhapus.')) return
    const res = await fetch(`/api/admin/rw/${id}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) { toast.success('RW dihapus'); fetchData() }
    else toast.error(json.error)
  }

  if (!isAdmin) return <div className="text-center py-16 text-gray-400">Akses ditolak</div>

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Kelola RW</h2>
          <p className="text-sm text-gray-500">{rows.length} RW terdaftar</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />Tambah RW
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : rows.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Building2 className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada RW</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <Card key={row.id} className="border-0 shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">RW {row.nomorRw} — {row.nama}</p>
                    <p className="text-sm text-gray-500">{row.kelurahan}, {row.kecamatan}, {row.kota}</p>
                  </div>
                  <div className="flex gap-2">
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
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit RW' : 'Tambah RW'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Nomor RW</Label>
                <Input placeholder="01" {...register('nomorRw')} />
                {errors.nomorRw && <p className="text-xs text-red-500">{errors.nomorRw.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Nama RW</Label>
                <Input placeholder="RW Melati" {...register('nama')} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Kelurahan</Label>
              <Input {...register('kelurahan')} />
            </div>
            <div className="space-y-1">
              <Label>Kecamatan</Label>
              <Input {...register('kecamatan')} />
            </div>
            <div className="space-y-1">
              <Label>Kota</Label>
              <Input {...register('kota')} />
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
