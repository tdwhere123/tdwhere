import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkShot } from './check-shot.mjs'

const sample = () => ({
  id: 'test', revision: 1,
  landmarks: { center: [0,0,0], side: [1,0,0] },
  views: [{ id: 'v', size: [800,600], position: [0,0,2], target: [0,0,0],
    fov: 60, near: 0.1, far: 100, margin: 0.05, required: ['center','side'] }],
})

test('单个静态机位无需模拟、时间线或分工', () => {
  assert.equal(checkShot(sample())[0], 'v center x=0.500 y=0.500')
})
test('可单独启用交付与时间检查', () => {
  const s = {...sample(), beats: [{id:'a',range:[0,1]}], duration:1, sampleTime:0, outputs:{a:'作品/图.png'}}
  assert.equal(checkShot(s).length, 2)
})
for (const [name, mutate, match] of [
  ['竖屏裁切', s => { s.views[0].size = [390,844] }, /安全范围外/],
  ['地标在机位后', s => { s.landmarks.center[2] = 3 }, /安全范围外/],
  ['遗漏必见地标', s => { delete s.landmarks.side }, /无效地标/],
  ['相同目录', s => { s.outputs = {a:'test/a',b:'Test/b'} }, /目录冲突/],
  ['路径越界', s => { s.outputs = {a:'test/../a'} }, /路径无效/],
  ['时间线缺口', s => { s.beats = [{id:'a',range:[0.2,1]}] }, /缺口/],
  ['缺少片长', s => { s.sampleTime = 20 }, /采样时刻/],
  ['无效光向', s => { s.sunDirection = [0,0,0] }, /非零向量/],
  ['无效相机', s => { s.views[0].near = 3000 }, /投影参数/],
  ['无效可选参数', s => { s.waveAmplitude = -1 }, /波幅/],
]) {
  test(name, () => {
    const shot = sample()
    mutate(shot)
    assert.throws(() => checkShot(shot), match)
  })
}
