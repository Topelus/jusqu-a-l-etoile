// Photo souvenir : la vue finale au format portrait, avec le titre, partagée ou enregistrée.
export async function takePhoto(c) {
  const x = c.getContext('2d'), W = c.width, H = c.height
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.shadowColor = 'rgba(5,8,20,.8)'; x.shadowBlur = 26; x.fillStyle = '#fff0cd'
  x.font = `700 ${W * 0.135}px "Grenze Gotisch"`; x.fillText('Joyeux Noël', W / 2, H * 0.085)
  x.font = `600 ${W * 0.034}px Grenze`; x.fillText('Jusqu’à l’étoile, Noël 2026', W / 2, H * 0.968)
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92))
  const file = new File([blob], 'mon-sapin.jpg', { type: 'image/jpeg' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Joyeux Noël' }); return '' } catch (e) { if (e.name === 'AbortError') return '' }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mon-sapin.jpg'; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 20000)
  if (import.meta.env.DEV) window.__photo = blob
  return 'Photo enregistrée'
}
