import type { MedusaContainer } from '@medusajs/framework/types'
import type { ReturnOrder } from '../types'
import { returnsOptions } from './plugin-options'

/**
 * The order as returns see it, from the `resolveOrder` option the shop gave this plugin – for
 * other plugins (e.g. the account order detail) that show return state without a second reader.
 * `null` when there is no such order.
 */
export async function resolveReturnOrder(
  container: Pick<MedusaContainer, 'resolve'>,
  orderId: string,
): Promise<ReturnOrder | null> {
  return returnsOptions(container).resolveOrder(container as MedusaContainer, orderId)
}
