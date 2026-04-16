'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { DataTable } from '@/components/ui/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, Search, Eye, Pencil, UserX, UserCheck, RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'
import { useDebounce } from '@/lib/utils/use-debounce'

interface WargaRow {
  id: string
  nama: string
  nomorRumah: string
  nomorKk: string
  statusAktif: 'aktif' | 'non-aktif'
  statusDomisili: 'tetap' | 'kontrak'
  noTelepon?: string
  rt?: { nama: string }
  user?: { id: string; username: string; status: string } | null
}

export default function WargaPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<WargaRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string>('all')
  const [domisili, setDomisili] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  const debouncedSearch = useDebounce(search, 400)
  const rtId = session?.user?.roles?.find((r) => r.rtId)?.rtId
  const isPengurus = session?.user?.roles?.some((r) =>
    ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'].includes(r.nama)
  )

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      page: String(page),
      limit: '20',
      ...(rtId && { rt_id: rtId }),
      ...(debouncedSearch && { search: debouncedSearch }),
      ...(status !== 'all' && { status }),
      ...(domisili !== 'all' && { status_domisili: domisili }),
    })
    const res = await fetch(`/api/warga?${params}`)
    const json = await res.json()
    if (json.success) {
      setData(json.data.data)
      setTotal(json.data.pagination.total)
    }
    setLoading(false)
  }, [rtId, debouncedSearch, status, domisili, page])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleDelete(id: string, nama: string) {
    if (!confirm(`Nonaktifkan warga "${nama}"?`)) return
    const res = await fetch(`/api/warga/${id}`, { method: 'DELETE' })
    const json = await res.json()
    if (json.success) {
      toast.success('Warga dinonaktifkan')
      fetchData()
    } else {
      toast.error(json.error)
    }
  }

  async function handleReactivate(id: string) {
    const res = await fetch(`/api/warga/${id}/reactivate`, { method: 'POST' })
    const json = await res.json()
    if (json.success) {
      toast.success('Warga diaktifkan kembali')
      fetchData()
    } else {
      toast.error(json.error)
    }
  }

  const totalPages = Math.ceil(total / 20)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Data Warga</h2>
          <p className="text-sm text-gray-500">{total} warga terdaftar</p>
        </div>
        {isPengurus && (
          <Button asChild className="bg-green-600 hover:bg-green-700">
            <Link href="/warga/baru">
              <Plus className="h-4 w-4 mr-2" />
              Tambah Warga
            </Link>
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Cari nama, nomor rumah, NIK..."
            className="pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </div>
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            <SelectItem value="aktif">Aktif</SelectItem>
            <SelectItem value="non-aktif">Non-Aktif</SelectItem>
          </SelectContent>
        </Select>
        <Select value={domisili} onValueChange={(v) => { setDomisili(v); setPage(1) }}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Domisili" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua</SelectItem>
            <SelectItem value="tetap">Tetap</SelectItem>
            <SelectItem value="kontrak">Kontrak</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={fetchData}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Table */}
      <DataTable
        loading={loading}
        data={data}
        emptyText="Tidak ada warga ditemukan"
        columns={[
          {
            key: 'nama',
            header: 'Nama / No. Rumah',
            cell: (row) => (
              <div>
                <p className="font-medium text-gray-900">{row.nama}</p>
                <p className="text-xs text-gray-500">No. Rumah: {row.nomorRumah}</p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <div className="flex flex-col gap-1">
                <Badge
                  variant={row.statusAktif === 'aktif' ? 'default' : 'secondary'}
                  className={
                    row.statusAktif === 'aktif'
                      ? 'bg-green-100 text-green-700 hover:bg-green-100'
                      : 'bg-gray-100 text-gray-500'
                  }
                >
                  {row.statusAktif === 'aktif' ? 'Aktif' : 'Non-Aktif'}
                </Badge>
                <Badge variant="outline" className="text-xs w-fit">
                  {row.statusDomisili === 'tetap' ? 'Tetap' : 'Kontrak'}
                </Badge>
              </div>
            ),
          },
          {
            key: 'noKk',
            header: 'No. KK',
            cell: (row) => <span className="text-sm font-mono text-gray-700">{row.nomorKk}</span>,
          },
          {
            key: 'telepon',
            header: 'Telepon',
            cell: (row) => (
              <span className="text-sm text-gray-600">{row.noTelepon ?? '—'}</span>
            ),
          },
          {
            key: 'rt',
            header: 'RT',
            cell: (row) => (
              <span className="text-sm text-gray-600">{row.rt?.nama ?? '—'}</span>
            ),
          },
          {
            key: 'akun',
            header: 'Akun Sistem',
            cell: (row) => row.user ? (
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-green-500 flex-shrink-0" />
                <div>
                  <p className="text-xs font-medium text-green-700">{row.user.username}</p>
                  <p className="text-xs text-gray-400">{row.user.status === 'active' ? 'Aktif' : 'Nonaktif'}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-gray-400">
                <ShieldOff className="h-4 w-4 flex-shrink-0" />
                <span className="text-xs">Belum ada</span>
              </div>
            ),
          },
          {
            key: 'actions',
            header: '',
            cell: (row) => (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" asChild>
                  <Link href={`/warga/${row.id}`}>
                    <Eye className="h-4 w-4" />
                  </Link>
                </Button>
                {isPengurus && (
                  <>
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/warga/${row.id}/edit`}>
                        <Pencil className="h-4 w-4" />
                      </Link>
                    </Button>
                    {row.statusAktif === 'aktif' ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        onClick={() => handleDelete(row.id, row.nama)}
                      >
                        <UserX className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-green-600 hover:text-green-700 hover:bg-green-50"
                        onClick={() => handleReactivate(row.id)}
                      >
                        <UserCheck className="h-4 w-4" />
                      </Button>
                    )}
                  </>
                )}
              </div>
            ),
            className: 'w-28',
          },
        ]}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>Halaman {page} dari {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
              Sebelumnya
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
              Berikutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
