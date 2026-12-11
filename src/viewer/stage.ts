// The fence in 3D, drawn by three.js: the USDZ composed as it is (its materials are the file's, PBR), standing on a
// soft stage, lit by a clear day's sky and a sun that casts shadows. Turned with a finger, zoomed with two; a tap on a
// run picks it, and a picked run is outlined, its color left as it is. The same scene goes into AR (xr_session.ts).

import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { type ChoiceSet, type ModelUsdz } from '../model_usdz.ts'
import { fitShadow, kSunDirection, skyEnvironment, stageDisc, sunLight } from './environment.ts'
import { Paints, recolorable } from './paints.ts'

const kFov = 40
const kOutlineColor = 0x38bdf8
// A press that travels farther than this, in CSS pixels, turns the fence instead of picking.
const kTapSlop = 8

// Closed parts cast from their far faces, so the faces the sun lights show no shadow acne; a screen (a mesh cut out by
// its texture's alpha) has no far face and casts from both.
//
// A screen is blended, not cut out. Far off, a mip texel averages wire and gap, so its alpha is the share of wire
// (about a tenth for chain link). A cutoff then drops the mesh or breaks it into dots, and alpha to coverage can only
// draw that share in quarter steps, which dithers into moiré; blending draws it as an even, faint veil, as real wire
// reads from across a yard. Its shadow keeps the file's cutoff (see screenDepth).
function prepareMaterial(material: THREE.Material): void {
  const standard = material as THREE.MeshStandardMaterial
  const screen = isScreen(standard)
  material.shadowSide = screen ? THREE.DoubleSide : THREE.BackSide
  if (!screen || !standard.map) return
  standard.userData.cutoff ??= standard.alphaTest
  standard.transparent = true
  standard.alphaTest = 0.01
  standard.depthWrite = true
  standard.map.anisotropy = 8
}

function isScreen(material: THREE.MeshStandardMaterial): boolean {
  return material.alphaTest > 0 || material.transparent
}

// The shadow a screen casts: its wires, cut at the file's own cutoff.
function screenDepth(material: THREE.MeshStandardMaterial): THREE.MeshDepthMaterial {
  return new THREE.MeshDepthMaterial({
    map: material.map,
    alphaTest: material.userData.cutoff || 0.5,
    side: THREE.DoubleSide,
  })
}

/** The "set" a fence whose file offers no colors paints as one, for a color of the user's own. */
export const kWholeFence = '*'

export class FenceStage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(kFov, 1, 0.05, 300)
  readonly controls: OrbitControls
  /** The fence and the floor that catches its shadow: what AR places. */
  readonly holder = new THREE.Group()
  readonly model: THREE.Group
  readonly sun = sunLight()
  readonly hemi = new THREE.HemisphereLight(0xf1f1ef, 0xb2ab9d, 0.3)
  readonly skyEnv: THREE.Texture
  readonly disc = stageDisc()
  readonly floor: THREE.Mesh
  /** Of the model's bounding sphere, in meters. */
  readonly radius: number
  readonly size: THREE.Vector3

  private readonly usdz: ModelUsdz
  private readonly paints: Paints
  private readonly container: HTMLElement
  private readonly resizeObserver: ResizeObserver
  private readonly onPick: (set: ChoiceSet | null) => void
  private readonly frameHooks = new Set<(frame: XRFrame | undefined) => void>()
  private outlined: ChoiceSet | null = null
  private readonly outlines: THREE.LineSegments[] = []
  private pressAt: { x: number; y: number } | null = null
  // Each mesh's material as the file has it, and their copies for a whole-fence color of the user's own.
  private readonly originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>()
  private readonly wholeCopies = new Map<THREE.Material, THREE.Material>()

  static async load(container: HTMLElement, usdz: ModelUsdz, onPick: (set: ChoiceSet | null) => void): Promise<FenceStage> {
    const model = await usdz.compose()
    const paints = await Paints.of(usdz, prepareMaterial)
    return new FenceStage(container, usdz, model, paints, onPick)
  }

  private constructor(
    container: HTMLElement,
    usdz: ModelUsdz,
    model: THREE.Group,
    paints: Paints,
    onPick: (set: ChoiceSet | null) => void,
  ) {
    this.container = container
    this.usdz = usdz
    this.model = model
    this.paints = paints
    this.onPick = onPick

    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }))
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.xr.enabled = true
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'
    container.append(renderer.domElement)

    this.skyEnv = skyEnvironment(renderer)
    this.scene.environment = this.skyEnv
    this.scene.environmentIntensity = 0.9
    this.scene.add(this.sun, this.sun.target, this.hemi)

    // Stood on the floor, centered over the origin.
    model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = mesh.receiveShadow = true
      for (const material of [mesh.material].flat()) prepareMaterial(material)
      this.originals.set(mesh, mesh.material)
      const first = [mesh.material].flat()[0] as THREE.MeshStandardMaterial
      if (isScreen(first) && first.map) mesh.customDepthMaterial = screenDepth(first)
    })
    const box = new THREE.Box3().setFromObject(model)
    const center = box.getCenter(new THREE.Vector3())
    model.position.set(-center.x, -box.min.y, -center.z)
    this.size = box.getSize(new THREE.Vector3())
    this.radius = this.size.length() / 2

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28 }))
    this.floor.receiveShadow = true
    this.floor.scale.set(this.size.x + 4, 1, this.size.z + 4)
    this.disc.scale.set(this.size.x * 1.5 + 2, 1, Math.max(this.size.z, this.size.x * 0.35) + 3)
    this.disc.position.y = -0.002
    this.holder.add(this.disc, this.floor, model)
    this.scene.add(this.holder)
    fitShadow(this.sun, this.radius)

    this.controls = new OrbitControls(this.camera, renderer.domElement)
    this.controls.enableDamping = true
    this.controls.enablePan = false
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(88)
    this.controls.minDistance = 1

    renderer.domElement.addEventListener('pointerdown', (e) => (this.pressAt = { x: e.clientX, y: e.clientY }))
    renderer.domElement.addEventListener('pointerup', (e) => this.tap(e))

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
    this.resetView()

    renderer.setAnimationLoop((_time, frame) => {
      for (const hook of this.frameHooks) hook(frame)
      if (!renderer.xr.isPresenting) this.controls.update()
      this.aimSun()
      renderer.render(this.scene, this.camera)
    })
  }

  /** Runs `hook` before each frame (with the XR frame in AR) until the returned function is called. */
  onFrame(hook: (frame: XRFrame | undefined) => void): () => void {
    this.frameHooks.add(hook)
    return () => this.frameHooks.delete(hook)
  }

  /** Moves the camera along its line of sight until the fence fills most of the frame: for a still, not the 3D view. */
  frameTightly(fill = 0.9): void {
    const box = new THREE.Box3().setFromObject(this.model)
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
      (i) => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z),
    )
    const target = box.getCenter(new THREE.Vector3())
    const direction = this.camera.position.clone().sub(this.controls.target).normalize()
    let distance = this.camera.position.distanceTo(this.controls.target)
    for (let pass = 0; pass < 4; pass++) {
      this.camera.position.copy(target).addScaledVector(direction, distance)
      this.camera.lookAt(target)
      this.camera.updateMatrixWorld()
      const extent = Math.max(...corners.map((c) => { const p = c.clone().project(this.camera); return Math.max(Math.abs(p.x), Math.abs(p.y)) }))
      distance *= extent / fill
    }
    this.controls.target.copy(target)
    this.controls.update()
  }

  /** From the front, a little above eye level, the whole fence in view. */
  resetView(): void {
    const { width, height } = this.container.getBoundingClientRect()
    const aspect = width / Math.max(height, 1)
    const v = THREE.MathUtils.degToRad(kFov)
    const h = 2 * Math.atan(Math.tan(v / 2) * aspect)
    const distance = (this.radius / Math.sin(Math.min(v, h) / 2)) * 0.95
    const target = new THREE.Vector3(0, this.size.y * 0.45, 0)
    this.controls.target.copy(target)
    this.controls.maxDistance = distance * 2.5
    this.camera.position
      .copy(target)
      .add(new THREE.Vector3().setFromSphericalCoords(distance, THREE.MathUtils.degToRad(74), THREE.MathUtils.degToRad(150)))
    this.controls.update()
  }

  /** Paints `set`'s run in `option`. */
  setColor(set: string, option: string): void {
    if (set === kWholeFence) this.forEachMesh((mesh, original) => (mesh.material = original))
    else this.paints.apply(this.model, set, option)
  }

  /**
   * Paints `set` a color of the user's own, sRGB "#rrggbb", in the finish of its option `like`. kWholeFence paints
   * every part of a fence whose file offers no colors to choose from.
   */
  setCustomColor(set: string, like: string, hex: string): void {
    if (set !== kWholeFence) return this.paints.custom(this.model, set, like, hex)
    this.forEachMesh((mesh, original) => {
      const copy = (material: THREE.Material) => {
        let made = this.wholeCopies.get(material)
        if (!made) this.wholeCopies.set(material, (made = recolorable(material)))
        ;(made as THREE.MeshStandardMaterial).color?.set(hex)
        return made
      }
      mesh.material = Array.isArray(original) ? original.map(copy) : copy(original)
    })
  }

  private forEachMesh(visit: (mesh: THREE.Mesh, original: THREE.Material | THREE.Material[]) => void): void {
    for (const [mesh, original] of this.originals) visit(mesh, original)
  }

  /** Outlines `set`'s run, or none. */
  outline(set: ChoiceSet | null): void {
    for (const line of this.outlines.splice(0)) {
      line.removeFromParent()
      line.geometry.dispose()
    }
    this.outlined = set
    if (!set) return
    const material = new THREE.LineBasicMaterial({ color: kOutlineColor, toneMapped: false })
    this.model.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh || this.usdz.setOf(mesh)?.name !== set.name) return
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), material)
      line.raycast = () => {}
      mesh.add(line)
      this.outlines.push(line)
    })
  }

  get outlinedSet(): ChoiceSet | null {
    return this.outlined
  }

  /** Where `raycaster` first meets the fence, and the run there (null where the part belongs to none); null on a miss. */
  hit(raycaster: THREE.Raycaster): { point: THREE.Vector3; set: ChoiceSet | null } | null {
    const hits = raycaster.intersectObject(this.model, true)
    if (!hits.length) return null
    return { point: hits[0].point, set: hits.map((h) => this.usdz.setOf(h.object)).find((s) => s) ?? null }
  }

  /** The run `raycaster` first meets, or null. */
  pick(raycaster: THREE.Raycaster): ChoiceSet | null {
    for (const hit of raycaster.intersectObject(this.model, true)) {
      const set = this.usdz.setOf(hit.object)
      if (set) return set
    }
    return null
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  // The sun stays where it is in the world, aimed at the fence wherever it stands.
  private aimSun(): void {
    this.holder.getWorldPosition(this.sun.target.position)
    this.sun.position.copy(this.sun.target.position).addScaledVector(kSunDirection, this.radius * 2 + 10)
  }

  private tap(e: PointerEvent): void {
    const from = this.pressAt
    this.pressAt = null
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > kTapSlop) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(ndc, this.camera)
    this.onPick(this.pick(raycaster))
  }

  private resize(): void {
    if (this.renderer.xr.isPresenting) return
    const { width, height } = this.container.getBoundingClientRect()
    if (!width || !height) return
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }
}
