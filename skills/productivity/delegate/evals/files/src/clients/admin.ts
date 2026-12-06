// Owned by the back-office team: every call to the orders API goes through here.
type ApiCall = () => Promise<{ status: number; body: { data?: unknown } }>

export async function fetchData<T>(call: ApiCall): Promise<T> {
  const response = await call()
  if (response.status !== 200) throw new Error(`Orders API answered ${response.status}`)
  return response.body.data as T
}
