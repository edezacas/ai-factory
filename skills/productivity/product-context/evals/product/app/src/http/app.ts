import type { Catalog } from '../catalog/catalog'
import type { Stock } from '../catalog/stock'
import type { OrderRepository } from '../orders/order-repository'
import type { OrderService } from '../orders/order-service'
import { sessionCustomer } from '../security/sessions'
import type { KeyValueStore } from '../store'
import { orderView } from './order-view'

export interface AppDependencies {
  orders: OrderRepository
  service: OrderService
  catalog: Catalog
  stock: Stock
  store: KeyValueStore
  now?: () => Date
}

const json = (body: unknown, status = 200) => Response.json(body, { status })

export function createApp({ orders, catalog, store, now = () => new Date() }: AppDependencies) {
  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url)
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '')
    const customerId = token && (await sessionCustomer(store, token, now()))
    if (!customerId) return json({ error: 'Not signed in' }, 401)

    if (request.method === 'GET' && pathname === '/api/orders') {
      return json((await orders.findByCustomer(customerId)).map(orderView))
    }

    if (request.method === 'GET' && pathname === '/api/products') {
      return json(await catalog.list())
    }

    const id = pathname.match(/^\/api\/orders\/([^/]+)$/)?.[1]
    if (request.method === 'GET' && id) {
      const order = (await orders.findByCustomer(customerId)).find((candidate) => candidate.id === id)
      return order ? json(orderView(order)) : json({ error: 'Not found' }, 404)
    }

    return json({ error: 'Not found' }, 404)
  }
}
