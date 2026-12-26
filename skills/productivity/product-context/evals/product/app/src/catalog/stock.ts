export interface Stock {
  available(sku: string): Promise<number>
}

export class InMemoryStock implements Stock {
  constructor(private readonly units: Record<string, number>) {}

  async available(sku: string): Promise<number> {
    return this.units[sku] ?? 0
  }
}
