import { z } from '@medusajs/framework/zod'

/** A guest's favourites from the browser: at most 500 product ids. */
export const StoreCatalogVisible = z
  .object({ product_ids: z.array(z.string().trim().min(1).max(100)).max(500) })
  .strict()
export type StoreCatalogVisibleType = z.infer<typeof StoreCatalogVisible>
