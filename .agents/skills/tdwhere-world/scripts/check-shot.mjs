import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { PerspectiveCamera, Vector3 } from 'three'

const named = x => typeof x === 'string' && x.trim().length > 0
const finite = Number.isFinite
const vector = (v, n = 3) => Array.isArray(v) && v.length === n && v.every(finite)
function requireValue(ok, message) {
  if (!ok) throw new Error(message)
}

export function checkShot(s) {
  requireValue(named(s?.id) && Number.isInteger(s.revision) && s.revision > 0, '镜头 ID 或版本无效')
  requireValue(Array.isArray(s.views) && s.views.length, '缺少机位')
  if ('seed' in s) requireValue(Number.isInteger(s.seed), '种子无效')
  if ('waterY' in s) requireValue(finite(s.waterY), '水位无效')
  if ('waveAmplitude' in s) requireValue(finite(s.waveAmplitude) && s.waveAmplitude >= 0, '波幅无效')
  for (const key of ['sunDirection', 'windDirection']) {
    if (key in s) requireValue(vector(s[key]) && Math.hypot(...s[key]) > 0, key + ' 需要非零向量')
  }
  if ('duration' in s || 'sampleTime' in s) {
    requireValue(finite(s.duration) && s.duration > 0 && finite(s.sampleTime) && s.sampleTime >= 0 && s.sampleTime <= s.duration, '检查采样时刻与片长')
  }
  if ('outputs' in s) {
    requireValue(s.outputs && typeof s.outputs === 'object' && !Array.isArray(s.outputs), '交付路径无效')
    const paths = new Set()
    for (const [role, file] of Object.entries(s.outputs)) {
      const parts = typeof file === 'string' ? file.split('/') : []
      requireValue(named(role) && parts.length > 1 && parts.every(p => named(p) && p !== '.' && p !== '..' && !/[\\:]/.test(p)), role + ' 输出路径无效')
      const dir = parts[0].toLowerCase()
      requireValue(!paths.has(dir), role + ' 输出目录冲突')
      paths.add(dir)
    }
    requireValue(paths.size, '缺少交付路径')
  }
  if ('beats' in s) {
    let end = 0
    const names = new Set()
    requireValue(Array.isArray(s.beats), '滚动段格式错误')
    for (const {id, range} of s.beats) {
      requireValue(named(id) && !names.has(id), '滚动段 ID 缺失或重复')
      names.add(id)
      requireValue(vector(range, 2) && range[0] === end && range[1] > end && range[1] <= 1, id + ' 滚动段有重叠、缺口或倒序')
      end = range[1]
    }
    requireValue(end === 1, '滚动段未覆盖到终点')
  }
  const ids = new Set(), result = []
  for (const view of s.views) {
    const {id, size, position, target, fov, near, far, required, margin} = view
    requireValue(named(id) && !ids.has(id), '视图 ID 缺失或重复')
    ids.add(id)
    requireValue(vector(size, 2) && size.every(n => Number.isInteger(n) && n > 0), id + ' 分辨率错误')
    requireValue(vector(position) && vector(target) && (position[0] !== target[0] || position[2] !== target[2]), id + ' 需要非垂直的 Y 向上相机')
    requireValue([near,far,fov,margin].every(finite) && near > 0 && far > near && fov > 0 && fov < 180 && margin >= 0 && margin < 0.5, id + ' 投影参数无效')
    requireValue(Array.isArray(required) && required.length, id + ' 未指定必见地标')
    const camera = new PerspectiveCamera(fov, size[0] / size[1], near, far)
    camera.position.fromArray(position)
    camera.lookAt(...target)
    camera.updateMatrixWorld()
    for (const name of required) {
      const point = s.landmarks?.[name]
      requireValue(named(name) && vector(point), id + ' 无效地标 ' + name)
      const v = new Vector3(...point).project(camera)
      const x = (1 + v.x) / 2, y = (1 - v.y) / 2
      const label = [id, name, 'x=' + x.toFixed(3), 'y=' + y.toFixed(3)].join(' ')
      requireValue(v.z >= -1 && v.z <= 1 && Math.min(x, 1-x, y, 1-y) >= margin, label + ' 在安全范围外')
      result.push(label)
    }
  }
  requireValue(ids.size, '缺少机位')
  return result
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    requireValue(process.argv[2], '用法：node check-shot.mjs <镜头 JSON 路径>')
    const shot = JSON.parse(readFileSync(process.argv[2], 'utf8'))
    console.log(checkShot(shot).join('\n'))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
