export interface KeyValueStore {
  put(key: string, value: unknown): Promise<void>
  get<T>(key: string): Promise<T | undefined>
  delete(key: string): Promise<void>
}

export class MemoryStore implements KeyValueStore {
  private readonly values = new Map<string, unknown>()

  async put(key: string, value: unknown): Promise<void> {
    this.values.set(key, value)
  }

  async get<T>(key: string): Promise<T | undefined> {
    return this.values.get(key) as T | undefined
  }

  async delete(key: string): Promise<void> {
    this.values.delete(key)
  }
}
