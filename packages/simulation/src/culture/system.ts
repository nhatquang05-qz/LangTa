import type {
  CultureState,
  FestivalDefinition,
  GameCatalogs,
  GameEvent,
  RegionId,
  VillageState,
} from '@langta/shared'
import { deductVillageResources } from '../inventory/queries.ts'
import { grantVillageExperience } from '../progression/system.ts'

export function createInitialCultureState(
  regionId: RegionId = 'bac_bo',
): CultureState {
  return {
    regionId,
    culturalValue: 0,
    activeFestival: null,
    completedFestivalKeys: {},
    lastFestivalTick: -1,
  }
}

export function computeCulturalValue(
  state: Pick<VillageState, 'buildings'>,
  catalogs: Pick<GameCatalogs, 'buildings'>,
): number {
  const defMap = new Map(catalogs.buildings.map((b) => [b.id, b]))
  let total = 0
  for (const b of Object.values(state.buildings)) {
    if (b.status === 'completed') {
      total += defMap.get(b.definitionId)?.culturalValue ?? 0
    }
  }
  return total
}

export function startFestival(
  state: VillageState,
  festivalId: string,
  festivals: readonly FestivalDefinition[],
  catalogs: Pick<GameCatalogs, 'resources'>,
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  if (state.culture.activeFestival) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Đang có một lễ hội đang chuẩn bị hoặc diễn ra.',
    }
  }
  const def = festivals.find((f) => f.id === festivalId)
  if (!def) {
    return { ok: false, state, events: [], error: 'Không tìm thấy lễ hội.' }
  }
  if (!def.regions.includes(state.culture.regionId)) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Lễ hội không thuộc vùng miền hiện tại.',
    }
  }
  const uniqueYearKey = `${def.id}:Y${state.calendar.year}`
  if (state.culture.completedFestivalKeys[uniqueYearKey]) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Lễ hội này đã được tổ chức trong năm nay.',
    }
  }

  // Find a completed venue building
  const venue = Object.values(state.buildings).find(
    (b) =>
      b.status === 'completed' &&
      def.requiredVenueBuildingIds.includes(b.definitionId),
  )
  if (!venue) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Làng chưa có công trình địa điểm phù hợp để tổ chức lễ hội.',
    }
  }

  // Consume required food/decor resources from real storage (never free!)
  const ded = deductVillageResources(
    state,
    def.requiredResources,
    catalogs.resources,
  )
  if (!ded.ok) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Không đủ lương thực hoặc vật liệu trang trí để tổ chức lễ hội.',
    }
  }

  const participants = Object.values(ded.state.villagers)
    .filter((v) => v.needs.hunger > 20 && v.needs.thirst > 20)
    .map((v) => v.id)

  const nextState: VillageState = {
    ...ded.state,
    culture: {
      ...ded.state.culture,
      activeFestival: {
        instanceId: `fest_${def.id}_${ded.state.clock.tick}`,
        festivalId: def.id,
        year: ded.state.calendar.year,
        status: 'PREPARING',
        venueBuildingId: venue.id,
        resourcesConsumed: true,
        preparationWorkDone: 0,
        requiredWork: def.preparationWork,
        startedAtTick: null,
        endsAtTick: null,
        participantIds: participants,
        rewardGranted: false,
      },
    },
  }

  return {
    ok: true,
    state: nextState,
    events: [
      {
        type: 'FESTIVAL_STARTED',
        detail: `Bắt đầu chuẩn bị ${def.name}`,
        entityId: def.id,
        tick: state.clock.tick,
      },
    ],
  }
}

export function cancelFestival(state: VillageState): {
  ok: boolean
  state: VillageState
  events: GameEvent[]
} {
  const active = state.culture.activeFestival
  if (!active) return { ok: false, state, events: [] }
  return {
    ok: true,
    state: {
      ...state,
      culture: { ...state.culture, activeFestival: null },
    },
    events: [
      {
        type: 'FESTIVAL_CANCELLED',
        detail: active.festivalId,
        entityId: active.festivalId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function stepCultureAndFestivals(
  state: VillageState,
  festivals: readonly FestivalDefinition[],
  catalogs: Pick<GameCatalogs, 'buildings'>,
): { state: VillageState; events: GameEvent[] } {
  const culturalValue = computeCulturalValue(state, catalogs)
  let current: VillageState =
    culturalValue !== state.culture.culturalValue
      ? { ...state, culture: { ...state.culture, culturalValue } }
      : state
  const events: GameEvent[] = []
  const active = current.culture.activeFestival
  if (!active) return { state: current, events }

  const def = festivals.find((f) => f.id === active.festivalId)
  if (!def) return { state: current, events }

  if (active.status === 'PREPARING') {
    const workers = Math.max(1, Math.min(3, active.participantIds.length))
    const nextPrep = active.preparationWorkDone + workers
    if (nextPrep < active.requiredWork) {
      current = {
        ...current,
        culture: {
          ...current.culture,
          activeFestival: { ...active, preparationWorkDone: nextPrep },
        },
      }
      return { state: current, events }
    }
    current = {
      ...current,
      culture: {
        ...current.culture,
        activeFestival: {
          ...active,
          status: 'ACTIVE',
          preparationWorkDone: active.requiredWork,
          startedAtTick: current.clock.tick,
          endsAtTick: current.clock.tick + def.durationTicks,
        },
      },
    }
    return { state: current, events }
  }

  if (
    active.status === 'ACTIVE' &&
    active.endsAtTick !== null &&
    current.clock.tick >= active.endsAtTick
  ) {
    // Complete festival: apply bounded happiness & social boost once, award EXP once!
    const nextVillagers = { ...current.villagers }
    for (const vId of active.participantIds) {
      const v = nextVillagers[vId]
      if (!v) continue
      nextVillagers[vId] = {
        ...v,
        needs: {
          ...v.needs,
          happiness: Math.min(100, v.needs.happiness + def.happinessBonus),
          social: Math.min(100, v.needs.social + def.socialBonus),
        },
      }
    }
    const uniqueKey = `${def.id}:Y${active.year}`
    current = {
      ...current,
      villagers: nextVillagers,
      culture: {
        ...current.culture,
        activeFestival: null,
        completedFestivalKeys: {
          ...current.culture.completedFestivalKeys,
          [uniqueKey]: true,
        },
        lastFestivalTick: current.clock.tick,
      },
      progression: {
        ...current.progression,
        statistics: {
          ...current.progression.statistics,
          totalFestivalsHeld:
            current.progression.statistics.totalFestivalsHeld + 1,
        },
      },
    }
    const expRes = grantVillageExperience(
      current,
      def.culturalExpReward,
      `festival_done:${uniqueKey}`,
      def.name,
    )
    current = expRes.state
    events.push(...expRes.events, {
      type: 'FESTIVAL_COMPLETED',
      detail: `Hoàn thành ${def.name} (+${def.happinessBonus} hạnh phúc)`,
      entityId: def.id,
      tick: current.clock.tick,
    })
  }

  return { state: current, events }
}
