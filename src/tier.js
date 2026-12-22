// Réglage de la richesse de la scène selon l'appareil ; ?q=bas|moyen|haut pour forcer.
const T = {
  bas: { name: 'bas', sortEvery: 2, envEvery: 4, density: 0.72, boughs: 0.8, lod: [3.6, 10], dpr: 1.3, msaa: 2, dof: false, stars: true, twoBulbs: false, forest: 260, snow: 260, bulbGap: 1.9, env: 64, balls: 90, scatter: 120 },
  moyen: { name: 'moyen', sortEvery: 2, envEvery: 2, density: 0.92, boughs: 1, lod: [5, 15], dpr: 1.5, msaa: 2, dof: true, stars: true, twoBulbs: true, forest: 420, snow: 520, bulbGap: 1.5, env: 128, balls: 140, scatter: 200 },
  haut: { name: 'haut', sortEvery: 1, envEvery: 1, density: 1.05, boughs: 1.15, lod: [8.5, 25], dpr: 2, msaa: 4, dof: true, stars: true, twoBulbs: true, forest: 700, snow: 900, bulbGap: 1.3, env: 256, balls: 180, scatter: 200 },
}
export const isTouch = matchMedia('(pointer: coarse)').matches
export function pickTier(renderer) {
  const forced = new URLSearchParams(location.search).get('q')
  if (T[forced]) return T[forced]
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info')
  const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
  const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4
  if (isTouch) return cores <= 6 || mem <= 4 || /Mali-(4|T|G3|G5)|Adreno \(TM\) [3-5]|PowerVR/i.test(name) ? T.bas : T.moyen
  if (/SwiftShader|Basic Render|llvmpipe/i.test(name)) return T.bas
  if (/RTX|GTX|Radeon.*(RX|Pro)|Apple M|Arc.*A[3-9]/i.test(name)) return T.haut
  return T.moyen
}
