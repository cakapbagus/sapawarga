'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, MessageSquare, Clock, AlertTriangle } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

interface Thread {
  id: string
  judul: string
  kategori: string
  urgency: string
  status: string
  isLocked: boolean
  createdAt: string
  user?: { nama: string }
}

const KATEGORI_LABELS: Record<string, string> = {
  laporan_masalah: 'Laporan Masalah',
  saran: 'Saran',
  krisis: 'Krisis/Darurat',
}
const URGENCY_STYLES: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600',
  medium: 'bg-yellow-100 text-yellow-700',
  high: 'bg-red-100 text-red-600',
}
const STATUS_STYLES: Record<string, string> = {
  open: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  closed: 'bg-gray-100 text-gray-500',
  resolved: 'bg-green-100 text-green-700',
}
const STATUS_LABELS: Record<string, string> = {
  open: 'Open', in_progress: 'In Progress', closed: 'Closed', resolved: 'Resolved',
}

export default function ForumPage() {
  const { data: session } = useSession()
  const [threads, setThreads] = useState<Thread[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('all')
  const [kategori, setKategori] = useState('all')

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      ...(rtId && { rt_id: rtId }),
      ...(status !== 'all' && { status }),
      ...(kategori !== 'all' && { kategori }),
    })
    const res = await fetch(`/api/forum/threads?${params}`)
    const json = await res.json()
    if (json.success) setThreads(json.data.data)
    setLoading(false)
  }, [rtId, status, kategori])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Forum Aspirasi</h2>
          <p className="text-sm text-gray-500">{threads.length} thread</p>
        </div>
        <Button className="bg-green-600 hover:bg-green-700" asChild>
          <Link href="/forum/baru"><Plus className="h-4 w-4 mr-2" />Buat Thread</Link>
        </Button>
      </div>

      <div className="flex gap-3">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={kategori} onValueChange={setKategori}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Kategori" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Kategori</SelectItem>
            {Object.entries(KATEGORI_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : threads.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <MessageSquare className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada thread forum</p>
        </div>
      ) : (
        <div className="space-y-3">
          {threads.map((t) => (
            <Link key={t.id} href={`/forum/${t.id}`}>
              <Card className="border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {t.urgency === 'high' && <AlertTriangle className="h-4 w-4 text-red-500 flex-shrink-0" />}
                        <h3 className="font-medium text-gray-900 truncate">{t.judul}</h3>
                        {t.isLocked && <span className="text-xs text-gray-400">🔒</span>}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{t.user?.nama ?? 'Anonim'}</span>
                        <span>·</span>
                        <Clock className="h-3 w-3" />
                        <span>{new Date(t.createdAt).toLocaleDateString('id-ID', { dateStyle: 'short' })}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge className={`${STATUS_STYLES[t.status]} hover:${STATUS_STYLES[t.status]} text-xs`}>
                        {STATUS_LABELS[t.status]}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {KATEGORI_LABELS[t.kategori] ?? t.kategori}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
