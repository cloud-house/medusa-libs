import {
  type AccountOrderDetail,
  type AccountOrderListItem,
  isReturnEligible,
  orderStatus,
  returnableQuantity,
  returnWindowStart,
} from '@cloud-house/commerce-rules'
import { paidTotal } from '@cloud-house/medusa-checkout-pl'
import { quantitiesOf } from '@cloud-house/medusa-returns'
import { httpUrl } from './http-url'

export interface OrderListRow {
  id: string
  display_id: number | string
  created_at: Date | string
  total: number | string
  /** Medusa leaves the pieces received back or dismissed out of `total`; these two are their share. */
  return_received_total?: number | string | null
  return_dismissed_total?: number | string | null
  /** Refunds booked as credit lines, which Medusa takes off `total` too. */
  credit_line_total?: number | string | null
  /**
   * Placed in the shop (has an `order_cart` link), not a draft order converted in the admin; the
   * list route sets it. Only `false` blocks a return – a row of a plain list read has no such field.
   */
  shopOrder?: boolean
  status: string
  payment_status: string
  fulfillment_status: string
  canceled_at?: Date | string | null
  /** The dates that open the return window; the row of a plain list read has none. */
  fulfillments?:
    | ({
        shipped_at?: Date | string | null
        delivered_at?: Date | string | null
        canceled_at?: Date | string | null
      } | null)[]
    | null
  items?:
    | ({
        title?: string | null
        product_title?: string | null
        thumbnail?: string | null
        quantity?: number | string | null
        /** Medusa's `detail` with the shipped and returned quantities. */
        detail?: unknown
      } | null)[]
    | null
}

/** Something shipped, still inside the window and with a piece left to return. */
function returnable(order: OrderListRow, days: number, now: Date): boolean {
  const start = returnWindowStart(
    (order.fulfillments ?? []).flatMap((fulfillment) =>
      fulfillment
        ? [
            {
              shippedAt: fulfillment.shipped_at ?? null,
              deliveredAt: fulfillment.delivered_at ?? null,
              canceledAt: fulfillment.canceled_at ?? null,
            },
          ]
        : [],
    ),
  )
  const canceled = order.status === 'canceled' || Boolean(order.canceled_at)
  return (
    order.shopOrder !== false &&
    isReturnEligible({ start, days, now, canceled }) &&
    (order.items ?? []).some((item) => item && returnableQuantity(quantitiesOf(item.detail)) > 0)
  )
}

/** One row of the account order list; `days` is the length of the return window. */
export function toAccountOrderListItem(
  order: OrderListRow,
  days: number,
  now: Date,
): AccountOrderListItem {
  return {
    id: order.id,
    display_id: Number(order.display_id),
    created_at: new Date(order.created_at).toISOString(),
    // What the customer paid, also when pieces were received back since.
    total: paidTotal(order),
    status: orderStatus(order),
    items: (order.items ?? []).flatMap((item) =>
      item
        ? [
            {
              title: item.product_title || item.title || '',
              thumbnail: item.thumbnail ?? null,
              quantity: Number(item.quantity ?? 0),
            },
          ]
        : [],
    ),
    returnable: returnable(order, days, now),
  }
}

type FulfillmentRow = {
  canceled_at?: Date | string | null
  shipped_at?: Date | string | null
  labels?: ({ tracking_number?: string | null; tracking_url?: string | null } | null)[] | null
} | null

/**
 * Parcel numbers of the shipped fulfillments (Medusa labels). A fulfillment that already has its
 * label but was not picked up yet (`shipped_at` empty) shows no number. A link that
 * is not an http(s) address (the admin's `#` placeholder) is dropped: the number shows without one.
 */
export function shipmentsOf(
  fulfillments: FulfillmentRow[] | null | undefined,
): AccountOrderDetail['shipments'] {
  return (fulfillments ?? []).flatMap((fulfillment) =>
    !fulfillment || fulfillment.canceled_at || !fulfillment.shipped_at
      ? []
      : (fulfillment.labels ?? []).flatMap((label) =>
          label?.tracking_number?.trim()
            ? [
                {
                  tracking_number: label.tracking_number.trim(),
                  tracking_url: httpUrl(label.tracking_url),
                },
              ]
            : [],
        ),
  )
}
