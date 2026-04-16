'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Plus, Vote } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

interface PollRow {
  id: string
  pertanyaan: string
  tipe: string
  startAt: string
  endAt: string
  isDeleted: boolean
  pengurus?: { nama: string }
}

export default function PollingPage() {
  const { data: session } = useSession()
  const [polls, setPolls] = useState<PollRow[]>([])
  const [loading, setLoading] = useState(true)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ ...(rtId && { rt_id: rtId }) })
    const res = await fetch(`/api/poll?${params}`)
    const json = await res.json()
    if (json.success) setPolls(json.data)
    setLoading(false)
  }, [rtId])

  useEffect(() => { fetchData() }, [fetchData])

  function getPollStatus(poll: PollRow) {
    const now = new Date()
    if (now < new Date(poll.startAt)) return { label: 'Belum Mulai', style: 'bg-gray-100 text-gray-600' }
    if (now > new Date(poll.endAt)) return { label: 'Selesai', style: 'bg-green-100 text-green-700' }
    return { label: 'Berlangsung', style: 'bg-blue-100 text-blue-700' }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Polling</h2>
          <p className="text-sm text-gray-500">{polls.length} polling</p>
        </div>
        {isPengurus && (
          <Button className="bg-green-600 hover:bg-green-700" asChild>
            <Link href="/polling/baru"><Plus className="h-4 w-4 mr-2" />Buat Polling</Link>
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
      ) : polls.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Vote className="h-12 w-12 mx-auto mb-3 text-gray-200" />
          <p>Belum ada polling</p>
        </div>
      ) : (
        <div className="space-y-3">
          {polls.map((p) => {
            const s = getPollStatus(p)
            return (
              <Link key={p.id} href={`/polling/${p.id}`}>
                <Card className="border-0 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-gray-900 truncate">{p.pertanyaan}</h3>
                        <p className="text-xs text-gray-500 mt-1">
                          Oleh {p.pengurus?.nama} · {p.tipe === 'single_choice' ? 'Pilihan tunggal' : 'Pilihan ganda'}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(p.startAt).toLocaleDateString('id-ID')} — {new Date(p.endAt).toLocaleDateString('id-ID')}
                        </p>
                      </div>
                      <Badge className={`${s.style} flex-shrink-0`}>{s.label}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
