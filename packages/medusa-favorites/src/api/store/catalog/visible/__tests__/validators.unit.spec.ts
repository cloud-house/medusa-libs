import { StoreCatalogVisible } from '../validators'

const ok = (body: unknown) => StoreCatalogVisible.safeParse(body).success

describe('StoreCatalogVisible', () => {
  it('up to 500 ids, an empty list too', () => {
    expect(ok({ product_ids: [] })).toBe(true)
    expect(ok({ product_ids: Array.from({ length: 500 }, (_, i) => `prod_${i}`) })).toBe(true)
    expect(ok({ product_ids: Array.from({ length: 501 }, (_, i) => `prod_${i}`) })).toBe(false)
  })

  it('an id is a non-empty trimmed string of at most 100 characters', () => {
    expect(ok({ product_ids: [''] })).toBe(false)
    expect(ok({ product_ids: ['   '] })).toBe(false)
    expect(ok({ product_ids: ['x'.repeat(100)] })).toBe(true)
    expect(ok({ product_ids: ['x'.repeat(101)] })).toBe(false)
    expect(StoreCatalogVisible.parse({ product_ids: [' prod_1 '] })).toEqual({
      product_ids: ['prod_1'],
    })
  })

  it('no other fields and no missing list', () => {
    expect(ok({ product_ids: [], sales_channel_id: 'sc_1' })).toBe(false)
    expect(ok({})).toBe(false)
  })
})
