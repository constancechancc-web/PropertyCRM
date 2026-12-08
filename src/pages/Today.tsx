import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, CalendarCheck, CalendarClock, ChevronLeft, ChevronRight, CircleCheckBig, Inbox, PhoneCall, Sparkles, KeyRound } from 'lucide-react'
import { PageShell } from '../components/Shell'
import { Avatar, Barcode, Button, Card, cx, Dot, IconWell, RoundLink, SectionTitle } from '../components/ui'
import { useToast } from '../components/Toast'
import { useIsAdmin } from '../data/auth'
import { useContactMap, useMatches, useStore } from '../data/store'
import { STAGES, VIEWING_TO_BOOKING } from '../lib/constants'
import { addDays, diffDays, fmtDate, fmtLongDate, fmtNumber, monthStart, pct } from '../lib/format'
import { contactedToday, dueDateFor, isDueSoon, isOpen, isPaid, rentStatus } from '../lib/logic'
import type { Lead, Tenancy } from '../lib/types'
import { LeadRow } from './Leads'
import { RentLine } from './Rent'

function greeting(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Summary({
  icon,
  tone,
  title,
  sub,
  value,
  status,
  bar,
  footer,
  to,
}: {
  icon: ReactNode
  tone: number
  title: string
  sub: string
  value: number
  status: { tone: 'good' | 'bad' | 'warn' | 'plain'; text: string }
  bar: ReactNode
  footer: string
  to: string
}) {
  return (
    <Card as="article" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center gap-3">
        <IconWell tone={tone}>{icon}</IconWell>
        <div className="min-w-0">
          <h2 className="truncate text-[14.5px] font-semibold">{title}</h2>
          <div className="truncate text-[12px] text-text-3">{sub}</div>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="tnum text-[38px] leading-none font-light tracking-tight">{fmtNumber(value)}</div>
        <div className="flex items-center gap-1.5 pb-1 text-[12.5px] text-text-2">
          <Dot tone={status.tone} />
          {status.text}
        </div>
      </div>
      {bar}
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12.5px] text-text-2">{footer}</span>
        <RoundLink to={to} label={`Open ${title}`} />
      </div>
    </Card>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function shiftMonth(month: string, n: number): string {
  const y = Number(month.slice(0, 4))
  const m = Number(month.slice(5, 7)) - 1 + n
  const d = new Date(y, m, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

/** Progress ring: how many of today's follow-ups are done. */
function Ring({ done, total }: { done: number; total: number }) {
  const c = 2 * Math.PI * 42
  const k = total ? done / total : 0
  return (
    <svg viewBox="0 0 100 100" className="size-[60px] shrink-0" aria-hidden>
      <circle cx="50" cy="50" r="42" fill="none" className="stroke-bar" strokeWidth="9" />
      {k > 0 && <circle cx="50" cy="50" r="42" fill="none" className="stroke-brand" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - k)} transform="rotate(-90 50 50)" />}
    </svg>
  )
}

type DayItems = { leads: Lead[]; rent: Tenancy[] }

function Planner({
  today,
  leads,
  tenancies,
  payments,
  due,
  contacted,
  viewings,
  rentDue,
  renderLead,
  renderRent,
}: {
  today: string
  leads: Lead[]
  tenancies: Tenancy[]
  payments: Parameters<typeof isPaid>[0]
  due: number
  contacted: number
  viewings: number
  rentDue: number
  renderLead: (l: Lead) => ReactNode
  renderRent: (t: Tenancy) => ReactNode
}) {
  const nav = useNavigate()
  const [month, setMonth] = useState(() => monthStart(today))
  const [picked, setPicked] = useState(today)

  const cells = useMemo(() => {
    const y = Number(month.slice(0, 4))
    const m = Number(month.slice(5, 7)) - 1
    const lead = (new Date(y, m, 1).getDay() + 6) % 7
    const first = addDays(month, -lead)
    const daysIn = new Date(y, m + 1, 0).getDate()
    const n = Math.ceil((lead + daysIn) / 7) * 7
    return Array.from({ length: n }, (_, i) => addDays(first, i))
  }, [month])

  const items = useMemo(() => {
    const map = new Map<string, DayItems>()
    const get = (d: string) => {
      let x = map.get(d)
      if (!x) map.set(d, (x = { leads: [], rent: [] }))
      return x
    }
    for (const l of leads) if (l.next_follow_up) get(l.next_follow_up).leads.push(l)
    const months = [shiftMonth(month, -1), month, shiftMonth(month, 1)]
    for (const t of tenancies) {
      if (!t.pay_day) continue
      for (const mo of months) {
        const d = dueDateFor(t.pay_day, mo)
        if (t.start_date && d < t.start_date) continue
        if (t.end_date && d > t.end_date) continue
        if (isPaid(payments, t.id, mo)) continue
        get(d).rent.push(t)
      }
    }
    return map
  }, [leads, tenancies, payments, month])

  const day = items.get(picked)
  const menu = [
    { label: 'Follow-ups due', n: due, icon: PhoneCall, to: '/leads' },
    { label: 'Viewings set', n: viewings, icon: CalendarCheck, to: '/leads?stage=Viewing+Set' },
    { label: 'Rent due', n: rentDue, icon: KeyRound, to: '/tenancy?show=due' },
  ]
  const total = contacted + due

  return (
    <Card className="flex flex-col gap-3 p-4 md:p-5">
      <SectionTitle>Planner</SectionTitle>

      <ul className="flex flex-col gap-1">
        {menu.map((x) => (
          <li key={x.label}>
            <button type="button" onClick={() => nav(x.to)} className="flex min-h-10 md:min-h-9 w-full items-center gap-3 rounded-[12px] px-2.5 text-left text-[13.5px] text-text-2 transition-colors hover:bg-white hover:text-ink">
              <x.icon size={18} strokeWidth={1.6} />
              <span className="flex-1">{x.label}</span>
              <span className="tnum min-w-7 rounded-[8px] bg-mist px-2 py-0.5 text-center text-[12.5px] font-semibold text-ink">{x.n}</span>
              <ChevronRight size={16} strokeWidth={1.6} className="text-text-3" />
            </button>
          </li>
        ))}
      </ul>

      <div className="glass-card flex items-center gap-3 rounded-[16px] p-3">
        <Ring done={contacted} total={total} />
        <div className="min-w-0">
          {total ? (
            <>
              <div className="tnum text-[20px] leading-tight font-semibold tracking-tight">
                {contacted} of {total}
              </div>
              <div className="text-[13.5px] text-text-2">follow-ups done today</div>
            </>
          ) : (
            <div className="text-[14.5px] text-text-2">No follow-ups due today.</div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[14px] font-medium" aria-live="polite">
            {MONTH_NAMES[Number(month.slice(5, 7)) - 1]} {month.slice(0, 4)}
          </h3>
          <div className="flex items-center gap-1">
            {month !== monthStart(today) && (
              <button type="button" onClick={() => { setMonth(monthStart(today)); setPicked(today) }} className="min-h-9 rounded-[10px] px-2.5 text-[13px] font-medium text-brand-ink hover:bg-white">
                Today
              </button>
            )}
            <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))} className="inline-flex size-9 items-center justify-center rounded-[10px] text-text-2 hover:bg-white hover:text-ink">
              <ChevronLeft size={18} strokeWidth={1.6} />
            </button>
            <button type="button" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m, 1))} className="inline-flex size-9 items-center justify-center rounded-[10px] text-text-2 hover:bg-white hover:text-ink">
              <ChevronRight size={18} strokeWidth={1.6} />
            </button>
          </div>
        </div>

        <div className="glass-card grid grid-cols-7 gap-0.5 rounded-[16px] p-2.5 text-center">
          {WEEKDAYS.map((w) => (
            <div key={w} className="pb-1 text-[11.5px] text-text-3">
              {w}
            </div>
          ))}
          {cells.map((d) => {
            const it = items.get(d)
            const fu = it?.leads.length ?? 0
            const rent = it?.rent.length ?? 0
            const other = d.slice(0, 7) !== month.slice(0, 7)
            const isToday = d === today
            const isPicked = d === picked
            const parts = [fmtDate(d), fu && `${fu} follow-up${fu > 1 ? 's' : ''}`, rent && `${rent} rent due`].filter(Boolean).join(', ')
            return (
              <button
                key={d}
                type="button"
                aria-label={parts}
                aria-pressed={isPicked}
                onClick={() => setPicked(d)}
                className={cx(
                  'tnum relative flex h-9 md:h-8 flex-col items-center justify-center rounded-[10px] text-[13px] transition-colors',
                  isToday ? 'nav-tile font-semibold text-white' : isPicked ? 'bg-mist font-semibold text-ink' : other ? 'text-text-3/70 hover:bg-white' : 'text-ink hover:bg-white',
                )}
              >
                {Number(d.slice(8, 10))}
                {(fu > 0 || rent > 0) && (
                  <span className="absolute bottom-1 flex gap-0.5" aria-hidden>
                    {fu > 0 && <span className={cx('size-1 rounded-full', isToday ? 'bg-white' : d < today ? 'bg-bad' : 'bg-clay')} />}
                    {rent > 0 && <span className={cx('size-1 rounded-full', isToday ? 'bg-white/70' : 'bg-taupe')} />}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-[12.5px] text-text-2">
          <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-clay" />Follow-up</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-bad" />Overdue</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-taupe" />Rent due</span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="px-1 text-[13px] font-medium text-text-3">{picked === today ? 'Today' : fmtDate(picked)}</h3>
        {day && (day.leads.length || day.rent.length) ? (
          <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-white/50">
            {day.leads.map(renderLead)}
            {day.rent.map(renderRent)}
          </ul>
        ) : (
          <p className="px-1 text-[14px] text-text-2">Nothing planned for this day.</p>
        )}
      </div>
    </Card>
  )
}

export default function Today() {
  const { db, today, removeExamples } = useStore()
  const contacts = useContactMap()
  const { byListing } = useMatches()
  const nav = useNavigate()
  const admin = useIsAdmin()
  const toast = useToast()
  const [removing, setRemoving] = useState(false)

  const s = useMemo(() => {
    const open = db.leads.filter(isOpen)
    const overdue = open.filter((l) => l.next_follow_up && l.next_follow_up < today)
    const dueToday = open.filter((l) => l.next_follow_up === today)
    const next7 = open.filter((l) => l.next_follow_up && l.next_follow_up > today && l.next_follow_up <= addDays(today, 7))
    const contacted = open.filter((l) => contactedToday(l, today))
    const newThisWeek = db.leads.filter((l) => diffDays(l.created_at.slice(0, 10), today) < 7)
    const noDate = open.filter((l) => !l.next_follow_up)
    const available = db.listings.filter((l) => l.status === 'available')
    const matched = available.filter((l) => (byListing.get(l.id)?.length ?? 0) > 0)
    const v2b = db.leads.filter((l) => VIEWING_TO_BOOKING.includes(l.stage))
    const booked = db.leads.filter((l) => l.stage === 'Booked')
    const closed = db.leads.filter((l) => l.stage === 'Closed')
    const lost = db.leads.filter((l) => l.stage === 'Lost')
    const rentDue = db.tenancies
      .map((t) => ({ t, st: rentStatus(t, db.tenancy_payments, today) }))
      .filter((x) => x.st.kind !== 'ended' && isDueSoon(x.st))
      .sort((a, b) => (a.st.days ?? 0) - (b.st.days ?? 0))
    const byFu = (a: Lead, b: Lead) => (a.next_follow_up ?? '').localeCompare(b.next_follow_up ?? '')
    return {
      open,
      overdue: overdue.sort(byFu),
      dueToday,
      next7: next7.sort(byFu),
      contacted,
      newThisWeek,
      noDate,
      available,
      matched,
      v2b,
      booked,
      closed,
      lost,
      rentDue,
      examples: db.contacts.some((c) => c.is_example) || db.leads.some((l) => l.is_example) || db.listings.some((l) => l.is_example) || db.tenancies.some((t) => t.is_example),
    }
  }, [db, today, byListing])

  const due = s.overdue.length + s.dueToday.length
  const now = new Date()

  const list = (title: string, leads: Lead[]) =>
    leads.length > 0 && (
      <div className="flex flex-col gap-1">
        <h3 className="px-1 text-[13px] font-medium text-text-3">{title}</h3>
        <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line">
          {leads.map((l) => (
            <LeadRow key={l.id} lead={l} contact={l.contact_id ? contacts.get(l.contact_id) : undefined} onClick={() => nav(`/leads?id=${l.id}`)} />
          ))}
        </ul>
      </div>
    )

  return (
    <PageShell label="Today's overview" title={`${greeting(now)}, Constance`} sub={fmtLongDate(now)}>
      {s.examples && (
        <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
          <div className="flex items-center gap-3">
            <IconWell tone={3} size={40}>
              <Sparkles size={18} strokeWidth={1.5} />
            </IconWell>
            <p className="text-[14px] text-text-2">The CRM has some example records so you can try things out.</p>
          </div>
          {admin && (
            <Button
              disabled={removing}
              onClick={async () => {
                setRemoving(true)
                if (await removeExamples()) toast('Examples removed')
                setRemoving(false)
              }}
            >
              Remove Examples
            </Button>
          )}
        </Card>
      )}

      <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Summary
              icon={<CalendarClock size={20} strokeWidth={1.5} />}
              tone={0}
              title="Follow-ups Due"
              sub="Due today or overdue"
              value={due}
              status={s.overdue.length ? { tone: 'bad', text: `${s.overdue.length} overdue` } : s.dueToday.length ? { tone: 'warn', text: `${s.dueToday.length} today` } : { tone: 'good', text: 'All caught up' }}
              bar={
                <Barcode
                  label={`${s.contacted.length} contacted today, ${s.dueToday.length} due today, ${s.overdue.length} overdue`}
                  total={s.contacted.length + due}
                  segments={[
                    { value: s.contacted.length, color: 'good' },
                    { value: s.dueToday.length, color: 'warn' },
                    { value: s.overdue.length, color: 'bad' },
                  ]}
                />
              }
              footer={`${s.contacted.length} contacted today`}
              to="/leads"
            />
            <Summary
              icon={<Inbox size={20} strokeWidth={1.5} />}
              tone={2}
              title="Open Leads"
              sub="New to Booked"
              value={s.open.length}
              status={{ tone: 'good', text: `${s.newThisWeek.length} new this week` }}
              bar={
                <Barcode
                  label={`${s.open.length - s.noDate.length} with a follow-up date, ${s.noDate.length} without`}
                  total={s.open.length}
                  segments={[
                    { value: s.open.length - s.noDate.length, color: 'good' },
                    { value: s.noDate.length, color: 'warn' },
                  ]}
                />
              }
              footer={s.noDate.length ? `${s.noDate.length} have no follow-up date` : 'Every open lead has a follow-up date'}
              to="/leads"
            />
            <Summary
              icon={<Building2 size={20} strokeWidth={1.5} />}
              tone={4}
              title="Available Listings"
              sub="For sale and for rent"
              value={s.available.length}
              status={{ tone: s.matched.length ? 'good' : 'plain', text: `${s.matched.length} matched` }}
              bar={<Barcode label={`${s.matched.length} of ${s.available.length} listings fit an open lead`} total={s.available.length} segments={[{ value: s.matched.length, color: 'good' }]} />}
              footer={`${s.available.filter((l) => l.deal === 'sale').length} for sale · ${s.available.filter((l) => l.deal === 'rent').length} for rent`}
              to="/listings"
            />
            <Summary
              icon={<KeyRound size={20} strokeWidth={1.5} />}
              tone={3}
              title="Viewing To Booking"
              sub="Viewing Set, Viewed, Negotiating, Booked"
              value={s.v2b.length}
              status={{ tone: s.booked.length ? 'good' : 'plain', text: `${s.booked.length} booked` }}
              bar={<Barcode label={`${s.v2b.length} of ${s.open.length} open leads are viewing or later`} total={s.open.length} segments={[{ value: s.v2b.length, color: 'good' }]} />}
              footer={s.open.length ? `${pct((s.v2b.length / s.open.length) * 100)} of open leads` : 'No open leads yet'}
              to="/leads?stage=Viewing+Set"
            />
            <Summary
              icon={<CircleCheckBig size={20} strokeWidth={1.5} />}
              tone={1}
              title="Closed"
              sub="All time"
              value={s.closed.length}
              status={{ tone: s.lost.length ? 'bad' : 'plain', text: `${s.lost.length} lost` }}
              bar={
                <Barcode
                  label={`${s.closed.length} closed, ${s.lost.length} lost`}
                  total={s.closed.length + s.lost.length}
                  segments={[
                    { value: s.closed.length, color: 'good' },
                    { value: s.lost.length, color: 'bad' },
                  ]}
                />
              }
              footer={s.closed.length + s.lost.length ? `${pct((s.closed.length / (s.closed.length + s.lost.length)) * 100)} won` : 'Nothing closed yet'}
              to="/leads?stage=Closed"
            />
          </div>

          <Card className="flex flex-col gap-3 p-4 md:p-5">
            <SectionTitle>Pipeline</SectionTitle>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {STAGES.map((st) => {
                const n = db.leads.filter((l) => l.stage === st).length
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => nav(`/leads?stage=${encodeURIComponent(st)}`)}
                    className="flex min-h-11 flex-col gap-1.5 rounded-[14px] border border-line p-3 text-left transition-colors hover:border-brand/40 hover:bg-brand-soft/40"
                  >
                    <span className="text-[13.5px] text-text-2">{st}</span>
                    <span className="tnum text-[22px] leading-none font-light">{n}</span>
                    <Barcode bars={20} height={18} label={`${n} of ${db.leads.length} leads`} total={db.leads.length} segments={[{ value: n, color: st === 'Lost' ? 'bad' : 'good' }]} />
                  </button>
                )
              })}
            </div>
          </Card>
        </div>

        <div className="order-first flex min-w-0 flex-col gap-3 lg:order-none">
          <Planner
            today={today}
            leads={s.open}
            tenancies={db.tenancies}
            payments={db.tenancy_payments}
            due={due}
            contacted={s.contacted.length}
            viewings={db.leads.filter((l) => l.stage === 'Viewing Set').length}
            rentDue={s.rentDue.length}
            renderLead={(l) => <LeadRow key={l.id} lead={l} contact={l.contact_id ? contacts.get(l.contact_id) : undefined} onClick={() => nav(`/leads?id=${l.id}`)} />}
            renderRent={(t) => (
              <li key={`rent-${t.id}`}>
                <button type="button" onClick={() => nav(`/tenancy?id=${t.id}`)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-page">
                  <Avatar id={t.id} name={t.tenant_name} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{t.tenant_name}</span>
                    <span className="block truncate text-[13px] text-text-2">Rent due{t.rent ? ` · RM ${fmtNumber(t.rent)}` : ''}</span>
                  </span>
                </button>
              </li>
            )}
          />

          <Card className="flex flex-col gap-3 p-4 md:p-5">
            <SectionTitle action={<RoundLink to="/leads" label="Open Leads" />}>Follow-ups</SectionTitle>
            {s.overdue.length + s.dueToday.length + s.next7.length === 0 ? (
              <p className="text-[14px] text-text-2">No follow-ups in the next 7 days.</p>
            ) : (
              <>
                {list('Overdue', s.overdue)}
                {list('Today', s.dueToday)}
                {list('Next 7 days', s.next7)}
              </>
            )}
          </Card>

          <Card className="flex flex-col gap-3 p-4 md:p-5">
            <SectionTitle action={<RoundLink to="/tenancy?show=due" label="Open Tenancy Reminders" />}>Rent Due</SectionTitle>
            {s.rentDue.length ? (
              <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line">
                {s.rentDue.map(({ t, st }) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => nav(`/tenancy?id=${t.id}`)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-page">
                      <Avatar id={t.id} name={t.tenant_name} size={38} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium">{t.tenant_name}</span>
                        <span className="block truncate text-[13px] text-text-2">{t.address}</span>
                      </span>
                      <RentLine s={st} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[14px] text-text-2">No rent due in the next 3 days.</p>
            )}
          </Card>
        </div>
      </div>
    </PageShell>
  )
}
