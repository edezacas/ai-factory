export interface Product {
  sku: string
  name: string
  priceCents: number
}

export interface Catalog {
  list(): Promise<Product[]>
  find(sku: string): Promise<Product | undefined>
}

export class InMemoryCatalog implements Catalog {
  constructor(private readonly products: Product[]) {}

  async list(): Promise<Product[]> {
    return this.products
  }

  async find(sku: string): Promise<Product | undefined> {
    return this.products.find((product) => product.sku === sku)
  }
}
