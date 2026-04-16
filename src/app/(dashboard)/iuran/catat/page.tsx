'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'

const baseSchema = z.object({
  rtId: z.string().uuid(),
  bulan: z.number().int().min(1).max(12),
  tahun: z.number().int(),
  nominal: z.number().positive('Nominal harus lebih dari 0'),
  tipe: z.enum(['bulanan', 'insidental']),
  kategori: z.string().optional(),
  status: z.enum(['pending', 'sudah_bayar']).default('sudah_bayar'),
  keterangan: z.string().optional(),
})

const registeredSchema = baseSchema.extend({ wargaId: z.string().uuid() })
const manualSchema = baseSchema.extend({
  wargaNama: z.string().min(2, 'Nama wajib diisi'),
  wargaNomorRumah: z.string().min(1),
  wargaAlamat: z.string().optional(),
  statusDomisili: z.enum(['tetap', 'kontrak']).default('tetap'),
})

const BULAN_NAMES = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

interface WargaOption { id: string; nama: string; nomorRumah: string }
interface Template { id: string; nama: string; nomorRumah: string; alamat: string; statusDomisili: string }

export default function CatatIuranPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('terdaftar')
  const [wargaList, setWargaList] = useState<WargaOption[]>([])
  const [templates, setTemplates] = useState<Template[]>([])

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const now = new Date()

  // Registered form
  const regForm = useForm({ resolver: zodResolver(registeredSchema), defaultValues: {
    rtId: rtId ?? '', bulan: now.getMonth() + 1, tahun: now.getFullYear(), tipe: 'bulanan', status: 'sudah_bayar'
  }})

  // Manual form
  const manForm = useForm({ resolver: zodResolver(manualSchema), defaultValues: {
    rtId: rtId ?? '', bulan: now.getMonth() + 1, tahun: now.getFullYear(), tipe: 'bulanan', status: 'sudah_bayar', statusDomisili: 'tetap'
  }})

  useEffect(() => {
    if (!rtId) return
    fetch(`/api/warga?rt_id=${rtId}&status=aktif&limit=200`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setWargaList(res.data.data) })

    fetch(`/api/iuran/unregistered-templates?rt_id=${rtId}`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setTemplates(res.data) })
  }, [rtId])

  function fillFromTemplate(tId: string) {
    const t = templates.find((x) => x.id === tId)
    if (!t) return
    manForm.setValue('wargaNama', t.nama)
    manForm.setValue('wargaNomorRumah', t.nomorRumah)
    manForm.setValue('wargaAlamat', t.alamat)
    manForm.setValue('statusDomisili', t.statusDomisili as 'tetap' | 'kontrak')
  }

  async function submitRegistered(data: z.infer<typeof registeredSchema>) {
    setLoading(true)
    try {
      const res = await fetch('/api/iuran', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      })
      const json = await res.json()
      if (json.success) { toast.success('Iuran berhasil dicatat'); router.push('/iuran') }
      else toast.error(json.error)
    } finally { setLoading(false) }
  }

  async function submitManual(data: z.infer<typeof manualSchema>) {
    setLoading(true)
    try {
      const res = await fetch('/api/iuran', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      })
      const json = await res.json()
      if (json.success) { toast.success('Iuran berhasil dicatat (template tersimpan)'); router.push('/iuran') }
      else toast.error(json.error)
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/iuran"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h2 className="text-xl font-semibold">Catat Iuran</h2>
          <p className="text-sm text-gray-500">Catat pembayaran iuran warga</p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-2 w-full">
          <TabsTrigger value="terdaftar">Warga Terdaftar</TabsTrigger>
          <TabsTrigger value="manual">Warga Low-Tech / Manual</TabsTrigger>
        </TabsList>

        {/* Tab: Warga Terdaftar */}
        <TabsContent value="terdaftar">
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Catat Iuran Warga Terdaftar</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={regForm.handleSubmit(submitRegistered)} className="space-y-4">
                <div className="space-y-1">
                  <Label>Pilih Warga</Label>
                  <Select onValueChange={(v) => regForm.setValue('wargaId', v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih nama warga..." />
                    </SelectTrigger>
                    <SelectContent>
                      {wargaList.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.nama} — No. Rumah {w.nomorRumah}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {regForm.formState.errors.wargaId && (
                    <p className="text-xs text-red-500">Pilih warga terlebih dahulu</p>
                  )}
                </div>

                <CommonFields form={regForm} loading={loading} />
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab: Manual */}
        <TabsContent value="manual">
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Catat Iuran Manual (Low-Tech)</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={manForm.handleSubmit(submitManual)} className="space-y-4">
                {/* Template reuse */}
                {templates.length > 0 && (
                  <div className="space-y-1">
                    <Label>Pilih dari catatan bulan lalu (opsional)</Label>
                    <Select onValueChange={fillFromTemplate}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih warga dari catatan sebelumnya..." />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.nama} — No. Rumah {t.nomorRumah} ({t.statusDomisili})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-400">Data akan terisi otomatis</p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>Nama Warga</Label>
                    <Input placeholder="Pak Budi" {...manForm.register('wargaNama')} />
                    {manForm.formState.errors.wargaNama && (
                      <p className="text-xs text-red-500">{manForm.formState.errors.wargaNama.message}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label>Nomor Rumah</Label>
                    <Input placeholder="5" {...manForm.register('wargaNomorRumah')} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <Label>Alamat</Label>
                    <Input placeholder="Jl. Contoh No. 5" {...manForm.register('wargaAlamat')} />
                  </div>
                  <div className="space-y-1">
                    <Label>Status Domisili</Label>
                    <Select
                      defaultValue="tetap"
                      onValueChange={(v) => manForm.setValue('statusDomisili', v as any)}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tetap">Tetap</SelectItem>
                        <SelectItem value="kontrak">Kontrak</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <CommonFields form={manForm} loading={loading} />
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function CommonFields({ form, loading }: { form: any; loading: boolean }) {
  const now = new Date()
  const BULAN_NAMES = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Bulan</Label>
          <Select
            defaultValue={String(now.getMonth() + 1)}
            onValueChange={(v) => form.setValue('bulan', parseInt(v))}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {BULAN_NAMES.slice(1).map((b, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>{b}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Tahun</Label>
          <Select
            defaultValue={String(now.getFullYear())}
            onValueChange={(v) => form.setValue('tahun', parseInt(v))}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026, 2027].map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Nominal (Rp)</Label>
          <Input type="number" placeholder="50000" {...form.register('nominal', { valueAsNumber: true })} />
          {form.formState.errors.nominal && (
            <p className="text-xs text-red-500">{form.formState.errors.nominal.message}</p>
          )}
        </div>
        <div className="space-y-1">
          <Label>Tipe</Label>
          <Select defaultValue="bulanan" onValueChange={(v) => form.setValue('tipe', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="bulanan">Bulanan</SelectItem>
              <SelectItem value="insidental">Insidental</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label>Kategori (opsional)</Label>
          <Input placeholder="Iuran rutin, renovasi, dll" {...form.register('kategori')} />
        </div>
        <div className="space-y-1">
          <Label>Status Pembayaran</Label>
          <Select defaultValue="sudah_bayar" onValueChange={(v) => form.setValue('status', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="sudah_bayar">Sudah Bayar</SelectItem>
              <SelectItem value="pending">Belum Bayar</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <Label>Keterangan (opsional)</Label>
        <Input placeholder="Catatan tambahan..." {...form.register('keterangan')} />
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={loading}>
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Menyimpan...</> : 'Simpan Iuran'}
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href="/iuran">Batal</Link>
        </Button>
      </div>
    </>
  )
}
