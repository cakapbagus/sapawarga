'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { DataTable } from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Eye, RefreshCw } from 'lucide-react'

interface SuratRow {
  id: string
  tipe: string
  status: string
  nomorSurat?: string
  tanggalPengajuan: string
  warga?: { nama: string; nomorRumah: string }
}

const TIPE_LABELS: Record<string, string> = {
  domisili: 'Surat Domisili',
  pengantar: 'Surat Pengantar',
  keterangan_usaha: 'Ket. Usaha',
  keterangan_tidak_mampu: 'Ket. Tidak Mampu',
}

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  submitted: 'bg-blue-100 text-blue-700',
  review: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-600',
  ready_print: 'bg-emerald-100 text-emerald-700',
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Diajukan',
  review: 'Ditinjau',
  approved: 'Disetujui',
  rejected: 'Ditolak',
  ready_print: 'Siap Cetak',
}

export default function SuratPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<SuratRow[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('all')
  const [tipe, setTipe] = useState('all')

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      ...(rtId && { rt_id: rtId }),
      ...(status !== 'all' && { status }),
      ...(tipe !== 'all' && { tipe }),
      limit: '50',
    })
    const res = await fetch(`/api/surat?${params}`)
    const json = await res.json()
    if (json.success) setData(json.data.data)
    setLoading(false)
  }, [rtId, status, tipe])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Surat Menyurat</h2>
          <p className="text-sm text-gray-500">{data.length} surat</p>
        </div>
        <div className="flex gap-2">
          <Button className="bg-green-600 hover:bg-green-700" asChild>
            <Link href="/surat/ajukan"><Plus className="h-4 w-4 mr-2" />Ajukan Surat</Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tipe} onValueChange={setTipe}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Tipe Surat" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tipe</SelectItem>
            {Object.entries(TIPE_LABELS).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={fetchData}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <DataTable
        loading={loading}
        data={data}
        emptyText="Tidak ada surat"
        columns={[
          {
            key: 'tipe',
            header: 'Jenis Surat',
            cell: (row) => (
              <div>
                <p className="font-medium text-sm text-gray-900">{TIPE_LABELS[row.tipe] ?? row.tipe}</p>
                {row.nomorSurat && <p className="text-xs text-gray-500 font-mono">{row.nomorSurat}</p>}
              </div>
            ),
          },
          ...(isPengurus ? [{
            key: 'warga',
            header: 'Pemohon',
            cell: (row: SuratRow) => (
              <span className="text-sm">{row.warga?.nama ?? '—'}</span>
            ),
          }] : []),
          {
            key: 'tanggal',
            header: 'Tanggal Pengajuan',
            cell: (row) => (
              <span className="text-sm">
                {new Date(row.tanggalPengajuan).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <Badge className={`${STATUS_STYLES[row.status] ?? 'bg-gray-100'} hover:${STATUS_STYLES[row.status]}`}>
                {STATUS_LABELS[row.status] ?? row.status}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: '',
            className: 'w-16',
            cell: (row) => (
              <Button variant="ghost" size="icon" asChild>
                <Link href={`/surat/${row.id}`}><Eye className="h-4 w-4" /></Link>
              </Button>
            ),
          },
        ]}
      />
    </div>
  )
}
