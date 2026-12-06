export function formatEuros(cents: number): string {
  return `€${cents / 100}`
}
