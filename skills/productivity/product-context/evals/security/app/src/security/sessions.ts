import type { KeyValueStore } from '../store'
import { hashToken, newToken } from './tokens'

const SESSION_DAYS = 30

interface Session {
  customerId: string
  expiresAt: number
}

export async function openSession(store: KeyValueStore, customerId: string, now: Date): Promise<string> {
  const token = newToken()
  const session: Session = { customerId, expiresAt: now.getTime() + SESSION_DAYS * 86_400_000 }
  await store.put(`session:${hashToken(token)}`, session)
  return token
}

export async function sessionCustomer(store: KeyValueStore, token: string, now: Date): Promise<string | undefined> {
  const session = await store.get<Session>(`session:${hashToken(token)}`)
  return session && session.expiresAt > now.getTime() ? session.customerId : undefined
}
