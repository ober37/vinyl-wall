import { useState } from 'react'
import { Button } from '@appica/ui-react/button'
import { Fieldset, FieldsetLegend } from '@appica/ui-react/fieldset'
import { Input } from '@appica/ui-react/input'
import { addListPatch, allLists, LIST_MAX, listName, listsOf, onList, removeListPatch } from '../model/lists'
import type { Rec } from '../model/record'
import { useRuntime } from '../runtime/runtime'

// Edit mode's lists (#215): the record's, each with a way off it; the wall's other lists, a tap each to join; and a new one
// by name. Each change saves at once, like a status move
export function ListsEdit({ r, onSaved }: { r: Rec; onSaved: (msg: string) => void }) {
  const { records, mutate } = useRuntime()
  const [name, setName] = useState('')
  const mine = listsOf(r)
  const others = allLists(records).filter((l) => !onList(r, l.name))
  const save = (fn: (latest: Rec) => Record<string, unknown> | null) => mutate(r.id, fn).then((ok) => ok && onSaved('Saved'))
  const add = (n: string) => save((latest) => addListPatch(latest, n))
  return (
    <Fieldset>
      <FieldsetLegend>Lists</FieldsetLegend>
      {mine.length > 0 && (
        <ul aria-label="On these lists" className="flex flex-wrap gap-2">
          {mine.map((x) => (
            <li key={x} className="bg-background-muted text-foreground-intense flex items-center gap-1 rounded-full ps-3 text-sm">
              {x}
              <Button size="icon-sm" variant="ghost" className="rounded-full" aria-label={`Take it off ${x}`} onClick={() => save((latest) => removeListPatch(latest, x))}>
                ×
              </Button>
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <div role="group" aria-label="Add to a list" className="flex flex-wrap gap-2">
          {others.map((l) => (
            <Button key={l.name} size="sm" variant="outline" onClick={() => add(l.name)}>
              + {l.name}
            </Button>
          ))}
        </div>
      )}
      <form
        className="flex max-w-sm gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!listName(name)) return
          add(name)
          setName('')
        }}
      >
        <Input aria-label="New list" placeholder="A new list, e.g. Best of 2026" maxLength={LIST_MAX} value={name} onChange={(e) => setName(e.target.value)} className="flex-1" />
        <Button type="submit" size="sm" variant="outline" disabled={!listName(name)}>
          Add
        </Button>
      </form>
    </Fieldset>
  )
}
