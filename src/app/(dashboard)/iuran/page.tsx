'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { DataTable } from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, FileBarChart2, RefreshCw, CheckCircle2, Clock } from 'lucide-react'
import { toast } from 'sonner'

interface IuranRow {
  id: string
  wargaNama?: string
  wargaNomorRumah?: string
  isManualEntry: boolean
  bulan: number
  tahun: number
  nominal: string
  tipe: string
  status: 'pending' | 'sudah_bayar'
  kategori?: string
  tanggalBayar?: string
  warga?: { nama: string; nomorRumah: string }
}

const BULAN = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function formatRupiah(v: string | number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(v))
}

export default function IuranPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<IuranRow[]>([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState('all')
  const [tipe, setTipe] = useState('all')

  const now = new Date()
  const [bulan, setBulan] = useState(String(now.getMonth() + 1))
  const [tahun, setTahun] = useState(String(now.getFullYear()))

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      ...(rtId && { rt_id: rtId }),
      ...(bulan && { bulan }),
      ...(tahun && { tahun }),
      ...(status !== 'all' && { status }),
      ...(tipe !== 'all' && { tipe }),
      limit: '100',
    })
    const res = await fetch(`/api/iuran?${params}`)
    const json = await res.json()
    if (json.success) setData(json.data.data)
    setLoading(false)
  }, [rtId, bulan, tahun, status, tipe])

  useEffect(() => { fetchData() }, [fetchData])

  async function markPaid(id: string) {
    const res = await fetch(`/api/iuran/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'sudah_bayar', tanggalBayar: new Date().toISOString() }),
    })
    const json = await res.json()
    if (json.success) { toast.success('Status diperbarui'); fetchData() }
    else toast.error(json.error)
  }

  const totalSudahBayar = data.filter((d) => d.status === 'sudah_bayar').reduce((s, d) => s + Number(d.nominal), 0)
  const totalBelumBayar = data.filter((d) => d.status === 'pending').reduce((s, d) => s + Number(d.nominal), 0)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Iuran & Keuangan</h2>
          <p className="text-sm text-gray-500">
            Sudah bayar: <span className="text-green-600 font-medium">{formatRupiah(totalSudahBayar)}</span>
            {' · '}
            Pending: <span className="text-red-500 font-medium">{formatRupiah(totalBelumBayar)}</span>
          </p>
        </div>
        {isPengurus && (
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href="/iuran/laporan"><FileBarChart2 className="h-4 w-4 mr-2" />Laporan</Link>
            </Button>
            <Button className="bg-green-600 hover:bg-green-700" asChild>
              <Link href="/iuran/catat"><Plus className="h-4 w-4 mr-2" />Catat Iuran</Link>
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <Select value={bulan} onValueChange={setBulan}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BULAN.slice(1).map((b, i) => (
              <SelectItem key={i + 1} value={String(i + 1)}>{b}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tahun} onValueChange={setTahun}>
          <SelectTrigger className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[2024, 2025, 2026, 2027].map((y) => (
              <SelectItem key={y} value={String(y)}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            <SelectItem value="sudah_bayar">Sudah Bayar</SelectItem>
            <SelectItem value="pending">Belum Bayar</SelectItem>
          </SelectContent>
        </Select>
        <Select value={tipe} onValueChange={setTipe}>
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Tipe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tipe</SelectItem>
            <SelectItem value="bulanan">Bulanan</SelectItem>
            <SelectItem value="insidental">Insidental</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={fetchData}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <DataTable
        loading={loading}
        data={data}
        emptyText="Tidak ada data iuran"
        columns={[
          {
            key: 'warga',
            header: 'Warga / Rumah',
            cell: (row) => (
              <div>
                <p className="font-medium text-gray-900">
                  {row.warga?.nama ?? row.wargaNama ?? '—'}
                  {row.isManualEntry && (
                    <Badge variant="outline" className="ml-2 text-xs">Manual</Badge>
                  )}
                </p>
                <p className="text-xs text-gray-500">
                  No. Rumah: {row.warga?.nomorRumah ?? row.wargaNomorRumah ?? '—'}
                </p>
              </div>
            ),
          },
          {
            key: 'bulan',
            header: 'Periode',
            cell: (row) => <span className="text-sm">{BULAN[row.bulan]} {row.tahun}</span>,
          },
          {
            key: 'nominal',
            header: 'Nominal',
            cell: (row) => <span className="font-mono text-sm">{formatRupiah(row.nominal)}</span>,
          },
          {
            key: 'tipe',
            header: 'Tipe',
            cell: (row) => (
              <Badge variant="outline" className="capitalize text-xs">
                {row.tipe === 'bulanan' ? 'Bulanan' : 'Insidental'}
              </Badge>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <Badge className={row.status === 'sudah_bayar' ? 'bg-green-100 text-green-700 hover:bg-green-100' : 'bg-red-50 text-red-600 hover:bg-red-50'}>
                {row.status === 'sudah_bayar' ? 'Lunas' : 'Belum Bayar'}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: '',
            className: 'w-24',
            cell: (row) =>
              isPengurus && row.status === 'pending' ? (
                <Button variant="ghost" size="sm" onClick={() => markPaid(row.id)} className="text-green-600 hover:text-green-700">
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  Lunas
                </Button>
              ) : null,
          },
        ]}
      />
    </div>
  )
}
