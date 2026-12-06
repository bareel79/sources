import type { StallId } from '../world/town'

export interface StockState {
  id: StallId
  label: string
  good: string
  amount: number
  capacity: number
}

/**
 * Light local economy: stall stocks deplete when browsed / sold,
 * refill when bakers / smiths / merchants restock.
 */
export class Market {
  readonly stalls: Record<StallId, StockState> = {
    bakery: { id: 'bakery', label: 'Boulangerie', good: 'pain', amount: 8, capacity: 12 },
    blacksmith: { id: 'blacksmith', label: 'Forge', good: 'outils', amount: 5, capacity: 8 },
    produce: { id: 'produce', label: 'Marché', good: 'légumes', amount: 10, capacity: 14 },
  }

  private listeners: Array<() => void> = []

  onChange(fn: () => void) {
    this.listeners.push(fn)
  }

  private notify() {
    for (const fn of this.listeners) fn()
  }

  browse(stall: StallId, amount = 1): boolean {
    const s = this.stalls[stall]
    if (s.amount <= 0) return false
    s.amount = Math.max(0, s.amount - amount)
    this.notify()
    return true
  }

  restock(stall: StallId, amount: number): number {
    const s = this.stalls[stall]
    const before = s.amount
    s.amount = Math.min(s.capacity, s.amount + amount)
    const added = s.amount - before
    if (added > 0) this.notify()
    return added
  }

  isLow(stall: StallId, threshold = 3): boolean {
    return this.stalls[stall].amount <= threshold
  }

  snapshot(): string[] {
    return (Object.values(this.stalls) as StockState[]).map(
      (s) => `${s.label}: ${s.amount}/${s.capacity} ${s.good}`,
    )
  }
}
