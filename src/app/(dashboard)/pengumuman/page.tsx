'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, Pin, Megaphone } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'

interface PengumumanRow {
  id: string
  judul: string
  isi: string
  kategori: string
  target: string
  isPinned: boolean
  publishedAt: string
  pengurus?: { nama: string }
}

const KATEGORI_STYLES: Record<string, string> = {
  penting: 'bg-red-100 text-red-700',
  umum: 'bg-blue-100 text-blue-700',
  event: 'bg-purple-100 text-purple-700',
}

export default function PengumumanPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<PengumumanRow[]>([])
  const [loading, setLoading] = useState(true)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const rwId = session?.user?.roles?.find((r) => r.rwId)?.rwId
  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      ...(rtId && { rt_id: rtId }),
      ...(rwId && { rw_id: rwId }),
      limit: '50',
    })
    const res = await fetch(`/api/pengumuman?${params}`)
    const json = await res.json()
    if (json.success) setData(json.data.data)
    setLoading(false)
  }, [rtId, rwId])

  useEffect(() => { fetchData() }, [fetchData])

  async function handlePin(id: string) {
    const res = await fetch(`/api/pengumuman/${id}/pin`, { method: 'PATCH' })
    const json = await res.json()
    if (json.success) { toast.success('Status pin diperbarui'); fetchData() }
    else toast.error(json.error)
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus pengumuman ini?')) return
    const res = await fetch(`/api/pengumuman/${id}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) { toast.success('Pengumuman dihapus'); fetchData() }
    else toast.error(json.error)
  }

  const pinned = data.filter((d) => d.isPinned)
  const rest = data.filter((d) => !d.isPinned)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Pengumuman</h2>
          <p className="text-sm text-gray-500">{data.length} pengumuman</p>
        </div>
        {isPengurus && (
          <Button className="bg-green-600 hover:bg-green-700" asChild>
            <Link href="/pengumuman/baru"><Plus className="h-4 w-4 mr-2" />Buat Pengumuman</Link>
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : data.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Megaphone className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada pengumuman</p>
        </div>
      ) : (
        <div className="space-y-3">
          {[...pinned, ...rest].map((p) => (
            <Card key={p.id} className={`border-0 shadow-sm ${p.isPinned ? 'border-l-4 border-l-green-400' : ''}`}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {p.isPinned && <Pin className="h-3 w-3 text-green-500 flex-shrink-0" />}
                      <h3 className="font-semibold text-gray-900">{p.judul}</h3>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2" dangerouslySetInnerHTML={{ __html: p.isi }} />
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                      <span>{p.pengurus?.nama}</span>
                      <span>·</span>
                      <span>{new Date(p.publishedAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <Badge className={`${KATEGORI_STYLES[p.kategori]} hover:${KATEGORI_STYLES[p.kategori]} text-xs capitalize`}>
                      {p.kategori}
                    </Badge>
                    {isPengurus && (
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => handlePin(p.id)}>
                          {p.isPinned ? 'Unpin' : 'Pin'}
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 text-xs text-red-500 hover:text-red-600" onClick={() => handleDelete(p.id)}>
                          Hapus
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
