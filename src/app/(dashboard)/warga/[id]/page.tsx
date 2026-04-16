'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { ArrowLeft, Pencil, Trash2, User, Home, FileText, Calendar, ShieldCheck, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'

interface WargaDetail {
  id: string
  nik: string
  nama: string
  nomorKk: string
  alamat: string
  nomorRumah: string
  blok?: string
  statusAktif: string
  statusDomisili: string
  noTelepon?: string
  foto?: string
  dokumenKtp?: string
  dokumenKk?: string
  kepalaKeluarga: boolean
  jumlahAnggota: number
  createdAt: string
  updatedAt: string
  rt?: { nama: string; rw?: { nama: string } }
  user?: { id: string; username: string; status: string; lastLogin?: string } | null
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start py-2.5 border-b last:border-b-0">
      <span className="w-44 flex-shrink-0 text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900">{value ?? '—'}</span>
    </div>
  )
}

export default function WargaDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: session } = useSession()
  const [warga, setWarga] = useState<WargaDetail | null>(null)
  const [loading, setLoading] = useState(true)

  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )
  const isAdmin = session?.user?.roles?.some((r) => r.nama === 'admin')

  async function handlePermanentDelete() {
    const res = await fetch(`/api/warga/${id}?permanent=true`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) {
      toast.success('Warga dihapus permanen dari sistem')
      router.push('/warga')
    } else {
      toast.error(json.error)
    }
  }

  useEffect(() => {
    fetch(`/api/warga/${id}`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setWarga(res.data) })
      .catch(() => toast.error('Gagal memuat data'))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!warga) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p>Warga tidak ditemukan</p>
        <Button asChild variant="outline" className="mt-4">
          <Link href="/warga">Kembali</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/warga"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h2 className="text-xl font-semibold">{warga.nama}</h2>
            <p className="text-sm text-gray-500">No. Rumah {warga.nomorRumah} — {warga.rt?.nama}</p>
          </div>
        </div>
        {isPengurus && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/warga/${id}/edit`}>
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </Link>
          </Button>
        )}
      </div>

      {/* Status badges */}
      <div className="flex gap-2">
        <Badge className={warga.statusAktif === 'aktif' ? 'bg-green-100 text-green-700 hover:bg-green-100' : 'bg-gray-100 text-gray-500'}>
          {warga.statusAktif === 'aktif' ? 'Aktif' : 'Non-Aktif'}
        </Badge>
        <Badge variant="outline">{warga.statusDomisili === 'tetap' ? 'Tetap' : 'Kontrak'}</Badge>
        {warga.kepalaKeluarga && <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Kepala Keluarga</Badge>}
      </div>

      {/* Main info */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-600 flex items-center gap-2">
            <User className="h-4 w-4" />
            Data Pribadi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <InfoRow label="NIK" value={<span className="font-mono">{warga.nik}</span>} />
          <InfoRow label="Nomor KK" value={<span className="font-mono">{warga.nomorKk}</span>} />
          <InfoRow label="Nama Lengkap" value={warga.nama} />
          <InfoRow label="No. Telepon" value={warga.noTelepon} />
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-600 flex items-center gap-2">
            <Home className="h-4 w-4" />
            Alamat
          </CardTitle>
        </CardHeader>
        <CardContent>
          <InfoRow label="Alamat" value={warga.alamat} />
          <InfoRow label="Nomor Rumah" value={warga.nomorRumah + (warga.blok ? ` Blok ${warga.blok}` : '')} />
          <InfoRow label="RT" value={warga.rt?.nama} />
          <InfoRow label="RW" value={warga.rt?.rw?.nama} />
          <InfoRow label="Status Domisili" value={warga.statusDomisili === 'tetap' ? 'Tetap' : 'Kontrak'} />
          <InfoRow label="Jumlah Anggota KK" value={warga.jumlahAnggota} />
        </CardContent>
      </Card>

      {/* Dokumen */}
      {(warga.dokumenKtp || warga.dokumenKk) && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-600 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Dokumen
            </CardTitle>
          </CardHeader>
          <CardContent className="flex gap-3">
            {warga.dokumenKtp && (
              <a href={warga.dokumenKtp} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">Lihat KTP</Button>
              </a>
            )}
            {warga.dokumenKk && (
              <a href={warga.dokumenKk} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">Lihat KK</Button>
              </a>
            )}
          </CardContent>
        </Card>
      )}

      {/* Akun Sistem */}
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-600 flex items-center gap-2">
            {warga.user ? <ShieldCheck className="h-4 w-4 text-green-500" /> : <ShieldOff className="h-4 w-4 text-gray-400" />}
            Akun Sistem
          </CardTitle>
        </CardHeader>
        <CardContent>
          {warga.user ? (
            <>
              <InfoRow label="Username" value={<span className="font-mono">{warga.user.username}</span>} />
              <InfoRow
                label="Status Akun"
                value={
                  <Badge className={warga.user.status === 'active' ? 'bg-green-100 text-green-700 hover:bg-green-100' : 'bg-gray-100 text-gray-500'}>
                    {warga.user.status === 'active' ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                }
              />
              <InfoRow
                label="Login Terakhir"
                value={warga.user.lastLogin ? new Date(warga.user.lastLogin).toLocaleDateString('id-ID', { dateStyle: 'long' }) : 'Belum pernah'}
              />
            </>
          ) : (
            <p className="text-sm text-gray-400 py-1">Warga ini belum memiliki akun sistem.</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-600 flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Riwayat
          </CardTitle>
        </CardHeader>
        <CardContent>
          <InfoRow label="Terdaftar" value={new Date(warga.createdAt).toLocaleDateString('id-ID', { dateStyle: 'long' })} />
          <InfoRow label="Diperbarui" value={new Date(warga.updatedAt).toLocaleDateString('id-ID', { dateStyle: 'long' })} />
        </CardContent>
      </Card>
    </div>
  )
}
