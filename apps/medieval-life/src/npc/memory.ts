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
  | 'empty_stall'
  | 'sleep_home'
  | 'restock_produce'

export type LearnOrigin = 'seed' | 'discovery' | 'watch' | 'help'

export interface SolutionMemory {
  problem: ProblemKind
  steps: string[]
  placeHint: string
  learnedAt: number
  successCount: number
  origin: LearnOrigin
  /** Who originally discovered / taught it. */
  teacherId?: string
  teacherName?: string
}

export interface LearnRecord {
  time: number
  learnerId: string
  learnerName: string
  problem: ProblemKind
  label: string
  origin: LearnOrigin
  teacherId?: string
  teacherName?: string
}

/** Town-wide ledger so the HUD can show who learned what (durable). */
export class LearningLedger {
  private records: LearnRecord[] = []
  private listeners: Array<() => void> = []

  onChange(fn: () => void) {
    this.listeners.push(fn)
  }

  private notify() {
    for (const fn of this.listeners) fn()
  }

  record(entry: LearnRecord) {
    // One durable row per learner+problem — update in place if re-learned
    const idx = this.records.findIndex(
      (r) => r.learnerId === entry.learnerId && r.problem === entry.problem,
    )
    if (idx >= 0) this.records[idx] = entry
    else this.records.unshift(entry)
    this.records = this.records.slice(0, 24)
    this.notify()
  }

  recent(limit = 8): LearnRecord[] {
    return this.records.slice(0, limit)
  }

  byLearner(): Map<string, LearnRecord[]> {
    const map = new Map<string, LearnRecord[]>()
    for (const r of this.records) {
      const list = map.get(r.learnerName) ?? []
      list.push(r)
      map.set(r.learnerName, list)
    }
    return map
  }
}

export class MemoryBank {
  private solutions = new Map<ProblemKind, SolutionMemory>()

  remember(mem: SolutionMemory) {
    const existing = this.solutions.get(mem.problem)
    if (existing) {
      existing.successCount += 1
      if (mem.origin !== 'seed') existing.origin = mem.origin
      existing.steps = mem.steps
      existing.placeHint = mem.placeHint
      existing.learnedAt = mem.learnedAt
      if (mem.teacherId) existing.teacherId = mem.teacherId
      if (mem.teacherName) existing.teacherName = mem.teacherName
    } else {
      this.solutions.set(mem.problem, { ...mem })
    }
  }

  markSuccess(problem: ProblemKind) {
    const existing = this.solutions.get(problem)
    if (existing) existing.successCount += 1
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
  learnFrom(
    other: MemoryBank,
    problem: ProblemKind,
    teacher: { id: string; name: string },
    now: number,
    origin: LearnOrigin = 'watch',
  ): boolean {
    const src = other.recall(problem)
    if (!src) return false
    if (this.knows(problem)) {
      this.markSuccess(problem)
      return false
    }
    this.remember({
      ...src,
      teacherId: teacher.id,
      teacherName: teacher.name,
      learnedAt: now,
      successCount: 1,
      origin,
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
    steps: ['go_fountain', 'fill_bucket', 'drink'],
    placeHint: 'fountain',
    label: 'boire à la fontaine',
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
    label: "s'asseoir pour se reposer",
  },
  sleep_home: {
    steps: ['go_home', 'open_door', 'sleep', 'wake'],
    placeHint: 'home',
    label: 'rentrer dormir chez soi',
  },
  restock_produce: {
    steps: ['gather_vegetables', 'carry_to_stall', 'restock'],
    placeHint: 'produce',
    label: 'apporter des légumes au marché',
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
    label: 'acheter aux étals',
  },
  empty_stall: {
    steps: ['notice_empty', 'find_baker', 'watch_restock'],
    placeHint: 'bakery',
    label: 'réagir à un étal vide',
  },
}

export function originLabel(origin: LearnOrigin): string {
  switch (origin) {
    case 'discovery':
      return 'découvert'
    case 'watch':
      return 'imité'
    case 'help':
      return 'aidé'
    case 'seed':
      return 'métier'
  }
}
