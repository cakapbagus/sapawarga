'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowLeft, CheckCircle2, AlertCircle, Download } from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'

const BULAN_NAMES = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

function formatRupiah(v: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(v)
}

export default function LaporanIuranPage() {
  const { data: session } = useSession()
  const now = new Date()
  const [bulan, setBulan] = useState(String(now.getMonth() + 1))
  const [tahun, setTahun] = useState(String(now.getFullYear()))
  const [report, setReport] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId

  async function fetchReport() {
    if (!rtId) return
    setLoading(true)
    const res = await fetch(`/api/iuran/report?rt_id=${rtId}&bulan=${bulan}&tahun=${tahun}`)
    const json = await res.json()
    if (json.success) setReport(json.data)
    else toast.error('Gagal memuat laporan')
    setLoading(false)
  }

  useEffect(() => { fetchReport() }, [rtId, bulan, tahun])

  function exportExcel() {
    if (!report) return
    const rows = report.details.map((d: any) => ({
      Nama: d.warga?.nama ?? d.wargaNama ?? '—',
      'No. Rumah': d.warga?.nomorRumah ?? d.wargaNomorRumah ?? '—',
      Bulan: BULAN_NAMES[d.bulan],
      Tahun: d.tahun,
      Nominal: Number(d.nominal),
      Tipe: d.tipe,
      Status: d.status === 'sudah_bayar' ? 'Sudah Bayar' : 'Belum Bayar',
      'Manual Entry': d.isManualEntry ? 'Ya' : 'Tidak',
      Keterangan: d.keterangan ?? '',
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Laporan Iuran')
    XLSX.writeFile(wb, `laporan-iuran-${BULAN_NAMES[parseInt(bulan)]}-${tahun}.xlsx`)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/iuran"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h2 className="text-xl font-semibold">Laporan Keuangan</h2>
            <p className="text-sm text-gray-500">Iuran bulanan RT</p>
          </div>
        </div>
        <Button variant="outline" onClick={exportExcel} disabled={!report}>
          <Download className="h-4 w-4 mr-2" />
          Export Excel
        </Button>
      </div>

      {/* Period selector */}
      <div className="flex gap-3">
        <Select value={bulan} onValueChange={setBulan}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BULAN_NAMES.slice(1).map((b, i) => (
              <SelectItem key={i + 1} value={String(i + 1)}>{b}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tahun} onValueChange={setTahun}>
          <SelectTrigger className="w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[2024, 2025, 2026, 2027].map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : report ? (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
            <Card className="border-0 shadow-sm">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Total Pemasukan</p>
                <p className="text-lg font-bold text-green-600">{formatRupiah(report.summary.totalPemasukan)}</p>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Belum Lunas</p>
                <p className="text-lg font-bold text-red-500">{formatRupiah(report.summary.totalPending)}</p>
              </CardContent>
            </Card>
            <Card className="border-0 shadow-sm">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Persentase Lunas</p>
                <p className="text-lg font-bold text-blue-600">{report.summary.persentasePembayaran}%</p>
              </CardContent>
            </Card>
          </div>

          {/* Progress */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Progres Pembayaran</span>
                <span className="text-sm text-gray-500">
                  {report.summary.jumlahSudahBayar}/{report.summary.jumlahSudahBayar + report.summary.jumlahBelumBayar} warga
                </span>
              </div>
              <Progress value={report.summary.persentasePembayaran} className="h-3" />
            </CardContent>
          </Card>

          {/* Detail list */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Detail Pembayaran</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {report.details.map((d: any) => (
                  <div key={d.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {d.warga?.nama ?? d.wargaNama ?? '—'}
                        {d.isManualEntry && <Badge variant="outline" className="ml-2 text-xs">Manual</Badge>}
                      </p>
                      <p className="text-xs text-gray-500">No. {d.warga?.nomorRumah ?? d.wargaNomorRumah} · {formatRupiah(Number(d.nominal))}</p>
                    </div>
                    <Badge className={d.status === 'sudah_bayar' ? 'bg-green-100 text-green-700 hover:bg-green-100' : 'bg-red-50 text-red-600'}>
                      {d.status === 'sudah_bayar' ? <CheckCircle2 className="h-3 w-3 mr-1" /> : <AlertCircle className="h-3 w-3 mr-1" />}
                      {d.status === 'sudah_bayar' ? 'Lunas' : 'Belum'}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
