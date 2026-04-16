'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'

const domisiliSchema = z.object({
  tipe: z.literal('domisili'),
  domisiliTujuan: z.string().min(3, 'Tujuan wajib diisi'),
  domisiliDurasi: z.string().min(1, 'Durasi wajib diisi'),
})
const pengantarSchema = z.object({
  tipe: z.literal('pengantar'),
  pengantarDari: z.string().min(3),
  pengantarKeperluan: z.string().min(5),
})
const usahaSchema = z.object({
  tipe: z.literal('keterangan_usaha'),
  usahaJenis: z.string().min(3),
  usahaLokasi: z.string().min(3),
  usahaDurasi: z.string().optional(),
})
const tidakMampuSchema = z.object({
  tipe: z.literal('keterangan_tidak_mampu'),
  tidakMampuTujuan: z.string().min(5),
})

const TIPE_LABELS: Record<string, string> = {
  domisili: 'Surat Domisili',
  pengantar: 'Surat Pengantar',
  keterangan_usaha: 'Keterangan Usaha',
  keterangan_tidak_mampu: 'Keterangan Tidak Mampu',
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function SuratForm({ tipe, schema, children }: { tipe: string; schema: any; children: React.ReactNode }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { tipe } })

  async function onSubmit(data: any) {
    setLoading(true)
    try {
      const res = await fetch('/api/surat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      })
      const json = await res.json()
      if (json.success) {
        toast.success('Surat berhasil diajukan')
        router.push(`/surat/${json.data.id}`)
      } else {
        toast.error(json.error)
      }
    } finally { setLoading(false) }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      {/* Inject children with form context using cloneElement or pass form as prop */}
      {typeof children === 'function' ? (children as any)(form) : null}
      <div className="flex gap-3 pt-2">
        <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={loading}>
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Mengajukan...</> : 'Ajukan Surat'}
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href="/surat">Batal</Link>
        </Button>
      </div>
    </form>
  )
}

export default function AjukanSuratPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('domisili')

  async function submit(data: any) {
    setLoading(true)
    try {
      const res = await fetch('/api/surat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      })
      const json = await res.json()
      if (json.success) {
        toast.success('Surat berhasil diajukan')
        router.push(`/surat/${json.data.id}`)
      } else {
        toast.error(json.error)
      }
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/surat"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h2 className="text-xl font-semibold">Ajukan Surat</h2>
          <p className="text-sm text-gray-500">Pilih jenis surat dan isi formulir</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-4 w-full text-xs">
          <TabsTrigger value="domisili">Domisili</TabsTrigger>
          <TabsTrigger value="pengantar">Pengantar</TabsTrigger>
          <TabsTrigger value="keterangan_usaha">Usaha</TabsTrigger>
          <TabsTrigger value="keterangan_tidak_mampu">Tidak Mampu</TabsTrigger>
        </TabsList>

        <TabsContent value="domisili">
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle className="text-base">Surat Keterangan Domisili</CardTitle></CardHeader>
            <CardContent>
              <FormDomisili onSubmit={submit} loading={loading} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pengantar">
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle className="text-base">Surat Pengantar</CardTitle></CardHeader>
            <CardContent>
              <FormPengantar onSubmit={submit} loading={loading} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="keterangan_usaha">
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle className="text-base">Surat Keterangan Usaha</CardTitle></CardHeader>
            <CardContent>
              <FormUsaha onSubmit={submit} loading={loading} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="keterangan_tidak_mampu">
          <Card className="border-0 shadow-sm">
            <CardHeader><CardTitle className="text-base">Surat Keterangan Tidak Mampu</CardTitle></CardHeader>
            <CardContent>
              <FormTidakMampu onSubmit={submit} loading={loading} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SubmitButtons({ loading }: { loading: boolean }) {
  return (
    <div className="flex gap-3 pt-2">
      <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={loading}>
        {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Mengajukan...</> : 'Ajukan Surat'}
      </Button>
      <Button type="button" variant="outline" asChild>
        <Link href="/surat">Batal</Link>
      </Button>
    </div>
  )
}

function FormDomisili({ onSubmit, loading }: { onSubmit: (d: any) => void; loading: boolean }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(domisiliSchema), defaultValues: { tipe: 'domisili' as const },
  })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register('tipe')} />
      <div className="space-y-1">
        <Label>Tujuan Pengajuan</Label>
        <Input placeholder="Mengurus KTP, BPJS, dll" {...register('domisiliTujuan')} />
        {errors.domisiliTujuan && <p className="text-xs text-red-500">{errors.domisiliTujuan.message}</p>}
      </div>
      <div className="space-y-1">
        <Label>Durasi Berlaku</Label>
        <Input placeholder="1 bulan, 3 bulan, dll" {...register('domisiliDurasi')} />
        {errors.domisiliDurasi && <p className="text-xs text-red-500">{errors.domisiliDurasi.message}</p>}
      </div>
      <SubmitButtons loading={loading} />
    </form>
  )
}

function FormPengantar({ onSubmit, loading }: { onSubmit: (d: any) => void; loading: boolean }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(pengantarSchema), defaultValues: { tipe: 'pengantar' as const },
  })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register('tipe')} />
      <div className="space-y-1">
        <Label>Ditujukan kepada</Label>
        <Input placeholder="Kantor Kelurahan, dll" {...register('pengantarDari')} />
        {errors.pengantarDari && <p className="text-xs text-red-500">{errors.pengantarDari.message}</p>}
      </div>
      <div className="space-y-1">
        <Label>Keperluan</Label>
        <Input placeholder="Mengurus administrasi, dll" {...register('pengantarKeperluan')} />
        {errors.pengantarKeperluan && <p className="text-xs text-red-500">{errors.pengantarKeperluan.message}</p>}
      </div>
      <SubmitButtons loading={loading} />
    </form>
  )
}

function FormUsaha({ onSubmit, loading }: { onSubmit: (d: any) => void; loading: boolean }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(usahaSchema), defaultValues: { tipe: 'keterangan_usaha' as const },
  })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register('tipe')} />
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Jenis Usaha</Label>
          <Input placeholder="Warung makan, bengkel, dll" {...register('usahaJenis')} />
          {errors.usahaJenis && <p className="text-xs text-red-500">{errors.usahaJenis.message}</p>}
        </div>
        <div className="space-y-1">
          <Label>Lokasi Usaha</Label>
          <Input placeholder="Jl. Contoh No. 5" {...register('usahaLokasi')} />
          {errors.usahaLokasi && <p className="text-xs text-red-500">{errors.usahaLokasi.message}</p>}
        </div>
      </div>
      <div className="space-y-1">
        <Label>Durasi Beroperasi (opsional)</Label>
        <Input placeholder="Sejak 2020" {...register('usahaDurasi')} />
      </div>
      <SubmitButtons loading={loading} />
    </form>
  )
}

function FormTidakMampu({ onSubmit, loading }: { onSubmit: (d: any) => void; loading: boolean }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(tidakMampuSchema), defaultValues: { tipe: 'keterangan_tidak_mampu' as const },
  })
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <input type="hidden" {...register('tipe')} />
      <div className="space-y-1">
        <Label>Tujuan Pengajuan</Label>
        <Input placeholder="Keringanan biaya BPJS, beasiswa, dll" {...register('tidakMampuTujuan')} />
        {errors.tidakMampuTujuan && <p className="text-xs text-red-500">{errors.tidakMampuTujuan.message}</p>}
      </div>
      <SubmitButtons loading={loading} />
    </form>
  )
}
