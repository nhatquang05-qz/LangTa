import type {
  AchievementDefinition,
  AnimalDefinition,
  BuildingInstance,
  BuildingPowerSpec,
  BuildingUpgradeDefinition,
  ConstructionConfig,
  ConstructionSite,
  CropDefinition,
  FestivalDefinition,
  GameConfig,
  GameEvent,
  JobDefinition,
  JobSchedulerConfig,
  LifeStageDefinition,
  NavigationConfig,
  RecipeDefinition,
  RegionDefinition,
  SkillProgressionConfig,
  TechnologyDefinition,
  TechnologyModifier,
  TilePosition,
  VillagerDataBundle,
  VillagerTraitDefinition,
  VillageState,
  WorkContribution,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { stepCultureAndFestivals } from '../culture/system.ts'
import {
  stepAnimalSystem,
  stepAquacultureSystem,
  stepTerraformingSystem,
} from '../economy/aquaculture.ts'
import { stepFarmingSystem } from '../economy/farming.ts'
import { computeGameCalendar, stepVillagerNeeds } from '../economy/needs.ts'
import { stepPopulationSystem } from '../economy/population.ts'
import { stepProductionSystem } from '../economy/production.ts'
import {
  completeBuildingUpgradeIfReady,
  evaluateAchievements,
  grantVillageExperience,
} from '../progression/system.ts'
import {
  stepEnergyNetwork,
  stepResearchAndServices,
} from '../research/system.ts'
import { stepWeatherAndEnvironment } from '../weather/system.ts'
import {
  FALLBACK_GATHERING_CONFIG,
  stepGatheringExecution,
  type GatheringOutputHandler,
  instantGatheringOutputHandler,
} from '../inventory/gathering.ts'
import { createInventory } from '../inventory/operations.ts'
import { storageInventoryId } from '../inventory/queries.ts'
import {
  stepLogisticsSystem,
  syncConstructionLogistics,
} from '../logistics/system.ts'
import { releaseJobWorkers } from '../jobs/commands.ts'
import {
  grantAcceptedWorkExperience,
  stepJobExecution,
} from '../jobs/execution.ts'
import { syncConstructionJobs } from '../jobs/provider.ts'
import { syncWorkplaceJobs } from '../jobs/workplaceProviders.ts'
import {
  getJobByConstructionSiteId,
  getJobWorkerCounts,
} from '../jobs/registry.ts'
import { runJobScheduler } from '../jobs/scheduler.ts'
import { FALLBACK_JOB_SCHEDULER_CONFIG } from '../jobs/stateMachine.ts'
import type { PathCache } from '../navigation/astar.ts'
import {
  FALLBACK_NAVIGATION_CONFIG,
  updateNavigationRegion,
} from '../navigation/grid.ts'
import { stepVillagerMovement } from '../navigation/movement.ts'
import { DEFAULT_SKILL_PROGRESSION } from '../villagers/rules.ts'
import { evictVillagersFromSolidBuilding } from '../workplace/system.ts'
import {
  areMaterialsDelivered,
  computeConsumedAmount,
  FALLBACK_CONSTRUCTION_CONFIG,
  temporaryWorkforceAdapter,
  type WorkforceContributionAdapter,
} from './adapters.ts'
import { getActiveConstructionSites } from './queue.ts'
import { canTransitionConstructionStatus } from './stateMachine.ts'

export interface SimulationTickOptions {
  jobDefs?: readonly JobDefinition[]
  schedulerConfig?: JobSchedulerConfig
  lifeStages?: readonly LifeStageDefinition[]
  skillConfig?: SkillProgressionConfig
  gatheringOutputHandler?: GatheringOutputHandler
  enablePhysicalLogistics?: boolean
  enableVillageLife?: boolean
  crops?: readonly CropDefinition[]
  animals?: readonly AnimalDefinition[]
  recipes?: readonly RecipeDefinition[]
  villagerData?: VillagerDataBundle
  technologies?: readonly TechnologyDefinition[]
  technologyModifiers?: readonly TechnologyModifier[]
  buildingUpgrades?: readonly BuildingUpgradeDefinition[]
  achievements?: readonly AchievementDefinition[]
  powerSpecs?: readonly BuildingPowerSpec[]
  festivals?: readonly FestivalDefinition[]
  regions?: readonly RegionDefinition[]
}

const DEFAULT_CONSTRUCTION_JOB_DEFS: readonly JobDefinition[] = Object.freeze([
  {
    id: 'construction',
    type: 'construction',
    name: 'Xây dựng công trình',
    description: 'Thi công công trình làng.',
    category: 'construction',
    requirement: {
      preferredOccupations: ['builder'],
      skillId: 'construction',
      minSkillLevel: 0,
      allowFallbackOccupations: true,
    },
    basePriority: 'NORMAL',
    maxWorkers: 4,
    baseWorkRate: 1.0,
    targetKind: 'construction_site',
    interruptible: true,
    repeatable: false,
    unlockVillageLevel: 1,
    requiredCapability: 'construction',
    implemented: true,
  },
])

// Authoritative Simulation Update Order (Phase 3.3):
// 1. Advance clock (1 tick)
// 2. Sync construction job provider (when villagers exist)
// 3. Run Job Scheduler (assign eligible idle villagers & issue movement commands)
// 4. Step Villager Movement (advance paths, dynamic obstacles, arrivals)
// 5. Step Job Execution (resolve arrivals -> IN_PROGRESS, compute real WorkContributions)
// 6. Apply construction work contributions ONCE per site & grant skill EXP on accepted work
// 7. Resolve construction completion -> activate capacities, complete jobs & release all workers
export function stepVillageTick(
  state: VillageState,
  gameConfig: GameConfig,
  catalogs: BuildingCatalogs,
  constructionConfig: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
  workforceAdapter: WorkforceContributionAdapter = temporaryWorkforceAdapter,
  navigationConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitAccessOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  pathCache?: PathCache,
  tickOptions?: SimulationTickOptions,
): { state: VillageState; events: GameEvent[] } {
  if (state.paused || state.gameSpeed === 0) {
    return { state, events: [] }
  }

  const nextClock = {
    tick: state.clock.tick + 1,
    elapsedMs: state.clock.elapsedMs + gameConfig.tickDurationMs,
  }
  const events: GameEvent[] = [{ type: 'clock.tick', clock: nextClock }]

  let current: VillageState = {
    ...state,
    clock: nextClock,
  }

  const hasVillagers = Object.keys(current.villagers).length > 0
  const jobDefs = tickOptions?.jobDefs ?? DEFAULT_CONSTRUCTION_JOB_DEFS
  const schedulerConfig =
    tickOptions?.schedulerConfig ?? FALLBACK_JOB_SCHEDULER_CONFIG
  const skillConfig = tickOptions?.skillConfig ?? DEFAULT_SKILL_PROGRESSION

  let contributionsBySite = new Map<string, WorkContribution[]>()
  let contributionsByBuilding = new Map<string, WorkContribution[]>()

  if (hasVillagers) {
    // 2. Synchronize job providers (construction + farming + animal + aquaculture + production)
    const synced = syncConstructionJobs(current, catalogs, jobDefs)
    current = synced.state
    if (synced.events.length > 0) events.push(...synced.events)

    const wpSynced = syncWorkplaceJobs(
      current,
      catalogs,
      jobDefs,
      tickOptions?.crops ?? [],
      tickOptions?.animals ?? [],
      tickOptions?.recipes ?? [],
    )
    current = wpSynced.state
    if (wpSynced.events.length > 0) events.push(...wpSynced.events)

    // 3. Process scheduler
    const scheduled = runJobScheduler(
      current,
      catalogs,
      jobDefs,
      schedulerConfig,
      tickOptions?.lifeStages,
      navigationConfig,
      traitCatalog,
      explicitAccessOffsets,
      pathCache,
    )
    current = scheduled.state
    if (scheduled.events.length > 0) events.push(...scheduled.events)

    // 4. Update villager movement
    const moved = stepVillagerMovement(
      current,
      catalogs,
      navigationConfig,
      traitCatalog,
      explicitAccessOffsets,
      pathCache,
    )
    current = moved.state
    if (moved.events.length > 0) events.push(...moved.events)

    // 5. Resolve task arrivals & gather actual worker contributions
    const executed = stepJobExecution(
      current,
      jobDefs,
      traitCatalog,
      skillConfig,
      schedulerConfig,
      catalogs,
      explicitAccessOffsets,
    )
    current = executed.state
    contributionsBySite = executed.contributionsBySite
    contributionsByBuilding = executed.contributionsByBuilding
    if (executed.events.length > 0) events.push(...executed.events)

    // 5b. Execute active resource gathering tasks
    const gathered = stepGatheringExecution(
      current,
      jobDefs,
      catalogs.terrain,
      catalogs.resources,
      traitCatalog,
      skillConfig,
      schedulerConfig,
      FALLBACK_GATHERING_CONFIG,
      tickOptions?.gatheringOutputHandler ?? instantGatheringOutputHandler,
    )
    current = gathered.state
    if (gathered.events.length > 0) events.push(...gathered.events)

    // 5c. Physical logistics (pickup -> cargo -> delivery)
    if (tickOptions?.enablePhysicalLogistics) {
      const logSync = syncConstructionLogistics(current, catalogs.resources)
      current = logSync.state
      if (logSync.events.length > 0) events.push(...logSync.events)
    }
    if (
      tickOptions?.enablePhysicalLogistics ||
      Object.keys(current.transportRequests).length > 0
    ) {
      const logStep = stepLogisticsSystem(
        current,
        catalogs,
        navigationConfig,
        traitCatalog,
        skillConfig,
        explicitAccessOffsets,
        pathCache,
      )
      current = logStep.state
      if (logStep.events.length > 0) events.push(...logStep.events)
    }
  }

  // 6 & 7. Apply construction contributions & resolve completion
  const activeSites = getActiveConstructionSites(current)
  let nextSites = current.constructionSites
  let nextBuildings = current.buildings
  let nextHousing = current.housingCapacity
  let nextStorage = current.storageCapacity
  let sitesCopied = false
  let buildingsCopied = false
  const completedSiteJobIds: string[] = []
  const completedBuildingIds: string[] = []
  const newStorageBuildings: { id: string; capacity: number }[] = []
  const acceptedWorkAll: WorkContribution[] = []
  const completionBonusWork: WorkContribution[] = []

  const ensureCopies = () => {
    if (!sitesCopied) {
      nextSites = { ...current.constructionSites }
      sitesCopied = true
    }
    if (!buildingsCopied) {
      nextBuildings = { ...current.buildings }
      buildingsCopied = true
    }
  }

  for (const site of activeSites) {
    if (site.paused || !areMaterialsDelivered(site)) {
      continue
    }

    // Keep site.assignedWorkers aligned with actual job worker count when villagers exist.
    const siteJob = hasVillagers
      ? getJobByConstructionSiteId(current, site.id)
      : undefined
    const realAssignedCount = siteJob
      ? getJobWorkerCounts(current, siteJob.id).assigned
      : site.assignedWorkers

    let workDelta = 0
    const siteContributions = hasVillagers
      ? (contributionsBySite.get(site.id) ?? [])
      : []

    if (hasVillagers) {
      // Real villager work contributions ONLY — temporary workforce is completely disabled.
      for (const c of siteContributions) {
        workDelta += c.amount
      }
    } else if (site.status === 'UNDER_CONSTRUCTION') {
      // Villagerless compatibility path (legacy Phase 2.2 unit tests).
      workDelta = workforceAdapter.computeWorkDelta(site, constructionConfig)
    }

    if (workDelta <= 0) {
      if (hasVillagers && site.assignedWorkers !== realAssignedCount) {
        ensureCopies()
        nextSites[site.id] = {
          ...site,
          assignedWorkers: realAssignedCount,
          status:
            realAssignedCount > 0 && site.status === 'WAITING_WORKERS'
              ? 'UNDER_CONSTRUCTION'
              : realAssignedCount === 0 && site.status === 'UNDER_CONSTRUCTION'
                ? 'WAITING_WORKERS'
                : site.status,
        }
      }
      continue
    }

    ensureCopies()
    const remainingWork = Math.max(0, site.requiredWork - site.completedWork)
    const acceptedDelta = Math.min(remainingWork, workDelta)
    const nextCompleted =
      Math.round(
        Math.min(site.requiredWork, site.completedWork + acceptedDelta) * 1000,
      ) / 1000
    const ratio =
      site.requiredWork > 0 ? Math.min(1, nextCompleted / site.requiredWork) : 1
    const isComplete = nextCompleted >= site.requiredWork - 1e-6

    // Scale individual accepted work contributions proportionally if clamped at completion.
    if (hasVillagers && acceptedDelta > 0 && workDelta > 0) {
      const scale = Math.min(1, acceptedDelta / workDelta)
      for (const c of siteContributions) {
        const scaled: WorkContribution = {
          ...c,
          amount: Math.round(c.amount * scale * 1000) / 1000,
        }
        if (isComplete) completionBonusWork.push(scaled)
        else acceptedWorkAll.push(scaled)
      }
    }

    const building = nextBuildings[site.buildingId]
    if (!building) continue

    const effectiveStatus =
      site.status === 'WAITING_WORKERS' ? 'UNDER_CONSTRUCTION' : site.status

    if (
      isComplete &&
      canTransitionConstructionStatus(effectiveStatus, 'COMPLETED')
    ) {
      const def = catalogs.buildings.find((b) => b.id === site.definitionId)
      const finishedSite: ConstructionSite = {
        ...site,
        status: 'COMPLETED',
        completedWork: site.requiredWork,
        assignedWorkers: 0,
        completedAtTick: nextClock.tick,
        materials: site.materials.map((m) => ({
          ...m,
          consumed: m.required,
        })),
      }
      const finishedBuilding: BuildingInstance = {
        ...building,
        status: 'completed',
        constructionProgress: 1,
      }
      nextSites[site.id] = finishedSite
      nextBuildings[building.id] = finishedBuilding
      completedBuildingIds.push(building.id)

      if (siteJob) completedSiteJobIds.push(siteJob.id)

      events.push({
        type: 'CONSTRUCTION_PROGRESS_CHANGED',
        siteId: site.id,
        buildingId: building.id,
        completedWork: site.requiredWork,
        requiredWork: site.requiredWork,
        progress: 1,
      })
      if (site.assignedWorkers > 0) {
        events.push({
          type: 'CONSTRUCTION_WORKFORCE_CHANGED',
          siteId: site.id,
          previous: site.assignedWorkers,
          current: 0,
        })
      }
      events.push({
        type: 'CONSTRUCTION_COMPLETED',
        siteId: site.id,
        buildingId: building.id,
        definitionId: site.definitionId,
        tick: nextClock.tick,
      })
      events.push({
        type: 'BUILDING_COMPLETED',
        buildingId: building.id,
        definitionId: site.definitionId,
        tick: nextClock.tick,
      })

      if (def && def.housingCapacity > 0) {
        const previous = nextHousing
        nextHousing += def.housingCapacity
        events.push({
          type: 'HOUSING_CAPACITY_CHANGED',
          previous,
          current: nextHousing,
        })
      }
      if (def && def.storageCapacity > 0) {
        const previous = nextStorage
        nextStorage += def.storageCapacity
        newStorageBuildings.push({
          id: building.id,
          capacity: def.storageCapacity,
        })
        events.push({
          type: 'STORAGE_CAPACITY_CHANGED',
          previous,
          current: nextStorage,
        })
      }
    } else {
      const updatedSite: ConstructionSite = {
        ...site,
        status: 'UNDER_CONSTRUCTION',
        assignedWorkers: realAssignedCount,
        startedAtTick: site.startedAtTick ?? nextClock.tick,
        completedWork: nextCompleted,
        materials: site.materials.map((m) => ({
          ...m,
          consumed: Math.max(
            m.consumed,
            computeConsumedAmount(
              m.required,
              ratio,
              constructionConfig.refundRounding,
            ),
          ),
        })),
      }
      const updatedBuilding: BuildingInstance = {
        ...building,
        constructionProgress: ratio,
      }
      nextSites[site.id] = updatedSite
      nextBuildings[building.id] = updatedBuilding

      events.push({
        type: 'CONSTRUCTION_PROGRESS_CHANGED',
        siteId: site.id,
        buildingId: building.id,
        completedWork: nextCompleted,
        requiredWork: site.requiredWork,
        progress: ratio,
      })
    }
  }

  let nextInventories = current.inventories
  if (newStorageBuildings.length > 0) {
    nextInventories = { ...current.inventories }
    for (const sb of newStorageBuildings) {
      const invId = storageInventoryId(sb.id)
      if (!nextInventories[invId]) {
        nextInventories[invId] = createInventory(
          invId,
          'storage',
          sb.id,
          sb.capacity,
        )
      }
    }
  }

  let finalState: VillageState = {
    ...current,
    buildings: nextBuildings,
    constructionSites: nextSites,
    inventories: nextInventories,
    housingCapacity: nextHousing,
    storageCapacity: nextStorage,
  }

  if (hasVillagers) {
    // Grant skill experience strictly on accepted work contributions.
    if (acceptedWorkAll.length > 0) {
      const expRes = grantAcceptedWorkExperience(
        finalState,
        acceptedWorkAll,
        traitCatalog,
        skillConfig,
        schedulerConfig,
        false,
      )
      finalState = expRes.state
      events.push(...expRes.events)
    }
    if (completionBonusWork.length > 0) {
      const expRes = grantAcceptedWorkExperience(
        finalState,
        completionBonusWork,
        traitCatalog,
        skillConfig,
        schedulerConfig,
        true,
      )
      finalState = expRes.state
      events.push(...expRes.events)
    }

    // Complete jobs & release ALL workers (including any still travelling) for completed sites.
    for (const jobId of completedSiteJobIds) {
      const rel = releaseJobWorkers(
        finalState,
        jobId,
        'Construction completed',
        'COMPLETED',
      )
      finalState = rel.state
      events.push(...rel.events)
      const job = finalState.jobs[jobId]
      if (job && job.status !== 'COMPLETED') {
        finalState = {
          ...finalState,
          jobs: {
            ...finalState.jobs,
            [jobId]: {
              ...job,
              status: 'COMPLETED',
              completedWork: job.requiredWork,
              updatedAtTick: nextClock.tick,
              completedAtTick: nextClock.tick,
            },
          },
        }
        events.push({
          type: 'JOB_COMPLETED',
          jobId,
          tick: nextClock.tick,
        })
      }
    }

    // Update navigation grid for newly completed buildings (e.g., farm plots become walkable)
    // and safely move any builder standing inside a newly solid building to a perimeter exit tile.
    for (const completedBId of completedBuildingIds) {
      const completedB = finalState.buildings[completedBId]
      if (!completedB) continue
      const updatedNav = updateNavigationRegion(
        finalState.navigation,
        completedB.occupiedTiles,
        finalState.world,
        finalState.buildings,
        finalState.constructionSites,
        finalState.occupancy,
        catalogs.terrain,
      )
      finalState = { ...finalState, navigation: updatedNav }
      finalState = evictVillagersFromSolidBuilding(
        finalState,
        completedBId,
        catalogs,
        explicitAccessOffsets,
      )
    }

    // Final lightweight sync so job.completedWork matches site.completedWork.
    const postSync = syncConstructionJobs(finalState, catalogs, jobDefs)
    finalState = postSync.state
    if (postSync.events.length > 0) events.push(...postSync.events)
  }

  // 8. Milestone 2 Economy & Village Life systems
  // Always keep calendar aligned with tick.
  finalState = {
    ...finalState,
    calendar: computeGameCalendar(finalState.clock.tick),
  }

  if (Object.keys(finalState.terraformOrders).length > 0) {
    const tf = stepTerraformingSystem(finalState, catalogs.terrain)
    finalState = tf.state
    if (tf.events.length > 0) events.push(...tf.events)
  }

  const acceptedWorkplaceWork: WorkContribution[] = []

  if (tickOptions?.crops && tickOptions.crops.length > 0) {
    const farmRes = stepFarmingSystem(
      finalState,
      tickOptions.crops,
      catalogs.resources,
      contributionsByBuilding,
    )
    finalState = farmRes.state
    if (farmRes.acceptedContributions.length > 0) {
      acceptedWorkplaceWork.push(...farmRes.acceptedContributions)
    }
    if (farmRes.events.length > 0) events.push(...farmRes.events)
  }

  if (
    Object.keys(finalState.ponds).length > 0 ||
    Object.values(finalState.buildings).some(
      (b) => b.definitionId === 'fish_pond' && b.status === 'completed',
    )
  ) {
    const pondRes = stepAquacultureSystem(
      finalState,
      catalogs.resources,
      contributionsByBuilding,
    )
    finalState = pondRes.state
    if (pondRes.acceptedContributions.length > 0) {
      acceptedWorkplaceWork.push(...pondRes.acceptedContributions)
    }
    if (pondRes.events.length > 0) events.push(...pondRes.events)
  }

  if (tickOptions?.animals && tickOptions.animals.length > 0) {
    const animRes = stepAnimalSystem(
      finalState,
      tickOptions.animals,
      catalogs.resources,
      contributionsByBuilding,
    )
    finalState = animRes.state
    if (animRes.acceptedContributions.length > 0) {
      acceptedWorkplaceWork.push(...animRes.acceptedContributions)
    }
    if (animRes.events.length > 0) events.push(...animRes.events)
  }

  if (tickOptions?.recipes && tickOptions.recipes.length > 0) {
    const prodRes = stepProductionSystem(
      finalState,
      tickOptions.recipes,
      catalogs.resources,
      contributionsByBuilding,
    )
    finalState = prodRes.state
    if (prodRes.acceptedContributions.length > 0) {
      acceptedWorkplaceWork.push(...prodRes.acceptedContributions)
    }
    if (prodRes.events.length > 0) events.push(...prodRes.events)
  }

  if (hasVillagers && acceptedWorkplaceWork.length > 0) {
    const wpExp = grantAcceptedWorkExperience(
      finalState,
      acceptedWorkplaceWork,
      traitCatalog,
      skillConfig,
      schedulerConfig,
      false,
      jobDefs,
    )
    finalState = wpExp.state
    events.push(...wpExp.events)
  }

  if (tickOptions?.enableVillageLife && hasVillagers) {
    const needsRes = stepVillagerNeeds(
      finalState,
      catalogs.resources,
      traitCatalog,
    )
    finalState = needsRes.state
    if (needsRes.events.length > 0) events.push(...needsRes.events)

    const popRes = stepPopulationSystem(
      finalState,
      catalogs,
      tickOptions.villagerData,
    )
    finalState = popRes.state
    if (popRes.events.length > 0) events.push(...popRes.events)
  }

  // 9. Mega Milestone (Phases 7.1, 7.2, 9.1, 9.2): Upgrades, EXP, Research, Energy, Culture, Weather
  if (
    tickOptions?.buildingUpgrades &&
    Object.keys(finalState.progression.activeUpgrades).length > 0
  ) {
    const upgRes = completeBuildingUpgradeIfReady(
      finalState,
      tickOptions.buildingUpgrades,
      catalogs,
    )
    finalState = upgRes.state
    if (upgRes.events.length > 0) events.push(...upgRes.events)
  }

  // Grant deduplicated EXP & increment statistics from authoritative events produced this tick
  for (const ev of events) {
    if (ev.type === 'CONSTRUCTION_COMPLETED') {
      const exp = grantVillageExperience(
        finalState,
        12,
        `build:${ev.siteId}`,
        'Hoàn thành công trình',
      )
      finalState = {
        ...exp.state,
        progression: {
          ...exp.state.progression,
          statistics: {
            ...exp.state.progression.statistics,
            totalBuildingsConstructed:
              exp.state.progression.statistics.totalBuildingsConstructed + 1,
          },
        },
      }
    } else if (ev.type === 'CROP_HARVESTED') {
      const exp = grantVillageExperience(
        finalState,
        8,
        `harvest:${ev.entityId}:${ev.tick}`,
        'Thu hoạch nông sản',
      )
      finalState = {
        ...exp.state,
        progression: {
          ...exp.state.progression,
          statistics: {
            ...exp.state.progression.statistics,
            totalCropsHarvested:
              exp.state.progression.statistics.totalCropsHarvested + 1,
          },
        },
      }
    } else if (ev.type === 'PRODUCTION_BATCH_COMPLETED') {
      const exp = grantVillageExperience(
        finalState,
        6,
        `prod:${ev.entityId}:${ev.tick}`,
        'Hoàn thành sản xuất',
      )
      finalState = {
        ...exp.state,
        progression: {
          ...exp.state.progression,
          statistics: {
            ...exp.state.progression.statistics,
            totalProductionBatches:
              exp.state.progression.statistics.totalProductionBatches + 1,
          },
        },
      }
    } else if (
      ev.type === 'ANIMAL_PRODUCT_COLLECTED' ||
      ev.type === 'POND_HARVESTED'
    ) {
      const exp = grantVillageExperience(
        finalState,
        5,
        `animal:${ev.entityId}:${ev.tick}`,
        'Thu hoạch chăn nuôi',
      )
      finalState = {
        ...exp.state,
        progression: {
          ...exp.state.progression,
          statistics: {
            ...exp.state.progression.statistics,
            totalAnimalsRaised:
              exp.state.progression.statistics.totalAnimalsRaised + 1,
          },
        },
      }
    }
  }

  if (tickOptions?.technologies && tickOptions.technologies.length > 0) {
    const resStep = stepResearchAndServices(
      finalState,
      {
        technologies: tickOptions.technologies,
        resources: catalogs.resources,
      },
      tickOptions.technologyModifiers ?? [],
      skillConfig,
    )
    finalState = resStep.state
    if (resStep.events.length > 0) events.push(...resStep.events)
  }

  if (tickOptions?.powerSpecs && tickOptions.powerSpecs.length > 0) {
    const engStep = stepEnergyNetwork(
      finalState,
      tickOptions.powerSpecs,
      catalogs,
    )
    finalState = engStep.state
    if (engStep.events.length > 0) events.push(...engStep.events)
  }

  if (tickOptions?.festivals && tickOptions.festivals.length > 0) {
    const cultStep = stepCultureAndFestivals(
      finalState,
      tickOptions.festivals,
      catalogs,
    )
    finalState = cultStep.state
    if (cultStep.events.length > 0) events.push(...cultStep.events)
  }

  if (tickOptions?.regions && tickOptions.regions.length > 0) {
    const wStep = stepWeatherAndEnvironment(
      finalState,
      tickOptions.regions,
      catalogs,
      tickOptions.technologyModifiers ?? [],
    )
    finalState = wStep.state
    if (wStep.events.length > 0) events.push(...wStep.events)
  }

  // Update high-water population & day statistics
  const curPop =
    Object.keys(finalState.villagers).length || finalState.population
  if (
    curPop > finalState.progression.statistics.highestPopulation ||
    finalState.calendar.day > finalState.progression.statistics.daysPlayed
  ) {
    finalState = {
      ...finalState,
      progression: {
        ...finalState.progression,
        statistics: {
          ...finalState.progression.statistics,
          highestPopulation: Math.max(
            finalState.progression.statistics.highestPopulation,
            curPop,
          ),
          daysPlayed: Math.max(
            finalState.progression.statistics.daysPlayed,
            finalState.calendar.day,
          ),
        },
      },
    }
  }

  if (tickOptions?.achievements && tickOptions.achievements.length > 0) {
    const achStep = evaluateAchievements(finalState, tickOptions.achievements)
    finalState = achStep.state
    if (achStep.events.length > 0) events.push(...achStep.events)
  }

  return { state: finalState, events }
}

// Fixed-timestep simulation driver: gameSpeed is applied ONCE here (never inside stepVillageTick).
export function advanceSimulationTime(
  state: VillageState,
  deltaMs: number,
  accumulatorMs: number,
  gameConfig: GameConfig,
  catalogs: BuildingCatalogs,
  constructionConfig: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
  navigationConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitAccessOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  pathCache?: PathCache,
  tickOptions?: SimulationTickOptions,
): {
  state: VillageState
  accumulatorMs: number
  ticksExecuted: number
  events: GameEvent[]
} {
  if (
    state.paused ||
    state.gameSpeed === 0 ||
    !Number.isFinite(deltaMs) ||
    deltaMs <= 0
  ) {
    return {
      state,
      accumulatorMs: state.paused || state.gameSpeed === 0 ? 0 : accumulatorMs,
      ticksExecuted: 0,
      events: [],
    }
  }

  const maxDelta =
    gameConfig.tickDurationMs * constructionConfig.maxCatchUpTicksPerFrame
  const scaledDelta = Math.min(deltaMs * state.gameSpeed, maxDelta)
  let acc = accumulatorMs + scaledDelta
  let current = state
  let ticksExecuted = 0
  const events: GameEvent[] = []

  while (
    acc >= gameConfig.tickDurationMs &&
    ticksExecuted < constructionConfig.maxCatchUpTicksPerFrame
  ) {
    acc -= gameConfig.tickDurationMs
    const step = stepVillageTick(
      current,
      gameConfig,
      catalogs,
      constructionConfig,
      temporaryWorkforceAdapter,
      navigationConfig,
      traitCatalog,
      explicitAccessOffsets,
      pathCache,
      tickOptions,
    )
    current = step.state
    events.push(...step.events)
    ticksExecuted++
  }

  if (acc >= gameConfig.tickDurationMs) {
    acc = 0
  }

  return { state: current, accumulatorMs: acc, ticksExecuted, events }
}
