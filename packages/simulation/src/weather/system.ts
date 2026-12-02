import type {
  BuildingInstanceId,
  DisasterDifficulty,
  EnvironmentState,
  GameCatalogs,
  GameEvent,
  RegionDefinition,
  Season,
  TechnologyModifier,
  VillageState,
  WeatherForecastEntry,
  WeatherState,
  WeatherType,
} from '@langta/shared'
import { deductVillageResources } from '../inventory/queries.ts'
import { getEffectiveModifier } from '../research/system.ts'

// Independent deterministic LCG for Weather stream (never touches world/villager RNG!)
function nextWeatherRand(seedState: number): {
  value: number
  nextSeed: number
} {
  const next = (Math.imul(seedState >>> 0, 1664525) + 1013904223) >>> 0
  return { value: next / 0x100000000, nextSeed: next }
}

function hashSeedString(seed: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h || 1337
}

export function resolveSeasonForCalendar(
  month: number,
  region?: RegionDefinition,
): Season {
  const seasons = region?.climate.seasons ?? [
    'spring',
    'summer',
    'autumn',
    'winter',
  ]
  const idx = Math.floor(((Math.max(1, month) - 1) % 12) / 3) % seasons.length
  return seasons[idx]
}

function rollWeatherForSeason(
  rngSeed: number,
  season: Season,
  region?: RegionDefinition,
): { weather: WeatherType; tempC: number; rainfall: number; nextSeed: number } {
  const r1 = nextWeatherRand(rngSeed)
  const r2 = nextWeatherRand(r1.nextSeed)
  const climate = region?.climate
  const rainP = climate?.rainProbability[season] ?? 0.3
  const stormP = climate?.stormProbability[season] ?? 0.08
  const droughtP = climate?.droughtProbability[season] ?? 0.05
  const coldP = climate?.coldSpellProbability[season] ?? 0.04
  const baseTemp = climate?.baseTemperatureC[season] ?? 26

  let weather: WeatherType = 'sunny'
  let rainfall = 0
  let tempOffset = Math.round((r2.value - 0.5) * 4)

  if (r1.value < stormP) {
    weather = 'thunderstorm'
    rainfall = 85
    tempOffset -= 3
  } else if (r1.value < stormP + rainP * 0.4) {
    weather = 'heavy_rain'
    rainfall = 65
    tempOffset -= 2
  } else if (r1.value < stormP + rainP) {
    weather = 'light_rain'
    rainfall = 35
    tempOffset -= 1
  } else if (r1.value < stormP + rainP + droughtP) {
    weather = 'heatwave'
    rainfall = 0
    tempOffset += 5
  } else if (r1.value < stormP + rainP + droughtP + coldP) {
    weather = 'cold_spell'
    rainfall = 5
    tempOffset -= 6
  } else if (r1.value > 0.85) {
    weather = 'cloudy'
    rainfall = 5
  }

  return {
    weather,
    tempC: Math.round(baseTemp + tempOffset),
    rainfall,
    nextSeed: r2.nextSeed,
  }
}

export function createInitialWeatherState(
  worldSeed: string,
  region?: RegionDefinition,
): WeatherState {
  let rng = hashSeedString(`weather:${worldSeed}:${region?.id ?? 'bac_bo'}`)
  const season = resolveSeasonForCalendar(1, region)
  const forecast: WeatherForecastEntry[] = []
  for (let d = 1; d <= 5; d++) {
    const roll = rollWeatherForSeason(rng, season, region)
    rng = roll.nextSeed
    forecast.push({
      day: d,
      weather: roll.weather,
      temperatureC: roll.tempC,
      rainfallMm: roll.rainfall,
    })
  }
  const first = forecast[0]
  return {
    season,
    currentWeather: first.weather,
    temperatureC: first.temperatureC,
    humidity: first.rainfallMm > 0 ? 80 : 55,
    rainfall: first.rainfallMm,
    windIntensity: first.weather === 'thunderstorm' ? 75 : 20,
    weatherEndsAtTick: 720,
    rngSeedState: rng,
    forecast,
    activeEvent: null,
    lastNaturalEventTick: -1,
    disasterDifficulty: 'normal',
    reducedEffects: false,
  }
}

export function createInitialEnvironmentState(): EnvironmentState {
  return {
    waterQuality: 90,
    averageSoilFertility: 85,
    pollutionLevel: 5,
    wasteStock: 0,
    environmentalQuality: 92,
    damagedBuildingIds: {},
  }
}

export function setDisasterDifficulty(
  state: VillageState,
  difficulty: DisasterDifficulty,
): VillageState {
  return {
    ...state,
    weather: { ...state.weather, disasterDifficulty: difficulty },
  }
}

export function setReducedWeatherEffects(
  state: VillageState,
  reduced: boolean,
): VillageState {
  return {
    ...state,
    weather: { ...state.weather, reducedEffects: reduced },
  }
}

export function recoverEnvironmentAction(
  state: VillageState,
  action: 'clean_waste' | 'irrigate_all' | 'plant_trees',
  catalogs: Pick<GameCatalogs, 'resources'>,
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  if (action === 'irrigate_all') {
    const ded = deductVillageResources(
      state,
      [{ resourceId: 'water', amount: 4 }],
      catalogs.resources,
    )
    if (!ded.ok) {
      return {
        ok: false,
        state,
        events: [],
        error: 'Cần 4 Nước để tưới tiêu khẩn cấp.',
      }
    }
    const nextFarms = { ...ded.state.farms }
    for (const [id, f] of Object.entries(nextFarms)) {
      nextFarms[id] = {
        ...f,
        soilMoisture: Math.min(100, f.soilMoisture + 45),
      }
    }
    return {
      ok: true,
      state: { ...ded.state, farms: nextFarms },
      events: [
        {
          type: 'ENVIRONMENT_RECOVERED',
          detail: 'Đã cấp nước tưới khẩn cấp cho toàn bộ ruộng.',
          tick: state.clock.tick,
        },
      ],
    }
  }

  const nextEnv: EnvironmentState = {
    ...state.environment,
    wasteStock:
      action === 'clean_waste'
        ? Math.max(0, state.environment.wasteStock - 10)
        : state.environment.wasteStock,
    pollutionLevel: Math.max(0, state.environment.pollutionLevel - 12),
    waterQuality: Math.min(100, state.environment.waterQuality + 8),
    environmentalQuality: Math.min(
      100,
      state.environment.environmentalQuality + 10,
    ),
  }
  return {
    ok: true,
    state: { ...state, environment: nextEnv },
    events: [
      {
        type: 'ENVIRONMENT_RECOVERED',
        detail:
          action === 'clean_waste'
            ? 'Đã thu gom chất thải & cải thiện vệ sinh làng.'
            : 'Đã trồng cây xanh cải thiện môi trường.',
        tick: state.clock.tick,
      },
    ],
  }
}

export function repairDamagedBuilding(
  state: VillageState,
  buildingId: BuildingInstanceId,
  catalogs: Pick<GameCatalogs, 'resources'>,
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  const cond = state.environment.damagedBuildingIds[buildingId]
  if (cond === undefined) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Công trình không bị hư hại.',
    }
  }
  const ded = deductVillageResources(
    state,
    [{ resourceId: 'wood', amount: 3 }],
    catalogs.resources,
  )
  if (!ded.ok) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Cần 3 Gỗ để sửa chữa công trình.',
    }
  }
  const nextDamaged = { ...ded.state.environment.damagedBuildingIds }
  delete nextDamaged[buildingId]
  return {
    ok: true,
    state: {
      ...ded.state,
      environment: {
        ...ded.state.environment,
        damagedBuildingIds: nextDamaged,
      },
    },
    events: [
      {
        type: 'ENVIRONMENT_RECOVERED',
        detail: `Đã sửa chữa công trình ${buildingId}`,
        entityId: buildingId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function stepWeatherAndEnvironment(
  state: VillageState,
  regions: readonly RegionDefinition[],
  catalogs: Pick<GameCatalogs, 'buildings'>,
  modifiers: readonly TechnologyModifier[] = [],
): { state: VillageState; events: GameEvent[] } {
  // Run weather/environment updates at bounded intervals (every 60 ticks = 1 game hour)
  if (state.clock.tick === 0 || state.clock.tick % 60 !== 0) {
    return { state, events: [] }
  }

  const region = regions.find((r) => r.id === state.culture.regionId)
  let current = state
  const events: GameEvent[] = []
  let w = { ...current.weather }

  // 1. Season transitions from authoritative GameCalendar
  const nextSeason = resolveSeasonForCalendar(current.calendar.month, region)
  if (nextSeason !== w.season) {
    w.season = nextSeason
    events.push({
      type: 'SEASON_CHANGED',
      detail: `Chuyển sang mùa ${nextSeason}`,
      tick: current.clock.tick,
    })
  }

  // 2. Deterministic weather transition when duration expires
  if (current.clock.tick >= w.weatherEndsAtTick) {
    const roll = rollWeatherForSeason(w.rngSeedState, w.season, region)
    w.rngSeedState = roll.nextSeed
    const nextForecast = w.forecast.slice(1)
    const lastDay =
      nextForecast[nextForecast.length - 1]?.day ?? current.calendar.day
    nextForecast.push({
      day: lastDay + 1,
      weather: roll.weather,
      temperatureC: roll.tempC,
      rainfallMm: roll.rainfall,
    })
    const activeEntry = nextForecast[0] ?? {
      weather: roll.weather,
      temperatureC: roll.tempC,
      rainfallMm: roll.rainfall,
    }
    w = {
      ...w,
      currentWeather: activeEntry.weather,
      temperatureC: activeEntry.temperatureC,
      rainfall: activeEntry.rainfallMm,
      humidity: activeEntry.rainfallMm > 0 ? 85 : 50,
      windIntensity:
        activeEntry.weather === 'thunderstorm' ||
        activeEntry.weather === 'storm'
          ? 80
          : 20,
      weatherEndsAtTick: current.clock.tick + 720,
      forecast: nextForecast,
    }
    events.push({
      type: 'WEATHER_CHANGED',
      detail: `Thời tiết: ${w.currentWeather} (${w.temperatureC}°C)`,
      tick: current.clock.tick,
    })
  }

  // 3. Controlled Natural Events (grace period: first 3 days, cooldown: 5 days)
  if (w.activeEvent && current.clock.tick >= w.activeEvent.endsAtTick) {
    events.push({
      type: 'NATURAL_EVENT_ENDED',
      detail: `${w.activeEvent.name} đã kết thúc`,
      entityId: w.activeEvent.id,
      tick: current.clock.tick,
    })
    w.activeEvent = null
  } else if (
    !w.activeEvent &&
    w.disasterDifficulty !== 'off' &&
    current.clock.tick >= 1440 * 3 &&
    (w.lastNaturalEventTick < 0 ||
      current.clock.tick - w.lastNaturalEventTick >= 1440 * 5)
  ) {
    const roll = nextWeatherRand(w.rngSeedState)
    w.rngSeedState = roll.nextSeed
    const threshold =
      w.disasterDifficulty === 'mild'
        ? 0.01
        : w.disasterDifficulty === 'harsh'
          ? 0.06
          : 0.025
    if (roll.value < threshold) {
      const isDrought = w.rainfall === 0
      const evtId = `nat_${current.clock.tick}`
      w.activeEvent = {
        id: evtId,
        type: isDrought ? 'drought' : 'flooding',
        name: isDrought ? 'Đợt hạn hán nhẹ' : 'Mưa lớn gây úng cục bộ',
        warningUntilTick: current.clock.tick + 120,
        endsAtTick: current.clock.tick + 720,
        intensity: w.disasterDifficulty === 'harsh' ? 1.3 : 0.85,
        mitigated: false,
      }
      w.lastNaturalEventTick = current.clock.tick
      events.push({
        type: 'NATURAL_EVENT_WARNING',
        detail: w.activeEvent.name,
        entityId: evtId,
        tick: current.clock.tick,
      })
    }
  }

  // 4. Weather effects on Farm soilMoisture (rain adds moisture, heatwave/drought dries faster)
  let nextFarms = current.farms
  if (Object.keys(current.farms).length > 0) {
    const rainDelta =
      w.rainfall >= 50
        ? 12
        : w.rainfall >= 20
          ? 6
          : w.currentWeather === 'heatwave' || w.activeEvent?.type === 'drought'
            ? -8
            : 0
    if (rainDelta !== 0) {
      nextFarms = { ...current.farms }
      for (const [id, f] of Object.entries(nextFarms)) {
        nextFarms[id] = {
          ...f,
          soilMoisture: Math.max(0, Math.min(100, f.soilMoisture + rainDelta)),
        }
      }
    }
  }

  // 5. Environmental quality & local pollution from industry buildings
  const defMap = new Map(catalogs.buildings.map((b) => [b.id, b]))
  let rawPollution = 0
  for (const b of Object.values(current.buildings)) {
    if (b.status === 'completed') {
      rawPollution += defMap.get(b.definitionId)?.pollution ?? 0
    }
  }
  const pollMod = getEffectiveModifier(
    current,
    'pollution_generation',
    modifiers,
    1,
    0.3,
    2.0,
  )
  const targetPollution = Math.min(100, Math.round(rawPollution * 2 * pollMod))
  const nextPollution =
    Math.round(
      (current.environment.pollutionLevel +
        (targetPollution - current.environment.pollutionLevel) * 0.15) *
        10,
    ) / 10
  const nextWaterQuality = Math.max(
    20,
    Math.min(100, Math.round((100 - nextPollution * 0.6) * 10) / 10),
  )
  const nextEnvQuality = Math.max(
    10,
    Math.min(100, Math.round((100 - nextPollution * 0.8) * 10) / 10),
  )

  current = {
    ...current,
    farms: nextFarms,
    weather: w,
    environment: {
      ...current.environment,
      pollutionLevel: nextPollution,
      waterQuality: nextWaterQuality,
      environmentalQuality: nextEnvQuality,
    },
  }

  return { state: current, events }
}
