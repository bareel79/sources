import type { Market } from '../economy/market'
import type { LifeEvent, NeedRow } from '../npc/agent'
import {
  originLabel,
  type LearningLedger,
  type LearnRecord,
} from '../npc/memory'

export class Hud {
  readonly root: HTMLDivElement
  private economyEl: HTMLDivElement
  private needsEl: HTMLDivElement
  private logEl: HTMLDivElement
  private learnEl: HTMLDivElement
  private hintEl: HTMLDivElement
  private entries: string[] = []
  private ledger: LearningLedger | null = null

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div')
    this.root.id = 'hud'
    this.root.innerHTML = `
      <div class="panel brand">
        <h1>Medieval Life</h1>
        <p>Ville autonome — observe les métiers, l’économie et l’apprentissage façon Norns.</p>
      </div>
      <div class="panel needs">
        <h2>Besoins</h2>
        <p class="legend"><i class="h"></i> Faim <i class="t"></i> Soif <i class="f"></i> Fatigue</p>
        <div class="need-rows"></div>
      </div>
      <div class="panel economy">
        <h2>Économie locale</h2>
        <div class="rows"></div>
      </div>
      <div class="panel learning">
        <h2>Apprentissages</h2>
        <div class="learn-empty">Personne n’a encore découvert de solution…</div>
        <div class="learn-rows"></div>
      </div>
      <div class="panel log"></div>
      <div class="hint">Clique pour regarder · <kbd>WASD</kbd> marcher · <kbd>Espace</kbd>/<kbd>Shift</kbd> monter/descendre · <kbd>Esc</kbd> libérer</div>
    `
    parent.appendChild(this.root)
    this.economyEl = this.root.querySelector('.economy .rows') as HTMLDivElement
    this.needsEl = this.root.querySelector('.needs .need-rows') as HTMLDivElement
    this.logEl = this.root.querySelector('.log') as HTMLDivElement
    this.learnEl = this.root.querySelector('.learning') as HTMLDivElement
    this.hintEl = this.root.querySelector('.hint') as HTMLDivElement
  }

  bindLedger(ledger: LearningLedger) {
    this.ledger = ledger
    ledger.onChange(() => this.syncLearning())
    this.syncLearning()
  }

  setLocked(locked: boolean) {
    this.hintEl.style.opacity = locked ? '0.35' : '1'
  }

  syncNeeds(rows: NeedRow[]) {
    this.needsEl.innerHTML = rows
      .map((row) => {
        return `<div class="need">
          <span class="nm">${row.name}</span>
          <span class="st">${row.state}</span>
          <span class="bars">
            <i class="h" style="--v:${pct(row.hunger)}"></i>
            <i class="t" style="--v:${pct(row.thirst)}"></i>
            <i class="f" style="--v:${pct(row.fatigue)}"></i>
          </span>
        </div>`
      })
      .join('')
  }

  syncMarket(market: Market) {
    this.economyEl.innerHTML = market
      .snapshot()
      .map((line) => {
        const [label, rest] = line.split(':')
        return `<div class="row"><span>${label}</span><span>${rest.trim()}</span></div>`
      })
      .join('')
  }

  syncLearning() {
    const empty = this.learnEl.querySelector('.learn-empty') as HTMLDivElement
    const rows = this.learnEl.querySelector('.learn-rows') as HTMLDivElement
    const recent = this.ledger?.recent(7) ?? []
    if (recent.length === 0) {
      empty.style.display = 'block'
      rows.innerHTML = ''
      return
    }
    empty.style.display = 'none'
    rows.innerHTML = recent.map((r) => renderLearnRow(r)).join('')
  }

  pushEvent(e: LifeEvent) {
    const cls = e.kind === 'learn' || e.kind === 'help' ? 'learn' : ''
    this.entries.unshift(`<div class="entry ${cls}">${e.text}</div>`)
    this.entries = this.entries.slice(0, 6)
    this.logEl.innerHTML = this.entries.join('')
  }
}

function pct(value: number) {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`
}

function renderLearnRow(r: LearnRecord): string {
  const via = r.teacherName ? ` ← ${r.teacherName}` : ''
  const tag = originLabel(r.origin)
  return `<div class="learn-row">
    <span class="who">${r.learnerName}</span>
    <span class="what">${r.label}</span>
    <span class="tag tag-${r.origin}">${tag}${via}</span>
  </div>`
}

export function createStartOverlay(parent: HTMLElement, onStart: () => void) {
  const overlay = document.createElement('div')
  overlay.id = 'overlay-start'
  overlay.innerHTML = `
    <div class="card">
      <h1>Medieval Life</h1>
      <p>
        Promène-toi dans une petite ville médiévale. Les habitants vivent leurs métiers,
        gèrent les étals, et apprennent des solutions comme des Norns — sans avatar joueur.
      </p>
      <div class="cta">Entrer dans la ville</div>
    </div>
  `
  overlay.addEventListener('click', () => {
    overlay.classList.add('hidden')
    onStart()
  })
  parent.appendChild(overlay)
  return overlay
}
