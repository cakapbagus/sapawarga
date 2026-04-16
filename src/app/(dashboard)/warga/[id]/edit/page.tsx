'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { Skeleton } from '@/components/ui/skeleton'

interface RwOption { id: string; nomorRw: string; nama: string }
interface RtOption { id: string; nomorRt: string; nama: string; rwId: string }

const schema = z.object({
  nama: z.string().min(2),
  alamat: z.string().min(5),
  noTelepon: z.string().optional(),
  nomorRumah: z.string().min(1),
  statusDomisili: z.enum(['tetap', 'kontrak']).optional(),
  statusAktif: z.enum(['aktif', 'non-aktif']).optional(),
  jumlahAnggota: z.number().int().min(1).optional(),
})
type FormData = z.infer<typeof schema>

const DOMISILI_LABEL: Record<string, string> = { tetap: 'Tetap', kontrak: 'Kontrak' }
const STATUS_LABEL: Record<string, string> = { aktif: 'Aktif', 'non-aktif': 'Non-Aktif' }

export default function EditWargaPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)

  const [rwList, setRwList] = useState<RwOption[]>([])
  const [rtList, setRtList] = useState<RtOption[]>([])
  const [selectedRwId, setSelectedRwId] = useState('')
  const [selectedRtId, setSelectedRtId] = useState('')
  const [statusDomisili, setStatusDomisili] = useState<'tetap' | 'kontrak'>('tetap')
  const [statusAktif, setStatusAktif] = useState<'aktif' | 'non-aktif'>('aktif')

  const isAdmin = session?.user?.roles?.some((r) => r.nama === 'admin')
  const isKetuaRw = session?.user?.roles?.some((r) => r.nama === 'ketua_rw')
  const canChangeRt = isAdmin || isKetuaRw
  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  const filteredRtList = selectedRwId ? rtList.filter((rt) => rt.rwId === selectedRwId) : []
  const selectedRw = rwList.find((r) => r.id === selectedRwId)
  const selectedRt = rtList.find((r) => r.id === selectedRtId)

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  // Load RT/RW lists for pickers
  useEffect(() => {
    if (!canChangeRt) return
    Promise.all([fetch('/api/admin/rw'), fetch('/api/admin/rt')]).then(async ([rwRes, rtRes]) => {
      const [rwJson, rtJson] = await Promise.all([rwRes.json(), rtRes.json()])
      if (rwJson.success) setRwList(rwJson.data)
      if (rtJson.success) setRtList(rtJson.data)
    })
  }, [canChangeRt])

  // Load warga data
  useEffect(() => {
    fetch(`/api/warga/${id}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          const w = res.data
          const dom = w.statusDomisili as 'tetap' | 'kontrak'
          const akt = w.statusAktif as 'aktif' | 'non-aktif'
          setStatusDomisili(dom)
          setStatusAktif(akt)
          setSelectedRwId(w.rwId ?? '')
          setSelectedRtId(w.rtId ?? '')
          reset({
            nama: w.nama,
            alamat: w.alamat,
            noTelepon: w.noTelepon ?? '',
            nomorRumah: w.nomorRumah,
            statusDomisili: dom,
            statusAktif: akt,
            jumlahAnggota: w.jumlahAnggota,
          })
        }
      })
      .finally(() => setFetching(false))
  }, [id, reset])

  function handleRwChange(rwId: string) {
    setSelectedRwId(rwId)
    setSelectedRtId('')
  }

  async function onSubmit(data: FormData) {
    setLoading(true)
    try {
      const res = await fetch(`/api/warga/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          ...(canChangeRt && selectedRtId ? { rtId: selectedRtId } : {}),
        }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success('Data warga diperbarui')
        router.push(`/warga/${id}`)
      } else {
        toast.error(json.error)
      }
    } finally {
      setLoading(false)
    }
  }

  if (fetching) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/warga"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h2 className="text-xl font-semibold">Edit Data Warga</h2>
      </div>

      {/* RT/RW Picker — admin dan ketua_rw bisa pindahkan warga ke RT lain */}
      {canChangeRt && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Wilayah RT/RW</CardTitle>
            <CardDescription>Pindahkan warga ke RT lain jika diperlukan</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>RW</Label>
                <Select
                  value={selectedRwId}
                  onValueChange={handleRwChange}
                  disabled={isKetuaRw && !isAdmin}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih RW">
                      {selectedRw ? `RW ${selectedRw.nomorRw} — ${selectedRw.nama}` : ''}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(isAdmin
                      ? rwList
                      : rwList.filter((r) => r.id === session?.user?.roles?.find((ro) => ro.nama === 'ketua_rw')?.rwId)
                    ).map((rw) => (
                      <SelectItem key={rw.id} value={rw.id}>RW {rw.nomorRw} — {rw.nama}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label>RT</Label>
                <Select
                  value={selectedRtId}
                  onValueChange={setSelectedRtId}
                  disabled={!selectedRwId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={selectedRwId ? 'Pilih RT' : 'Pilih RW dulu'}>
                      {selectedRt ? `RT ${selectedRt.nomorRt} — ${selectedRt.nama}` : ''}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {filteredRtList.map((rt) => (
                      <SelectItem key={rt.id} value={rt.id}>RT {rt.nomorRt} — {rt.nama}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Data Warga</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label>Nama Lengkap</Label>
              <Input {...register('nama')} />
              {errors.nama && <p className="text-xs text-red-500">{errors.nama.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>Alamat</Label>
              <Input {...register('alamat')} />
              {errors.alamat && <p className="text-xs text-red-500">{errors.alamat.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>Nomor Rumah</Label>
              <Input placeholder="Contoh: 14 atau C3/D14" {...register('nomorRumah')} />
              {errors.nomorRumah && <p className="text-xs text-red-500">{errors.nomorRumah.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>No. Telepon</Label>
              <Input type="tel" {...register('noTelepon')} />
            </div>

            {isPengurus && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Status Domisili</Label>
                  <Select
                    value={statusDomisili}
                    onValueChange={(v) => {
                      const val = v as 'tetap' | 'kontrak'
                      setStatusDomisili(val)
                      setValue('statusDomisili', val)
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue>{DOMISILI_LABEL[statusDomisili]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tetap">Tetap</SelectItem>
                      <SelectItem value="kontrak">Kontrak</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Status Aktif</Label>
                  <Select
                    value={statusAktif}
                    onValueChange={(v) => {
                      const val = v as 'aktif' | 'non-aktif'
                      setStatusAktif(val)
                      setValue('statusAktif', val)
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue>{STATUS_LABEL[statusAktif]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="aktif">Aktif</SelectItem>
                      <SelectItem value="non-aktif">Non-Aktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                className="bg-green-600 hover:bg-green-700"
                disabled={loading || (canChangeRt && !selectedRtId)}
              >
                {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Menyimpan...</> : 'Simpan Perubahan'}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href={`/warga/${id}`}>Batal</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
