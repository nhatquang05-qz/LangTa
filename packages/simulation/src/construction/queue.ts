import type {
  BuildingInstanceId,
  ConstructionConfig,
  ConstructionPriority,
  ConstructionProgress,
  ConstructionSite,
  ConstructionSiteId,
  ConstructionStatus,
  ConstructionSummary,
  ConstructionTask,
  VillageState,
} from '@langta/shared'
import { areMaterialsDelivered } from './adapters.ts'
import { isActiveConstructionStatus, PRIORITY_WEIGHT } from './stateMachine.ts'

export function compareConstructionSites(
  a: ConstructionSite,
  b: ConstructionSite,
): number {
  const weightDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]
  if (weightDiff !== 0) return weightDiff
  if (a.createdAtTick !== b.createdAtTick) {
    return a.createdAtTick - b.createdAtTick
  }
  return a.id.localeCompare(b.id)
}

export function getAllConstructionSites(
  state: VillageState,
): ConstructionSite[] {
  return Object.values(state.constructionSites).sort(compareConstructionSites)
}

export function getActiveConstructionSites(
  state: VillageState,
): ConstructionSite[] {
  return getAllConstructionSites(state).filter((s) =>
    isActiveConstructionStatus(s.status),
  )
}

export function getConstructionSiteById(
  state: VillageState,
  siteId: ConstructionSiteId,
): ConstructionSite | undefined {
  return state.constructionSites[siteId]
}

export function getConstructionSiteByBuildingId(
  state: VillageState,
  buildingId: BuildingInstanceId,
): ConstructionSite | undefined {
  return Object.values(state.constructionSites).find(
    (s) => s.buildingId === buildingId,
  )
}

export function getConstructionSitesByStatus(
  state: VillageState,
  status: ConstructionStatus,
): ConstructionSite[] {
  return getAllConstructionSites(state).filter((s) => s.status === status)
}

export function getConstructionSitesByPriority(
  state: VillageState,
  priority: ConstructionPriority,
): ConstructionSite[] {
  return getActiveConstructionSites(state).filter(
    (s) => s.priority === priority,
  )
}

export function getTotalAssignedWorkforce(state: VillageState): number {
  let total = 0
  for (const site of Object.values(state.constructionSites)) {
    if (isActiveConstructionStatus(site.status)) {
      total += site.assignedWorkers
    }
  }
  return total
}

export function getAvailableWorkforce(state: VillageState): number {
  return Math.max(0, state.workforcePool - getTotalAssignedWorkforce(state))
}

export function getConstructionSummary(
  state: VillageState,
): ConstructionSummary {
  const all = Object.values(state.constructionSites)
  let activeSites = 0
  let underConstruction = 0
  let waiting = 0
  let paused = 0
  let completed = 0
  let assignedWorkforce = 0

  for (const site of all) {
    if (site.status === 'COMPLETED') {
      completed++
      continue
    }
    if (!isActiveConstructionStatus(site.status)) continue
    activeSites++
    assignedWorkforce += site.assignedWorkers
    if (site.status === 'UNDER_CONSTRUCTION') underConstruction++
    else if (site.status === 'PAUSED') paused++
    else waiting++
  }

  return {
    totalSites: all.length,
    activeSites,
    underConstruction,
    waiting,
    paused,
    completed,
    totalWorkforcePool: state.workforcePool,
    assignedWorkforce,
    availableWorkforce: Math.max(0, state.workforcePool - assignedWorkforce),
  }
}

export function getConstructionProgress(
  site: ConstructionSite,
): ConstructionProgress {
  const ratio =
    site.requiredWork > 0
      ? Math.max(0, Math.min(1, site.completedWork / site.requiredWork))
      : 0
  return {
    completedWork: site.completedWork,
    requiredWork: site.requiredWork,
    ratio,
    percent: Math.round(ratio * 100),
  }
}

export function getConstructionTasks(state: VillageState): ConstructionTask[] {
  return getActiveConstructionSites(state)
    .filter((s) => !s.paused && areMaterialsDelivered(s))
    .map((s) => ({
      siteId: s.id,
      buildingId: s.buildingId,
      priority: s.priority,
      remainingWork: Math.max(0, s.requiredWork - s.completedWork),
      maxWorkers: s.workerCapacity,
      assignedWorkers: s.assignedWorkers,
    }))
}

export function estimateRemainingTicks(
  site: ConstructionSite,
  config: ConstructionConfig,
): number | null {
  if (
    site.status !== 'UNDER_CONSTRUCTION' ||
    site.paused ||
    site.assignedWorkers <= 0 ||
    !areMaterialsDelivered(site)
  ) {
    return null
  }
  const rate = site.assignedWorkers * config.workRatePerWorkerPerTick
  if (rate <= 0) return null
  const remaining = Math.max(0, site.requiredWork - site.completedWork)
  return Math.ceil(remaining / rate)
}
