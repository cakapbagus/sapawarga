'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { StatsCard } from '@/components/dashboard/stats-card'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import {
  Users,
  Wallet,
  FileText,
  MessageSquare,
  UserPlus,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react'

interface DashboardStats {
  totalWargaAktif: number
  iuranBulanIni: { sudahBayar: number; belumBayar: number; total: number; persentase: number }
  saldoKasRt: number
  suratPending: number
  forumOpen: number
  wargaBaruBulanIni: number
  templateInactiveAlert: number
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount)
}

const BULAN = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export default function DashboardPage() {
  const { data: session } = useSession()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId

  useEffect(() => {
    if (!session) return
    const params = rtId ? `?rt_id=${rtId}` : ''
    fetch(`/api/dashboard/stats${params}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setStats(res.data)
      })
      .finally(() => setLoading(false))
  }, [session, rtId])

  const now = new Date()
  const bulanStr = BULAN[now.getMonth() + 1]
  const tahunStr = now.getFullYear()

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">
          Selamat datang, {session?.user?.name?.split(' ')[0]} 👋
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Ringkasan data RT/RW — {bulanStr} {tahunStr}
        </p>
      </div>

      {/* Stats Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardContent className="p-6">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total Warga Aktif"
              value={stats.totalWargaAktif}
              icon={Users}
              variant="default"
              description="Warga terdaftar aktif"
            />
            <StatsCard
              title="Saldo Kas RT"
              value={formatRupiah(stats.saldoKasRt)}
              icon={Wallet}
              variant="success"
              description={`Pemasukan ${bulanStr} ${tahunStr}`}
            />
            <StatsCard
              title="Surat Pending"
              value={stats.suratPending}
              icon={FileText}
              variant={stats.suratPending > 0 ? 'warning' : 'default'}
              description="Menunggu approval"
            />
            <StatsCard
              title="Forum Open"
              value={stats.forumOpen}
              icon={MessageSquare}
              variant={stats.forumOpen > 5 ? 'danger' : 'default'}
              description="Thread aktif / in progress"
            />
            <StatsCard
              title="Warga Baru"
              value={stats.wargaBaruBulanIni}
              icon={UserPlus}
              variant="success"
              description={`Registrasi ${bulanStr} ${tahunStr}`}
            />
            {stats.templateInactiveAlert > 0 && (
              <StatsCard
                title="Template Tidak Aktif"
                value={stats.templateInactiveAlert}
                icon={AlertCircle}
                variant="warning"
                description="Warga low-tech > 3 bln tidak bayar"
              />
            )}
          </div>

          {/* Iuran Progress Card */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold">
                  Iuran Bulanan — {bulanStr} {tahunStr}
                </CardTitle>
                <Badge
                  variant={stats.iuranBulanIni.persentase >= 80 ? 'default' : 'secondary'}
                  className={stats.iuranBulanIni.persentase >= 80 ? 'bg-green-100 text-green-700 hover:bg-green-100' : ''}
                >
                  {stats.iuranBulanIni.persentase}% lunas
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={stats.iuranBulanIni.persentase} className="h-3" />
              <div className="flex gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span className="text-gray-600">Sudah bayar:</span>
                  <span className="font-semibold text-green-600">{stats.iuranBulanIni.sudahBayar}</span>
                </div>
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-red-400" />
                  <span className="text-gray-600">Belum bayar:</span>
                  <span className="font-semibold text-red-500">{stats.iuranBulanIni.belumBayar}</span>
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-400" />
                  <span className="text-gray-600">Total tercatat:</span>
                  <span className="font-semibold">{stats.iuranBulanIni.total}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-6 text-center text-gray-500">
            Gagal memuat data dashboard
          </CardContent>
        </Card>
      )}
    </div>
  )
}
