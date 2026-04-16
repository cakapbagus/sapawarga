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
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Link from 'next/link'

const schema = z.object({
  judul: z.string().min(5, 'Judul minimal 5 karakter').max(200),
  isi: z.string().min(10, 'Isi minimal 10 karakter'),
  kategori: z.enum(['penting', 'umum', 'event']),
  target: z.enum(['rt', 'rw']),
})

export default function BuatPengumumanPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const rwId = session?.user?.roles?.find((r) => r.rwId)?.rwId

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { kategori: 'umum', target: 'rt' },
  })

  async function onSubmit(data: z.infer<typeof schema>) {
    if (!rwId) { toast.error('RW tidak ditemukan'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/pengumuman', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          rwId,
          rtId: data.target === 'rt' ? rtId : undefined,
        }),
      })
      const json = await res.json()
      if (json.success) { toast.success('Pengumuman berhasil dibuat'); router.push('/pengumuman') }
      else toast.error(json.error)
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/pengumuman"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h2 className="text-xl font-semibold">Buat Pengumuman</h2>
      </div>
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label>Judul</Label>
              <Input placeholder="Judul pengumuman" {...register('judul')} />
              {errors.judul && <p className="text-xs text-red-500">{errors.judul.message}</p>}
            </div>
            <div className="space-y-1">
              <Label>Isi Pengumuman</Label>
              <Textarea placeholder="Isi pengumuman secara lengkap..." rows={6} {...register('isi')} />
              {errors.isi && <p className="text-xs text-red-500">{errors.isi.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Kategori</Label>
                <Select defaultValue="umum" onValueChange={(v) => setValue('kategori', v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="penting">Penting</SelectItem>
                    <SelectItem value="umum">Umum</SelectItem>
                    <SelectItem value="event">Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Target Penerima</Label>
                <Select defaultValue="rt" onValueChange={(v) => setValue('target', v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rt">RT Saya</SelectItem>
                    <SelectItem value="rw">Seluruh RW</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={loading}>
                {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Menerbitkan...</> : 'Terbitkan'}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/pengumuman">Batal</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
