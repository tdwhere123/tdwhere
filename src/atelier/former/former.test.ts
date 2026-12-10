import { describe, expect, it } from 'vitest'
import { archiveAmbientAmp, computeArchiveDpr } from './archiveScene'
import { CURRENT_GENERATION, FORMER_ERAS, eraById, isEraId, type EraId } from './data'
import { CUBE_FACE_POSITIONS, CUBE_STAGE_IDS, cubeProjects, cubeStageIdByFace } from './sites/shared/cubeData'
import { emptyCubeAnchor } from './sites/shared/cubeScreenAnchor'
import { sceneAt } from './sites/pond/sceneAt'
import {
  caption as poolCaption,
  lightAt as poolLightAt,
  nextSky,
  poolWeatherAt,
} from './sites/pool/poolWeather'
import { caption, lightAt, weatherNow } from './sites/lake/weather'
import { islandSky } from './sites/lake/island/state'

describe('Former sites archive metadata (6 authentic historical homepages)', () => {
  it('defines all six retired eras in chronological order with exact commits and routes', () => {
    const ids = FORMER_ERAS.map((e) => e.id)
    expect(ids).toEqual(['cube', 'field', 'atelier', 'pond', 'pool', 'lake'])

    const expectedCommits: Record<EraId, string> = {
      cube: '4081cad',
      field: 'c7fdb1f',
      atelier: 'c5fb0c6',
      pond: '5f03bc1',
      pool: '9054c72',
      lake: '2c68f51',
    }

    for (const era of FORMER_ERAS) {
      expect(era.commit).toBe(expectedCommits[era.id])
      expect(era.route).toBe(`/former/${era.id}`)
      expect(era.commits).toContain(era.commit)
      expect(era.date).toMatch(/^2026-\d{2}-\d{2}$/)
      expect(isEraId(era.id)).toBe(true)
      expect(eraById(era.id)).toBe(era)

      for (const pair of [
        era.span,
        era.title,
        era.shortTitle,
        era.monument,
        era.summary,
        era.whatItTried,
        era.whyRetired,
        era.enterLabel,
      ]) {
        expect(pair[0].trim().length).toBeGreaterThan(0)
        expect(pair[1].trim().length).toBeGreaterThan(0)
      }
    }

    expect(isEraId(undefined)).toBe(false)
    expect(isEraId('unknown')).toBe(false)
    expect(() => eraById('unknown' as EraId)).toThrow()
  })

  it('includes a bilingual colophon pointing back to the current sea homepage', () => {
    expect(CURRENT_GENERATION.title[0]).toContain('朱家尖')
    expect(CURRENT_GENERATION.title[1]).toContain('Zhujiajian')
    expect(CURRENT_GENERATION.note[0].length).toBeGreaterThan(10)
    expect(CURRENT_GENERATION.note[1].length).toBeGreaterThan(10)
    expect(CURRENT_GENERATION.linkLabel[0].length).toBeGreaterThan(0)
    expect(CURRENT_GENERATION.linkLabel[1].length).toBeGreaterThan(0)
  })
})

describe('Restored historical site helper contracts', () => {
  it('Era I & II (cube / field): maps all 6 cube faces uniquely to the 6 stage ids', () => {
    expect(cubeProjects).toHaveLength(6)
    expect(new Set(cubeProjects.map((p) => p.id))).toEqual(new Set(CUBE_STAGE_IDS))
    expect(new Set(cubeProjects.map((p) => p.face))).toEqual(new Set(CUBE_FACE_POSITIONS))
    expect(Object.keys(cubeStageIdByFace)).toHaveLength(6)

    const anchor = emptyCubeAnchor()
    expect(anchor.cube.right).toBeGreaterThan(anchor.cube.left)
    expect(anchor.cube.bottom).toBeGreaterThan(anchor.cube.top)
  })

  it('Era IV (pond): interpolates smoothly across the 5 pond hours via sceneAt', () => {
    const chapters = [0, 0, 1, 2, 3, 4].map((scene, center) => ({ center, scene }))
    expect(sceneAt(chapters, 0)).toBe(0)
    expect(sceneAt(chapters, 1)).toBe(0)
    expect(sceneAt(chapters, 2)).toBe(1)
    expect(sceneAt(chapters, 5)).toBe(4)
    const mid = sceneAt(chapters, 2.5)
    expect(mid).toBeGreaterThan(1)
    expect(mid).toBeLessThan(2)
  })

  it('Era V (pool): defaults to rain over the cubic pool and cycles skies with valid lighting', () => {
    const sampleDate = new Date(2026, 9, 17, 15, 30)
    const rain = poolWeatherAt(sampleDate)
    expect(rain.sky).toBe('rain')
    expect(rain.season).toBe('autumn')
    const [zh, en] = poolCaption(rain)
    expect(zh).toContain('下雨')
    expect(en).toContain('raining')

    const light = poolLightAt(rain)
    expect(light.paper).toHaveLength(3)
    expect(light.water).toHaveLength(3)
    expect(light.deep).toHaveLength(3)
    expect(nextSky('rain')).toBe('sun')
    expect(nextSky('snow')).toBe('rain')
  })

  it('Era VI (lake): produces valid bilingual island weather and sky lighting', () => {
    const clock = { start: 1_700_000_000_000, hour: 15, season: 2, seed: 'former-test' }
    const w = weatherNow(clock, 1_700_000_005_000)
    const [zh, en] = caption(w)
    expect(zh.length).toBeGreaterThan(0)
    expect(en.length).toBeGreaterThan(0)
    const light = lightAt(w)
    expect(light.paper).toHaveLength(3)
    expect(light.water).toHaveLength(3)

    const sky = islandSky(clock, 1_700_000_005_000)
    expect(sky.sun).toHaveLength(3)
    expect(sky.light.sun).toBeGreaterThanOrEqual(0)
  })

  it('ArchiveStage3D helpers: caps DPR at 1.25 within 1.6M pixel budget and damps idle motion smoothly', () => {
    expect(computeArchiveDpr(1000, 500, 1)).toBe(1)
    expect(computeArchiveDpr(1000, 500, 2)).toBe(1.25)

    const hiResDpr = computeArchiveDpr(2560, 1440, 2)
    expect(hiResDpr).toBeLessThan(1.25)
    expect(2560 * 1440 * hiResDpr * hiResDpr).toBeLessThanOrEqual(1_600_000 + 1)

    expect(archiveAmbientAmp(0, true)).toBe(0)
    expect(archiveAmbientAmp(0, false)).toBe(1)
    expect(archiveAmbientAmp(2.0, false)).toBe(1)
    expect(archiveAmbientAmp(2.5, false)).toBeCloseTo(0.5, 5)
    expect(archiveAmbientAmp(3.0, false)).toBe(0)
    expect(archiveAmbientAmp(5.0, false)).toBe(0)
  })
})
