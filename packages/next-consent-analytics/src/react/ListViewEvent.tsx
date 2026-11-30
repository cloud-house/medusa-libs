import { useEffect, useRef } from 'react'
import { viewItemList } from '../ecommerce'
import type { AnalyticsItem } from '../types'
import { useConsent } from './ConsentProvider'

/**
 * `view_item_list` of a product list: on entry all items, after "show more" (same query, same
 * first items) – only the new batch, after a filter or sort – everything, also when the first
 * items did not change. The same set (re-render after the decision is stored) sends nothing.
 */
export function ListViewEvent({
  listId,
  listName,
  query,
  items,
}: {
  listId: string
  listName: string
  /** List query without the page parameter – another query is a new list. */
  query: string
  items: AnalyticsItem[]
}) {
  const { track } = useConsent()
  const sent = useRef<{ listId: string; query: string; ids: string[] } | null>(null)

  useEffect(() => {
    const ids = items.map((entry) => entry.item_id)
    const last = sent.current
    const previous = last?.listId === listId && last.query === query ? last.ids : null
    if (previous && previous.length === ids.length && previous.every((id, i) => ids[i] === id)) {
      return
    }
    const fresh = previous?.every((id, i) => ids[i] === id) ? items.slice(previous.length) : items
    sent.current = { listId, query, ids }
    if (fresh.length) track(viewItemList(listId, listName, fresh))
  }, [listId, listName, query, items, track])

  return null
}
