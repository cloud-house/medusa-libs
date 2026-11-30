import { type OrderListRow, shipmentsOf, toAccountOrderListItem } from '../order-list'

const NOW = new Date('2026-10-20T10:00:00Z')

describe('toAccountOrderListItem', () => {
  it('status z pól Medusy, pozycje w kolejności, tytuł produktu', () => {
    expect(
      toAccountOrderListItem(
        {
          id: 'order_1',
          display_id: 1042,
          created_at: new Date('2026-10-14T10:00:00Z'),
          total: 2348.4,
          status: 'pending',
          payment_status: 'captured',
          fulfillment_status: 'shipped',
          items: [
            {
              title: 'M',
              product_title: 'Kurtka Trail',
              thumbnail: 'https://x/a.webp',
              quantity: 1,
            },
            { title: 'Standard', product_title: null, thumbnail: null, quantity: 2 },
          ],
        },
        30,
        NOW,
      ),
    ).toEqual({
      id: 'order_1',
      display_id: 1042,
      created_at: '2026-10-14T10:00:00.000Z',
      total: 2348.4,
      status: 'shipped',
      items: [
        { title: 'Kurtka Trail', thumbnail: 'https://x/a.webp', quantity: 1 },
        { title: 'Standard', thumbnail: null, quantity: 2 },
      ],
      returnable: false,
    })
  })
})

describe('toAccountOrderListItem – total after a return', () => {
  const listed = (over: Partial<OrderListRow>) =>
    toAccountOrderListItem(
      {
        id: 'order_1',
        display_id: 1042,
        created_at: '2026-10-14T10:00:00.000Z',
        total: 493.99,
        status: 'pending',
        payment_status: 'captured',
        fulfillment_status: 'shipped',
        items: [],
        ...over,
      },
      30,
      NOW,
    ).total

  it('nothing received back: the total as Medusa has it', () => {
    expect(listed({ total: 493.99 })).toBe(493.99)
    expect(listed({ total: '493.99', return_received_total: 0, return_dismissed_total: 0 })).toBe(
      493.99,
    )
  })

  it('everything received back: Medusa leaves only the delivery, the list shows what was paid', () => {
    expect(listed({ total: 16.99, return_received_total: 477 })).toBe(493.99)
  })

  it('a refund booked as a credit line is put back: the delivery refunded after a full return', () => {
    expect(listed({ total: 0, return_received_total: 477, credit_line_total: 16.99 })).toBe(493.99)
    expect(listed({ total: '0', credit_line_total: '493.99' })).toBe(493.99)
  })

  it('a partial return and a dismissed piece are put back too', () => {
    expect(listed({ total: 404.99, return_received_total: 89 })).toBe(493.99)
    expect(listed({ total: 315.99, return_received_total: 89, return_dismissed_total: 89 })).toBe(
      493.99,
    )
  })
})

describe('toAccountOrderListItem – returnable', () => {
  const shippedYesterday = {
    shipped_at: '2026-10-19T09:00:00.000Z',
    delivered_at: null,
    canceled_at: null,
  }

  function order(over: Partial<OrderListRow> = {}): OrderListRow {
    return {
      id: 'order_1',
      display_id: 1042,
      created_at: '2026-10-14T10:00:00.000Z',
      total: 100,
      status: 'pending',
      payment_status: 'captured',
      fulfillment_status: 'shipped',
      fulfillments: [shippedYesterday],
      items: [
        {
          title: 'Standard',
          product_title: 'Czapka',
          thumbnail: null,
          quantity: 1,
          detail: { quantity: 1, shipped_quantity: 1 },
        },
      ],
      ...over,
    }
  }

  const returnable = (row: OrderListRow, days = 30) =>
    toAccountOrderListItem(row, days, NOW).returnable

  it('shipped yesterday, nothing requested: returnable', () => {
    expect(returnable(order())).toBe(true)
  })

  it('an order not placed in the shop is not returnable – the page would only say to write', () => {
    expect(returnable(order({ shopOrder: false }))).toBe(false)
    expect(returnable(order({ shopOrder: true }))).toBe(true)
  })

  it('every piece already requested for return: not returnable', () => {
    const row = order({
      items: [
        {
          title: 'Standard',
          product_title: 'Czapka',
          thumbnail: null,
          quantity: 1,
          detail: { quantity: 1, shipped_quantity: 1, return_requested_quantity: 1 },
        },
      ],
    })

    expect(returnable(row)).toBe(false)
  })

  it('one item left among the items: returnable', () => {
    const row = order({
      items: [
        {
          title: 'Standard',
          product_title: 'Czapka',
          thumbnail: null,
          quantity: 1,
          detail: { quantity: 1, shipped_quantity: 1, return_requested_quantity: 1 },
        },
        {
          title: "10'",
          product_title: 'Szalik',
          thumbnail: null,
          quantity: 1,
          detail: { quantity: 1, shipped_quantity: 1 },
        },
      ],
    })

    expect(returnable(row)).toBe(true)
  })

  it('not shipped yet: not returnable', () => {
    expect(returnable(order({ fulfillments: [] }))).toBe(false)
    expect(
      returnable(
        order({
          fulfillments: [{ shipped_at: null, delivered_at: null, canceled_at: null }],
          items: [
            {
              title: 'Standard',
              product_title: 'Czapka',
              thumbnail: null,
              quantity: 1,
              detail: { quantity: 1, shipped_quantity: 0 },
            },
          ],
        }),
      ),
    ).toBe(false)
  })

  it('the window is over: not returnable', () => {
    const old = { shipped_at: '2026-09-01T09:00:00.000Z', delivered_at: null, canceled_at: null }

    expect(returnable(order({ fulfillments: [old] }))).toBe(false)
    expect(returnable(order({ fulfillments: [old] }), 60)).toBe(true)
  })

  it('canceled order: not returnable', () => {
    expect(returnable(order({ status: 'canceled' }))).toBe(false)
    expect(returnable(order({ canceled_at: '2026-10-19T10:00:00.000Z' }))).toBe(false)
  })

  it('a row without fulfillments or detail (not read for returns): not returnable', () => {
    expect(returnable(order({ fulfillments: undefined, items: [] }))).toBe(false)
  })
})

describe('shipmentsOf', () => {
  it('numery przesyłek z etykiet wysłanych realizacji, bez anulowanych i pustych numerów', () => {
    expect(
      shipmentsOf([
        {
          canceled_at: null,
          shipped_at: '2026-10-15T09:00:00.000Z',
          labels: [
            { tracking_number: '6200123', tracking_url: 'https://inpost.pl/sledzenie?n=6200123' },
            { tracking_number: '', tracking_url: null },
          ],
        },
        {
          canceled_at: '2026-10-15',
          shipped_at: '2026-10-15T09:00:00.000Z',
          labels: [{ tracking_number: 'X1', tracking_url: null }],
        },
        { canceled_at: null, shipped_at: '2026-10-15T09:00:00.000Z', labels: null },
      ]),
    ).toEqual([
      { tracking_number: '6200123', tracking_url: 'https://inpost.pl/sledzenie?n=6200123' },
    ])
  })

  it('link, który nie jest adresem http(s) (panel wysyła "#"), znika – numer zostaje', () => {
    expect(
      shipmentsOf([
        {
          canceled_at: null,
          shipped_at: '2026-10-15T09:00:00.000Z',
          labels: [
            { tracking_number: '0000123', tracking_url: '#' },
            { tracking_number: '0000124', tracking_url: 'javascript:alert(1)' },
          ],
        },
      ]),
    ).toEqual([
      { tracking_number: '0000123', tracking_url: null },
      { tracking_number: '0000124', tracking_url: null },
    ])
  })

  it('realizacja z etykietą, ale jeszcze nie wysłana – bez numeru', () => {
    expect(
      shipmentsOf([
        {
          canceled_at: null,
          shipped_at: null,
          labels: [{ tracking_number: '0000123', tracking_url: null }],
        },
        { canceled_at: null, labels: [{ tracking_number: '0000124', tracking_url: null }] },
      ]),
    ).toEqual([])
  })

  it('bez wysyłek – pusta lista', () => {
    expect(shipmentsOf(null)).toEqual([])
  })
})
