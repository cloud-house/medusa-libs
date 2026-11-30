# @cloud-house/medusa-account-orders

Medusa 2 plugin with the two routes behind a customer's "Orders" page in the account:

| Route | Response (`@cloud-house/commerce-rules`) |
| --- | --- |
| `GET /store/account/orders` | `AccountOrdersResponse` – the signed-in customer's orders, newest first, at most 100: number, date, what was paid (also after returns), status, items, and whether something can still be returned |
| `GET /store/account/orders/:id` | `AccountOrderResponse` – the customer's own order as on the confirmation page, plus status, parcels (label numbers of fulfillments already picked up), invoice and returns; another customer's order and an unknown id give the same `404 { type: 'not_found', message: 'Nie znaleziono zamówienia.' }` |

Both need a signed-in customer (session or bearer token) and a publishable key; without a session – `401`.

```sh
pnpm add @cloud-house/medusa-account-orders
```

Requires `@cloud-house:registry=https://npm.pkg.github.com` in `.npmrc`.

## Setup

The routes are built from four kit plugins, which the shop registers itself (peer dependencies):
`@cloud-house/medusa-accounts`, `@cloud-house/medusa-checkout-pl`, `@cloud-house/medusa-fakturownia` and `@cloud-house/medusa-returns`. Add this plugin after them; it has no options.

```ts
plugins: [
  // … accounts, checkout-pl, fakturownia, returns
  { resolve: '@cloud-house/medusa-account-orders' },
]
```

- **Return state** comes from the `resolveOrder` option you gave `medusa-returns` (read through `resolveReturnOrder`) – the account shows items named the way your returns see them, with no second order reader.
- **Invoice:** without Fakturownia keys (`invoiceEnabled(process.env)` false) the detail has `invoice: null` and the module is not asked.
- **Returnable** on the list needs an order placed in the shop (an `order_cart` link) – an order created from a draft in the admin is not returnable from the account.

## Exports

`toAccountOrderListItem(row, days, now)`, `shipmentsOf(fulfillments)`, `httpUrl(value)` and the `OrderListRow` type – for a shop that builds its own account views from the same rules.
