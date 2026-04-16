'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ArrowLeft, Loader2, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'

const schema = z.object({
  pertanyaan: z.string().min(5, 'Pertanyaan minimal 5 karakter').max(500),
  tipe: z.enum(['single_choice', 'multiple_choice']),
  opsi: z.array(z.string().min(1, 'Opsi tidak boleh kosong')).min(2, 'Minimal 2 opsi').max(5, 'Maksimal 5 opsi'),
  startAt: z.string().min(1, 'Waktu mulai diperlukan'),
  endAt: z.string().min(1, 'Waktu selesai diperlukan'),
  isPrivateResult: z.boolean().default(false),
})

export default function BuatPollingPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [opsi, setOpsi] = useState(['', ''])
  const [isPrivate, setIsPrivate] = useState(false)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { tipe: 'single_choice', opsi: ['', ''], isPrivateResult: false },
  })

  function addOpsi() {
    if (opsi.length >= 5) return
    const next = [...opsi, '']
    setOpsi(next)
    setValue('opsi', next)
  }

  function removeOpsi(idx: number) {
    if (opsi.length <= 2) return
    const next = opsi.filter((_, i) => i !== idx)
    setOpsi(next)
    setValue('opsi', next)
  }

  function updateOpsi(idx: number, val: string) {
    const next = opsi.map((o, i) => (i === idx ? val : o))
    setOpsi(next)
    setValue('opsi', next)
  }

  async function onSubmit(data: z.infer<typeof schema>) {
    if (!rtId) { toast.error('RT tidak ditemukan'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/poll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, rtId }),
      })
      const json = await res.json()
      if (json.success) { toast.success('Polling berhasil dibuat'); router.push('/polling') }
      else toast.error(json.error)
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/polling"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h2 className="text-xl font-semibold">Buat Polling</h2>
      </div>

      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label>Pertanyaan</Label>
              <Input placeholder="Tulis pertanyaan polling..." {...register('pertanyaan')} />
              {errors.pertanyaan && <p className="text-xs text-red-500">{errors.pertanyaan.message}</p>}
            </div>

            <div className="space-y-1">
              <Label>Tipe Pilihan</Label>
              <Select defaultValue="single_choice" onValueChange={(v) => setValue('tipe', v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="single_choice">Pilihan Tunggal</SelectItem>
                  <SelectItem value="multiple_choice">Pilihan Ganda</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Pilihan Jawaban ({opsi.length}/5)</Label>
              {opsi.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    placeholder={`Opsi ${i + 1}`}
                    value={o}
                    onChange={(e) => updateOpsi(i, e.target.value)}
                  />
                  {opsi.length > 2 && (
                    <Button type="button" variant="ghost" size="icon" onClick={() => removeOpsi(i)}>
                      <Trash2 className="h-4 w-4 text-red-400" />
                    </Button>
                  )}
                </div>
              ))}
              {errors.opsi && <p className="text-xs text-red-500">{(errors.opsi as any)?.message ?? 'Periksa opsi Anda'}</p>}
              {opsi.length < 5 && (
                <Button type="button" variant="outline" size="sm" onClick={addOpsi} className="w-full">
                  <Plus className="h-4 w-4 mr-2" />Tambah Opsi
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Mulai</Label>
                <Input type="datetime-local" {...register('startAt')} />
                {errors.startAt && <p className="text-xs text-red-500">{errors.startAt.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Selesai</Label>
                <Input type="datetime-local" {...register('endAt')} />
                {errors.endAt && <p className="text-xs text-red-500">{errors.endAt.message}</p>}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Sembunyikan Hasil</p>
                <p className="text-xs text-gray-500">Hasil hanya terlihat setelah voting berakhir</p>
              </div>
              <Switch
                checked={isPrivate}
                onCheckedChange={(v) => { setIsPrivate(v); setValue('isPrivateResult', v) }}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={loading}>
                {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Menerbitkan...</> : 'Buat Polling'}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/polling">Batal</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
