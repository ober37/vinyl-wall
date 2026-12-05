import { Button } from '@appica/ui-react/button'
import { Fieldset, FieldsetLegend } from '@appica/ui-react/fieldset'
import { allLists, saveList, savedLists, unsaveList } from '../model/lists'
import { useRuntime } from '../runtime/runtime'

// Settings' lists (#215): each with how many records are on it, to pin to the wall as a chip or unpin (#230). Search can pin
// one too, and the chip's × unpins it
export function ListsSection() {
  const { records, settings, saveSettings } = useRuntime()
  const lists = allLists(records)
  const saved = savedLists(settings)
  return (
    <Fieldset>
      <FieldsetLegend>Lists</FieldsetLegend>
      {!lists.length ? (
        <p className="text-foreground-muted text-sm">No lists yet. Put a record on one in its Edit.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {lists.map((l) => {
            const pinned = saved.includes(l.name.toLowerCase())
            return (
              <li key={l.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-foreground-intense min-w-0 flex-1 break-words">
                  {l.name}{' '}
                  <span className="text-foreground-muted text-sm whitespace-nowrap">
                    · {l.n} record{l.n > 1 ? 's' : ''}
                    {pinned && ' · pinned'}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`${pinned ? 'Unpin' : 'Pin'} ${l.name}`}
                  onClick={() => saveSettings({ savedLists: pinned ? unsaveList(saved, l.name) : saveList(saved, l.name) })}
                >
                  {pinned ? 'Unpin' : 'Pin'}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </Fieldset>
  )
}
