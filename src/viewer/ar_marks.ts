// What AR puts into the scene besides the fence. Before it is placed: the ring it will stand on, pulsing, with sparks
// rising off it and "Tap here to place" floating above. Once it is placed, a tap on it brings up two badges facing the
// viewer, stickers of a worker with a hammer (take it down and place it again) and a painter with a brush and a
// bucket (its colors; the art is in badge_art.ts). Both keep their size on screen however far away they are.

import * as THREE from 'three'
import { kMoveArt, kPaintArt } from './badge_art.ts'

const kLime = new THREE.Color(0xc6f36b)
const kInk = '#1d1f1a'
const kFont = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

/** The ring the fence goes down on. Its object takes the ground's pose as its matrix. */
export class PlaceMarker {
  readonly object = new THREE.Group()
  private readonly ring: THREE.Mesh
  private readonly glow: THREE.Mesh
  private readonly sparks: THREE.Points
  // Per spark: its angle around the ring, where in its rise it starts, how fast it rises, how far it drifts.
  private readonly seeds: Float32Array
  private readonly label: THREE.Sprite
  private readonly labelAspect: number

  constructor() {
    this.object.matrixAutoUpdate = false
    this.object.visible = false

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.2, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: kLime, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }),
    )
    this.glow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.75).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: kLime,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    this.glow.position.y = 0.002

    const count = 56
    this.seeds = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) this.seeds.set([Math.random() * Math.PI * 2, Math.random(), 0.35 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8], i * 4)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    this.sparks = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        size: 0.035,
        map: dotTexture(),
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    this.sparks.frustumCulled = false

    const { texture, aspect } = labelTexture('Tap here to place')
    this.labelAspect = aspect
    this.label = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }),
    )
    this.label.center.set(0.5, 0)
    this.label.renderOrder = 10

    this.object.add(this.glow, this.ring, this.sparks, this.label)
  }

  /** Animates it; `eye` is the viewer's position in the world. */
  update(time: number, eye: THREE.Vector3): void {
    if (!this.object.visible) return
    const t = time / 1000
    const pulse = 1 + 0.07 * Math.sin(t * 4.5)
    this.ring.scale.set(pulse, 1, pulse)
    ;(this.glow.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.25 * Math.sin(t * 4.5)

    const position = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute
    const color = this.sparks.geometry.getAttribute('color') as THREE.BufferAttribute
    for (let i = 0; i < position.count; i++) {
      const [angle, start, speed, drift] = this.seeds.subarray(i * 4, i * 4 + 4)
      const life = (start + t * speed) % 1
      const a = angle + life * drift
      const r = 0.18 + life * 0.05
      position.setXYZ(i, Math.cos(a) * r, 0.01 + life * life * 0.42, Math.sin(a) * r)
      // Bright as it leaves the ring, gone at the top: black adds nothing.
      const fade = Math.sin(Math.PI * Math.min(1, life * 1.4)) * (1 - life)
      color.setXYZ(i, kLime.r * fade * 1.6, kLime.g * fade * 1.6, kLime.b * fade * 1.6)
    }
    position.needsUpdate = color.needsUpdate = true

    const at = new THREE.Vector3().setFromMatrixPosition(this.object.matrix)
    const height = 0.05 * at.distanceTo(eye)
    this.label.position.y = 0.3 + 0.025 * Math.sin(t * 3)
    this.label.scale.set(height * this.labelAspect, height, 1)
  }
}

export type BadgeAction = 'move' | 'paint'

/** The two badges a tap on the placed fence brings up, over where it was tapped. */
export class ActionBadges {
  readonly object = new THREE.Group()
  private readonly badges: { action: BadgeAction; sprite: THREE.Sprite }[]
  private readonly anchor = new THREE.Vector3()
  private shownAt = 0
  private size = 0.3

  constructor() {
    this.object.visible = false
    this.badges = (
      [
        ['move', 'Move', kMoveArt],
        ['paint', 'Paint', kPaintArt],
      ] as const
    ).map(([action, caption, art]) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTexture(art, caption), depthTest: false, depthWrite: false, transparent: true, toneMapped: false }),
      )
      sprite.renderOrder = 11
      this.object.add(sprite)
      return { action, sprite }
    })
  }

  get visible(): boolean {
    return this.object.visible
  }

  /** Brings them up over `point`, a point on the fence in the world. */
  show(point: THREE.Vector3, time: number): void {
    this.anchor.copy(point)
    this.shownAt = time
    this.object.visible = true
  }

  hide(): void {
    this.object.visible = false
  }

  update(time: number, camera: THREE.Camera): void {
    if (!this.object.visible) return
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld)
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0)
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0)
    right.normalize()
    this.size = THREE.MathUtils.clamp(0.16 * this.anchor.distanceTo(eye), 0.12, 1.2)
    // Pops up, a little past its size and back.
    const k = easeOutBack(Math.min(1, (time - this.shownAt) / 280))
    const center = this.anchor.clone().setY(this.anchor.y + this.size * 0.55)
    this.badges.forEach(({ sprite }, i) => {
      sprite.position.copy(center).addScaledVector(right, (i ? 1 : -1) * this.size * 0.62)
      sprite.scale.set(this.size * k, this.size * kBadgeAspect * k, 1)
    })
  }

  /** The badge `ray` meets, if any. */
  hit(ray: THREE.Ray): BadgeAction | null {
    if (!this.object.visible) return null
    let best: { action: BadgeAction; distance: number } | null = null
    for (const { action, sprite } of this.badges) {
      const center = sprite.position
      const toward = center.clone().sub(ray.origin).dot(ray.direction)
      const miss = ray.distanceToPoint(center)
      if (toward > 0 && miss < this.size * 0.56 && (!best || miss < best.distance)) best = { action, distance: miss }
    }
    return best?.action ?? null
  }
}

function easeOutBack(x: number): number {
  const c = 1.9
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
}

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return [canvas, canvas.getContext('2d')!]
}

function textureOf(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function glowTexture(): THREE.Texture {
  const [canvas, c] = canvasOf(128, 128)
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,255,255,0.0)')
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.25)')
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.55)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = gradient
  c.fillRect(0, 0, 128, 128)
  return textureOf(canvas)
}

function dotTexture(): THREE.Texture {
  const [canvas, c] = canvasOf(64, 64)
  const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.7)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = gradient
  c.fillRect(0, 0, 64, 64)
  return textureOf(canvas)
}

// A dark pill with a tap mark and the text, pointing down at the ring.
function labelTexture(text: string): { texture: THREE.Texture; aspect: number } {
  const font = `700 46px ${kFont}`
  const [, measure] = canvasOf(1, 1)
  measure.font = font
  const width = Math.ceil(measure.measureText(text).width) + 150
  const height = 128
  const [canvas, c] = canvasOf(width, height)
  c.fillStyle = 'rgba(29,31,26,0.88)'
  c.beginPath()
  c.roundRect(4, 4, width - 8, 92, 46)
  c.moveTo(width / 2 - 16, 95)
  c.lineTo(width / 2, 120)
  c.lineTo(width / 2 + 16, 95)
  c.fill()
  // The tap mark: a lime dot in a ring.
  c.fillStyle = '#c6f36b'
  c.beginPath()
  c.arc(60, 50, 14, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = '#c6f36b'
  c.lineWidth = 4
  c.beginPath()
  c.arc(60, 50, 25, 0, Math.PI * 2)
  c.stroke()
  c.fillStyle = '#fff'
  c.font = font
  c.textBaseline = 'middle'
  c.fillText(text, 100, 52)
  return { texture: textureOf(canvas), aspect: width / height }
}

const kBadgeWidth = 384
const kBadgeHeight = 470
const kBadgeAspect = kBadgeHeight / kBadgeWidth

// The sticker art, its caption in a pill below. The art is SVG, drawn in once it has loaded.
function badgeTexture(art: string, caption: string): THREE.Texture {
  const [canvas, c] = canvasOf(kBadgeWidth, kBadgeHeight)
  const texture = textureOf(canvas)
  const draw = (image: HTMLImageElement | null) => {
    c.clearRect(0, 0, kBadgeWidth, kBadgeHeight)
    if (image) c.drawImage(image, 0, 0, kBadgeWidth, kBadgeWidth)
    c.font = `800 40px ${kFont}`
    const w = c.measureText(caption).width + 56
    c.save()
    c.shadowColor = 'rgba(0,0,0,0.3)'
    c.shadowBlur = 10
    c.shadowOffsetY = 3
    c.fillStyle = '#fff'
    c.beginPath()
    c.roundRect(192 - w / 2 - 5, 384, w + 10, 76, 38)
    c.fill()
    c.restore()
    c.fillStyle = kInk
    c.beginPath()
    c.roundRect(192 - w / 2, 389, w, 66, 33)
    c.fill()
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(caption, 192, 423)
    texture.needsUpdate = true
  }
  draw(null)
  const image = new Image()
  image.onload = () => draw(image)
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(art)}`
  return texture
}
