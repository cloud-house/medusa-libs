// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { analyticsItem } from '../ecommerce'
import type { AnalyticsItem } from '../types'
import { ListViewEvent } from './ListViewEvent'
import { TrackEvent } from './TrackEvent'
import { consent, NONE, Provider, render } from './test-render'

type Entry = { event?: string; ecommerce?: { items?: { item_id: string; index?: number }[] } }
const events = (name: string) =>
  ((window as unknown as { dataLayer?: Entry[] }).dataLayer ?? []).filter(
    (entry) => entry?.event === name,
  )

const GRANTED = { analytics: true, marketing: false }
const items = (ids: string[], offset = 0): AnalyticsItem[] =>
  ids.map((id, position) => ({
    ...analyticsItem({ id, name: 'Kurtka Trail' }, 1899, 1),
    index: offset + position,
  }))

beforeEach(() => {
  ;(window as unknown as { dataLayer?: unknown[] }).dataLayer = []
  localStorage.clear()
  document.body.innerHTML = ''
})

describe('TrackEvent', () => {
  const event = consent.viewItem(items(['v1'])[0] as AnalyticsItem)

  it('sends the event once on mount, not on a re-render', async () => {
    const screen = await render(
      <Provider initial={GRANTED}>
        <TrackEvent event={event} />
      </Provider>,
    )
    await screen.rerender(
      <Provider initial={GRANTED}>
        <TrackEvent event={event} />
      </Provider>,
    )
    expect(events('view_item')).toHaveLength(1)
  })

  it('no consent → nothing sent and no purchase marker', async () => {
    await render(
      <Provider initial={NONE}>
        <TrackEvent event={event} once="order_1" />
      </Provider>,
    )
    expect(events('view_item')).toHaveLength(0)
    expect(localStorage.length).toBe(0)
  })

  it('`once`: a second visit with the same key sends nothing', async () => {
    const first = await render(
      <Provider initial={GRANTED}>
        <TrackEvent event={event} once="order_1" />
      </Provider>,
    )
    await first.unmount()
    await render(
      <Provider initial={GRANTED}>
        <TrackEvent event={event} once="order_1" />
      </Provider>,
    )
    expect(events('view_item')).toHaveLength(1)
  })

  it('a null event (failed build) sends nothing', async () => {
    await render(
      <Provider initial={GRANTED}>
        <TrackEvent event={null} />
      </Provider>,
    )
    expect(events('view_item')).toHaveLength(0)
  })
})

describe('ListViewEvent', () => {
  const list = (ids: string[], query = '', offset = 0) => (
    <Provider initial={GRANTED}>
      <ListViewEvent listId="/kurtki" listName="Kurtki" query={query} items={items(ids, offset)} />
    </Provider>
  )
  const lastIds = () =>
    events('view_item_list')
      .at(-1)
      ?.ecommerce?.items?.map((i) => [i.item_id, i.index])

  it('entry, "show more" (only new), same set (nothing), filter (all)', async () => {
    const screen = await render(list(['v1', 'v2']))
    expect(lastIds()).toEqual([
      ['v1', 0],
      ['v2', 1],
    ])
    await screen.rerender(list(['v1', 'v2', 'v3', 'v4']))
    expect(events('view_item_list')).toHaveLength(2)
    expect(lastIds()).toEqual([
      ['v3', 2],
      ['v4', 3],
    ])
    await screen.rerender(list(['v1', 'v2', 'v3', 'v4']))
    expect(events('view_item_list')).toHaveLength(2)
    await screen.rerender(list(['v5', 'v6'], 'marka=x'))
    expect(events('view_item_list')).toHaveLength(3)
    expect(lastIds()).toEqual([
      ['v5', 0],
      ['v6', 1],
    ])
  })

  it('another query that keeps the first items is a new list – all items, not only new ones', async () => {
    const screen = await render(list(['v1', 'v2']))
    await screen.rerender(list(['v1', 'v2', 'v3'], 'dostepne=1'))
    expect(events('view_item_list')).toHaveLength(2)
    expect(lastIds()?.map(([id]) => id)).toEqual(['v1', 'v2', 'v3'])
  })
})
