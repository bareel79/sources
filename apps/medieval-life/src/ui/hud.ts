import type { Market } from '../economy/market'
import type { LifeEvent } from '../npc/agent'

export class Hud {
  readonly root: HTMLDivElement
  private economyEl: HTMLDivElement
  private logEl: HTMLDivElement
  private hintEl: HTMLDivElement
  private entries: string[] = []

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div')
    this.root.id = 'hud'
    this.root.innerHTML = `
      <div class="panel brand">
        <h1>Medieval Life</h1>
        <p>Ville autonome — observe les métiers, l’économie et l’apprentissage façon Norns.</p>
      </div>
      <div class="panel economy">
        <h2>Économie locale</h2>
        <div class="rows"></div>
      </div>
      <div class="panel log"></div>
      <div class="hint">Clique pour regarder · <kbd>WASD</kbd> marcher · <kbd>Espace</kbd>/<kbd>Shift</kbd> monter/descendre · <kbd>Esc</kbd> libérer</div>
    `
    parent.appendChild(this.root)
    this.economyEl = this.root.querySelector('.economy .rows') as HTMLDivElement
    this.logEl = this.root.querySelector('.log') as HTMLDivElement
    this.hintEl = this.root.querySelector('.hint') as HTMLDivElement
  }

  setLocked(locked: boolean) {
    this.hintEl.style.opacity = locked ? '0.35' : '1'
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

  pushEvent(e: LifeEvent) {
    const cls = e.kind === 'learn' || e.kind === 'help' ? 'learn' : ''
    this.entries.unshift(`<div class="entry ${cls}">${e.text}</div>`)
    this.entries = this.entries.slice(0, 6)
    this.logEl.innerHTML = this.entries.join('')
  }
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
