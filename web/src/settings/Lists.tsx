import { useState } from 'react'
import { Button } from '@appica/ui-react/button'
import { Fieldset, FieldsetLegend } from '@appica/ui-react/fieldset'
import { Input } from '@appica/ui-react/input'
import { allLists, LIST_MAX, listKey, listName, onList, removeListPatch, renameListPatch, renameSaved, saveList, savedLists, unsaveList } from '../model/lists'
import { searchListsOf } from '../model/filter'
import { ListIcon } from '../wall/Wall'
import type { Rec } from '../model/record'
import { useRuntime } from '../runtime/runtime'
import { Confirm } from '../sheet/Confirm'

// Settings' lists (#215): each list, to pin to the wall as a chip or unpin (#230), and behind Edit,
// to rename or delete. A list is only its name on its records, so renaming and deleting write each of them; deleting takes
// the name off and never removes a record. A pinned list stays pinned when renamed, and stops being pinned when deleted.
// A list that updates itself (#253) sits among them with a search icon: renaming or deleting it changes only its setting
export function ListsSection() {
  const { records, mutate, settings, saveSettings } = useRuntime()
  const searches = searchListsOf(settings)
  const lists = [...allLists(records).map((l) => ({ ...l, search: false })), ...searches.map((x) => ({ name: x.name, n: 0, search: true }))].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }),
  )
  const isSearch = (name: string) => searches.some((x) => listKey(x.name) === listKey(name))
  const saved = savedLists(settings)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  // one write per record on the list; says if any didn't save, so trying again finishes it
  const each = async (name: string, fn: (latest: Rec) => Record<string, unknown> | null, done: string) => {
    setBusy(true)
    let failed = 0
    for (const r of records.filter((x) => !x.deleted && onList(x, name))) if (!(await mutate(r.id, fn))) failed++
    setBusy(false)
    setMsg(failed ? `${failed} record${failed > 1 ? 's' : ''} didn't save. Try again.` : done)
  }
  const rename = (from: string) => {
    const to = listName(draft)
    setEditing(null)
    if (!to || to === from) return
    // a list that updates itself keeps a name of its own: no other list can take it, and it can't take another's
    if (listKey(to) !== listKey(from) && (isSearch(from) || isSearch(to)) && lists.some((l) => listKey(l.name) === listKey(to)))
      return setMsg(`There's a list called ${to}.`)
    if (saved.includes(from.toLowerCase())) saveSettings({ savedLists: renameSaved(saved, from, to) })
    if (isSearch(from)) {
      saveSettings({ searchLists: searches.map((x) => (listKey(x.name) === listKey(from) ? { ...x, name: to } : x)) })
      return setMsg(`Renamed to ${to}.`)
    }
    each(from, (latest) => renameListPatch(latest, from, to), `Renamed to ${to}.`)
  }

  return (
    <Fieldset>
      <FieldsetLegend>Lists</FieldsetLegend>
      {!lists.length ? (
        <p className="text-foreground-muted text-sm">No lists yet. Put a record on one in its Edit.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lists.map((l) => {
            const pinned = saved.includes(l.name.toLowerCase())
            return editing === l.name ? (
              <li key={l.name}>
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    rename(l.name)
                  }}
                >
                  <Input aria-label={`Name of ${l.name}`} autoFocus maxLength={LIST_MAX} value={draft} onChange={(e) => setDraft(e.target.value)} className="min-w-40 flex-1" />
                  <Button type="submit" size="sm" disabled={!listName(draft)}>
                    Save
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete ${l.name}`}
                    onClick={() => {
                      setEditing(null)
                      setDeleting(l.name)
                    }}
                  >
                    Delete…
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </form>
              </li>
            ) : (
              // the buttons sit close, and Edit's text meets the sheet's edge; no count (#233)
              <li key={l.name} className="flex items-center gap-x-1">
                <span className="text-foreground-intense flex min-w-0 flex-1 items-center gap-1.5 break-words">
                  {l.search && (
                    <span title="Updates itself from a search" className="text-foreground-muted inline-flex">
                      <ListIcon search />
                    </span>
                  )}
                  {l.name}
                </span>
                {/* Pin in the accent's outline, Unpin quiet, so the two read apart at a glance; one width for both, so the
                    rows line up */}
                <Button
                  size="sm"
                  variant={pinned ? 'ghost' : 'primary-outline'}
                  className="w-18"
                  aria-label={`${pinned ? 'Unpin' : 'Pin'} ${l.name}`}
                  onClick={() => saveSettings({ savedLists: pinned ? unsaveList(saved, l.name) : saveList(saved, l.name) })}
                >
                  {pinned ? 'Unpin' : 'Pin'}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="-me-3"
                  disabled={busy}
                  aria-label={`Edit ${l.name}`}
                  onClick={() => {
                    setDraft(l.name)
                    setEditing(l.name)
                    setMsg('')
                  }}
                >
                  Edit
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      <p role="status" className={msg ? 'text-foreground-muted text-sm' : 'sr-only'}>
        {msg}
      </p>
      <Confirm
        open={deleting !== null}
        title={`Delete the list ${deleting}? Its records stay on the wall.`}
        yes="Delete list"
        onYes={() => {
          const name = deleting!
          if (saved.includes(name.toLowerCase())) saveSettings({ savedLists: unsaveList(saved, name) })
          if (isSearch(name)) {
            saveSettings({ searchLists: searches.filter((x) => listKey(x.name) !== listKey(name)) })
            return setMsg(`Deleted ${name}. Its records are still on the wall.`)
          }
          each(name, (latest) => removeListPatch(latest, name), `Deleted ${name}. Its records are still on the wall.`)
        }}
        onClose={() => setDeleting(null)}
      />
    </Fieldset>
  )
}
