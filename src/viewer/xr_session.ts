// "View in your yard" on Android: the 3D view's own scene in a WebXR session, over the camera. The fence stays hidden
// until the ground is found and a tap places it on the ring (pulsing, sparks rising off it, "Tap here to place" over
// it), facing the viewer, at its real size. Then one finger slides it over the ground and two turn it. A tap on it
// brings up two badges over it: the hammer takes it down to be placed again (as Move does), the brush its colors. ARCore's light estimate lights it
// (its main light casting the shadow onto the floor, its reflections in place of the sky).
//
// Chrome may first stop to install or update Google Play Services for AR, a request that can hang with no answer, so
// the page shows "starting" with a way out until the session itself arrives.

import * as THREE from 'three'
import { XREstimatedLight } from 'three/examples/jsm/webxr/XREstimatedLight.js'
import type { ChoiceSet } from '../model_usdz.ts'
import { type ArNote, kFailedNote, kRetryNote } from './ar_support.ts'
import { fitShadow } from './environment.ts'
import { ActionBadges, PlaceMarker } from './ar_marks.ts'
import type { FenceStage } from './stage.ts'

export type XrPhase = 'starting' | 'seeking' | 'aiming' | 'placed'

export interface XrCallbacks {
  /** The session's phase; null when there is none. */
  onPhase(phase: XrPhase | null): void
  /** A tap on the fence: the run tapped, null for a part of none. */
  onPick(set: ChoiceSet | null): void
  /** A tap beside the fence. */
  onMiss(): void
  /** The brush badge, under a tap on `set`'s run (null: on a part of none). */
  onPaint(set: ChoiceSet | null): void
  onNote(note: ArNote): void
}

// A finger that travels farther than this, in CSS pixels, slides the fence instead of tapping.
const kTapSlop = 10
// Light out of doors and in is mostly diffuse, real shadows faint and soft: the fence's in AR are too, lighter than in
// the 3D view and blurred at the edge.
const kArShadowOpacity = 0.16
const kArShadowBlur = 4

export class XrSession {
  private readonly stage: FenceStage
  private readonly overlay: HTMLElement
  private readonly callbacks: XrCallbacks
  private readonly light: XREstimatedLight
  private readonly marker = new PlaceMarker()
  private readonly badges = new ActionBadges()
  // The run under the tap that brought the badges up.
  private badgeSet: ChoiceSet | null = null
  private session: XRSession | null = null
  private starting = false
  private phase: XrPhase | null = null
  private hitSource: XRHitTestSource | null = null
  private touchSource: XRTransientInputHitTestSource | null = null
  private ground: THREE.Matrix4 | null = null
  private placed = false
  // The 3D view's shadow, for after AR.
  private viewShadow: { opacity: number; blur: number } | null = null
  private stopFrames: (() => void) | null = null
  // The touch in progress: where it began, whether it has slid or turned the fence (then it is no tap), and while
  // sliding, the fence's offset from the ground point under the finger.
  private touch: { x: number; y: number; slid: boolean; turned: boolean } | null = null
  private sliding = false
  private grab: THREE.Vector3 | null = null
  private turn: { angle: number; rotation: number } | null = null

  constructor(stage: FenceStage, overlay: HTMLElement, callbacks: XrCallbacks) {
    this.stage = stage
    this.overlay = overlay
    this.callbacks = callbacks
    stage.scene.add(this.marker.object, this.badges.object)

    this.light = new XREstimatedLight(stage.renderer)
    this.light.addEventListener('estimationstart', () => {
      stage.scene.add(this.light)
      stage.sun.visible = stage.hemi.visible = false
      const main = this.light.directionalLight
      main.castShadow = true
      main.shadow.mapSize.set(1024, 1024)
      main.shadow.radius = kArShadowBlur
      main.shadow.normalBias = 0.015
      main.target = stage.holder
      fitShadow(main, stage.radius)
      if (this.light.environment) stage.scene.environment = this.light.environment
    })
    this.light.addEventListener('estimationend', () => {
      stage.scene.remove(this.light)
      stage.sun.visible = stage.hemi.visible = true
      stage.scene.environment = stage.skyEnv
    })

    // The overlay's own controls are not taps on the camera view.
    overlay.addEventListener('beforexrselect', (e) => {
      if ((e.target as Element).closest('[data-xr-ui]')) e.preventDefault()
    })
    overlay.addEventListener('touchstart', (e) => this.touchStart(e))
    overlay.addEventListener('touchmove', (e) => this.touchMove(e))
    overlay.addEventListener('touchend', (e) => this.touchEnd(e))
    addEventListener('popstate', () => void this.session?.end())
    document.addEventListener('visibilitychange', () => {
      // Back from the Play Store's update with no session: the request will not answer.
      if (document.visibilityState === 'visible' && this.starting) this.cancel(kRetryNote)
    })
  }

  async start(): Promise<void> {
    if (this.session || this.starting) return
    this.starting = true
    this.setPhase('starting')
    let session: XRSession
    try {
      session = await navigator.xr!.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['dom-overlay', 'light-estimation', 'local-floor'],
        domOverlay: { root: this.overlay },
      })
    } catch {
      if (this.starting) this.cancel(kFailedNote)
      return
    }
    if (!this.starting) {
      void session.end()
      return
    }
    this.starting = false
    await this.begin(session)
  }

  /** Gives up waiting for the session. */
  cancel(note: ArNote = kRetryNote): void {
    this.starting = false
    this.setPhase(null)
    this.callbacks.onNote(note)
  }

  end(): void {
    void this.session?.end()
  }

  /** Lifts the fence for placing again. */
  replace(): void {
    this.badges.hide()
    this.placed = false
    this.stage.holder.visible = false
    this.setPhase(this.ground ? 'aiming' : 'seeking')
  }

  private async begin(session: XRSession): Promise<void> {
    const { stage } = this
    this.session = session
    stage.renderer.xr.setReferenceSpaceType('local')
    await stage.renderer.xr.setSession(session)
    stage.controls.enabled = false
    stage.disc.visible = false
    this.viewShadow = { opacity: (stage.floor.material as THREE.ShadowMaterial).opacity, blur: stage.sun.shadow.radius }
    ;(stage.floor.material as THREE.ShadowMaterial).opacity = kArShadowOpacity
    stage.sun.shadow.radius = kArShadowBlur
    stage.holder.visible = false
    stage.holder.position.set(0, 0, 0)
    stage.holder.rotation.set(0, 0, 0)
    this.placed = false
    this.ground = null
    this.setPhase('seeking')
    history.pushState({ ar: true }, '')

    const viewer = await session.requestReferenceSpace('viewer')
    this.hitSource = (await session.requestHitTestSource?.({ space: viewer })) ?? null
    this.touchSource = (await session.requestHitTestSourceForTransientInput?.({ profile: 'generic-touchscreen' })) ?? null
    session.addEventListener('select', (e) => this.select(e))
    session.addEventListener('end', () => this.finish())
    this.stopFrames = stage.onFrame((frame) => frame && this.frame(frame))
  }

  private finish(): void {
    const { stage } = this
    this.stopFrames?.()
    this.stopFrames = null
    this.hitSource?.cancel()
    this.touchSource?.cancel()
    this.hitSource = this.touchSource = null
    this.session = null
    this.marker.object.visible = false
    this.badges.hide()
    stage.holder.position.set(0, 0, 0)
    stage.holder.rotation.set(0, 0, 0)
    stage.holder.visible = true
    stage.disc.visible = true
    if (this.viewShadow) {
      ;(stage.floor.material as THREE.ShadowMaterial).opacity = this.viewShadow.opacity
      stage.sun.shadow.radius = this.viewShadow.blur
    }
    stage.controls.enabled = true
    stage.resetView()
    this.setPhase(null)
    if (history.state?.ar) history.back()
  }

  private frame(frame: XRFrame): void {
    const space = this.stage.renderer.xr.getReferenceSpace()
    if (!space) return
    if (this.hitSource) {
      const pose = frame.getHitTestResults(this.hitSource)[0]?.getPose(space)
      this.ground = pose ? new THREE.Matrix4().fromArray(pose.transform.matrix) : null
    }
    const now = performance.now()
    const camera = this.stage.renderer.xr.getCamera()
    this.marker.object.visible = !this.placed && this.ground !== null
    if (this.ground) this.marker.object.matrix.copy(this.ground)
    this.marker.update(now, new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld))
    this.badges.update(now, camera)
    if (!this.placed) this.setPhase(this.ground ? 'aiming' : 'seeking')
    if (this.sliding && this.touchSource) {
      const hit = frame.getHitTestResultsForTransientInput(this.touchSource)[0]?.results[0]?.getPose(space)
      if (hit) {
        const at = new THREE.Vector3(hit.transform.position.x, hit.transform.position.y, hit.transform.position.z)
        if (!this.grab) this.grab = this.stage.holder.position.clone().sub(at).setY(0)
        this.stage.holder.position.copy(at).add(this.grab)
      }
    }
  }

  private select(e: XRInputSourceEvent): void {
    if (this.touch?.slid || this.touch?.turned) return
    const space = this.stage.renderer.xr.getReferenceSpace()
    if (!space) return
    if (!this.placed) {
      if (this.ground) this.place(this.ground)
      return
    }
    const pose = e.frame.getPose(e.inputSource.targetRaySpace, space)
    if (!pose) return
    const m = new THREE.Matrix4().fromArray(pose.transform.matrix)
    const raycaster = new THREE.Raycaster(new THREE.Vector3().setFromMatrixPosition(m), new THREE.Vector3(0, 0, -1).transformDirection(m))
    const action = this.badges.hit(raycaster.ray)
    if (action) {
      this.badges.hide()
      if (action === 'move') this.replace()
      else this.callbacks.onPaint(this.badgeSet)
      return
    }
    const hit = this.stage.hit(raycaster)
    if (hit) {
      this.badgeSet = hit.set
      this.badges.show(hit.point, performance.now())
      this.callbacks.onPick(hit.set)
    } else {
      this.badges.hide()
      this.callbacks.onMiss()
    }
  }

  // On the ring, its front (the side the 3D view opens on) toward the viewer.
  private place(ground: THREE.Matrix4): void {
    const { holder } = this.stage
    holder.position.setFromMatrixPosition(ground)
    const eye = new THREE.Vector3().setFromMatrixPosition(this.stage.renderer.xr.getCamera().matrixWorld)
    holder.rotation.set(0, Math.atan2(-(eye.x - holder.position.x), -(eye.z - holder.position.z)), 0)
    holder.visible = true
    this.placed = true
    this.setPhase('placed')
  }

  private touchStart(e: TouchEvent): void {
    if ((e.target as Element).closest('[data-xr-ui]')) return
    if (e.touches.length === 1) {
      this.touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, slid: false, turned: false }
      this.grab = null
    } else if (e.touches.length === 2 && this.placed) {
      this.sliding = false
      if (this.touch) this.touch.turned = true
      this.badges.hide()
      this.turn = { angle: angleOf(e.touches), rotation: this.stage.holder.rotation.y }
    }
  }

  private touchMove(e: TouchEvent): void {
    if (!this.touch || !this.placed) return
    if (e.touches.length === 2 && this.turn) {
      this.stage.holder.rotation.y = this.turn.rotation - (angleOf(e.touches) - this.turn.angle)
      return
    }
    if (e.touches.length !== 1 || this.touch.turned) return
    const t = e.touches[0]
    if (!this.touch.slid && Math.hypot(t.clientX - this.touch.x, t.clientY - this.touch.y) > kTapSlop) {
      this.touch.slid = true
      this.sliding = true
      this.badges.hide()
    }
  }

  private touchEnd(e: TouchEvent): void {
    if (e.touches.length < 2) this.turn = null
    if (e.touches.length === 0) {
      this.sliding = false
      this.grab = null
      // The select that ends this touch comes after it; the touch's verdict holds until the next one begins.
    }
  }

  private setPhase(phase: XrPhase | null): void {
    if (phase === this.phase) return
    this.phase = phase
    this.callbacks.onPhase(phase)
  }
}

function angleOf(touches: TouchList): number {
  return Math.atan2(touches[1].clientY - touches[0].clientY, touches[1].clientX - touches[0].clientX)
}
