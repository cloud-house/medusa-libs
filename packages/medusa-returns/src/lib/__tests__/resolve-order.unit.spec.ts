import { RETURNS_MODULE } from '../../modules/shop-returns'
import { resolveReturnOrder } from '../resolve-order'

const ORDER = { id: 'order_1' }

describe('resolveReturnOrder', () => {
  it('calls the resolveOrder option the shop gave the plugin', async () => {
    const resolveOrder = jest.fn(async () => ORDER)
    const container = {
      resolve: (key: string) => {
        if (key !== RETURNS_MODULE) throw new Error(`unknown ${key}`)
        return { getOptions: () => ({ resolveOrder }) }
      },
    }
    await expect(resolveReturnOrder(container as never, 'order_1')).resolves.toBe(ORDER)
    expect(resolveOrder).toHaveBeenCalledTimes(1)
    expect(resolveOrder).toHaveBeenCalledWith(container, 'order_1')
  })

  it('without the returns module – the same error as the plugin options', async () => {
    const container = {
      resolve: () => {
        throw new Error('not registered')
      },
    }
    await expect(resolveReturnOrder(container as never, 'order_1')).rejects.toThrow(
      'module is not registered',
    )
  })
})
