import type {
  BuildingPowerSpec,
  EnergyNetworkState,
  GameCatalogs,
  GameEvent,
  ModifierTarget,
  ResearchProject,
  ResearchState,
  ResourceDefinition,
  SkillProgressionConfig,
  TechnologyDefinition,
  TechnologyModifier,
  VillageState,
} from '@langta/shared'
import { addLedgerResource } from '../inventory/operations.ts'
import {
  computeGlobalResourceBalances,
  deductVillageResources,
} from '../inventory/queries.ts'
import { grantVillageExperience } from '../progression/system.ts'
import { isTechnologyUnlocked } from '../progression/unlocks.ts'
import {
  addSkillExperienceToRecord,
  DEFAULT_SKILL_PROGRESSION,
} from '../villagers/rules.ts'

export function createInitialResearchState(): ResearchState {
  return { queue: [], projects: {}, paused: false }
}

export function createInitialEnergyState(): EnergyNetworkState {
  return {
    totalGeneration: 0,
    totalDemand: 0,
    netPower: 0,
    ratio: 1,
    poweredBuildingIds: [],
    unpoweredBuildingIds: [],
    fuelShortageBuildingIds: [],
  }
}

export function validateTechnologyGraph(
  technologies: readonly TechnologyDefinition[],
): { valid: boolean; cycles: string[][] } {
  const map = new Map(technologies.map((t) => [t.id, t]))
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const cycles: string[][] = []

  const dfs = (id: string, path: string[]) => {
    if (visiting.has(id)) {
      const idx = path.indexOf(id)
      cycles.push(path.slice(idx).concat(id))
      return
    }
    if (visited.has(id)) return
    visiting.add(id)
    const tech = map.get(id)
    if (tech) {
      for (const prereq of tech.unlock.technologyIds) {
        dfs(prereq, [...path, id])
      }
    }
    visiting.delete(id)
    visited.add(id)
  }

  for (const t of technologies) dfs(t.id, [])
  return { valid: cycles.length === 0, cycles }
}

// Centralized Modifier Engine: additive first, then multiplicative, with safe min/max bounds.
export function getEffectiveModifier(
  state: Pick<VillageState, 'unlockedTechnologies'>,
  target: ModifierTarget,
  modifiers: readonly TechnologyModifier[],
  baseValue = 1,
  minBound = 0.25,
  maxBound = 4.0,
): number {
  let addSum = 0
  let multProd = 1
  const appliedIds = new Set<string>()

  for (const mod of modifiers) {
    if (mod.target !== target) continue
    if (!state.unlockedTechnologies.includes(mod.technologyId)) continue
    if (appliedIds.has(mod.id)) continue
    appliedIds.add(mod.id)
    if (mod.kind === 'additive') addSum += mod.value
    else multProd *= mod.value
  }

  const raw = (baseValue + addSum) * multProd
  return Math.max(minBound, Math.min(maxBound, Math.round(raw * 1000) / 1000))
}

export function queueResearch(
  state: VillageState,
  technologyId: string,
  catalogs: Pick<GameCatalogs, 'technologies' | 'resources'>,
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  if (state.unlockedTechnologies.includes(technologyId)) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Công nghệ này đã được nghiên cứu.',
    }
  }
  if (state.research.queue.includes(technologyId)) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Công nghệ đã có trong hàng đợi.',
    }
  }
  const tech = catalogs.technologies.find((t) => t.id === technologyId)
  if (!tech) {
    return { ok: false, state, events: [], error: 'Không tìm thấy công nghệ.' }
  }
  const check = isTechnologyUnlocked(state, technologyId, catalogs)
  if (!check.unlocked) {
    return { ok: false, state, events: [], error: check.reasons.join(' · ') }
  }

  const totalCostUnits = tech.researchCost.reduce((s, c) => s + c.amount, 0)
  const project: ResearchProject = {
    technologyId,
    status: 'QUEUED',
    requiredWork: Math.max(30, totalCostUnits * 4),
    completedWork: 0,
    costsConsumed: false,
    priority: 'NORMAL',
    assignedWorkerIds: [],
    queuedAtTick: state.clock.tick,
    completedAtTick: null,
  }

  return {
    ok: true,
    state: {
      ...state,
      research: {
        ...state.research,
        queue: [...state.research.queue, technologyId],
        projects: { ...state.research.projects, [technologyId]: project },
      },
    },
    events: [
      {
        type: 'RESEARCH_QUEUED',
        detail: tech.name,
        entityId: technologyId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function cancelResearch(
  state: VillageState,
  technologyId: string,
): { ok: boolean; state: VillageState; events: GameEvent[] } {
  if (!state.research.queue.includes(technologyId)) {
    return { ok: false, state, events: [] }
  }
  const nextQueue = state.research.queue.filter((id) => id !== technologyId)
  const nextProjects = { ...state.research.projects }
  delete nextProjects[technologyId]
  return {
    ok: true,
    state: {
      ...state,
      research: { ...state.research, queue: nextQueue, projects: nextProjects },
    },
    events: [
      {
        type: 'RESEARCH_CANCELLED',
        detail: technologyId,
        entityId: technologyId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function setResearchPaused(
  state: VillageState,
  paused: boolean,
): VillageState {
  return { ...state, research: { ...state.research, paused } }
}

// Step Knowledge generation (Education), Healthcare recovery, and active Research Queue.
export function stepResearchAndServices(
  state: VillageState,
  catalogs: {
    technologies: readonly TechnologyDefinition[]
    resources: readonly ResourceDefinition[]
  },
  modifiers: readonly TechnologyModifier[] = [],
  skillConfig: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  const adults = Object.values(current.villagers).filter(
    (v) => v.lifeStage === 'adult' && v.state !== 'SLEEPING',
  )
  const hasSchool = Object.values(current.buildings).some(
    (b) => b.definitionId === 'village_school' && b.status === 'completed',
  )
  const hasClinic = Object.values(current.buildings).some(
    (b) => b.definitionId === 'clinic' && b.status === 'completed',
  )

  // 1. Education MVP: completed village_school + adult villagers generate real knowledge & train skills every 60 ticks.
  if (
    hasSchool &&
    adults.length > 0 &&
    current.clock.tick > 0 &&
    current.clock.tick % 60 === 0
  ) {
    const eduMult = getEffectiveModifier(
      current,
      'education_efficiency',
      modifiers,
      1,
    )
    const gainedKnowledge = Math.max(1, Math.round(2 * eduMult))
    const nextLedger = addLedgerResource(
      current.ledger,
      'knowledge',
      gainedKnowledge,
    )
    const trainee = adults[current.clock.tick % adults.length]
    const trainedEdu = addSkillExperienceToRecord(
      trainee.skills.research,
      5,
      skillConfig,
    )
    current = {
      ...current,
      ledger: nextLedger,
      resources: computeGlobalResourceBalances(
        current.inventories,
        nextLedger,
        current.buildings,
      ),
      villagers: {
        ...current.villagers,
        [trainee.id]: {
          ...trainee,
          skills: { ...trainee.skills, research: trainedEdu.skill },
        },
      },
    }
    events.push(
      {
        type: 'KNOWLEDGE_GENERATED',
        detail: `+${gainedKnowledge} Tri thức từ Trường làng`,
        tick: current.clock.tick,
      },
      {
        type: 'VILLAGER_TRAINED',
        detail: `${trainee.fullName} học tập tại Trường làng`,
        entityId: trainee.id,
        tick: current.clock.tick,
      },
    )
  }

  // 2. Healthcare MVP: completed clinic treats injured/low-health villagers every 30 ticks.
  if (
    hasClinic &&
    adults.length > 0 &&
    current.clock.tick > 0 &&
    current.clock.tick % 30 === 0
  ) {
    const healMult = getEffectiveModifier(
      current,
      'health_recovery',
      modifiers,
      1,
    )
    const patient = Object.values(current.villagers)
      .filter((v) => v.needs.health < 75)
      .sort((a, b) => a.needs.health - b.needs.health)[0]
    if (patient) {
      const nextHealth = Math.min(
        100,
        Math.round((patient.needs.health + 8 * healMult) * 10) / 10,
      )
      current = {
        ...current,
        villagers: {
          ...current.villagers,
          [patient.id]: {
            ...patient,
            needs: { ...patient.needs, health: nextHealth },
          },
        },
      }
      events.push({
        type: 'VILLAGER_TREATED',
        detail: `${patient.fullName} được chăm sóc tại Trạm y tế`,
        entityId: patient.id,
        tick: current.clock.tick,
      })
    }
  }

  // 3. Research Queue execution
  if (current.research.paused || current.research.queue.length === 0) {
    return { state: current, events }
  }

  const activeTechId = current.research.queue[0]
  const tech = catalogs.technologies.find((t) => t.id === activeTechId)
  const proj = current.research.projects[activeTechId]
  if (!tech || !proj) return { state: current, events }

  // Consume research cost atomically once when starting
  let activeProj = proj
  if (!activeProj.costsConsumed) {
    const ded = deductVillageResources(
      current,
      tech.researchCost,
      catalogs.resources,
    )
    if (!ded.ok) {
      if (activeProj.status !== 'WAITING_RESOURCES') {
        current = {
          ...current,
          research: {
            ...current.research,
            projects: {
              ...current.research.projects,
              [activeTechId]: { ...activeProj, status: 'WAITING_RESOURCES' },
            },
          },
        }
      }
      return { state: current, events }
    }
    current = ded.state
    activeProj = {
      ...activeProj,
      costsConsumed: true,
      status: 'RESEARCHING',
    }
  }

  if (adults.length === 0) return { state: current, events }
  const eduMult = getEffectiveModifier(
    current,
    'education_efficiency',
    modifiers,
    1,
  )
  const workDelta = (hasSchool ? 2.0 : 1.0) * eduMult
  const nextCompleted = activeProj.completedWork + workDelta

  if (nextCompleted < activeProj.requiredWork) {
    current = {
      ...current,
      research: {
        ...current.research,
        projects: {
          ...current.research.projects,
          [activeTechId]: {
            ...activeProj,
            status: 'RESEARCHING',
            completedWork: Math.round(nextCompleted * 100) / 100,
          },
        },
      },
    }
    return { state: current, events }
  }

  // Complete technology (once-only)
  const nextUnlocked = current.unlockedTechnologies.includes(activeTechId)
    ? current.unlockedTechnologies
    : [...current.unlockedTechnologies, activeTechId]
  const nextQueue = current.research.queue.slice(1)

  current = {
    ...current,
    unlockedTechnologies: nextUnlocked,
    research: {
      ...current.research,
      queue: nextQueue,
      projects: {
        ...current.research.projects,
        [activeTechId]: {
          ...activeProj,
          status: 'COMPLETED',
          completedWork: activeProj.requiredWork,
          completedAtTick: current.clock.tick,
        },
      },
    },
    progression: {
      ...current.progression,
      statistics: {
        ...current.progression.statistics,
        totalTechnologiesResearched:
          current.progression.statistics.totalTechnologiesResearched + 1,
      },
    },
  }

  const expRes = grantVillageExperience(
    current,
    30,
    `research_done:${activeTechId}`,
    tech.name,
  )
  current = expRes.state
  events.push(...expRes.events, {
    type: 'RESEARCH_COMPLETED',
    detail: tech.name,
    entityId: activeTechId,
    tick: current.clock.tick,
  })
  return { state: current, events }
}

// === ENERGY NETWORK (Village-Wide Power Abstraction) ===
export function stepEnergyNetwork(
  state: VillageState,
  powerSpecs: readonly BuildingPowerSpec[],
  catalogs: Pick<GameCatalogs, 'resources'>,
): { state: VillageState; events: GameEvent[] } {
  const specMap = new Map(powerSpecs.map((s) => [s.buildingId, s]))
  let current = state
  const events: GameEvent[] = []
  let totalGeneration = 0
  let totalDemand = 0
  const fuelShortageBuildingIds: string[] = []
  const consumers: { id: string; demand: number; priority: number }[] = []

  // Consume fuel once every 360 ticks (6 game hours = 1/4 day) for generators
  const shouldConsumeFuel =
    current.clock.tick > 0 && current.clock.tick % 360 === 0

  for (const b of Object.values(current.buildings)) {
    if (b.status !== 'completed') continue
    const spec = specMap.get(b.definitionId)
    if (!spec) continue

    if (spec.generation > 0) {
      let hasFuel = true
      if (spec.fuelResourceId && spec.fuelPerDay && spec.fuelPerDay > 0) {
        const available = current.resources[spec.fuelResourceId] ?? 0
        if (available < 1) {
          hasFuel = false
          fuelShortageBuildingIds.push(b.id)
        } else if (shouldConsumeFuel) {
          const quarterCost = Math.max(1, Math.round(spec.fuelPerDay / 4))
          const ded = deductVillageResources(
            current,
            [{ resourceId: spec.fuelResourceId, amount: quarterCost }],
            catalogs.resources,
          )
          if (ded.ok) current = ded.state
          else {
            hasFuel = false
            fuelShortageBuildingIds.push(b.id)
          }
        }
      }
      if (hasFuel) totalGeneration += spec.generation
    }

    if (spec.demand > 0) {
      totalDemand += spec.demand
      consumers.push({ id: b.id, demand: spec.demand, priority: spec.priority })
    }
  }

  consumers.sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id))
  let remainingPower = totalGeneration
  const poweredBuildingIds: string[] = []
  const unpoweredBuildingIds: string[] = []
  for (const c of consumers) {
    if (remainingPower >= c.demand) {
      remainingPower -= c.demand
      poweredBuildingIds.push(c.id)
    } else {
      unpoweredBuildingIds.push(c.id)
    }
  }

  const ratio = totalDemand > 0 ? Math.min(1, totalGeneration / totalDemand) : 1
  if (
    unpoweredBuildingIds.length > 0 &&
    current.energy.unpoweredBuildingIds.length === 0
  ) {
    events.push({
      type: 'POWER_SHORTAGE',
      detail: `Thiếu điện cho ${unpoweredBuildingIds.length} công trình`,
      tick: current.clock.tick,
    })
  }

  return {
    state: {
      ...current,
      energy: {
        totalGeneration,
        totalDemand,
        netPower: totalGeneration - totalDemand,
        ratio: Math.round(ratio * 100) / 100,
        poweredBuildingIds,
        unpoweredBuildingIds,
        fuelShortageBuildingIds,
      },
    },
    events,
  }
}
