'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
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
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useDebounce } from '@/lib/utils/use-debounce'

interface RwOption { id: string; nomorRw: string; nama: string }
interface RtOption { id: string; nomorRt: string; nama: string; rwId: string }
interface DuplicateInfo {
  isDuplicate: boolean
  conflictingWarga?: { id: string; nama: string; nomorKk: string }
  message?: string
}

const schema = z.object({
  nik: z.string().length(16, 'NIK harus 16 digit').regex(/^\d+$/),
  nama: z.string().min(2, 'Nama minimal 2 karakter'),
  nomorKk: z.string().length(16, 'Nomor KK harus 16 digit').regex(/^\d+$/),
  alamat: z.string().min(5, 'Alamat minimal 5 karakter'),
  nomorRumah: z.string().min(1, 'Nomor rumah wajib diisi'),
  statusDomisili: z.enum(['tetap', 'kontrak']),
  noTelepon: z.string().optional(),
  jumlahAnggota: z.number().int().min(1),
})
type FormData = z.infer<typeof schema>

export default function TambahWargaPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [loading, setLoading] = useState(false)
  const [duplicate, setDuplicate] = useState<DuplicateInfo | null>(null)

  // RW/RT lists (only needed for admin and ketua_rw)
  const [rwList, setRwList] = useState<RwOption[]>([])
  const [rtList, setRtList] = useState<RtOption[]>([])
  const [selectedRwId, setSelectedRwId] = useState('')
  const [selectedRtId, setSelectedRtId] = useState('')
  const [statusDomisili, setStatusDomisili] = useState<'tetap' | 'kontrak'>('tetap')

  const isAdmin = session?.user?.roles?.some((r) => r.nama === 'admin')
  const isKetuaRw = session?.user?.roles?.some((r) => r.nama === 'ketua_rw')
  const needsRtPicker = isAdmin || isKetuaRw

  // For pengurus RT — rtId is fixed from session
  const sessionRtId = session?.user?.roles?.find((r) => r.rtId)?.rtId ?? ''

  // The effective rtId to use
  const rtId = needsRtPicker ? selectedRtId : sessionRtId

  const filteredRtList = selectedRwId ? rtList.filter((rt) => rt.rwId === selectedRwId) : []

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { statusDomisili: 'tetap', jumlahAnggota: 1 },
  })

  const nomorRumah = watch('nomorRumah')
  const debouncedNomorRumah = useDebounce(nomorRumah, 600)

  // Fetch RW and RT for pickers
  useEffect(() => {
    if (!needsRtPicker) return
    Promise.all([fetch('/api/admin/rw'), fetch('/api/admin/rt')]).then(async ([rwRes, rtRes]) => {
      const [rwJson, rtJson] = await Promise.all([rwRes.json(), rtRes.json()])
      if (rwJson.success) {
        const list: RwOption[] = rwJson.data
        setRwList(list)
        // Scope ketua_rw to their own RW
        if (isKetuaRw && !isAdmin) {
          const myRwId = session?.user?.roles?.find((r) => r.nama === 'ketua_rw')?.rwId ?? ''
          setSelectedRwId(myRwId)
        }
      }
      if (rtJson.success) setRtList(rtJson.data)
    })
  }, [needsRtPicker, isAdmin, isKetuaRw, session])

  // Real-time duplicate check
  useEffect(() => {
    if (!rtId || !debouncedNomorRumah) { setDuplicate(null); return }
    fetch(`/api/warga/check-duplicate?rt_id=${rtId}&nomor_rumah=${encodeURIComponent(debouncedNomorRumah)}`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setDuplicate(res.data) })
  }, [rtId, debouncedNomorRumah])

  function handleRwChange(rwId: string) {
    setSelectedRwId(rwId)
    setSelectedRtId('')
    setDuplicate(null)
  }

  function handleRtChange(rtId: string) {
    setSelectedRtId(rtId)
    setDuplicate(null)
  }

  async function onSubmit(data: FormData) {
    if (!rtId) { toast.error('Pilih RT terlebih dahulu'); return }
    if (duplicate?.isDuplicate) { toast.error('Nomor rumah sudah terdaftar'); return }

    setLoading(true)
    try {
      const res = await fetch('/api/warga', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, rtId }),
      })
      const json = await res.json()
      if (json.success) {
        toast.success('Warga berhasil didaftarkan')
        router.push(`/warga/${json.data.id}`)
      } else {
        toast.error(json.error)
      }
    } finally {
      setLoading(false)
    }
  }

  const selectedRw = rwList.find((r) => r.id === selectedRwId)
  const selectedRt = rtList.find((r) => r.id === selectedRtId)

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/warga"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h2 className="text-xl font-semibold">Tambah Warga Baru</h2>
          <p className="text-sm text-gray-500">Daftarkan warga baru ke sistem</p>
        </div>
      </div>

      {duplicate?.isDuplicate && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{duplicate.message}</AlertDescription>
        </Alert>
      )}

      {/* RT/RW Picker — only for admin and ketua_rw */}
      {needsRtPicker && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Wilayah RT/RW</CardTitle>
            <CardDescription>Pilih lokasi RT tempat warga akan didaftarkan</CardDescription>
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
                    {(isAdmin ? rwList : rwList.filter((r) => r.id === (session?.user?.roles?.find((ro) => ro.nama === 'ketua_rw')?.rwId))).map((rw) => (
                      <SelectItem key={rw.id} value={rw.id}>RW {rw.nomorRw} — {rw.nama}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label>RT</Label>
                <Select
                  value={selectedRtId}
                  onValueChange={handleRtChange}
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
          <CardTitle className="text-base">Data Kepala Keluarga</CardTitle>
          <CardDescription>Isi data lengkap kepala keluarga</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>NIK (16 digit)</Label>
                <Input placeholder="3271XXXXXXXXXXXX" maxLength={16} {...register('nik')} />
                {errors.nik && <p className="text-xs text-red-500">{errors.nik.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Nomor KK (16 digit)</Label>
                <Input placeholder="3271XXXXXXXXXXXX" maxLength={16} {...register('nomorKk')} />
                {errors.nomorKk && <p className="text-xs text-red-500">{errors.nomorKk.message}</p>}
              </div>
            </div>

            <div className="space-y-1">
              <Label>Nama Lengkap</Label>
              <Input placeholder="Abdullah Al-Fatih" {...register('nama')} />
              {errors.nama && <p className="text-xs text-red-500">{errors.nama.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>Alamat</Label>
              <Input placeholder="Jl. Contoh No. 5 RT 01 RW 02" {...register('alamat')} />
              {errors.alamat && <p className="text-xs text-red-500">{errors.alamat.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>Nomor Rumah</Label>
              <Input
                placeholder="Contoh: 14 atau C3/D14"
                {...register('nomorRumah')}
                className={duplicate?.isDuplicate ? 'border-red-400 focus-visible:ring-red-400' : ''}
              />
              {errors.nomorRumah && <p className="text-xs text-red-500">{errors.nomorRumah.message}</p>}
              {!duplicate?.isDuplicate && duplicate !== null && (
                <p className="text-xs text-green-600">✓ Nomor rumah tersedia</p>
              )}
            </div>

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
                    <SelectValue>
                      {statusDomisili === 'tetap' ? 'Tetap' : 'Kontrak'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tetap">Tetap</SelectItem>
                    <SelectItem value="kontrak">Kontrak</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Jumlah Anggota Keluarga</Label>
                <Input type="number" min={1} {...register('jumlahAnggota', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="space-y-1">
              <Label>No. Telepon (opsional)</Label>
              <Input placeholder="08xxxxxxxxxx" type="tel" {...register('noTelepon')} />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="submit"
                className="bg-green-600 hover:bg-green-700"
                disabled={loading || duplicate?.isDuplicate || (needsRtPicker && !selectedRtId)}
              >
                {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Menyimpan...</> : 'Simpan Warga'}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/warga">Batal</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
