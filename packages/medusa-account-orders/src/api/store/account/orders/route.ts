import type { AccountOrdersResponse } from '@cloud-house/commerce-rules'
import { loadReturnPolicy } from '@cloud-house/medusa-returns'
import type { AuthenticatedMedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import type { MedusaContainer } from '@medusajs/framework/types'
import { ContainerRegistrationKeys } from '@medusajs/framework/utils'
import { getOrdersListWorkflow } from '@medusajs/medusa/core-flows'
import { type OrderListRow, toAccountOrderListItem } from '../../../../lib/order-list'

const FIELDS = [
  'id',
  'display_id',
  'created_at',
  'total',
  'return_received_total',
  'return_dismissed_total',
  'credit_line_total',
  'status',
  'canceled_at',
  'fulfillments.shipped_at',
  'fulfillments.delivered_at',
  'fulfillments.canceled_at',
  'items.title',
  'items.product_title',
  'items.thumbnail',
  'items.quantity',
  'items.detail.quantity',
  'items.detail.shipped_quantity',
  'items.detail.return_requested_quantity',
  'items.detail.return_received_quantity',
  'items.detail.return_dismissed_quantity',
]

/** The ids among `orderIds` that were placed in the shop (have an `order_cart` link). */
async function shopOrderIds(scope: MedusaContainer, orderIds: string[]): Promise<Set<string>> {
  if (!orderIds.length) return new Set()
  const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: 'order_cart',
    fields: ['order_id'],
    filters: { order_id: orderIds },
  })
  return new Set((data as unknown as { order_id: string }[]).map((link) => link.order_id))
}

/** The account order list – newest first, at most 100. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const [{ result }, policy] = await Promise.all([
    getOrdersListWorkflow(req.scope).run({
      input: {
        fields: FIELDS,
        variables: {
          filters: { customer_id: req.auth_context.actor_id, is_draft_order: false },
          order: { created_at: 'DESC' },
          take: 100,
          skip: 0,
        },
      },
    }),
    loadReturnPolicy(req.scope),
  ])
  const rows = (Array.isArray(result) ? result : result.rows) as unknown as OrderListRow[]
  const shopOrders = await shopOrderIds(
    req.scope,
    rows.map((row) => row.id),
  )
  const now = new Date()
  res.json({
    orders: rows.map((row) =>
      toAccountOrderListItem({ ...row, shopOrder: shopOrders.has(row.id) }, policy.days, now),
    ),
  } satisfies AccountOrdersResponse)
}
