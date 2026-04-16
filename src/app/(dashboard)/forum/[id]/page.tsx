'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, Lock, Send } from 'lucide-react'
import { toast } from 'sonner'

const STATUS_LABELS: Record<string, string> = {
  open: 'Open', in_progress: 'In Progress', closed: 'Closed', resolved: 'Resolved',
}
const STATUS_STYLES: Record<string, string> = {
  open: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-yellow-100 text-yellow-700',
  closed: 'bg-gray-100 text-gray-500',
  resolved: 'bg-green-100 text-green-700',
}

export default function ForumDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session } = useSession()
  const [thread, setThread] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [comment, setComment] = useState('')
  const [posting, setPosting] = useState(false)

  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  async function fetchThread() {
    const res = await fetch(`/api/forum/threads/${id}`)
    const json = await res.json()
    if (json.success) setThread(json.data)
    setLoading(false)
  }

  useEffect(() => { fetchThread() }, [id])

  async function submitComment() {
    if (!comment.trim()) return
    setPosting(true)
    const res = await fetch(`/api/forum/threads/${id}/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isi: comment }),
    })
    const json = await res.json()
    if (json.success) { setComment(''); fetchThread() }
    else toast.error(json.error)
    setPosting(false)
  }

  async function updateStatus(status: string) {
    const res = await fetch(`/api/forum/threads/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const json = await res.json()
    if (json.success) { toast.success('Status diperbarui'); fetchThread() }
    else toast.error(json.error)
  }

  async function lockThread() {
    const res = await fetch(`/api/forum/threads/${id}/lock`, { method: 'PATCH' })
    const json = await res.json()
    if (json.success) { toast.success('Thread dikunci'); fetchThread() }
    else toast.error(json.error)
  }

  if (loading) return <div className="max-w-2xl mx-auto"><Skeleton className="h-64 w-full" /></div>
  if (!thread) return <div className="text-center py-16 text-gray-400">Thread tidak ditemukan</div>

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/forum"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl font-semibold truncate">{thread.judul}</h2>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>{thread.user?.nama ?? 'Anonim'}</span>
            <span>·</span>
            <span>{new Date(thread.createdAt).toLocaleDateString('id-ID')}</span>
          </div>
        </div>
        <Badge className={`${STATUS_STYLES[thread.status]} flex-shrink-0`}>
          {STATUS_LABELS[thread.status]}
        </Badge>
      </div>

      {/* Thread body */}
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4">
          <p className="text-gray-700 whitespace-pre-wrap">{thread.deskripsi}</p>
        </CardContent>
      </Card>

      {/* Pengurus actions */}
      {isPengurus && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-600">Kelola Thread</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Select onValueChange={updateStatus} defaultValue={thread.status}>
              <SelectTrigger className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(STATUS_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!thread.isLocked && (
              <Button variant="outline" onClick={lockThread} className="text-red-600 hover:text-red-700">
                <Lock className="h-4 w-4 mr-2" />
                Kunci
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Comments */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-600">{thread.forumComments?.length ?? 0} Komentar</h3>
        {thread.forumComments?.map((c: any) => (
          <Card key={c.id} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-900">{c.user?.nama ?? 'Anonim'}</span>
                <span className="text-xs text-gray-400">{new Date(c.createdAt).toLocaleDateString('id-ID')}</span>
              </div>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{c.isi}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Reply */}
      {!thread.isLocked ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="pt-4">
            <Textarea
              placeholder="Tulis komentar..."
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="mb-3"
            />
            <Button onClick={submitComment} disabled={posting || !comment.trim()} className="bg-green-600 hover:bg-green-700">
              <Send className="h-4 w-4 mr-2" />
              Kirim Komentar
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="text-center py-4 text-sm text-gray-400">
          <Lock className="h-4 w-4 mx-auto mb-1" />
          Thread dikunci, tidak bisa komentar
        </div>
      )}
    </div>
  )
}
