
export function totalUnits(lines: OrderLine[]): number {
  return lines.reduce((n, line) => n + line.quantity, 0)
}
