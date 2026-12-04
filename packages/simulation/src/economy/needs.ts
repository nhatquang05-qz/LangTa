import type {
  DayPhase,
  GameCalendar,
  GameEvent,
  ResourceDefinition,
  ScheduleActivity,
  VillageNeedsForecast,
  VillagerTraitDefinition,
  VillageState,
} from '@langta/shared'
import { deductVillageResources } from '../inventory/queries.ts'
import { computeEffectiveTraitModifiers } from '../villagers/rules.ts'

function clampNeed1dp(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(Math.max(0, Math.min(100, value)) * 10) / 10
}

const MINUTES_PER_DAY = 1440
const DAYS_PER_MONTH = 30
const MONTHS_PER_YEAR = 12

export function computeGameCalendar(
  tick: number,
  startDay = 1,
  startMinute = 360,
): GameCalendar {
  const totalMinutes = Math.max(0, startMinute + tick)
  const dayOffset = Math.floor(totalMinutes / MINUTES_PER_DAY)
  const minuteOfDay = totalMinutes % MINUTES_PER_DAY
  const absoluteDay = Math.max(1, startDay + dayOffset)
  const zeroDay = absoluteDay - 1
  const year = Math.floor(zeroDay / (DAYS_PER_MONTH * MONTHS_PER_YEAR)) + 1
  const month = (Math.floor(zeroDay / DAYS_PER_MONTH) % MONTHS_PER_YEAR) + 1
  const day = (zeroDay % DAYS_PER_MONTH) + 1
  const hour = Math.floor(minuteOfDay / 60)
  const minute = minuteOfDay % 60

  let dayPhase: DayPhase
  if (hour >= 5 && hour < 7) dayPhase = 'dawn'
  else if (hour >= 7 && (hour < 17 || (hour === 17 && minute < 30)))
    dayPhase = 'day'
  else if (
    (hour === 17 && minute >= 30) ||
    hour === 18 ||
    (hour === 19 && minute < 30)
  )
    dayPhase = 'dusk'
  else dayPhase = 'night'

  let scheduleActivity: ScheduleActivity
  if (hour >= 21 || hour < 5) scheduleActivity = 'sleep'
  else if (hour === 5) scheduleActivity = 'wake_eat'
  else if ((hour === 11 && minute >= 30) || hour === 12)
    scheduleActivity = 'lunch_rest'
  else if (hour >= 17 && hour < 21) scheduleActivity = 'evening_social'
  else scheduleActivity = 'work'

  return {
    day,
    month,
    year,
    hour,
    minute,
    minuteOfDay,
    dayPhase,
    scheduleActivity,
  }
}

export function stepVillagerNeeds(
  state: VillageState,
  resourceCatalog: readonly ResourceDefinition[],
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  startDay = 1,
  startMinute = 360,
): { state: VillageState; events: GameEvent[] } {
  const calendar = computeGameCalendar(state.clock.tick, startDay, startMinute)
  let current: VillageState = { ...state, calendar }
  const events: GameEvent[] = []

  // Run needs decay & recovery every 10 ticks (~10 game minutes) for high performance & stability.
  if (current.clock.tick === 0 || current.clock.tick % 10 !== 0) {
    return { state: current, events }
  }

  const isSleepTime = calendar.scheduleActivity === 'sleep'
  const isMealTime =
    calendar.scheduleActivity === 'wake_eat' ||
    calendar.scheduleActivity === 'lunch_rest' ||
    calendar.scheduleActivity === 'evening_social'

  const nextVillagers = { ...current.villagers }

  for (const villager of Object.values(current.villagers)) {
    const mods =
      traitCatalog.length > 0
        ? computeEffectiveTraitModifiers(villager.traits, traitCatalog)
        : null
    const foodDecayMult = Math.max(0.5, 1 + (mods?.foodConsumption ?? 0))
    const energyDecayMult = Math.max(0.5, 1 + (mods?.energyConsumption ?? 0))
    const isWorking =
      villager.state === 'BUILDING' ||
      villager.state === 'WORKING' ||
      villager.state === 'GATHERING' ||
      villager.state === 'TRANSPORTING'

    let hunger = villager.needs.hunger - 0.65 * foodDecayMult
    let thirst = villager.needs.thirst - 0.75
    let energy =
      villager.needs.energy -
      (isSleepTime ? -2.8 : isWorking ? 0.8 : 0.45) * energyDecayMult
    let hygiene = villager.needs.hygiene - (isWorking ? 0.35 : 0.15)
    const social =
      villager.needs.social +
      (calendar.scheduleActivity === 'evening_social' ? 1.2 : -0.2)
    let health = villager.needs.health
    let happiness = villager.needs.happiness

    // Eating: consume 1 real cooked_meal (preferred) or 1 rice from physical storage (never free!).
    if (hunger <= 35 || (isMealTime && hunger <= 70)) {
      const mealDed = deductVillageResources(
        current,
        [{ resourceId: 'cooked_meal', amount: 1 }],
        resourceCatalog,
      )
      if (mealDed.ok) {
        current = mealDed.state
        hunger += 55
        happiness += 4
        events.push({
          type: 'VILLAGER_ATE',
          detail: `${villager.fullName} ăn Suất ăn`,
          entityId: villager.id,
          tick: current.clock.tick,
        })
      } else {
        const foodId =
          ['rice', 'vegetables', 'fish', 'sweet_potato', 'banana', 'egg'].find(
            (id) => (current.resources[id] ?? 0) >= 1,
          ) ?? 'rice'
        const riceDed = deductVillageResources(
          current,
          [{ resourceId: foodId, amount: 1 }],
          resourceCatalog,
        )
        if (riceDed.ok) {
          current = riceDed.state
          hunger += 40
          events.push({
            type: 'VILLAGER_ATE',
            detail: `${villager.fullName} ăn ${resourceCatalog.find((r) => r.id === foodId)?.name ?? foodId}`,
            entityId: villager.id,
            tick: current.clock.tick,
          })
        }
      }
    }

    // Drinking: consume 1 real water from physical storage (never free!).
    if (thirst <= 35 || (isMealTime && thirst <= 70)) {
      const waterDed = deductVillageResources(
        current,
        [{ resourceId: 'water', amount: 1 }],
        resourceCatalog,
      )
      if (waterDed.ok) {
        current = waterDed.state
        thirst += 55
        events.push({
          type: 'VILLAGER_DRANK',
          detail: `${villager.fullName} uống nước`,
          entityId: villager.id,
          tick: current.clock.tick,
        })
      }
    }

    // Rest & sleep recovery
    if (isSleepTime) {
      energy += villager.homeBuildingId ? 3.0 : 1.5
      hygiene += 0.8
    }

    // Gentle health dynamics (grace period — no sudden death in Milestone 2 MVP)
    if (hunger <= 10 || thirst <= 10) {
      health -= 0.5
    } else if (hunger >= 50 && thirst >= 50 && energy >= 40) {
      health += 0.4
    }

    // Happiness derived from needs & housing
    const housingBonus = villager.homeBuildingId ? 6 : -10
    const targetHappiness =
      (hunger + thirst + energy + health) / 4 + housingBonus
    happiness = happiness + (targetHappiness - happiness) * 0.1

    nextVillagers[villager.id] = {
      ...villager,
      needs: {
        hunger: clampNeed1dp(hunger),
        thirst: clampNeed1dp(thirst),
        energy: clampNeed1dp(energy),
        health: clampNeed1dp(health),
        happiness: clampNeed1dp(happiness),
        hygiene: clampNeed1dp(hygiene),
        social: clampNeed1dp(social),
      },
    }
  }

  return {
    state: { ...current, villagers: nextVillagers },
    events,
  }
}

export function getVillageNeedsForecast(
  state: Pick<VillageState, 'villagers' | 'resources'>,
): VillageNeedsForecast {
  const list = Object.values(state.villagers)
  const pop = list.length
  // ~1.5 food units & ~1.5 water units per villager per game day.
  const dailyFoodConsumption = Math.max(0, pop * 1.5)
  const dailyWaterConsumption = Math.max(0, pop * 1.5)
  // Only count edible food (cooked_meal + rice), NOT unmilled paddy!
  const edibleFoodReserve = [
    'cooked_meal',
    'rice',
    'vegetables',
    'fish',
    'sweet_potato',
    'banana',
    'egg',
  ].reduce((sum, id) => sum + (state.resources[id] ?? 0), 0)
  const waterReserve = state.resources.water ?? 0

  const estimatedFoodDays =
    dailyFoodConsumption > 0
      ? Math.round((edibleFoodReserve / dailyFoodConsumption) * 10) / 10
      : 0
  const estimatedWaterDays =
    dailyWaterConsumption > 0
      ? Math.round((waterReserve / dailyWaterConsumption) * 10) / 10
      : 0

  let hungryCount = 0
  let thirstyCount = 0
  let exhaustedCount = 0
  let criticalCount = 0
  let sumHappy = 0
  let sumHealth = 0

  for (const v of list) {
    if (v.needs.hunger <= 40) hungryCount++
    if (v.needs.thirst <= 40) thirstyCount++
    if (v.needs.energy <= 40) exhaustedCount++
    if (
      v.needs.hunger <= 20 ||
      v.needs.thirst <= 20 ||
      v.needs.energy <= 20 ||
      v.needs.health <= 20
    ) {
      criticalCount++
    }
    sumHappy += v.needs.happiness
    sumHealth += v.needs.health
  }

  return {
    dailyFoodConsumption,
    dailyWaterConsumption,
    edibleFoodReserve,
    waterReserve,
    estimatedFoodDays,
    estimatedWaterDays,
    hungryCount,
    thirstyCount,
    exhaustedCount,
    criticalCount,
    averageHappiness: pop > 0 ? Math.round(sumHappy / pop) : 0,
    averageHealth: pop > 0 ? Math.round(sumHealth / pop) : 0,
  }
}
