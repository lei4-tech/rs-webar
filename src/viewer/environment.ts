// The light a fence stands in, outdoors on a clear day: a painted sky (zenith blue, a pale horizon, a grey-green
// ground and a small bright sun), prefiltered as the environment every surface reflects and is lit by, and the sun
// itself as a light that casts shadows. Painted rather than simulated, so its brightness is known.

import * as THREE from 'three'

// The sun 50° up, as fence3d's preset has it, in front of the fence and to its side: light raking across the face
// shows its boards' edges and gaps.
export const kSunDirection = new THREE.Vector3().setFromSphericalCoords(
  1,
  THREE.MathUtils.degToRad(90 - 50),
  THREE.MathUtils.degToRad(115),
)

export function skyEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene()
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: kSunDirection } },
      vertexShader:
        'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 sun; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          vec3 zenith = vec3(0.52, 0.62, 0.78), horizon = vec3(0.93, 0.93, 0.92), ground = vec3(0.42, 0.40, 0.35);
          vec3 c = d.y > 0.0 ? mix(horizon, zenith, pow(d.y, 0.6)) : mix(horizon * 0.6, ground, pow(-d.y, 0.4));
          float s = max(dot(d, sun), 0.0);
          c += vec3(1.0, 0.95, 0.85) * (pow(s, 2000.0) * 60.0 + pow(s, 32.0) * 0.4);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  )
  scene.add(dome)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const texture = pmrem.fromScene(scene, 0.01).texture
  pmrem.dispose()
  dome.geometry.dispose()
  ;(dome.material as THREE.Material).dispose()
  return texture
}

export function sunLight(): THREE.DirectionalLight {
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.015
  return sun
}

/** Fits `light`'s shadow to a model of bounding radius `radius` about its target. */
export function fitShadow(light: THREE.DirectionalLight, radius: number): void {
  const c = light.shadow.camera
  c.left = c.bottom = -(radius + 0.5)
  c.right = c.top = radius + 0.5
  c.near = 0.1
  c.far = radius * 4 + 20
  c.updateProjectionMatrix()
}

// The stage the 3D view stands the fence on: a soft pale ellipse, fading out, on the page's ground.
export function stageDisc(): THREE.Mesh {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(224, 222, 214, 1)')
  gradient.addColorStop(0.7, 'rgba(224, 222, 214, 0.9)')
  gradient.addColorStop(1, 'rgba(224, 222, 214, 0)')
  g.fillStyle = gradient
  g.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }),
  )
  disc.renderOrder = -1
  return disc
}
