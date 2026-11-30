import { type AccountOrderResponse, orderStatus } from '@cloud-house/commerce-rules'
import { ownOrder } from '@cloud-house/medusa-accounts'
import { readOrderDetail, toOrderSummary } from '@cloud-house/medusa-checkout-pl'
import {
  accountInvoice,
  FAKTUROWNIA_MODULE,
  type FakturowniaModuleService,
  invoiceEnabled,
} from '@cloud-house/medusa-fakturownia'
import { loadReturnPolicy, resolveReturnOrder, toReturnInfo } from '@cloud-house/medusa-returns'
import type { AuthenticatedMedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { shipmentsOf } from '../../../../../lib/order-list'

/** The confirmation view of the customer's own order plus status, parcels, invoice and returns. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id as string
  const found = await ownOrder(req)
  if (!found) {
    res.status(404).json({ type: 'not_found', message: 'Nie znaleziono zamówienia.' })
    return
  }
  const row = await readOrderDetail(req.scope, orderId, [
    'status',
    'fulfillments.canceled_at',
    'fulfillments.shipped_at',
    'fulfillments.labels.tracking_number',
    'fulfillments.labels.tracking_url',
  ])
  // Without Fakturownia keys no download either – the account shows no invoice.
  const invoice = invoiceEnabled(process.env)
    ? await req.scope.resolve<FakturowniaModuleService>(FAKTUROWNIA_MODULE).findByOrder(orderId)
    : null
  const [returnOrder, policy] = await Promise.all([
    resolveReturnOrder(req.scope, orderId),
    loadReturnPolicy(req.scope),
  ])
  if (!returnOrder) {
    res.status(404).json({ type: 'not_found', message: 'Nie znaleziono zamówienia.' })
    return
  }
  const summary = await toOrderSummary(
    req.scope,
    { id: found.id, display_id: Number(found.display_id) },
    row,
  )
  res.json({
    order: {
      ...summary,
      status: orderStatus({
        status: String(row.status ?? ''),
        payment_status: String(row.payment_status ?? ''),
        fulfillment_status: String(row.fulfillment_status ?? ''),
      }),
      shipments: shipmentsOf(row.fulfillments as Parameters<typeof shipmentsOf>[0]),
      invoice: accountInvoice(invoice),
      returns: toReturnInfo(returnOrder, policy.days, new Date()),
    },
  } satisfies AccountOrderResponse)
}
