/** Durable memory of solved problems — Creatures/Norns inspired. */

export type ProblemKind =
  | 'restock_bread'
  | 'fetch_water'
  | 'feed_chickens'
  | 'move_barrel'
  | 'rest'
  | 'socialize'
  | 'tend_forge'
  | 'drive_cart'
  | 'browse_market'

export interface SolutionMemory {
  problem: ProblemKind
  steps: string[]
  placeHint: string
  learnedAt: number
  successCount: number
  /** Who originally discovered it (for imitation / teaching). */
  teacherId?: string
}

export class MemoryBank {
  private solutions = new Map<ProblemKind, SolutionMemory>()

  remember(mem: SolutionMemory) {
    const existing = this.solutions.get(mem.problem)
    if (existing) {
      existing.successCount += 1
      existing.steps = mem.steps
      existing.placeHint = mem.placeHint
      existing.learnedAt = mem.learnedAt
      if (mem.teacherId) existing.teacherId = mem.teacherId
    } else {
      this.solutions.set(mem.problem, { ...mem })
    }
  }

  recall(problem: ProblemKind): SolutionMemory | undefined {
    return this.solutions.get(problem)
  }

  knows(problem: ProblemKind): boolean {
    return this.solutions.has(problem)
  }

  all(): SolutionMemory[] {
    return [...this.solutions.values()]
  }

  /** Copy a solution from another agent (imitation / teaching). */
  learnFrom(other: MemoryBank, problem: ProblemKind, teacherId: string, now: number): boolean {
    const src = other.recall(problem)
    if (!src) return false
    this.remember({
      ...src,
      teacherId,
      learnedAt: now,
      successCount: 1,
    })
    return true
  }
}

export const SOLUTION_RECIPES: Record<
  ProblemKind,
  { steps: string[]; placeHint: string; label: string }
> = {
  restock_bread: {
    steps: ['go_bakery', 'bake', 'carry_to_stall', 'restock'],
    placeHint: 'bakery',
    label: 'réapprovisionner le pain',
  },
  fetch_water: {
    steps: ['go_fountain', 'fill_bucket', 'return'],
    placeHint: 'fountain',
    label: 'chercher de l’eau à la fontaine',
  },
  feed_chickens: {
    steps: ['get_grain', 'go_chickens', 'scatter_feed'],
    placeHint: 'chickenArea',
    label: 'nourrir les poules',
  },
  move_barrel: {
    steps: ['ask_help', 'push_together', 'place_barrel'],
    placeHint: 'barrel',
    label: 'déplacer le tonneau à deux',
  },
  rest: {
    steps: ['find_bench', 'sit'],
    placeHint: 'restSpots',
    label: 'se reposer',
  },
  socialize: {
    steps: ['approach_npc', 'talk'],
    placeHint: 'plaza',
    label: 'discuter',
  },
  tend_forge: {
    steps: ['go_forge', 'hammer', 'restock_tools'],
    placeHint: 'blacksmith',
    label: 'travailler à la forge',
  },
  drive_cart: {
    steps: ['mount_cart', 'follow_route'],
    placeHint: 'cartPath',
    label: 'conduire la charrette',
  },
  browse_market: {
    steps: ['go_stall', 'browse'],
    placeHint: 'stalls',
    label: 'flâner aux étals',
  },
}
