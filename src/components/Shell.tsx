import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { BadgeDollarSign, Building2, CalendarClock, ClipboardPaste, House, KeyRound, LogOut, Plus, UserPlus, Users, UserRound, Inbox } from 'lucide-react'
import { useAuth } from '../data/auth'
import { OWNER_NAME, REN } from '../lib/constants'
import { Button, Chip, cx, IconWell } from './ui'
import { Sheet } from './Sheet'

export const NAV = [
  { to: '/today', label: 'Today', icon: House },
  { to: '/leads', label: 'Leads', icon: Inbox },
  { to: '/listings', label: 'Listings', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/tenancy', label: 'Tenancy', icon: KeyRound },
  { to: '/sales', label: 'Sales', icon: BadgeDollarSign, adminOnly: true },
] as const

function useNav() {
  const { role } = useAuth()
  return NAV.filter((n) => !('adminOnly' in n) || role === 'admin')
}

export function Logo({ size }: { size: number }) {
  const [broken, setBroken] = useState(false)
  if (broken)
    return (
      <span
        aria-hidden
        style={{ width: size, height: size }}
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-white text-[0.4em] font-semibold text-peach-ink ring-2 ring-[#D4AF6A] ring-offset-2 ring-offset-white"
      >
        <span style={{ fontSize: size * 0.36 }}>CC</span>
      </span>
    )
  return <img src="/logo.png" alt="" width={size} height={size} onError={() => setBroken(true)} style={{ width: size, height: size }} className="shrink-0 object-contain" />
}

export function GlassFan() {
  const angles = [-60, -40, -20, 0, 20, 40, 60]
  return (
    <div aria-hidden className="pointer-events-none absolute -right-16 -bottom-20 h-[300px] w-[340px] origin-bottom-right scale-[0.6] opacity-90 md:right-[-40px] md:-bottom-16 md:scale-100">
      {angles.map((a) => (
        <span key={a} className="glass-pill" style={{ transform: `rotate(${a}deg)` }} />
      ))}
    </div>
  )
}

function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { email, role, signOut } = useAuth()
  return (
    <Sheet open={open} onClose={onClose} title="Account">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <IconWell tone={2}>
            <UserRound size={20} strokeWidth={1.5} />
          </IconWell>
          <div className="min-w-0">
            <div className="truncate text-[15px] font-medium">{email}</div>
            <Chip tone="brand">{role === 'admin' ? 'Full access' : 'View, add, edit'}</Chip>
          </div>
        </div>
        <Button icon={<LogOut size={18} strokeWidth={1.5} />} onClick={() => signOut()}>
          Sign Out
        </Button>
      </div>
    </Sheet>
  )
}

export function AddMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate()
  const { role } = useAuth()
  const go = (to: string) => {
    onClose()
    nav(to)
  }
  const items = [
    { label: 'New Lead', to: '/leads?new=1', icon: Inbox, tone: 2 },
    { label: 'New Listing', to: '/listings?new=1', icon: Building2, tone: 0 },
    { label: 'New Contact', to: '/contacts?new=1', icon: UserPlus, tone: 1 },
    { label: 'New Tenancy', to: '/tenancy?new=1', icon: CalendarClock, tone: 4 },
    { label: 'Paste Lead From WhatsApp', to: '/leads?paste=1', icon: ClipboardPaste, tone: 5 },
    { label: 'Paste Listing From WhatsApp', to: '/listings?paste=1', icon: ClipboardPaste, tone: 3 },
    ...(role === 'admin' ? [{ label: 'New Deal', to: '/sales?new=1', icon: BadgeDollarSign, tone: 1 }] : []),
  ]
  return (
    <Sheet open={open} onClose={onClose} title="Add">
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.label}>
            <button type="button" onClick={() => go(i.to)} className="flex min-h-14 w-full items-center gap-3 glass-card rounded-[18px] px-3 py-2 text-left text-[15px] font-medium hover:bg-white">
              <IconWell tone={i.tone} size={40}>
                <i.icon size={18} strokeWidth={1.5} />
              </IconWell>
              {i.label}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

// Where the clay tile was, so it can slide from there after the page changes
// (each page draws its own shell, so the menu is rebuilt on every switch).
let lastTile: { y: number; h: number } | null = null

/** Desktop menu: a slim glass rail of icons on the left. A clay tile sits under the current page;
 *  on a switch it slides to the new item, stretching along the way, and settles with one small bounce. */
function Rail({ nav }: { nav: ReturnType<typeof useNav> }) {
  const { pathname } = useLocation()
  const { signOut } = useAuth()
  const wrap = useRef<HTMLDivElement>(null)
  const tile = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLElement>('a[aria-current="page"]')
    const t = tile.current
    if (!t) return
    if (!el) {
      t.style.opacity = '0'
      return
    }
    const to = { y: el.offsetTop, h: el.offsetHeight }
    const from = lastTile
    lastTile = to
    t.style.opacity = '1'
    t.style.transform = `translateY(${to.y}px)`
    t.style.height = `${to.h}px`
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!from || reduced || Math.abs(from.y - to.y) < 1) return
    const down = to.y > from.y
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k
    let midT = down ? lerp(from.y, to.y, 0.25) : lerp(from.y, to.y, 0.75)
    let midB = down ? lerp(from.y + from.h, to.y + to.h, 0.75) : lerp(from.y + from.h, to.y + to.h, 0.25)
    const maxH = 110 // keep the stretch modest; the front edge leads
    if (midB - midT > maxH) {
      if (down) midT = midB - maxH
      else midB = midT + maxH
    }
    const over = down ? 4 : -4
    t.animate(
      [
        { transform: `translateY(${from.y}px) scaleX(1)`, height: `${from.h}px`, easing: 'cubic-bezier(.4,0,.2,1)' },
        { transform: `translateY(${midT}px) scaleX(0.9)`, height: `${midB - midT}px`, offset: 0.45, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: `translateY(${to.y + over}px) scaleX(1.04)`, height: `${to.h}px`, offset: 0.78, easing: 'ease-in-out' },
        { transform: `translateY(${to.y}px) scaleX(1)`, height: `${to.h}px` },
      ],
      { duration: 520 },
    )
  }, [pathname, nav.length])

  const tip = 'pointer-events-none absolute left-[60px] z-20 rounded-lg bg-ink px-2.5 py-1 text-[13px] font-medium whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'
  return (
    <aside className="glass fixed top-4 bottom-4 left-4 z-40 hidden w-[76px] flex-col items-center rounded-[26px] py-4 md:flex">
      <NavLink to="/today" aria-label="Today" className="mb-5 overflow-hidden rounded-full shadow-[0_6px_14px_-6px_rgba(110,80,66,0.55)]">
        <Logo size={48} />
      </NavLink>
      <nav aria-label="Main" ref={wrap} className="relative flex flex-col items-center gap-2">
        <span ref={tile} aria-hidden className="nav-tile pointer-events-none absolute top-0 left-0 w-12 rounded-[15px] opacity-0" />
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            aria-label={n.label}
            className={({ isActive }) =>
              cx('group relative z-10 inline-flex size-12 items-center justify-center rounded-[15px] transition-colors', isActive ? 'text-white' : 'text-text-2 hover:bg-white/70 hover:text-ink')
            }
          >
            <n.icon size={20} strokeWidth={1.6} />
            <span className={tip}>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="flex-1" />
      <button type="button" onClick={() => signOut()} aria-label="Sign Out" className="group relative inline-flex size-12 items-center justify-center rounded-[15px] text-text-2 transition-colors hover:bg-white/70 hover:text-ink">
        <LogOut size={19} strokeWidth={1.6} />
        <span className={tip}>Sign Out</span>
      </button>
    </aside>
  )
}

function TopBar({ onAdd }: { onAdd: () => void }) {
  const { email, role } = useAuth()
  const [account, setAccount] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3 pt-[max(1rem,env(safe-area-inset-top))] md:pt-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="md:hidden">
          <Logo size={42} />
        </span>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[15px] font-semibold">{OWNER_NAME}</div>
          <div className="truncate text-[13px] text-text-2">Property CRM · {REN}</div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="glass-card hidden items-center gap-2 rounded-[14px] py-1.5 pr-2 pl-3.5 lg:flex">
          <span className="max-w-[200px] truncate text-[13px] text-text-2">{email}</span>
          <Chip tone="brand">{role === 'admin' ? 'Full access' : 'View, add, edit'}</Chip>
        </div>
        <button type="button" onClick={() => setAccount(true)} aria-label="Account" className="glass-card inline-flex size-11 items-center justify-center rounded-[14px] lg:hidden">
          <UserRound size={19} strokeWidth={1.5} />
        </button>
        <span className="hidden md:inline-flex">
          <Button variant="primary" icon={<Plus size={18} strokeWidth={1.6} />} onClick={onAdd}>
            Add
          </Button>
        </span>
      </div>
      <AccountSheet open={account} onClose={() => setAccount(false)} />
    </div>
  )
}

function BottomNav({ onAdd }: { onAdd: () => void }) {
  const nav = useNav()
  const left = nav.slice(0, 2)
  const right = nav.slice(2)
  const item = (n: (typeof NAV)[number]) => (
    <NavLink
      key={n.to}
      to={n.to}
      className={({ isActive }) => cx('flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-brand-ink' : 'text-text-2')}
    >
      {({ isActive }) => (
        <>
          <span className={cx('inline-flex h-8 w-11 items-center justify-center rounded-[12px] transition-colors', isActive && 'nav-tile text-white')}>
            <n.icon size={19} strokeWidth={1.6} />
          </span>
          {n.label}
        </>
      )}
    </NavLink>
  )
  return (
    <nav aria-label="Main" className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center gap-0.5 rounded-[26px] px-1.5 py-2 md:hidden">
      {left.map(item)}
      <button type="button" onClick={onAdd} aria-label="Add" className="nav-tile mx-0.5 inline-flex size-12 shrink-0 items-center justify-center rounded-[16px] text-white">
        <Plus size={22} strokeWidth={1.6} />
      </button>
      {right.map(item)}
    </nav>
  )
}

export function PageShell({ label, title, sub, actions, children }: { label?: string; title: string; sub?: string; actions?: ReactNode; children: ReactNode }) {
  const [adding, setAdding] = useState(false)
  const nav = useNav()
  return (
    <div className="min-h-dvh pb-32 md:pb-16 md:pl-[100px]">
      <Rail nav={nav} />
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <TopBar onAdd={() => setAdding(true)} />
        <div className="mt-6 mb-6 flex flex-col gap-4 md:mt-8 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            {label && <div className="text-[14px] font-medium text-text-2">{label}</div>}
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight md:text-[34px]">{title}</h1>
            {sub && <div className="mt-1 text-[15px] text-text-2">{sub}</div>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
      <main className="relative mx-auto max-w-6xl px-4 md:px-8">{children}</main>
      <BottomNav onAdd={() => setAdding(true)} />
      <AddMenu open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

export const headerBtn = 'glass-card hover:bg-white'
