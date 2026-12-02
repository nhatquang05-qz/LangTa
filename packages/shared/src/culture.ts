import type { BuildingInstanceId } from './buildings.ts'
import type { ResourceAmount, Season } from './definitions.ts'
import type { VillagerId } from './villagers.ts'

// === PHASE 9.1: VIETNAMESE CULTURE & REGIONS ===
export type RegionId = 'bac_bo' | 'trung_bo' | 'nam_bo'

export interface RegionCropModifier {
  cropId: string
  growthMultiplier: number
  yieldMultiplier: number
}

export interface RegionClimatePreset {
  seasons: Season[]
  seasonDurationDays: number
  baseTemperatureC: Record<Season, number>
  rainProbability: Record<Season, number>
  stormProbability: Record<Season, number>
  droughtProbability: Record<Season, number>
  coldSpellProbability: Record<Season, number>
}

export interface RegionDefinition {
  id: RegionId
  name: string
  description: string
  architectureStyle: string
  roofColorHex: string
  treeAccent: 'peach_blossom' | 'coastal_pine' | 'apricot_coconut'
  advantages: string[]
  challenges: string[]
  specialtyResourceIds: string[]
  cropModifiers: RegionCropModifier[]
  climate: RegionClimatePreset
  worldBias: {
    riverWidthFactor: number
    pondDensity: number
    stoneDepositBonus: number
    clayDepositBonus: number
    fertileSoilBonus: number
  }
}

export type FestivalStatus =
  'UPCOMING' | 'PREPARING' | 'READY' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'

export interface FestivalDefinition {
  id: string
  name: string
  description: string
  calendarMonth: number
  calendarDay: number
  regions: RegionId[]
  requiredVenueBuildingIds: string[]
  requiredResources: ResourceAmount[]
  preparationWork: number
  durationTicks: number
  happinessBonus: number
  socialBonus: number
  culturalExpReward: number
  decorationTheme: 'tet' | 'mid_autumn' | 'village_fair' | 'harvest' | 'craft'
}

export interface ActiveFestivalInstance {
  instanceId: string
  festivalId: string
  year: number
  status: FestivalStatus
  venueBuildingId: BuildingInstanceId | null
  resourcesConsumed: boolean
  preparationWorkDone: number
  requiredWork: number
  startedAtTick: number | null
  endsAtTick: number | null
  participantIds: VillagerId[]
  rewardGranted: boolean
}

export interface CultureState {
  regionId: RegionId
  culturalValue: number
  activeFestival: ActiveFestivalInstance | null
  completedFestivalKeys: Record<string, true>
  lastFestivalTick: number
}

// === PHASE 9.2: WEATHER, SEASONS & ENVIRONMENT ===
export type WeatherType =
  | 'sunny'
  | 'cloudy'
  | 'light_rain'
  | 'heavy_rain'
  | 'thunderstorm'
  | 'fog'
  | 'heatwave'
  | 'cold_spell'
  | 'drought'
  | 'storm'

export type DisasterDifficulty = 'off' | 'mild' | 'normal' | 'harsh'

export interface WeatherForecastEntry {
  day: number
  weather: WeatherType
  temperatureC: number
  rainfallMm: number
}

export type NaturalEventType =
  'drought' | 'flooding' | 'typhoon' | 'heatwave' | 'cold_spell'

export interface ActiveNaturalEvent {
  id: string
  type: NaturalEventType
  name: string
  warningUntilTick: number
  endsAtTick: number
  intensity: number // 0.5..1.5
  mitigated: boolean
}

export interface WeatherState {
  season: Season
  currentWeather: WeatherType
  temperatureC: number
  humidity: number // 0..100
  rainfall: number // 0..100
  windIntensity: number // 0..100
  weatherEndsAtTick: number
  rngSeedState: number
  forecast: WeatherForecastEntry[]
  activeEvent: ActiveNaturalEvent | null
  lastNaturalEventTick: number
  disasterDifficulty: DisasterDifficulty
  reducedEffects: boolean
}

export interface EnvironmentState {
  waterQuality: number // 0..100
  averageSoilFertility: number // 0..100
  pollutionLevel: number // 0..100
  wasteStock: number
  environmentalQuality: number // 0..100
  damagedBuildingIds: Record<BuildingInstanceId, number> // 0..100 condition
}

export interface CultureWeatherDomainEvent {
  type:
    | 'FESTIVAL_STARTED'
    | 'FESTIVAL_COMPLETED'
    | 'FESTIVAL_CANCELLED'
    | 'SEASON_CHANGED'
    | 'WEATHER_CHANGED'
    | 'NATURAL_EVENT_WARNING'
    | 'NATURAL_EVENT_STARTED'
    | 'NATURAL_EVENT_ENDED'
    | 'ENVIRONMENT_RECOVERED'
  detail: string
  entityId?: string
  tick: number
}
