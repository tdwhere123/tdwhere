import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coverBounds, peakRows } from './inspect-frame.mjs'

test('横图和竖图按中心覆盖，等比例时不裁切', () => {
  assert.deepEqual(coverBounds(16, 9, 1, 1), [3.5, 0, 12.5, 9])
  assert.deepEqual(coverBounds(9, 16, 1, 1), [0, 3.5, 9, 12.5])
  assert.deepEqual(coverBounds(16, 9, 32, 18), [0, 0, 16, 9])
})
test('按区内平均值选择行，保留末列，并列取最上方', () => {
  assert.deepEqual(peakRows([0, 200, 0, 0, 1, 110, 110, 0, 0, 0], 5, 2, 2), [1, 0])
  assert.deepEqual(peakRows([0, 0, 0, 1], 2, 2, 2), [0, 1])
})
test('拒绝空画幅、空分区和错误像素数', () => {
  assert.throws(() => coverBounds(0, 2, 1, 2))
  assert.throws(() => peakRows([1], 1, 1, 2))
  assert.throws(() => peakRows([1], 2, 1, 1))
})
