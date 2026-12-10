// The bottom sheet a tapped run's choices show in: the set's name, then a chip per option (its swatch and 2D's
// name), the selected one ringed. Picking one tells `onPick`; the sheet stays open to compare.

import type { ChoiceSet } from './fence_usdz.ts'

export class ColorSheet {
  private readonly root: HTMLElement
  private readonly title: HTMLElement
  private readonly chips: HTMLElement

  constructor(
    parent: HTMLElement,
    private readonly onPick: (set: ChoiceSet, option: string) => void,
    private readonly onClose: () => void,
  ) {
    this.root = document.createElement('section')
    this.root.className = 'sheet'
    this.root.hidden = true
    this.root.innerHTML = `
      <div class="sheet-grip"></div>
      <header class="sheet-head">
        <h2 class="sheet-title"></h2>
        <button class="sheet-close" type="button" aria-label="Close">✕</button>
      </header>
      <div class="sheet-chips" role="radiogroup"></div>`
    this.title = this.root.querySelector('.sheet-title')!
    this.chips = this.root.querySelector('.sheet-chips')!
    this.root.querySelector('.sheet-close')!.addEventListener('click', () => this.onClose())
    parent.appendChild(this.root)
  }

  get element(): HTMLElement {
    return this.root
  }

  show(set: ChoiceSet, selected: string): void {
    this.title.textContent = set.label
    this.chips.replaceChildren(
      ...set.options.map((option) => {
        const chip = document.createElement('button')
        chip.type = 'button'
        chip.className = 'chip'
        chip.setAttribute('role', 'radio')
        chip.setAttribute('aria-checked', String(option.name === selected))
        chip.innerHTML = `<span class="chip-swatch"></span><span class="chip-label"></span>`
        const swatch = chip.querySelector<HTMLElement>('.chip-swatch')!
        if (option.swatch) swatch.style.background = option.swatch
        else swatch.classList.add('chip-swatch-none')
        chip.querySelector('.chip-label')!.textContent = option.label
        chip.addEventListener('click', () => {
          for (const other of this.chips.children) other.setAttribute('aria-checked', String(other === chip))
          this.onPick(set, option.name)
        })
        return chip
      }),
    )
    this.root.hidden = false
  }

  hide(): void {
    this.root.hidden = true
  }
}
