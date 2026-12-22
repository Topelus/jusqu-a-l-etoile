import * as THREE from 'three'

// Trois emblèmes des rois du Danxomè, dans l'esprit des tentures appliquées d'Abomey.
export const ART = ['Le requin, emblème du roi Béhanzin', 'L’ananas, emblème du roi Agonglo', 'Le bateau, emblème du roi Agadja']

export function artAtlas() {
  const W = 512, H = 320, c = document.createElement('canvas'); c.width = W * 3; c.height = H
  const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round'
  const cell = (i, ground, a, b, draw) => {
    x.save(); x.translate(i * W, 0); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.fillStyle = ground; x.fillRect(0, 0, W, H)
    for (const [y, s] of [[0, 1], [H, -1]]) { // frise de triangles cousus
      x.fillStyle = a; x.fillRect(0, s > 0 ? 0 : H - 40, W, 40); x.fillStyle = b
      for (let k = 0; k < 16; k++) { x.beginPath(); x.moveTo(k * 32, y + s * 38); x.lineTo(k * 32 + 16, y + s * 8); x.lineTo(k * 32 + 32, y + s * 38); x.fill() }
    }
    draw(); x.restore()
  }
  // pièce de tissu : un aplat, puis un point de couture clair le long du bord
  const cloth = (fill, path) => { x.beginPath(); path(); x.closePath(); x.fillStyle = fill; x.fill(); x.strokeStyle = '#fff3d2'; x.lineWidth = 3; x.setLineDash([9, 7]); x.stroke(); x.setLineDash([]) }
  cell(0, '#e7a52c', '#8e1220', '#f6e7c6', () => {
    cloth('#16315f', () => { x.moveTo(92, 168); x.quadraticCurveTo(150, 92, 268, 106); x.quadraticCurveTo(352, 116, 400, 160); x.lineTo(452, 96); x.quadraticCurveTo(440, 160, 456, 226); x.lineTo(398, 184); x.quadraticCurveTo(300, 236, 190, 222); x.quadraticCurveTo(130, 212, 92, 168) })
    cloth('#8e1220', () => { x.moveTo(228, 108); x.quadraticCurveTo(262, 62, 306, 56); x.quadraticCurveTo(292, 90, 306, 116) })
    cloth('#8e1220', () => { x.moveTo(222, 200); x.quadraticCurveTo(236, 250, 282, 262); x.quadraticCurveTo(270, 222, 284, 200) })
    x.fillStyle = '#fff3d2'; x.beginPath(); x.moveTo(98, 172); x.lineTo(166, 180); for (let k = 0; k < 5; k++) { x.lineTo(160 - k * 13, 194 - k * 3); x.lineTo(153 - k * 13, 181 - k * 2) } x.fill()
    x.beginPath(); x.arc(160, 142, 11, 0, 7); x.fill(); x.fillStyle = '#0a0a12'; x.beginPath(); x.arc(162, 142, 5, 0, 7); x.fill()
    x.strokeStyle = '#fff3d2'; x.lineWidth = 5; for (const k of [0, 16, 32]) { x.beginPath(); x.arc(196 + k, 164, 22, -0.8, 0.8); x.stroke() }
  })
  cell(1, '#15131c', '#c23318', '#f0b53a', () => {
    for (const a of [-1.05, -0.62, -0.2, 0.2, 0.62, 1.05]) cloth('#1f8a4c', () => { const X = 256 + Math.sin(a) * 82, Y = 128 - Math.cos(a) * 74; x.moveTo(244, 134); x.quadraticCurveTo(256 + Math.sin(a) * 30 - 16, 90, X, Y); x.quadraticCurveTo(256 + Math.sin(a) * 40 + 18, 96, 268, 134) })
    cloth('#f0a92c', () => { x.ellipse(256, 196, 62, 74, 0, 0, 7) })
    x.save(); x.beginPath(); x.ellipse(256, 196, 58, 70, 0, 0, 7); x.clip(); x.strokeStyle = '#8a3b10'; x.lineWidth = 5
    for (let k = -8; k < 12; k++) { x.beginPath(); x.moveTo(160 + k * 24, 110); x.lineTo(260 + k * 24, 290); x.stroke(); x.beginPath(); x.moveTo(352 - k * 24, 110); x.lineTo(252 - k * 24, 290); x.stroke() } x.restore()
  })
  cell(2, '#efe0bd', '#16315f', '#e7a52c', () => {
    cloth('#8e1220', () => { x.moveTo(110, 190); x.lineTo(402, 190); x.quadraticCurveTo(384, 246, 338, 250); x.lineTo(172, 250); x.quadraticCurveTo(126, 246, 110, 190) })
    x.strokeStyle = '#4a2410'; x.lineWidth = 9; for (const X of [190, 268, 340]) { x.beginPath(); x.moveTo(X, 190); x.lineTo(X, 66); x.stroke() }
    for (const [X, w, t] of [[190, 62, 86], [268, 74, 74], [340, 52, 96]]) cloth('#1c4f86', () => { x.moveTo(X - w / 2, t); x.quadraticCurveTo(X + w * 0.75, (t + 176) / 2, X - w / 2, 176); x.lineTo(X + w / 2, 176); x.quadraticCurveTo(X + w * 1.05, (t + 176) / 2, X + w / 2, t) })
    x.fillStyle = '#c23318'; for (const X of [190, 268, 340]) { x.beginPath(); x.moveTo(X, 52); x.lineTo(X + 36, 62); x.lineTo(X, 74); x.fill() }
    x.fillStyle = '#e7a52c'; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(170 + k * 44, 218, 9, 0, 7); x.fill() }
    x.strokeStyle = '#1c4f86'; x.lineWidth = 8; x.beginPath(); for (let k = 0; k <= 60; k++) { const X = 70 + k * 6.2, Y = 264 + Math.sin(k * 0.75) * 7; k ? x.lineTo(X, Y) : x.moveTo(X, Y) } x.stroke()
  })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter
  return t
}
