import { describe, expect, it } from 'vitest'
import {
  activeStationIndex,
  computeStationPose,
  interpolateHomeGlaze,
  readSentinelArchive,
  STATIONS,
  stationWeights,
} from './homeSpace'

describe('homeSpace 2D oil-chapter focus weights & Z-space zoom flight', () => {
  it('keeps all station weights at 0 on the hero surface', () => {
    expect(stationWeights(0)).toEqual([0, 0, 0])
    expect(activeStationIndex(0)).toBeNull()
  })

  it('peaks cleanly at each project oil painting (Alaya, do-it, SENTINEL)', () => {
    STATIONS.forEach((station, idx) => {
      const w = stationWeights(station.progress)
      expect(w[idx]).toBeGreaterThan(0.95)
      expect(activeStationIndex(station.progress)).toBe(idx)
      for (let j = 0; j < w.length; j++) {
        if (j !== idx) expect(w[j]).toBeLessThan(0.15)
      }
    })
  })

  it('moves each 2D oil painting monotonically forward in Z (far approach -> focus -> fly-past)', () => {
    for (let idx = 0; idx < 2; idx++) {
      const [in0, , , out1] = STATIONS[idx].window
      const samples = 24
      let prevZ = -Infinity
      for (let s = 0; s <= samples; s++) {
        const d = in0 + ((out1 - in0) * s) / samples
        const pose = computeStationPose(d, idx)
        expect(pose.z).toBeGreaterThanOrEqual(prevZ - 1e-6)
        prevZ = pose.z
      }
      const startPose = computeStationPose(in0, idx)
      const focusPose = computeStationPose(STATIONS[idx].progress, idx)
      const pastPose = computeStationPose(out1, idx)
      expect(startPose.z).toBeLessThan(-400)
      expect(Math.abs(focusPose.z)).toBeLessThan(35)
      expect(pastPose.z).toBeGreaterThan(350)
    }
  })

  it('zooms forward into the clicked 2D oil painting during click-surge and tilts with pointer parallax', () => {
    const base = computeStationPose(STATIONS[0].progress, 0)
    const surged = computeStationPose(STATIONS[0].progress, 0, { surge: 0.9 })
    expect(surged.z).toBeGreaterThan(base.z + 300)

    const tilted = computeStationPose(STATIONS[0].progress, 0, { pointer: { x: 0.8, y: -0.5 } })
    expect(tilted.rotateY).toBeLessThan(0)
    expect(tilted.rotateX).toBeLessThan(0)
  })
})

describe('homeSpace 2D sea oil-glaze interpolation', () => {
  it('preserves pure [1, 1, 1] sea light at hero and shifts glaze across chapters', () => {
    expect(interpolateHomeGlaze(0)).toEqual([1, 1, 1])

    const alaya = interpolateHomeGlaze(STATIONS[0].progress)
    const doIt = interpolateHomeGlaze(STATIONS[1].progress)
    const sentinel = interpolateHomeGlaze(STATIONS[2].progress)

    expect(alaya[2]).toBeGreaterThan(alaya[0])
    expect(doIt[0]).toBeGreaterThan(alaya[0])
    expect(sentinel[0]).toBeGreaterThan(sentinel[2])
  })

  it('blends ambient pigment glaze when hovering a .a-home-more entry', () => {
    const base = interpolateHomeGlaze(1, null)
    const cobalt = interpolateHomeGlaze(1, 2)
    expect(cobalt[2]).toBeGreaterThan(base[2])
  })
})

describe('readSentinelArchive', () => {
  it('safely reads valid or malformed SENTINEL localStorage records', () => {
    const valid = readSentinelArchive({
      getItem: () => JSON.stringify({ title: ['第七区过载停电事故', 'The Section 7 Overload Outage'] }),
    })
    expect(valid).toEqual(['第七区过载停电事故', 'The Section 7 Overload Outage'])

    expect(readSentinelArchive({ getItem: () => null })).toBeNull()
    expect(readSentinelArchive({ getItem: () => '{bad json' })).toBeNull()
    expect(readSentinelArchive({ getItem: () => JSON.stringify({ title: ['only-one'] }) })).toBeNull()
    expect(
      readSentinelArchive({
        getItem: () => {
          throw new Error('storage blocked')
        },
      }),
    ).toBeNull()
  })
})
