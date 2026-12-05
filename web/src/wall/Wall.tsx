import { memo, useDeferredValue, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Badge } from '@appica/ui-react/badge'
import { Button, buttonVariants } from '@appica/ui-react/button'
import { Input } from '@appica/ui-react/input'
import { Toggle } from '@appica/ui-react/toggle'
import { ROUND, Tip, TipGroup } from './Tip'
import { ToggleGroup } from '@appica/ui-react/toggle-group'
import { FKEYS, FLABEL, listsToSave, shownList, type FKey } from '../model/filter'
import { allLists, listKey } from '../model/lists'
import type { Shown } from '../model/share'
import { hangTag } from '../model/copyOrders'
import { RECENT_DAYS, recentSighting } from '../model/sightings'
import { coverUrl, hueOf, kindOf, type Rec, type Tag } from '../model/record'
import type { Background } from '../model/site'
import { Face } from './Face'

const TAG_TONE: Record<Tag['tone'], string> = {
  ship: 'bg-ship text-ship-ink',
  want: 'bg-want text-want-ink',
  someday: 'bg-someday text-someday-ink',
  paper: 'bg-paper text-paper-ink',
}
const CHIP_TONE: Partial<Record<FKey, string>> = { ord: 'bg-ship', p1: 'bg-want', p2: 'bg-paper', p3: 'bg-someday' }

// the filter is per viewer, remembered in this browser like production's (same key and format)
const KEY = 'rw.filter'
function useWallFilter() {
  const [filter, setFilter] = useState<FKey[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]')
      return Array.isArray(v) ? FKEYS.filter((k) => v.includes(k)) : []
    } catch {
      return []
    }
  })
  const set = (v: FKey[]) => {
    setFilter(v)
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      // private window or blocked storage: the filter just isn't remembered
    }
  }
  return [filter, set] as const
}
// the lists picked (#215), remembered the same way
function useListFilter() {
  const [lists, setLists] = useState<string[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem('rw.lists') || '[]')
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
    } catch {
      return []
    }
  })
  const set = (v: string[]) => {
    setLists(v)
    try {
      localStorage.setItem('rw.lists', JSON.stringify(v))
    } catch {
      // not remembered
    }
  }
  return [lists, set] as const
}

// where focus goes when what had it leaves the wall (a sleeve the syncing filter drops, the chip when syncing ends):
// the syncing chip while it's there, otherwise the first count
export const wallFocus = () =>
  document.querySelector<HTMLElement>('[data-slot="syncing-chip"]') ??
  document.querySelector<HTMLElement>('[aria-label="Show on the wall"] button')

const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-5 sm:size-4">
    <path d="M12 5v14M5 12h14" />
  </svg>
)
const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
)
export const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-3.5 shrink-0">
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
)
const ShareIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v12" />
    <path d="M7 8l5-5 5 5" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
)

// The photo or pattern behind the page
export function WallBackground({ bg }: { bg: Background }) {
  return <div className={`wall-bg ${bgClass(bg)}`} data-testid="wall-bg" style={bgStyle(bg)} aria-hidden="true" />
}
// the classes and style that draw a background, on the page or on a tile in Settings
export const bgClass = (bg: Background) => (bg.kind === 'photo' ? 'bg-photo' : 'bg-' + bg.preset)
export const bgStyle = (bg: Background) =>
  bg.kind === 'photo' ? ({ '--photo': `url("${bg.url}")`, '--dim': bg.dim + '%', '--dim-light': bg.light + '%', '--photo-pos': bg.pos } as CSSProperties) : undefined

// One sleeve. Takes only plain values, so a snapshot that didn't change this record leaves it (and its cover) alone.
const Sleeve = memo(function Sleeve({ id, title, artist, meta, cover, hue, tagText, tagTone, looking, example, stream, onOpen }: {
  id: string
  title: string
  artist: string
  meta: string
  cover: string
  hue: number
  tagText: string
  tagTone: Tag['tone']
  // waiting on the background task for its cover, details or album info
  looking: boolean
  // one of the records a new wall starts with
  example: boolean
  // an album you stream: its cover with no record behind it (#214)
  stream: boolean
  onOpen: (id: string) => void
}) {
  const tag = tagText ? { text: tagText, tone: tagTone } : null
  return (
    <li className="slot">
      <div className="hanger">
        <span className="hook" aria-hidden="true" />
        <button
          type="button"
          data-testid="sleeve"
          data-id={id}
          onClick={() => onOpen(id)}
          aria-label={`Open ${title} by ${artist}${stream ? ', streaming' : ''}${tag ? ', ' + tag.text.replace(/ · /g, ', ') : ''}${looking ? ', syncing' : ''}`}
          className="group block w-full cursor-pointer text-start outline-offset-4 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
        >
          <div className="sleeve-box transition-transform group-active:scale-[0.975]">
            {!stream && <div className="disc" style={{ '--disc-label': `hsl(${hue} 60% 45%)` } as CSSProperties} />}
            <Face title={title} artist={artist} hue={hue} cover={cover} className="sleeve-face" />
            {looking && (
              // a brass dot in the corner nothing else uses, ringed so it shows on any cover
              <span
                aria-hidden="true"
                className="bg-brass motion-safe:animate-pulse-dot absolute end-2 top-2 z-4 size-2.5 rounded-full shadow-[0_0_0_2px_var(--shade),0_0_0_3px_var(--wall)]"
              />
            )}
            {tag && (
              <Badge
                className={`hang-tag absolute h-auto rounded-(--radius-4xs) py-1.5 ps-3.5 pe-2 font-mono text-[0.6875rem] leading-none tracking-wider uppercase ${TAG_TONE[tag.tone]}`}
              >
                <span aria-hidden="true" className="bg-wall absolute start-1.5 top-1/2 size-1 -translate-y-1/2 rounded-full" />
                <span className="truncate">{tag.text}</span>
              </Badge>
            )}
          </div>
          <div className="cap on-photo mt-2.5 min-w-0">
            {/* above the title, not on the sleeve, where it would cover a generated cover's title */}
            {example && (
              <span className="bg-paper text-paper-ink mb-1.5 inline-block rounded-(--radius-4xs) px-1.5 py-1 font-mono text-[0.625rem] leading-none tracking-wider uppercase">
                Example
              </span>
            )}
            <div className="text-ink text-sm leading-tight font-semibold break-words">{title}</div>
            <div className="text-ink-2 text-[0.8125rem] break-words">{artist}</div>
            {meta && <div className="text-ink-2 mt-0.5 font-mono text-[0.6875rem]">{meta}</div>}
          </div>
        </button>
      </div>
    </li>
  )
})

export function Wall({ records, title, hang, busy, onOpen, onAdd, onShare, tools, gear, welcome, saved = [], onSaveList, onUnsaveList }: {
  records: Rec[]
  title: string
  hang: string
  // a record waiting on the background task, shown with the busy dot and counted by the syncing chip (owners only)
  busy: (r: Rec) => boolean
  onOpen: (id: string) => void
  // editors only: opens the new-record sheet
  onAdd?: () => void
  // where the page can save files: a picture of what the wall shows (hidden while it shows nothing)
  onShare?: (s: Shown) => void
  tools?: React.ReactNode
  // the Equipment button, first of the round buttons beside the title
  gear?: React.ReactNode
  // an owner's first visit: shown in place of the empty wall
  welcome?: React.ReactNode
  // the saved lists' keys (#230): only these get a chip. Editors save one from search and take one off with its ×
  saved?: string[]
  onSaveList?: (name: string) => void
  onUnsaveList?: (name: string) => void
}) {
  const [filter, setFilter] = useWallFilter()
  const [listPick, setListPick] = useListFilter()
  const wallLists = allLists(records).filter((l) => saved.includes(listKey(l.name)))
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query)
  const searchBtn = useRef<HTMLButtonElement>(null)
  const toSave = onSaveList && searching ? listsToSave(records, q, saved) : []
  // the syncing chip: for this visit only, and off again once nothing is syncing
  const syncingN = records.filter(busy).length
  const [syncPick, setSyncPick] = useState(false)
  const syncOnly = syncPick && syncingN > 0
  useEffect(() => {
    if (!syncingN) setSyncPick(false)
  }, [syncingN])
  // the seen chip (#152): wanted records seen in a shop lately, to go back for; like the syncing chip, for this visit only
  const seenN = records.filter((r) => recentSighting(r)).length
  const [seenPick, setSeenPick] = useState(false)
  const seenOnly = seenPick && seenN > 0
  useEffect(() => {
    if (!seenN) setSeenPick(false)
  }, [seenN])
  const only = syncOnly || seenOnly ? (r: Rec) => (!syncOnly || busy(r)) && (!seenOnly || !!recentSighting(r)) : undefined
  // the seen and syncing chips, after the counts
  const sideChip = buttonVariants({
    variant: 'ghost',
    size: 'sm',
    className: 'bg-wall/70 text-ink-2 data-pressed:text-ink ring-border data-pressed:ring-border-emphasis gap-1.5 px-2.5! font-mono text-[0.8125rem] ring-1',
  })
  const { n, on, lists: listsOn, list } = shownList(records, filter, searching ? q : '', only, listPick.filter((x) => saved.includes(listKey(x))))
  // what had focus, so focus that the filter takes off the wall lands on a chip rather than the page
  const focused = useRef<Element | null>(null)
  useEffect(() => {
    const track = (e: FocusEvent) => (focused.current = e.target as Element)
    document.addEventListener('focusin', track)
    return () => document.removeEventListener('focusin', track)
  }, [])
  useEffect(() => {
    if (focused.current && !focused.current.isConnected && document.activeElement === document.body) wallFocus()?.focus()
  })
  // on phones the first row sits as far below the header as the title sits below the buttons; Cork's pins and Floating's
  // sleeves start lower in their slots than a rail does, so those two lose the header's margin and the rack's top padding
  const lowHang = hang === 'cork' || hang === 'float'

  useEffect(() => {
    document.title = title
  }, [title])
  const closeSearch = () => {
    setQuery('')
    setSearching(false)
    searchBtn.current?.focus()
  }

  return (
    <>
      <header className={`mb-8 flex flex-col gap-2 max-sm:gap-3 ${lowHang ? 'max-sm:mb-3' : 'max-sm:mb-4'}`}>
        {/* on phones the round buttons get their own row above the title, so the title has the full width */}
        <div className="flex items-start justify-between gap-6 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-4">
          {/* the display face sets its first letter in a little; pulled back so the letters start on the chips' edge.
              A single word too long for the line breaks rather than running off the page */}
          <h1 className="font-display text-ink -ms-[0.045em] min-w-0 text-[clamp(2.25rem,7vw,4.25rem)] leading-none font-extrabold tracking-wide text-balance break-words uppercase">
            {title}
          </h1>
          <TipGroup>
            <div className="flex shrink-0 items-center gap-2 max-sm:self-end">
              {gear}
              {records.length > 0 && (
                <Tip label="Search the wall">
                  <Button
                    ref={searchBtn}
                    size="icon-md"
                    variant="outline"
                    aria-label="Search the wall"
                    aria-expanded={searching}
                    aria-controls="wall-search"
                    className={ROUND}
                    onClick={() => (searching ? closeSearch() : setSearching(true))}
                  >
                    <SearchIcon />
                  </Button>
                </Tip>
              )}
              {onShare && list.length > 0 && (
                <Tip label="Share your wall">
                  <Button
                    size="icon-md"
                    variant="outline"
                    aria-label="Share your wall"
                    className={ROUND}
                    // out of the wall's records: streaming counts only once its chip is picked (#214)
                    onClick={() => onShare({ list, total: records.length - (on.includes('str') || listsOn.length ? 0 : n.str || 0), filtered: on.length > 0 || listsOn.length > 0 || syncOnly || seenOnly, searched: searching && !!q.trim() })}
                  >
                    <ShareIcon />
                  </Button>
                </Tip>
              )}
              {tools}
            </div>
          </TipGroup>
        </div>
        {/* the filters, the syncing chip after them and search under them, and Add a record held to the right edge under
            Settings (just "+" on phones) */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {/* centred on the round + beside it (36px on phones, 40 from sm up) */}
            <div className="on-photo flex flex-wrap items-center gap-1.5 py-0.5 sm:py-1">
              {records.length > 0 && (
                <ToggleGroup
                  multiple
                  aria-label="Show on the wall"
                  value={on}
                  onValueChange={(v) => setFilter(v as FKey[])}
                  className="flex-wrap gap-1.5"
                >
                  {FKEYS.filter((k) => n[k]).map((k) => (
                    <Tip key={k} label={k === 'own' || k === 'str' ? '' : `${n[k]} ${FLABEL[k]}`} narrow>
                      <Toggle
                        value={k}
                        className={buttonVariants({
                          variant: 'ghost',
                          size: 'sm',
                          // every chip has its outline, so the row has one left edge; a chip that's on gets a stronger one
                          className: 'bg-wall/70 text-ink-2 data-pressed:text-ink ring-border data-pressed:ring-border-emphasis gap-1.5 px-2.5! font-mono text-[0.8125rem] ring-1',
                        })}
                      >
                        {CHIP_TONE[k] && <i aria-hidden="true" className={`ring-border size-2.5 rounded-(--radius-4xs) ring-1 ${CHIP_TONE[k]}`} />}
                        <b className="text-ink font-medium">{n[k]}</b>{' '}
                        {/* owned and streaming have no swatch, so their names stay on phones */}
                        <span className={k === 'own' || k === 'str' ? '' : 'max-sm:sr-only'}>{FLABEL[k]}</span>
                      </Toggle>
                    </Tip>
                  ))}
                </ToggleGroup>
              )}
              {seenN > 0 && (
                <Tip label={`${seenN} wanted record${seenN === 1 ? '' : 's'} seen in a shop in the last ${RECENT_DAYS} days`} narrow>
                  <Toggle
                    data-slot="seen-chip"
                    pressed={seenOnly}
                    onPressedChange={setSeenPick}
                    className={sideChip}
                  >
                    <b className="text-ink font-medium">{seenN}</b>
                    <span>
                      <span className="sr-only"> record{seenN === 1 ? '' : 's'}</span> seen
                    </span>
                  </Toggle>
                </Tip>
              )}
              {syncingN > 0 && (
                // after the counts and apart from them: it narrows within them rather than adding to them, and isn't remembered
                <Toggle
                  data-slot="syncing-chip"
                  pressed={syncOnly}
                  onPressedChange={setSyncPick}
                  className={sideChip}
                >
                  <i aria-hidden="true" className="bg-brass motion-safe:animate-pulse-dot size-1.75 shrink-0 rounded-full" />
                  <b className="text-ink font-medium">{syncingN}</b>
                  <span>
                    <span className="sr-only"> record{syncingN === 1 ? '' : 's'}</span> syncing
                  </span>
                </Toggle>
              )}
              {/* the lists (#215): each shows every record on it, whatever its status. They start a row of their own under
                  the other chips and wrap onto more rows as they fill it; a long name ends in "…" */}
              {wallLists.length > 0 && (
                <ToggleGroup
                  multiple
                  aria-label="Lists"
                  value={listsOn.map((x) => wallLists.find((l) => l.name.toLowerCase() === x.toLowerCase())?.name ?? x)}
                  onValueChange={(v) => setListPick(v as string[])}
                  className="w-full flex-wrap gap-1.5 max-sm:gap-1"
                >
                  {/* on phones (#224) one icon says "lists" for the row, and the chips are shorter, tighter and smaller, so
                      about three times as many fit; the tap area reaches above and below the chip */}
                  <span data-slot="lists-icon" className="text-ink-2 inline-flex px-0.5 sm:hidden">
                    <ListIcon />
                  </span>
                  {wallLists.map((l) => {
                    const chip = (
                      <Toggle
                        key={l.name}
                        value={l.name}
                        data-slot="list-chip"
                        className={
                          sideChip +
                          ' relative max-w-full max-sm:h-7 max-sm:gap-1 max-sm:px-2! max-sm:font-sans max-sm:text-xs! max-sm:after:absolute max-sm:after:inset-x-0 max-sm:after:-inset-y-1' +
                          (onUnsaveList ? ' rounded-e-none bg-transparent pe-1! ring-0' : '')
                        }
                      >
                        <span className="inline-flex max-sm:hidden">
                          <ListIcon />
                        </span>
                        <b className="text-ink font-medium">{l.n}</b>
                        <span className="max-w-40 truncate max-sm:max-w-28">
                          <span className="sr-only"> on </span>
                          {l.name}
                        </span>
                      </Toggle>
                    )
                    // editors take a saved list off the wall with its × (#230): the list and its records stay, and search
                    // can save it again. The chip's outline goes round both, and the × reaches above and below it to tap
                    return !onUnsaveList ? (
                      chip
                    ) : (
                      <span
                        key={l.name}
                        className="bg-wall/70 ring-border has-data-pressed:ring-border-emphasis inline-flex max-w-full min-w-0 items-stretch rounded-sm ring-1"
                      >
                        {chip}
                        <button
                          type="button"
                          aria-label={`Take ${l.name} off the wall`}
                          onClick={() => onUnsaveList(l.name)}
                          className="text-ink-2 hover:text-ink relative inline-flex w-6 shrink-0 items-center justify-center rounded-e-sm after:absolute after:inset-x-0 after:-inset-y-1"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="size-3">
                            <path d="M6 6l12 12M18 6L6 18" />
                          </svg>
                        </button>
                      </span>
                    )
                  })}
                </ToggleGroup>
              )}
            </div>
            {searching && (
              <div role="search" id="wall-search" className="mt-3 flex max-w-md items-center gap-2">
                <Input
                  type="search"
                  aria-label="Search the wall"
                  placeholder="Title, artist, label or year"
                  autoFocus
                  autoComplete="off"
                  enterKeyHint="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && closeSearch()}
                  // Escape or the search button close it (and clear it), so not the browser's own × as well
                  className="flex-1 [&::-webkit-search-cancel-button]:appearance-none"
                />
              </div>
            )}
            {/* a list the search names can be saved to the wall as a chip (#230), editors only */}
            {searching && onSaveList && toSave.length > 0 && (
              <div data-slot="save-lists" className="text-ink-2 mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span>Save to the wall:</span>
                {toSave.map((l) => (
                  <Button key={l.name} size="sm" variant="ghost" className="-ms-1" aria-label={`Save ${l.name} to the wall`} onClick={() => onSaveList(l.name)}>
                    + {l.name}
                  </Button>
                ))}
              </div>
            )}
          </div>
          {onAdd && (
            <Tip label="Add a record" narrow>
              {/* on phones 36px to see, so a long title has room (#145), and 44px to tap */}
              <Button
                onClick={onAdd}
                className="ms-auto size-9 shrink-0 rounded-full p-0 max-sm:after:absolute max-sm:after:-inset-1 sm:h-10 sm:w-auto sm:px-4"
              >
                <PlusIcon />
                <span className="max-sm:sr-only">Add a record</span>
              </Button>
            </Tip>
          )}
        </div>
      </header>

      {!records.length ? (
        welcome || (
          <p className="on-photo text-ink-2 bg-wall/70 border-border-emphasis max-w-xl rounded-(--radius-xs) border border-dashed px-5 py-7 text-sm">
            {onAdd ? "Nothing hanging yet. Add a record you own, or one you're hunting for." : 'Nothing hanging yet.'}
          </p>
        )
      ) : !list.length ? (
        <div className="on-photo text-ink-2 flex flex-wrap items-center gap-3 text-sm">
          <span>
            {seenOnly && !syncOnly
              ? q.trim() && searching
                ? `Nothing seen lately matches “${q}”${on.length ? ' with this filter' : ''}.`
                : 'Nothing seen lately with this filter.'
              : syncOnly
              ? q.trim() && searching
                ? `Nothing syncing matches “${q}”${on.length ? ' with this filter' : ''}.`
                : 'Nothing syncing with this filter.'
              : searching && q.trim()
              ? `Nothing on the wall matches “${q}”${on.length || listsOn.length ? ' with this filter' : ''}.`
              : listsOn.length
              ? // a list picked with counts none of its records have (#215)
                `Nothing on ${listsOn.length > 1 ? 'these lists' : 'this list'} with this filter.`
              : // everything is streaming, which stays off the wall until its chip is picked (#214)
                'Only streaming records so far. Pick streaming to see them.'}
          </span>
        </div>
      ) : (
        <ul className={`rack ${lowHang ? 'max-sm:pt-0' : ''}`} data-hang={hang} aria-label="Records">
          {list.map((r) => (
            <Sleeve
              key={r.id}
              id={r.id}
              title={r.title || 'Untitled'}
              artist={r.artist || ''}
              meta={[r.year, r.label].filter(Boolean).join(' · ')}
              cover={coverUrl(r)}
              hue={hueOf(r)}
              tagText={hangTag(r)?.text ?? ''}
              tagTone={hangTag(r)?.tone ?? 'paper'}
              looking={busy(r)}
              example={!!r.example}
              stream={kindOf(r) === 'stream'}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
    </>
  )
}
