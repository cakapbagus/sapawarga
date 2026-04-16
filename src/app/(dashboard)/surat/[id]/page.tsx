'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ArrowLeft, CheckCircle2, XCircle, Download, Clock } from 'lucide-react'
import { toast } from 'sonner'

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft', submitted: 'Diajukan', review: 'Ditinjau',
  approved: 'Disetujui', rejected: 'Ditolak', ready_print: 'Siap Cetak',
}
const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  submitted: 'bg-blue-100 text-blue-700',
  review: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-600',
  ready_print: 'bg-emerald-100 text-emerald-700',
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex py-2.5 border-b last:border-b-0">
      <span className="w-44 text-sm text-gray-500 flex-shrink-0">{label}</span>
      <span className="text-sm font-medium text-gray-900">{value ?? '—'}</span>
    </div>
  )
}

export default function SuratDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session } = useSession()
  const [surat, setSurat] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [rejAlasan, setRejAlasan] = useState('')
  const [acting, setActing] = useState(false)

  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  useEffect(() => {
    fetch(`/api/surat/${id}`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setSurat(res.data) })
      .catch(() => toast.error('Gagal memuat data'))
      .finally(() => setLoading(false))
  }, [id])

  async function handleApprove() {
    setActing(true)
    const res = await fetch(`/api/surat/${id}/approve`, { method: 'PATCH' })
    const json = await res.json()
    if (json.success) {
      toast.success(`Surat disetujui. Nomor: ${json.data.nomorSurat}`)
      setSurat(json.data)
    } else toast.error(json.error)
    setActing(false)
  }

  async function handleReject() {
    if (!rejAlasan.trim()) { toast.error('Alasan penolakan wajib diisi'); return }
    setActing(true)
    const res = await fetch(`/api/surat/${id}/reject`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alasan: rejAlasan }),
    })
    const json = await res.json()
    if (json.success) { toast.success('Surat ditolak'); setSurat(json.data) }
    else toast.error(json.error)
    setActing(false)
  }

  if (loading) return <div className="max-w-2xl mx-auto"><Skeleton className="h-64 w-full" /></div>
  if (!surat) return <div className="text-center py-16 text-gray-400">Surat tidak ditemukan</div>

  const canAct = isPengurus && (surat.status === 'submitted' || surat.status === 'review')

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/surat"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h2 className="text-xl font-semibold">Detail Surat</h2>
            {surat.nomorSurat && <p className="text-sm font-mono text-gray-500">{surat.nomorSurat}</p>}
          </div>
        </div>
        <Badge className={`${STATUS_STYLES[surat.status]} hover:${STATUS_STYLES[surat.status]}`}>
          {STATUS_LABELS[surat.status]}
        </Badge>
      </div>

      <Card className="border-0 shadow-sm">
        <CardContent className="pt-4">
          <InfoRow label="Pemohon" value={surat.warga?.nama} />
          <InfoRow label="No. Rumah" value={surat.warga?.nomorRumah} />
          <InfoRow label="Jenis Surat" value={surat.tipe?.replace(/_/g, ' ')} />
          <InfoRow label="Tanggal Pengajuan" value={new Date(surat.tanggalPengajuan).toLocaleDateString('id-ID', { dateStyle: 'long' })} />

          {surat.domisiliTujuan && <InfoRow label="Tujuan Domisili" value={surat.domisiliTujuan} />}
          {surat.domisiliDurasi && <InfoRow label="Durasi Berlaku" value={surat.domisiliDurasi} />}
          {surat.pengantarDari && <InfoRow label="Ditujukan ke" value={surat.pengantarDari} />}
          {surat.pengantarKeperluan && <InfoRow label="Keperluan" value={surat.pengantarKeperluan} />}
          {surat.usahaJenis && <InfoRow label="Jenis Usaha" value={surat.usahaJenis} />}
          {surat.usahaLokasi && <InfoRow label="Lokasi Usaha" value={surat.usahaLokasi} />}
          {surat.tidakMampuTujuan && <InfoRow label="Tujuan" value={surat.tidakMampuTujuan} />}
          {surat.alasanReject && <InfoRow label="Alasan Penolakan" value={<span className="text-red-600">{surat.alasanReject}</span>} />}
        </CardContent>
      </Card>

      {/* Riwayat Status */}
      {surat.suratHistory?.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-600 flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Riwayat Status
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {surat.suratHistory.map((h: any) => (
                <div key={h.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{STATUS_LABELS[h.newStatus] ?? h.newStatus}</p>
                    {h.keterangan && <p className="text-xs text-gray-500">{h.keterangan}</p>}
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(h.changedAt).toLocaleDateString('id-ID', { dateStyle: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Aksi Pengurus */}
      {canAct && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-600">Tindakan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              className="w-full bg-green-600 hover:bg-green-700"
              onClick={handleApprove}
              disabled={acting}
            >
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Setujui Surat
            </Button>
            <div className="space-y-2">
              <Label>Alasan Penolakan</Label>
              <Input
                placeholder="Isi alasan jika ingin menolak..."
                value={rejAlasan}
                onChange={(e) => setRejAlasan(e.target.value)}
              />
              <Button
                variant="outline"
                className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                onClick={handleReject}
                disabled={acting}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Tolak Surat
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Download PDF */}
      {surat.status === 'approved' && (
        <Button className="w-full" variant="outline" asChild>
          <a href={`/api/surat/${id}/download-pdf`} target="_blank">
            <Download className="h-4 w-4 mr-2" />
            Download PDF
          </a>
        </Button>
      )}
    </div>
  )
}
