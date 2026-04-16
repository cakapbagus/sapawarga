'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Vote, Trash2, Lock, BarChart2 } from 'lucide-react'
import { toast } from 'sonner'

interface PollData {
  id: string
  pertanyaan: string
  tipe: string
  opsi: string[]
  startAt: string
  endAt: string
  isPrivateResult: boolean
  isDeleted: boolean
  pengurus?: { nama: string }
}

interface Results {
  poll: PollData
  totalVoters: number
  results: Record<string, number>
  isEnded: boolean
}

function getPollStatus(poll: PollData) {
  const now = new Date()
  if (now < new Date(poll.startAt)) return { label: 'Belum Mulai', style: 'bg-gray-100 text-gray-600', active: false }
  if (now > new Date(poll.endAt)) return { label: 'Selesai', style: 'bg-green-100 text-green-700', active: false }
  return { label: 'Berlangsung', style: 'bg-blue-100 text-blue-700', active: true }
}

export default function PollDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session } = useSession()
  const router = useRouter()

  const [poll, setPoll] = useState<PollData | null>(null)
  const [results, setResults] = useState<Results | null>(null)
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [hasVoted, setHasVoted] = useState(false)
  const [showResults, setShowResults] = useState(false)

  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  async function fetchPoll() {
    const res = await fetch(`/api/poll/${id}`)
    const json = await res.json()
    // /api/poll/[id] doesn't exist separately, results endpoint returns poll data
    // Use results endpoint to get full data
  }

  async function fetchResults() {
    const res = await fetch(`/api/poll/${id}/results`)
    const json = await res.json()
    if (json.success) {
      setResults(json.data)
      setPoll(json.data.poll)
    }
  }

  async function fetchAll() {
    setLoading(true)
    // Try to get results (will fail if private + not ended + not pengurus)
    const res = await fetch(`/api/poll/${id}/results`)
    const json = await res.json()
    if (json.success) {
      setResults(json.data)
      setPoll(json.data.poll)
      setShowResults(true)
    } else {
      // Private result locked — just fetch poll from list endpoint indirectly
      // or show voting form without results
      setShowResults(false)
    }

    // Check vote status separately via the poll list (use the same GET)
    const listRes = await fetch(`/api/poll?limit=1000`)
    const listJson = await listRes.json()
    if (listJson.success) {
      const found = listJson.data.find((p: PollData) => p.id === id)
      if (found && !poll) setPoll(found)
    }

    setLoading(false)
  }

  useEffect(() => { fetchAll() }, [id])

  function toggleOption(opt: string) {
    if (poll?.tipe === 'single_choice') {
      setSelected([opt])
    } else {
      setSelected((prev) =>
        prev.includes(opt) ? prev.filter((o) => o !== opt) : [...prev, opt]
      )
    }
  }

  async function submitVote() {
    if (selected.length === 0) { toast.error('Pilih jawaban terlebih dahulu'); return }
    setSubmitting(true)
    const res = await fetch(`/api/poll/${id}/vote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jawaban: selected }),
    })
    const json = await res.json()
    if (json.success) {
      toast.success('Vote berhasil dicatat')
      setHasVoted(true)
      fetchAll()
    } else {
      toast.error(json.error)
      if (json.error?.includes('sudah')) setHasVoted(true)
    }
    setSubmitting(false)
  }

  async function handleDelete() {
    if (!confirm('Hapus polling ini?')) return
    const res = await fetch(`/api/poll/${id}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) { toast.success(json.data.message); router.push('/polling') }
    else toast.error(json.error)
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (!poll) {
    return <div className="text-center py-16 text-gray-400">Poll tidak ditemukan</div>
  }

  const status = getPollStatus(poll)
  const canVote = status.active && !hasVoted
  const totalVotes = results?.totalVoters ?? 0

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/polling"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-semibold">{poll.pertanyaan}</h2>
          <p className="text-sm text-gray-500">
            Oleh {poll.pengurus?.nama} · {poll.tipe === 'single_choice' ? 'Pilihan tunggal' : 'Pilihan ganda'}
          </p>
        </div>
        <Badge className={`${status.style} flex-shrink-0`}>{status.label}</Badge>
      </div>

      {/* Date range */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4 text-sm text-gray-500">
          <div className="flex justify-between">
            <span>Mulai: {new Date(poll.startAt).toLocaleString('id-ID')}</span>
            <span>Selesai: {new Date(poll.endAt).toLocaleString('id-ID')}</span>
          </div>
        </CardContent>
      </Card>

      {/* Voting form */}
      {canVote && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Vote className="h-4 w-4 text-green-600" />
              Pilih Jawaban Anda
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {poll.opsi.map((opt) => {
              const isSelected = selected.includes(opt)
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleOption(opt)}
                  className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-colors text-sm ${
                    isSelected
                      ? 'border-green-500 bg-green-50 text-green-700'
                      : 'border-gray-200 hover:border-gray-300 text-gray-700'
                  }`}
                >
                  {opt}
                </button>
              )
            })}
            <Button
              className="w-full mt-3 bg-green-600 hover:bg-green-700"
              disabled={submitting || selected.length === 0}
              onClick={submitVote}
            >
              {submitting ? 'Mengirim...' : 'Kirim Vote'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Already voted notice */}
      {hasVoted && !showResults && (
        <Card className="border-0 shadow-sm bg-green-50">
          <CardContent className="p-4 text-sm text-green-700 text-center">
            Vote Anda sudah tercatat. Hasil akan ditampilkan setelah polling berakhir.
          </CardContent>
        </Card>
      )}

      {/* Locked notice if not started */}
      {!status.active && new Date() < new Date(poll.startAt) && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 text-center text-sm text-gray-500">
            <Lock className="h-5 w-5 mx-auto mb-2 text-gray-300" />
            Voting belum dibuka
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {showResults && results && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-blue-600" />
              Hasil Polling · {totalVotes} suara
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {poll.opsi.map((opt) => {
              const count = results.results[opt] ?? 0
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0
              return (
                <div key={opt} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-700">{opt}</span>
                    <span className="text-gray-500 font-medium">{count} ({pct}%)</span>
                  </div>
                  <Progress value={pct} className="h-2" />
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Pengurus actions */}
      {isPengurus && (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600" onClick={handleDelete}>
            <Trash2 className="h-4 w-4 mr-2" />
            Hapus Polling
          </Button>
        </div>
      )}
    </div>
  )
}
