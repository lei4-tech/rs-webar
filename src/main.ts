// A fence in 3D from the USDZ the ArcSite engine exports (?src=…, the sample by default). Tapping a run, or its name
// in the bar, opens its colors; a pick recolors the run in place. "View in your yard" places it in AR: WebXR on
// Android, with this same bar and sheet over the camera; Quick Look on iPhone, from the USDZ itself, whose own
// panel switches the colors.

// The standard bundle defines <three-live> and the AR handoff; the studio add-on registers the WebXR session (with
// the `ar-overlay` slot as its DOM overlay) and the silhouette outlines.
import 'three-live'
import 'three-live/studio'
import { ColorSheet } from './color_sheet.ts'
import { type ModelGlb, modelGlbOf } from './model_glb.ts'
import { type ChoiceSet, ModelUsdz, type Selections } from './model_usdz.ts'
import type { ArStatusDetail, MeshClickDetail, ThreeLiveElement } from './three_live.ts'
import './style.css'

const kSample = 'models/fence_colors.usdz'
const kOutline = { color: '#38bdf8', thickness: 3 }
const kFieldOfView = 40 // degrees, vertical; index.html sets the same

// three-live 1.5 frames by the vertical field of view only, which crops a long fence on a phone held upright: the
// distance at which the model's bounding sphere fits the narrower of the two.
function framingDistance(radius: number, aspect: number): number {
  const vertical = (kFieldOfView * Math.PI) / 180
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect)
  return (radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.05
}

// AR on this device is Quick Look, as three-live decides it: an iPhone or iPad whose Safari opens <a rel="ar">. three-live
// reports "session-started" as it hands the model over, but nothing when Quick Look closes, so the page stays as it
// is rather than switching to its AR state (which hides the AR button).
const kQuickLook =
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
  document.createElement('a').relList.supports('ar')

// In WebXR, three-live moves the placed model while one finger is down and turns and scales it with two; it reads
// them from touchstart on window, with no option to turn them off. Stopped on its way down, a touchstart never gets
// there, so the model stays where the tap placed it. Taps still pick runs and press buttons: those come as clicks and
// XR selects, not touchstart. Quick Look (iPhone) has its own gestures; ar-scale="fixed" locks only its scaling.
const stopTouchStart = (e: TouchEvent): void => e.stopPropagation()
function lockArGestures(locked: boolean): void {
  if (locked) window.addEventListener('touchstart', stopTouchStart, { capture: true })
  else window.removeEventListener('touchstart', stopTouchStart, { capture: true })
}

class FencePage {
  private readonly viewer: ThreeLiveElement
  private readonly usdz: ModelUsdz
  private readonly glb: ModelGlb
  private readonly selections: Selections
  private readonly sheet: ColorSheet
  private readonly runBar: HTMLElement

  constructor(viewer: ThreeLiveElement, usdz: ModelUsdz, glb: ModelGlb) {
    this.viewer = viewer
    this.usdz = usdz
    this.glb = glb
    this.selections = Object.fromEntries(usdz.sets.map((set) => [set.name, set.fileSelection]))
    const overlay = viewer.querySelector<HTMLElement>('[slot="ar-overlay"]')!
    this.runBar = overlay.querySelector('.run-bar')!
    this.sheet = new ColorSheet(
      overlay.querySelector('.panel')!,
      (set, option) => this.pick(set, option),
      () => this.select(null),
    )
    this.fillRunBar()
    viewer.addEventListener('meshclick', (e) => this.select(this.setAt((e as CustomEvent<MeshClickDetail>).detail)))
    viewer.addEventListener('ar-status', (e) => {
      if (kQuickLook) return
      const inAr = (e as CustomEvent<ArStatusDetail>).detail.status === 'session-started'
      document.body.classList.toggle('in-ar', inAr)
      lockArGestures(inAr)
    })
  }

  private fillRunBar(): void {
    this.runBar.replaceChildren(
      ...this.usdz.sets.map((set) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'run'
        button.dataset.set = set.name
        button.textContent = set.label
        button.addEventListener('click', () => this.select(set))
        return button
      }),
    )
    this.runBar.hidden = this.usdz.sets.length === 0
  }

  private setAt(hit: MeshClickDetail): ChoiceSet | null {
    const name = this.viewer.viewer?.meshes[hit.meshIndex]?.extras?.choice
    return this.usdz.sets.find((set) => set.name === name) ?? null
  }

  private select(set: ChoiceSet | null): void {
    this.outline(set)
    for (const button of this.runBar.querySelectorAll<HTMLElement>('.run'))
      button.setAttribute('aria-pressed', String(button.dataset.set === set?.name))
    if (set) this.sheet.show(set, this.selections[set.name])
    else this.sheet.hide()
    document.body.classList.toggle('picking', set !== null)
  }

  // A silhouette, not a tint: the run's color stays as it is while choosing.
  private outline(set: ChoiceSet | null): void {
    const view = this.viewer.viewer
    if (!view) return
    for (const mesh of view.meshes) {
      const outline = set !== null && mesh.extras?.choice === set.name ? kOutline : undefined
      if (!outline && !mesh.extras?.xr?.outline) continue
      mesh.extras = { ...mesh.extras, xr: { ...mesh.extras?.xr, outline } }
    }
    view.render()
  }

  private pick(set: ChoiceSet, option: string): void {
    this.selections[set.name] = option
    for (const material of this.glb.painted) {
      if (material.set !== set.name || !material.colors[option]) continue
      this.viewer.model.getMaterialByName(material.name)?.pbrMetallicRoughness.setBaseColorFactor(material.colors[option])
    }
  }
}

async function main(): Promise<void> {
  const viewer = document.querySelector<ThreeLiveElement>('three-live')!
  const status = document.querySelector<HTMLElement>('.status')!
  const src = new URLSearchParams(location.search).get('src') ?? kSample
  try {
    const usdz = await ModelUsdz.load(src)
    const glb = await modelGlbOf(usdz)
    viewer.setAttribute('ios-src', new URL(src, location.href).href)
    const distance = framingDistance(glb.radius, innerWidth / innerHeight)
    viewer.setAttribute('max-camera-orbit', `auto 88deg ${(2 * distance).toFixed(2)}m`)
    viewer.setAttribute('camera-orbit', `35deg 72deg ${distance.toFixed(2)}m`)
    await customElements.whenDefined('three-live')
    await viewer.loadModel(glb.bytes)
    new FencePage(viewer, usdz, glb)
    status.hidden = true
  } catch (error) {
    status.textContent = `Couldn't open this fence. ${error instanceof Error ? error.message : error}`
    status.classList.add('status-error')
    throw error
  }
}

void main()
