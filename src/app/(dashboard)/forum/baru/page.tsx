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
  deskripsi: z.string().min(10, 'Deskripsi minimal 10 karakter'),
  kategori: z.enum(['laporan_masalah', 'saran', 'krisis']),
  urgency: z.enum(['low', 'medium', 'high']).default('low'),
})

export default function ForumBaruPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { urgency: 'low', kategori: 'laporan_masalah' },
  })

  async function onSubmit(data: z.infer<typeof schema>) {
    if (!rtId) { toast.error('RT tidak ditemukan'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/forum/threads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, rtId }),
      })
      const json = await res.json()
      if (json.success) { toast.success('Thread berhasil dibuat'); router.push(`/forum/${json.data.id}`) }
      else toast.error(json.error)
    } finally { setLoading(false) }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/forum"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <h2 className="text-xl font-semibold">Buat Thread Baru</h2>
      </div>
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label>Judul</Label>
              <Input placeholder="Ringkasan masalah/saran Anda" {...register('judul')} />
              {errors.judul && <p className="text-xs text-red-500">{errors.judul.message}</p>}
            </div>
            <div className="space-y-1">
              <Label>Deskripsi</Label>
              <Textarea placeholder="Jelaskan secara detail..." rows={5} {...register('deskripsi')} />
              {errors.deskripsi && <p className="text-xs text-red-500">{errors.deskripsi.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Kategori</Label>
                <Select defaultValue="laporan_masalah" onValueChange={(v) => setValue('kategori', v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="laporan_masalah">Laporan Masalah</SelectItem>
                    <SelectItem value="saran">Saran</SelectItem>
                    <SelectItem value="krisis">Krisis/Darurat</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Urgensi</Label>
                <Select defaultValue="low" onValueChange={(v) => setValue('urgency', v as any)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Rendah</SelectItem>
                    <SelectItem value="medium">Sedang</SelectItem>
                    <SelectItem value="high">Tinggi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="bg-green-600 hover:bg-green-700" disabled={loading}>
                {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Memposting...</> : 'Buat Thread'}
              </Button>
              <Button type="button" variant="outline" asChild>
                <Link href="/forum">Batal</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
