// ---------------------------------------------------------------------------
// Scene.jsx — the Three.js stage: camera rig, the flower mesh, the climax
// typography and the post-processing (bloom + vignette) stack. Everything is
// driven by the shared master timeline; nothing here uses React state.
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'

import { CAMERA_KEYS, CAMERA_FOV } from '../config.js'
import { getTime, getState } from '../timeline.js'
import { createTextAtlas } from './textAtlas.js'
import { createWordMaterial, updateWordMaterial } from './wordShaders.js'
import { buildFlowerGeometry, buildClimaxGeometry } from './wordField.js'
import languageData from '../data/languageData.json'

const VIEW =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('view')
    : null

// non-uniform Catmull-Rom sampling of the camera keyframes
function sampleCamera(t) {
  const keys = CAMERA_KEYS
  let i = 0
  while (i < keys.length - 2 && t > keys[i + 1].t) i++
  const k0 = keys[Math.max(0, i - 1)]
  const k1 = keys[i]
  const k2 = keys[Math.min(keys.length - 1, i + 1)]
  const k3 = keys[Math.min(keys.length - 1, i + 2)]

  const span = Math.max(k2.t - k1.t, 1e-5)
  const u = Math.min(Math.max((t - k1.t) / span, 0), 1)

  const out = []
  for (let c = 0; c < 3; c++) {
    const p0 = k0.pos[c]
    const p1 = k1.pos[c]
    const p2 = k2.pos[c]
    const p3 = k3.pos[c]
    const dt0 = Math.max(k1.t - k0.t, 1e-5)
    const dt1 = Math.max(k2.t - k1.t, 1e-5)
    const dt2 = Math.max(k3.t - k2.t, 1e-5)
    // finite-difference tangents (non-uniform Catmull-Rom)
    const m1 = ((p2 - p1) / dt1 - (p1 - p0) / dt0) * 0.5 * (dt1 + dt0)
    const m2 = ((p3 - p2) / dt2 - (p2 - p1) / dt1) * 0.5 * (dt1 + dt2)
    const u2 = u * u
    const u3 = u2 * u
    out.push(
      (2 * u3 - 3 * u2 + 1) * p1 +
        (u3 - 2 * u2 + u) * m1 +
        (-2 * u3 + 3 * u2) * p2 +
        (u3 - u2) * m2
    )
  }

  const tgt = []
  for (let c = 0; c < 3; c++) {
    tgt.push(k1.target[c] + (k2.target[c] - k1.target[c]) * u)
  }
  return { pos: out, target: tgt }
}

export default function Scene() {
  const { camera } = useThree()

  const flower = useMemo(() => buildFlowerGeometry(), [])
  const climax = useMemo(() => buildClimaxGeometry(), [])
  const atlas = useMemo(
    () => createTextAtlas(languageData.map((l) => l.text)),
    []
  )
  const material = useMemo(() => createWordMaterial(atlas), [atlas])
  const climaxMaterial = useMemo(() => createWordMaterial(atlas), [atlas])

  // once the display webfont is ready, re-render the atlas with it
  useEffect(() => {
    let alive = true
    if (typeof document === 'undefined' || !document.fonts) return
    const loads = [
      document.fonts.load('600 64px "Cormorant Garamond"'),
      document.fonts.load('600 64px "Playfair Display"'),
    ]
    Promise.allSettled(loads)
      .then(() => document.fonts.ready)
      .then(() => {
        if (alive) atlas.userData.redraw?.()
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [atlas])

  const climaxRef = useRef()
  const target = useMemo(() => new THREE.Vector3(0, 0.1, 0), [])

  useFrame(() => {
    const t = getTime()
    const s = getState(t)

    // --- camera: keyframed orbit + a barely-there handheld drift -----------
    const cam = sampleCamera(t)
    const driftX = Math.sin(t * 0.62) * 0.035
    const driftY = Math.cos(t * 0.5) * 0.028
    camera.position.set(cam.pos[0] + driftX, cam.pos[1] + driftY, cam.pos[2])
    target.set(cam.target[0], cam.target[1], cam.target[2])
    // inspection helper: ?view=top | side | high overrides the camera path
    if (VIEW === 'top') {
      camera.position.set(0.01, 5.2, 0.8)
      target.set(0, 0.4, 0)
    } else if (VIEW === 'side') {
      camera.position.set(0, 0.72, 4.5)
      target.set(0, 0.4, 0)
    } else if (VIEW === 'high') {
      camera.position.set(0.6, 2.6, 3.4)
      target.set(0, 0.4, 0)
    }
    camera.lookAt(target)
    if (camera.fov !== CAMERA_FOV) {
      camera.fov = CAMERA_FOV
      camera.updateProjectionMatrix()
    }

    // --- materials ---------------------------------------------------------
    updateWordMaterial(material, s)
    updateWordMaterial(climaxMaterial, s)

    // --- climax phrases ride 1.95 units in front of the lens ---------------
    if (climaxRef.current) {
      const m = climaxRef.current
      m.position.copy(camera.position)
      m.quaternion.copy(camera.quaternion)
      m.translateZ(-1.95)
      m.position.y += 0.05
      m.rotateZ(Math.sin(t * 0.55) * 0.006)
      m.visible = s.uClimax > 0.001 && s.uClimax < 0.999 && s.t < 16.1
    }
  })

  return (
    <>
      <color attach="background" args={['#000000']} />

      <mesh geometry={flower.geometry} material={material} frustumCulled={false} />

      <mesh
        ref={climaxRef}
        geometry={climax.geometry}
        material={climaxMaterial}
        frustumCulled={false}
      />

      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.42}
          luminanceThreshold={0.72}
          luminanceSmoothing={0.22}
          mipmapBlur
        />
        <Vignette eskil={false} offset={0.34} darkness={0.6} />
      </EffectComposer>
    </>
  )
}
