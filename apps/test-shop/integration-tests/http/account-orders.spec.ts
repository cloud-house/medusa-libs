import type { MedusaContainer } from '@medusajs/framework/types'
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils'
import { medusaIntegrationTestRunner } from '@medusajs/test-utils'
import {
  createCustomerHeaders,
  createStore,
  type TestCustomer,
  type TestStore,
} from '../helpers/admin'
import { send } from '../helpers/customer'
import { placeOrder } from '../helpers/orders'
import { shipOrder } from '../helpers/returns'

jest.setTimeout(240 * 1000)

const NOT_FOUND = { type: 'not_found', message: 'Nie znaleziono zamówienia.' }

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe('account orders (medusa-account-orders)', () => {
      let container: MedusaContainer
      let store: TestStore
      let customer: TestCustomer
      let fakturowniaUrl: string | undefined

      const list = (headers: Record<string, string>) =>
        send(api.get('/store/account/orders', { headers }))
      const detail = (id: string, headers: Record<string, string>) =>
        send(api.get(`/store/account/orders/${id}`, { headers }))
      const order = (customerId = customer.customerId) =>
        placeOrder(container, { email: 'anna@example.com', regionId: store.regionId, customerId })

      /** A shipped fulfillment with a parcel label, linked to the order. */
      async function labelledParcel(orderId: string, shipped: boolean) {
        const fulfillment = await container.resolve(Modules.FULFILLMENT).createFulfillment({
          location_id: 'test',
          provider_id: 'manual_manual',
          delivery_address: { address_1: 'ul. Morska 5', city: 'Gdańsk', country_code: 'pl' },
          items: [],
          labels: [
            {
              tracking_number: shipped ? 'TRK-1' : 'TRK-2',
              tracking_url: shipped ? 'https://track.example/TRK-1' : '#',
              label_url: 'https://label.example/1.pdf',
            },
          ],
          order: {} as never,
          shipped_at: shipped ? new Date() : null,
        } as never)
        await container.resolve(ContainerRegistrationKeys.LINK).create({
          [Modules.ORDER]: { order_id: orderId },
          [Modules.FULFILLMENT]: { fulfillment_id: fulfillment.id },
        })
      }

      beforeAll(() => {
        // Without Fakturownia keys the detail shows no invoice and does not ask the module.
        fakturowniaUrl = process.env.FAKTUROWNIA_URL
        delete process.env.FAKTUROWNIA_URL
      })
      afterAll(() => {
        if (fakturowniaUrl !== undefined) process.env.FAKTUROWNIA_URL = fakturowniaUrl
      })

      beforeEach(async () => {
        container = getContainer()
        store = await createStore(container)
        customer = await createCustomerHeaders(container, store.publishableKey)
      })

      it('list: own orders only, newest first, with the list fields', async () => {
        const first = await order()
        const second = await order()
        const other = await createCustomerHeaders(container, store.publishableKey)
        await order(other.customerId)

        const response = await list(customer.authHeaders)
        expect(response.status).toBe(200)
        const orders = response.data.orders as Record<string, unknown>[]
        expect(orders.map((row) => row.id)).toEqual([second.orderId, first.orderId])
        expect(Object.keys(orders[0] as object)).toEqual([
          'id',
          'display_id',
          'created_at',
          'total',
          'status',
          'items',
          'returnable',
        ])
        expect(orders[0]?.items).toEqual([{ title: 'Test item', thumbnail: null, quantity: 1 }])
      })

      it('returnable: a shipped shop order is; the same order without its cart link is not', async () => {
        const shop = await order()
        await shipOrder(container, shop.orderId)
        const loose = await order()
        await shipOrder(container, loose.orderId)
        await container.resolve(ContainerRegistrationKeys.LINK).dismiss({
          [Modules.ORDER]: { order_id: loose.orderId },
          [Modules.CART]: { cart_id: loose.cartId },
        })

        const orders = (await list(customer.authHeaders)).data.orders as {
          id: string
          returnable: boolean
        }[]
        expect(orders.find((row) => row.id === shop.orderId)?.returnable).toBe(true)
        expect(orders.find((row) => row.id === loose.orderId)?.returnable).toBe(false)
      })

      it('detail: summary, status, parcels picked up only, no invoice without keys, returns', async () => {
        const { orderId } = await order()
        await shipOrder(container, orderId)
        await labelledParcel(orderId, true)
        await labelledParcel(orderId, false)

        const response = await detail(orderId, customer.authHeaders)
        expect(response.status).toBe(200)
        const body = response.data.order
        expect(body).toMatchObject({ id: orderId, display_id: expect.any(Number) })
        expect(body.status).toBe('shipped')
        expect(body.shipments).toEqual([
          { tracking_number: 'TRK-1', tracking_url: 'https://track.example/TRK-1' },
        ])
        expect(body.invoice).toBeNull()
        expect(body.returns).toMatchObject({ eligible: true })
      })

      it("detail of another customer's order and of an unknown id: the same 404", async () => {
        const other = await createCustomerHeaders(container, store.publishableKey)
        const { orderId } = await order(other.customerId)

        const foreign = await detail(orderId, customer.authHeaders)
        const missing = await detail('order_missing', customer.authHeaders)
        expect(foreign.status).toBe(404)
        expect(missing.status).toBe(404)
        expect(foreign.data).toEqual(NOT_FOUND)
        expect(missing.data).toEqual(NOT_FOUND)
      })

      it('without a session: 401 on both routes', async () => {
        const { orderId } = await order()
        const headers = { 'x-publishable-api-key': store.publishableKey }
        expect((await list(headers)).status).toBe(401)
        expect((await detail(orderId, headers)).status).toBe(401)
      })
    })
  },
})
