import { useState } from 'react'
import { Button } from '@appica/ui-react/button'
import { Fieldset, FieldsetLegend } from '@appica/ui-react/fieldset'
import { Input } from '@appica/ui-react/input'
import { allLists, LIST_MAX, listName, onList, removeListPatch, renameListPatch, renameSaved, saveList, savedLists, unsaveList } from '../model/lists'
import type { Rec } from '../model/record'
import { useRuntime } from '../runtime/runtime'
import { Confirm } from '../sheet/Confirm'

// Settings' lists (#215): each with how many records are on it (the count first, as on the chips), to pin to the wall as a chip or unpin (#230), and behind Edit,
// to rename or delete. A list is only its name on its records, so renaming and deleting write each of them; deleting takes
// the name off and never removes a record. A pinned list stays pinned when renamed, and stops being pinned when deleted
export function ListsSection() {
  const { records, mutate, settings, saveSettings } = useRuntime()
  const lists = allLists(records)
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
    if (saved.includes(from.toLowerCase())) saveSettings({ savedLists: renameSaved(saved, from, to) })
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
              // the count first, as on the wall's chips, in a column so the names line up; the buttons sit close, and Edit's
              // text meets the sheet's edge
              <li key={l.name} className="flex items-center gap-x-1">
                <span className="text-foreground-muted w-7 shrink-0 font-mono text-sm tabular-nums">
                  {l.n}
                  <span className="sr-only"> on</span>
                </span>
                <span className="text-foreground-intense min-w-0 flex-1 break-words">{l.name}</span>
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
          each(name, (latest) => removeListPatch(latest, name), `Deleted ${name}. Its records are still on the wall.`)
        }}
        onClose={() => setDeleting(null)}
      />
    </Fieldset>
  )
}
