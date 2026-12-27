import sharp from 'sharp'
import { pathToFileURL } from 'node:url'

// Compare horizontal alignments in an opaque still. Ties go to the topmost row.
export function peakRows(gray, width, height, bands = 10) {
  if (![width, height, bands].every(n => Number.isSafeInteger(n) && n > 0) ||
      gray.length !== width * height || bands > width) throw Error('检查像素、尺寸和分区数')
  return Array.from({ length: bands }, (_, i) => {
    const start = Math.round(i * width / bands)
    const end = Math.round((i + 1) * width / bands)
    let peak = -1, row = 0
    for (let y = 0; y < height; y++) {
      let sum = 0
      for (let x = start; x < end; x++) sum += gray[y * width + x]
      if (sum > peak) { peak = sum; row = y }
    }
    return row
  })
}

// Continuous source bounds for centered CSS object-fit: cover.
export function coverBounds(w, h, vw, vh) {
  if (![w, h, vw, vh].every(n => Number.isFinite(n) && n > 0)) throw Error('画幅尺寸无效')
  const scale = Math.min(w / vw, h / vh)
  const dx = (w - vw * scale) / 2
  const dy = (h - vh * scale) / 2
  return [dx, dy, w - dx, h - dy]
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [ratio, ...files] = process.argv.slice(2)
    if (!/^\d+x\d+$/.test(ratio) || !files.length) throw Error('用法：node inspect-frame.mjs 宽x高 图像路径…')
    const [vw, vh] = ratio.split('x').map(Number)
    for (const file of files) {
      const source = sharp(file)
      const meta = await source.metadata()
      if ((meta.pages ?? 1) > 1 || (meta.hasAlpha && !(await source.stats()).isOpaque))
        throw Error(file + ' 请提供已合成背景的不透明静帧')
      const { data, info: { width, height } } = await source.autoOrient().greyscale().raw().toBuffer({ resolveWithObject: true })
      const bounds = coverBounds(width, height, vw, vh).map(n => +n.toFixed(2))
      const peaks = peakRows(data, width, height, Math.min(width, 10))
      console.log(JSON.stringify({ file, width, height, viewport: ratio, bounds, peaks }))
    }
  } catch (err) { console.error(err.message); process.exitCode = 1 }
}
