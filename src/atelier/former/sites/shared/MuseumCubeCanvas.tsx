import { useCallback, useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { asset } from '@/lib/asset'
import { type CubeFacePosition, type CubeStageId } from './cubeData'
import type { CubeScreenAnchor } from './cubeScreenAnchor'
import { useMediaQuery } from './hooks'
import { CUBE_SIZE, useRollingCube, WORLD_ROLL_DIR } from './useRollingCube'

const MATERIAL_FACES: CubeFacePosition[] = ['right', 'left', 'top', 'bottom', 'front', 'back']
const FACE_URLS = MATERIAL_FACES.map((face) => asset(`cube/faces/${face}.jpg`))
const INITIAL_CAM = new THREE.Vector3(0, 9.2, 1.65)
const TARGET_CUBE_WIDTH = 0.22
const FLOOR_S_DIR = WORLD_ROLL_DIR.pz
const FLOOR_ARROW_DIST = CUBE_SIZE * 0.68
const FLOOR_ARROW_SIZE: [number, number] = [0.28, 0.4]

const CORNER_SIGNS = [
  [-1, -1, -1],
  [-1, -1, 1],
  [-1, 1, -1],
  [-1, 1, 1],
  [1, -1, -1],
  [1, -1, 1],
  [1, 1, -1],
  [1, 1, 1],
] as const

function createFloorArrowTexture(inkRgba: (a: number) => string): THREE.CanvasTexture {
  const w = 256
  const h = 320
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, w, h)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.strokeStyle = inkRgba(0.55)
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(124, 36)
  ctx.bezierCurveTo(118, 90, 132, 140, 126, 200)
  ctx.bezierCurveTo(124, 230, 128, 250, 125, 268)
  ctx.stroke()

  ctx.strokeStyle = inkRgba(0.4)
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(132, 40)
  ctx.bezierCurveTo(136, 95, 122, 145, 130, 205)
  ctx.bezierCurveTo(132, 235, 126, 252, 129, 270)
  ctx.stroke()

  ctx.fillStyle = inkRgba(0.62)
  ctx.beginPath()
  ctx.moveTo(128, 292)
  ctx.lineTo(78, 232)
  ctx.quadraticCurveTo(104, 248, 128, 268)
  ctx.quadraticCurveTo(152, 246, 178, 228)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = inkRgba(0.35)
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(86, 238)
  ctx.quadraticCurveTo(108, 252, 128, 274)
  ctx.moveTo(170, 236)
  ctx.quadraticCurveTo(148, 250, 128, 274)
  ctx.stroke()

  ctx.fillStyle = inkRgba(0.28)
  ctx.beginPath()
  ctx.arc(128, 304, 4, 0, Math.PI * 2)
  ctx.fill()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5)
  g.addColorStop(0, 'rgba(23, 24, 28, 0.34)')
  g.addColorStop(0.55, 'rgba(23, 24, 28, 0.14)')
  g.addColorStop(1, 'rgba(23, 24, 28, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

type Props = {
  enabled?: boolean
  locked?: boolean
  /** 'museum' = 4081cad warm limestone ink; 'gallery' = c7fdb1f crisp ink + soft shadow. */
  tone?: 'museum' | 'gallery'
  onFaceChange: (id: CubeStageId) => void
  onAnchor?: (a: CubeScreenAnchor) => void
  ariaLabel?: string
  className?: string
}

/**
 * 1:1 Three.js implementation of the historical MuseumCubeCanvas (originally R3F).
 * Preserves the exact rolling physics, hand-ink floor S-mark, OrbitControls framing,
 * face textures (`public/cube/faces/*.jpg`), and screen-space anchor projection.
 */
export default function MuseumCubeCanvas({
  enabled = true,
  locked = false,
  tone = 'museum',
  onFaceChange,
  onAnchor,
  ariaLabel = '3D project cube. Click to focus, then use arrow keys or W, A, S, and D to roll it.',
  className,
}: Props) {
  const interactionTargetRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const groupRef = useRef<THREE.Group | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const onAnchorRef = useRef(onAnchor)
  const lockedRef = useRef(locked)
  const wakeRef = useRef<(() => void) | null>(null)
  const isCoarsePointer = useMediaQuery('(pointer: coarse)')

  useEffect(() => {
    onAnchorRef.current = onAnchor
  }, [onAnchor])

  useEffect(() => {
    lockedRef.current = locked
  }, [locked])

  const { busy, busyRef, initGroup } = useRollingCube({
    groupRef,
    interactionTargetRef,
    enabled,
    onFaceChange,
  })

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    controls.enableRotate =
      !isCoarsePointer && (tone === 'gallery' ? true : !busy && !locked)
  }, [busy, locked, isCoarsePointer, tone])

  useEffect(() => {
    wakeRef.current?.()
  }, [busy, locked, enabled])

  const focusExhibit = useCallback(() => {
    interactionTargetRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const container = interactionTargetRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      return
    }

    renderer.toneMapping = THREE.NoToneMapping
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x000000, 0)

    const scene = new THREE.Scene()
    scene.add(new THREE.AmbientLight(0xffffff, 1))

    const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 60)
    camera.position.copy(INITIAL_CAM)

    const controls = new OrbitControls(camera, canvas)
    controls.enablePan = false
    controls.enableZoom = false
    controls.enableRotate = !isCoarsePointer
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.rotateSpeed = 0.55
    controls.minDistance = 6.5
    controls.maxDistance = 16
    controls.minPolarAngle = 0.12
    controls.maxPolarAngle = 1.05
    controls.target.set(0, CUBE_SIZE * 0.2, 0)
    controls.update()
    controlsRef.current = controls

    let orbiting = false
    const onOrbitStart = () => {
      orbiting = true
      wakeRef.current?.()
    }
    const onOrbitEnd = () => {
      orbiting = false
      wakeRef.current?.()
    }
    const onOrbitChange = () => {
      wakeRef.current?.()
    }
    controls.addEventListener('start', onOrbitStart)
    controls.addEventListener('end', onOrbitEnd)
    controls.addEventListener('change', onOrbitChange)

    // Cube group + inner dark core + 6 photographic face materials
    const cubeGroup = new THREE.Group()
    groupRef.current = cubeGroup
    scene.add(cubeGroup)

    const coreGeo = new THREE.BoxGeometry(CUBE_SIZE * 0.985, CUBE_SIZE * 0.985, CUBE_SIZE * 0.985)
    const coreMat = new THREE.MeshBasicMaterial({
      color: tone === 'gallery' ? '#17181c' : '#1e1a16',
    })
    cubeGroup.add(new THREE.Mesh(coreGeo, coreMat))

    const loader = new THREE.TextureLoader()
    const loadedTextures: THREE.Texture[] = []
    const faceGeo = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE)
    const faceMaterials = FACE_URLS.map((url) => {
      const tex = loader.load(url, () => wakeRef.current?.())
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 2
      tex.generateMipmaps = true
      tex.minFilter = THREE.LinearMipmapLinearFilter
      tex.magFilter = THREE.LinearFilter
      loadedTextures.push(tex)
      return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    })
    const cubeMesh = new THREE.Mesh(faceGeo, faceMaterials)
    cubeGroup.add(cubeMesh)

    // Soft contact shadow under the cube (especially prominent in gallery/c7fdb1f)
    const shadowTex = createContactShadowTexture()
    const shadowGeo = new THREE.PlaneGeometry(CUBE_SIZE * 2.35, CUBE_SIZE * 2.35)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: tone === 'gallery' ? 0.9 : 0.65,
    })
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
    shadowMesh.rotation.x = -Math.PI / 2
    shadowMesh.position.y = 0.002
    scene.add(shadowMesh)

    // Floor S-roll ink arrow
    const arrowTex = createFloorArrowTexture(
      tone === 'gallery'
        ? (a) => `rgba(23, 24, 28, ${a})`
        : (a) => `rgba(44, 40, 34, ${a})`,
    )
    const arrowGeo = new THREE.PlaneGeometry(FLOOR_ARROW_SIZE[0], FLOOR_ARROW_SIZE[1])
    const arrowMat = new THREE.MeshBasicMaterial({
      map: arrowTex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      opacity: 0.78,
      side: THREE.DoubleSide,
    })
    const arrowGroup = new THREE.Group()
    const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat)
    arrowMesh.renderOrder = 5
    arrowGroup.add(arrowMesh)
    scene.add(arrowGroup)

    initGroup()

    const center = new THREE.Vector3()
    const desired = new THREE.Vector3()
    const corner = new THREE.Vector3()
    const ndc = new THREE.Vector3()
    const tip = new THREE.Vector3()
    const lastAnchor = { left: -1, right: -1, top: -1, bottom: -1, hx: -1, hy: -1 }

    const measureCubeWidth = () => {
      cubeGroup.getWorldPosition(center)
      const half = CUBE_SIZE * 0.52
      let minX = 1
      let maxX = 0
      for (const [sx, sy, sz] of CORNER_SIGNS) {
        corner.set(center.x + sx * half, center.y + sy * half, center.z + sz * half)
        ndc.copy(corner).project(camera)
        const px = (ndc.x + 1) / 2
        if (px < minX) minX = px
        if (px > maxX) maxX = px
      }
      return Math.max(0.05, maxX - minX)
    }

    const fitFraming = () => {
      const target = controls.target.clone()
      let radius = camera.position.distanceTo(target)
      const polar = controls.getPolarAngle()
      const azimuth = controls.getAzimuthalAngle()
      for (let i = 0; i < 8; i++) {
        camera.position.set(
          target.x + radius * Math.sin(polar) * Math.sin(azimuth),
          target.y + radius * Math.cos(polar),
          target.z + radius * Math.sin(polar) * Math.cos(azimuth),
        )
        camera.lookAt(target)
        camera.updateMatrixWorld()
        const w = measureCubeWidth()
        if (Math.abs(w - TARGET_CUBE_WIDTH) < 0.012) break
        radius = THREE.MathUtils.clamp(
          radius * (w / TARGET_CUBE_WIDTH),
          controls.minDistance,
          controls.maxDistance,
        )
      }
      camera.lookAt(target)
      controls.update()
    }

    const resize = () => {
      const w = container.clientWidth || window.innerWidth
      const h = container.clientHeight || window.innerHeight
      if (w < 2 || h < 2) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      fitFraming()
      wakeRef.current?.()
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(container)

    let raf = 0
    let lastTime = 0
    let disposed = false
    let inView = true
    let ticking = false
    let settledFrames = 0

    const prevCamPos = camera.position.clone()
    const prevTarget = controls.target.clone()
    const prevCenter = new THREE.Vector3()
    const prevQuat = new THREE.Quaternion()
    cubeGroup.getWorldPosition(prevCenter)
    prevQuat.copy(cubeGroup.quaternion)

    const isDocHidden = () => typeof document !== 'undefined' && document.hidden

    const tick = (now: number) => {
      raf = 0
      if (disposed || !inView || isDocHidden()) {
        lastTime = 0
        return
      }
      ticking = true
      const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016)
      lastTime = now

      cubeGroup.getWorldPosition(center)

      // Follow cube XZ with floor shadow & S-mark
      shadowMesh.position.set(center.x, 0.002, center.z)
      arrowGroup.position.set(
        center.x + FLOOR_S_DIR.x * FLOOR_ARROW_DIST,
        0.03,
        center.z + FLOOR_S_DIR.z * FLOOR_ARROW_DIST,
      )
      arrowGroup.rotation.set(-Math.PI / 2, Math.PI, 0)

      // FollowControls
      desired.copy(center)
      desired.y = CUBE_SIZE * 0.2
      if (!orbiting || busyRef.current) {
        if (!busyRef.current && desired.distanceTo(controls.target) < 5e-4) {
          controls.target.copy(desired)
        } else {
          const speed = busyRef.current ? 5.5 : 1.4
          controls.target.lerp(desired, Math.min(1, dt * speed))
        }
      }
      const controlsMoved = controls.update()

      // Report screen-space anchor for PlaneInk & RollDownHint
      const report = onAnchorRef.current
      if (report) {
        const half = CUBE_SIZE * 0.52
        let minX = 1
        let maxX = 0
        let minY = 1
        let maxY = 0
        for (const [sx, sy, sz] of CORNER_SIGNS) {
          corner.set(center.x + sx * half, center.y + sy * half, center.z + sz * half)
          ndc.copy(corner).project(camera)
          const px = (ndc.x + 1) / 2
          const py = (1 - ndc.y) / 2
          if (px < minX) minX = px
          if (px > maxX) maxX = px
          if (py < minY) minY = py
          if (py > maxY) maxY = py
        }
        const left = THREE.MathUtils.clamp(minX, 0.02, 0.9)
        const right = THREE.MathUtils.clamp(maxX, 0.1, 0.98)
        const top = THREE.MathUtils.clamp(minY, 0.06, 0.85)
        const bottom = THREE.MathUtils.clamp(maxY, 0.15, 0.94)
        const width = Math.max(0.08, right - left)
        const height = Math.max(0.08, bottom - top)
        const cx = (left + right) / 2
        const cy = (top + bottom) / 2
        const preferRight = cx < 0.55
        const gutter = THREE.MathUtils.clamp(width * 0.12, 0.025, 0.05)
        const x = THREE.MathUtils.clamp(preferRight ? right + gutter : left - gutter, 0.08, 0.92)
        const y = THREE.MathUtils.clamp(cy - height * 0.08, 0.18, 0.55)

        tip.copy(center).addScaledVector(FLOOR_S_DIR, FLOOR_ARROW_DIST + FLOOR_ARROW_SIZE[1] * 0.55)
        tip.y = 0.04
        ndc.copy(tip).project(camera)
        const hx = THREE.MathUtils.clamp((ndc.x + 1) / 2, 0.04, 0.96)
        const hy = THREE.MathUtils.clamp((1 - ndc.y) / 2, 0.04, 0.96)

        if (
          Math.abs(left - lastAnchor.left) >= 0.008 ||
          Math.abs(right - lastAnchor.right) >= 0.008 ||
          Math.abs(top - lastAnchor.top) >= 0.008 ||
          Math.abs(bottom - lastAnchor.bottom) >= 0.008 ||
          Math.abs(hx - lastAnchor.hx) >= 0.01 ||
          Math.abs(hy - lastAnchor.hy) >= 0.01
        ) {
          lastAnchor.left = left
          lastAnchor.right = right
          lastAnchor.top = top
          lastAnchor.bottom = bottom
          lastAnchor.hx = hx
          lastAnchor.hy = hy
          report({
            cube: { left, right, top, bottom, cx, cy, width, height },
            x,
            y,
            preferRight,
            rollHintX: hx,
            rollHintY: hy,
            rollAngleDeg: 0,
          })
        }
      }

      renderer.render(scene, camera)

      const camDelta = camera.position.distanceTo(prevCamPos)
      const targetDelta = controls.target.distanceTo(prevTarget)
      const cubePosDelta = center.distanceTo(prevCenter)
      const cubeRotDelta = cubeGroup.quaternion.angleTo(prevQuat)
      prevCamPos.copy(camera.position)
      prevTarget.copy(controls.target)
      prevCenter.copy(center)
      prevQuat.copy(cubeGroup.quaternion)

      const followPending =
        (!orbiting || busyRef.current) && desired.distanceTo(controls.target) > 1e-3
      const moving =
        busyRef.current ||
        orbiting ||
        Boolean(controlsMoved) ||
        camDelta > 1e-4 ||
        targetDelta > 1e-4 ||
        cubePosDelta > 1e-4 ||
        cubeRotDelta > 1e-4 ||
        followPending

      ticking = false
      if (moving) {
        settledFrames = 0
      } else {
        settledFrames += 1
      }

      if (!disposed && inView && !isDocHidden() && settledFrames <= 12) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = 0
        lastTime = 0
      }
    }

    const wake = () => {
      settledFrames = 0
      if (disposed || !inView || isDocHidden() || raf || ticking) return
      lastTime = 0
      raf = requestAnimationFrame(tick)
    }
    wakeRef.current = wake

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting
            if (inView) {
              wake()
            } else if (raf) {
              cancelAnimationFrame(raf)
              raf = 0
              lastTime = 0
            }
          })
        : null
    io?.observe(container)

    const onVisibilityChange = () => {
      if (isDocHidden()) {
        if (raf) {
          cancelAnimationFrame(raf)
          raf = 0
        }
        lastTime = 0
      } else {
        wake()
      }
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange)
    }

    const onInputWake = () => wake()
    const inputListenerOpts: AddEventListenerOptions = { capture: true, passive: true }
    container.addEventListener('keydown', onInputWake, inputListenerOpts)
    container.addEventListener('pointerdown', onInputWake, inputListenerOpts)
    container.addEventListener('wheel', onInputWake, inputListenerOpts)
    container.addEventListener('touchstart', onInputWake, inputListenerOpts)

    wake()

    return () => {
      disposed = true
      wakeRef.current = null
      if (raf) cancelAnimationFrame(raf)
      ro.disconnect()
      io?.disconnect()
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
      container.removeEventListener('keydown', onInputWake, true)
      container.removeEventListener('pointerdown', onInputWake, true)
      container.removeEventListener('wheel', onInputWake, true)
      container.removeEventListener('touchstart', onInputWake, true)
      controls.removeEventListener('start', onOrbitStart)
      controls.removeEventListener('end', onOrbitEnd)
      controls.removeEventListener('change', onOrbitChange)
      controls.dispose()
      controlsRef.current = null
      groupRef.current = null
      coreGeo.dispose()
      coreMat.dispose()
      faceGeo.dispose()
      faceMaterials.forEach((m) => m.dispose())
      loadedTextures.forEach((t) => t.dispose())
      shadowGeo.dispose()
      shadowMat.dispose()
      shadowTex.dispose()
      arrowGeo.dispose()
      arrowMat.dispose()
      arrowTex.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }, [busyRef, initGroup, isCoarsePointer, tone])

  return (
    <div
      ref={interactionTargetRef}
      className={className}
      data-testid="cube-exhibit"
      tabIndex={0}
      aria-label={ariaLabel}
      onPointerDown={focusExhibit}
      style={{ touchAction: isCoarsePointer ? 'pan-y' : 'none', outline: 'none' }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}
