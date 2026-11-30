import type { VisibleProductsResponse } from '@cloud-house/commerce-rules'
import type { MedusaResponse, MedusaStoreRequest } from '@medusajs/framework/http'
import { visibleProductIds } from '../../../../lib/visible-products'
import type { StoreCatalogVisibleType } from './validators'

/** A guest's favourites from the browser: which products the shop still shows. */
export async function POST(
  req: MedusaStoreRequest<StoreCatalogVisibleType>,
  res: MedusaResponse<VisibleProductsResponse>,
) {
  res.json({
    product_ids: await visibleProductIds(
      req.scope,
      req.validatedBody.product_ids,
      req.publishable_key_context?.sales_channel_ids ?? [],
    ),
  })
}
