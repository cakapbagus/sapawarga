'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import {
  LayoutDashboard, Users, Wallet, FileText, MessageSquare,
  Megaphone, Vote, ChevronRight, Menu, X,
  Building2, Home, UserCog, Shield,
} from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { ALL_PENGURUS_ROLES, formatRoleName } from '@/lib/auth/helpers'
import type { RoleName } from '@/lib/auth/types'

type NavRole = RoleName | 'all'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  roles: NavRole[]
}

const navItems: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['all'] },
  { href: '/warga', label: 'Data Warga', icon: Users, roles: ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'] },
  { href: '/iuran', label: 'Iuran & Keuangan', icon: Wallet, roles: ['ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'ketua_rw', 'admin'] },
  { href: '/surat', label: 'Surat Menyurat', icon: FileText, roles: ['all'] },
  { href: '/forum', label: 'Forum Aspirasi', icon: MessageSquare, roles: ['all'] },
  { href: '/pengumuman', label: 'Pengumuman', icon: Megaphone, roles: ['all'] },
  { href: '/polling', label: 'Polling', icon: Vote, roles: ['all'] },
]

const adminItems: NavItem[] = [
  { href: '/admin/rw', label: 'Kelola RW', icon: Building2, roles: ['admin'] },
  { href: '/admin/rt', label: 'Kelola RT', icon: Home, roles: ['admin', 'ketua_rw'] },
  { href: '/admin/pengurus', label: 'Kelola Pengurus', icon: Shield, roles: ['admin', 'ketua_rw'] },
]

const ketuaRtItems: NavItem[] = [
  { href: '/ketua-rt/pengurus', label: 'Pengurus RT', icon: UserCog, roles: ['ketua_rt'] },
]

export function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [mobileOpen, setMobileOpen] = useState(false)

  const userRoles = (session?.user?.roles?.map((r) => r.nama) ?? []) as RoleName[]

  function isVisible(item: NavItem): boolean {
    if (item.roles.includes('all')) return true
    return item.roles.some((r) => r !== 'all' && userRoles.includes(r as RoleName))
  }

  function isActive(href: string): boolean {
    return href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href)
  }

  const NavLink = ({ item }: { item: NavItem }) => (
    <Link
      href={item.href}
      onClick={() => setMobileOpen(false)}
      className={cn(
        'flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
        isActive(item.href)
          ? 'bg-green-50 text-green-700'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      )}
    >
      <item.icon className={cn('h-5 w-5 mr-3 flex-shrink-0', isActive(item.href) ? 'text-green-600' : 'text-gray-400')} />
      {item.label}
      {isActive(item.href) && <ChevronRight className="ml-auto h-4 w-4 text-green-600" />}
    </Link>
  )

  const visibleAdmin = adminItems.filter(isVisible)
  const visibleKetuaRt = ketuaRtItems.filter(isVisible)

  // Primary role label (highest privilege first)
  const roleOrder: RoleName[] = ['admin', 'ketua_rw', 'ketua_rt', 'sekretaris_rt', 'bendahara_rt', 'ketua_lorong', 'warga']
  const primaryRole = roleOrder.find((r) => userRoles.includes(r)) ?? 'warga'

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-600">
          <span className="text-xs font-bold text-white">SW</span>
        </div>
        <span className="ml-2 text-base font-semibold text-gray-900">SapaWarga</span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.filter(isVisible).map((item) => <NavLink key={item.href} item={item} />)}

        {visibleAdmin.length > 0 && (
          <>
            <p className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Administrasi
            </p>
            {visibleAdmin.map((item) => <NavLink key={item.href} item={item} />)}
          </>
        )}

        {visibleKetuaRt.length > 0 && (
          <>
            <p className="px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Kelola RT
            </p>
            {visibleKetuaRt.map((item) => <NavLink key={item.href} item={item} />)}
          </>
        )}
      </nav>

      {session?.user && (
        <div className="border-t p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 text-green-700 text-sm font-semibold">
              {session.user.name?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{session.user.name}</p>
              <p className="text-xs text-gray-500 truncate">{formatRoleName(primaryRole)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <>
      <aside className="hidden md:flex md:w-64 md:flex-col border-r bg-white">
        <SidebarContent />
      </aside>

      <button
        className="md:hidden fixed top-4 left-4 z-50 rounded-lg bg-white p-2 shadow-md border"
        onClick={() => setMobileOpen((v) => !v)}
        aria-label="Toggle menu"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {mobileOpen && (
        <>
          <div className="md:hidden fixed inset-0 z-40 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="md:hidden fixed left-0 top-0 z-50 h-full w-64 bg-white shadow-xl">
            <SidebarContent />
          </aside>
        </>
      )}
    </>
  )
}
