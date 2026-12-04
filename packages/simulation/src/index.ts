export type {
  WorldState,
  WorldStatistics,
  TilePosition,
  TerrainType,
  VillageState,
  BuildingInstance,
  BuildingRotation,
  BuildingFootprint,
  PlacementRequest,
  PlacementResult,
  PlacementError,
  DemolitionRequest,
  DemolitionResult,
  ConstructionSite,
  ConstructionSiteId,
  ConstructionStatus,
  ConstructionPriority,
  ConstructionConfig,
  ConstructionSummary,
  ConstructionTask,
  ConstructionProgress,
  ConstructionResult,
} from '@langta/shared'
export { generateWorld, generateRegionalWorld } from './world/generate.ts'
export { normalizeSeed, seededRandom } from './world/random.ts'
export { validateWorld, validateWorldInputs } from './world/validation.ts'
export { tileAt, worldStats, reachableResources } from './world/queries.ts'
export {
  tileKey,
  isValidRotation,
  nextRotation,
  rotateFootprint,
  getOccupiedTiles,
} from './buildings/footprint.ts'
export {
  createResourceBalances,
  getResourceBalance,
  getMissingResources,
  hasAffordableCost,
  deductResources,
} from './buildings/resources.ts'
export {
  getBuildingById,
  getAllBuildings,
  getBuildingCount,
  getBuildingsByDefinition,
  getBuildingsByCategory,
  getBuildingAtTile,
  getOccupiedTilesList,
  getTotalHousingCapacity,
  getTotalStorageCapacity,
} from './buildings/registry.ts'
export { validateBuildingPlacement } from './buildings/validation.ts'
export {
  createVillageState,
  placeBuilding,
  validateDemolition,
  demolishBuilding,
} from './buildings/commands.ts'
export {
  ALLOWED_CONSTRUCTION_TRANSITIONS,
  PRIORITY_WEIGHT,
  canTransitionConstructionStatus,
  isActiveConstructionStatus,
} from './construction/stateMachine.ts'
export {
  FALLBACK_CONSTRUCTION_CONFIG,
  instantMaterialDeliveryAdapter,
  temporaryWorkforceAdapter,
  deriveConstructionRequirements,
  areMaterialsDelivered,
  computeConsumedAmount,
  calculateCancellationRefund,
} from './construction/adapters.ts'
export {
  compareConstructionSites,
  getAllConstructionSites,
  getActiveConstructionSites,
  getConstructionSiteById,
  getConstructionSiteByBuildingId,
  getConstructionSitesByStatus,
  getConstructionSitesByPriority,
  getTotalAssignedWorkforce,
  getAvailableWorkforce,
  getConstructionSummary,
  getConstructionProgress,
  getConstructionTasks,
  estimateRemainingTicks,
} from './construction/queue.ts'
export {
  assignConstructionWorkers,
  autoAssignConstructionWorkforce,
  setConstructionPriority,
  pauseConstruction,
  resumeConstruction,
  cancelConstruction,
  setGameSpeed,
  setGamePaused,
} from './construction/commands.ts'
export { stepVillageTick, advanceSimulationTime } from './construction/tick.ts'
export {
  ALL_VILLAGER_SKILL_IDS,
  DEFAULT_NEED_THRESHOLDS,
  DEFAULT_SKILL_PROGRESSION,
  ACTIVE_VILLAGER_STATES,
  ALLOWED_VILLAGER_TRANSITIONS,
  getLifeStageDefinition,
  getLifeStageFromAge,
  isWorkingEligible,
  isOccupationEligible,
  validateTraitCatalog,
  areTraitsCompatible,
  computeEffectiveTraitModifiers,
  clampSkillLevel,
  calculateExpThreshold,
  calculateSkillEfficiency,
  getSkillProgress,
  addSkillExperienceToRecord,
  clampNeedValue,
  getNeedValue,
  setNeedValue,
  modifyNeedValue,
  getNeedWarningLevel,
  canTransitionVillagerState,
} from './villagers/rules.ts'
export {
  isValidVillagerSpawnTile,
  findValidVillagerSpawnPositions,
} from './villagers/spawn.ts'
export { generateStartingVillagers } from './villagers/generator.ts'
export {
  getAllVillagers,
  getVillagerById,
  getVillagersByOccupation,
  getVillagersByLifeStage,
  getVillagersByState,
  getVillagersByTrait,
  getVillagersByHome,
  getHomeResidents,
  getVillagersByWorkplace,
  getTotalPopulation,
  getWorkingAgePopulation,
  getHousedPopulation,
  getHomelessPopulation,
  getOccupationDistribution,
  getAverageHappiness,
  getAvailableHousingCapacity,
  getHousingSummary,
  getPopulationSummary,
} from './villagers/registry.ts'
export {
  changeVillagerOccupation,
  assignVillagerHome,
  unassignVillagerHome,
  grantVillagerSkillExperience,
  updateVillagerNeed,
  setVillagerState,
} from './villagers/commands.ts'
export {
  FALLBACK_NAVIGATION_CONFIG,
  buildNavigationGrid,
  updateNavigationRegion,
  getNavigationCell,
  isTileWalkable,
  getTileMovementCost,
  isPathValidOnGrid,
} from './navigation/grid.ts'
export { BinaryMinHeap } from './navigation/heap.ts'
export { PathCache, findPathAStar } from './navigation/astar.ts'
export {
  rotateAccessOffset,
  getBuildingAccessPoints,
  resolveBestBuildingAccessPoint,
  getNaturalObjectAccessPoints,
  resolveBestNaturalObjectAccessPoint,
} from './navigation/access.ts'
export {
  computeEffectiveMovementSpeed,
  resolveFacingDirection,
} from './navigation/speed.ts'
export {
  getVillagersAtTile,
  getVillagersNearPosition,
  isDestinationOccupiedByOther,
  isTileReservedByOther,
  cleanupExpiredReservations,
  releaseVillagerReservations,
  resolveCollisionFreeDestination,
} from './navigation/occupancy.ts'
export {
  createInitialMovementState,
  canVillagerMove,
  requestMoveToTile,
  requestMoveToPosition,
  requestMoveToBuilding,
  requestMoveToNaturalObject,
  updateMovementTarget,
  cancelMovement,
  enqueuePathRequest,
  executeQueuedCommand,
} from './navigation/commands.ts'
export { stepVillagerMovement } from './navigation/movement.ts'
export {
  JOB_PRIORITY_RANK,
  ALLOWED_JOB_TRANSITIONS,
  ALLOWED_TASK_TRANSITIONS,
  canTransitionJobStatus,
  canTransitionTaskStatus,
  FALLBACK_JOB_SCHEDULER_CONFIG,
  createDefaultWorkerPreference,
} from './jobs/stateMachine.ts'
export {
  compareJobsByPriority,
  getJobById,
  getAllJobs,
  getAvailableJobs,
  getActiveJobs,
  getJobsByType,
  getJobsByStatus,
  getJobsByPriority,
  getJobByConstructionSiteId,
  getJobsByWorkplace,
  getJobTasks,
  getPendingTasks,
  getJobAssignments,
  getVillagerAssignment,
  getJobAssignedToVillager,
  getJobWorkerCounts,
  getJobSummary,
} from './jobs/registry.ts'
export {
  findJobDefinition,
  computeWorkerEfficiency,
  isVillagerEligibleForJob,
} from './jobs/efficiency.ts'
export { syncConstructionJobs } from './jobs/provider.ts'
export {
  determineFarmSubTask,
  syncWorkplaceJobs,
} from './jobs/workplaceProviders.ts'
export {
  FARM_BUILDING_IDS,
  ANIMAL_PEN_BUILDING_IDS,
  AQUACULTURE_BUILDING_IDS,
  WORKSHOP_BUILDING_IDS,
  isFarmBuildingDefinition,
  isBuildingFootprintWalkable,
  classifyBuildingWorkAreaKind,
  getConstructionWorkStage,
  getWorkplaceWorkArea,
  resolveBestWorkPoint,
  isVillagerAtWorkplaceWorkPoint,
  evictVillagersFromSolidBuilding,
} from './workplace/system.ts'
export {
  cleanupExpiredWorkReservations,
  assignVillagerToJob,
  unassignVillagerFromJob,
  releaseJobWorkers,
  setWorkerPreference,
  setAutomaticAssignment,
  setJobPriority,
  setJobWorkerLimit,
} from './jobs/commands.ts'
export { runJobScheduler } from './jobs/scheduler.ts'
export {
  stepJobExecution,
  grantAcceptedWorkExperience,
} from './jobs/execution.ts'
export {
  createInventory,
  isValidQuantity,
  getInventoryUsedCapacity,
  getInventoryRemainingCapacity,
  getInventoryCapacityInfo,
  getInventoryTotalQuantity,
  getInventoryReservedQuantity,
  getInventoryAvailableQuantity,
  canInventoryAccept,
  addResourceToInventory,
  removeResourceFromInventory,
  reserveResourceInInventory,
  releaseInventoryReservation,
  consumeInventoryReservation,
  transferResourceBetweenInventories,
  addLedgerResource,
  removeLedgerResource,
} from './inventory/operations.ts'
export {
  storageInventoryId,
  villagerInventoryId,
  siteInventoryId,
  getStorageInventories,
  isLedgerResource,
  computeGlobalResourceBalances,
  getGlobalResourceSummary,
  findStorageForResource,
  getTotalStorageUsage,
  isStorageBuildingEmpty,
  depositToVillageStorage,
  deductVillageResources,
  setStorageFilter,
  setStoragePriority,
  findStoragesHoldingResource,
} from './inventory/queries.ts'
export {
  FALLBACK_GATHERING_CONFIG,
  requestGatherNaturalObject,
  requestGatherDeposit,
  instantGatheringOutputHandler,
  stepGatheringExecution,
} from './inventory/gathering.ts'
export {
  createResourceDrop,
  createTransportRequest,
  gatheringToLogisticsHandler,
  syncConstructionLogistics,
  cancelTransportRequest,
  stepLogisticsSystem,
  getLogisticsSummary,
} from './logistics/system.ts'
export {
  farmInventoryId,
  ensureFarmForBuilding,
  setFarmCrop,
  setFarmAutoReplant,
  setFarmPaused,
  setFarmPriority,
  setFarmDesiredWorkers,
  fertilizeFarm,
  stepFarmingSystem,
} from './economy/farming.ts'
export {
  requestTerraform,
  stepTerraformingSystem,
  ensurePondForBuilding,
  stockPondFish,
  stepAquacultureSystem,
  ensureEnclosureForBuilding,
  acquireAnimals,
  stepAnimalSystem,
} from './economy/aquaculture.ts'
export {
  ensureProductionForBuilding,
  setProductionOrder,
  setProductionPaused,
  setProductionPriority,
  setProductionDesiredWorkers,
  stepProductionSystem,
} from './economy/production.ts'
export {
  computeGameCalendar,
  stepVillagerNeeds,
  getVillageNeedsForecast,
} from './economy/needs.ts'
export {
  DEFAULT_POPULATION_POLICY,
  computeVillageAttractiveness,
  autoAssignHomelessVillagers,
  syncHouseholds,
  createImmigrationCandidate,
  acceptImmigrationCandidate,
  rejectImmigrationCandidate,
  setPopulationPolicy,
  stepPopulationSystem,
} from './economy/population.ts'
export {
  getLocalMerchantOffers,
  buyFromLocalMerchant,
  sellToLocalMerchant,
} from './economy/merchant.ts'
export {
  LOCAL_QUESTS_CATALOG,
  evaluateLocalQuests,
  claimLocalQuestReward,
  evaluateTutorialSteps,
} from './progression/quests.ts'
export {
  resolveUnlockCondition,
  isBuildingUnlocked,
  isTechnologyUnlocked,
  isRecipeUnlocked,
  isCropUnlocked,
  isAnimalUnlocked,
  isOccupationUnlocked,
} from './progression/unlocks.ts'
export {
  getTierForLevel,
  createInitialStatistics,
  createInitialProgressionState,
  grantVillageExperience,
  evaluateLevelUp,
  performVillageLevelUp,
  evaluateAchievements,
  claimAchievementReward,
  requestBuildingUpgrade,
  completeBuildingUpgradeIfReady,
  cancelBuildingUpgrade,
} from './progression/system.ts'
export {
  createInitialResearchState,
  createInitialEnergyState,
  validateTechnologyGraph,
  getEffectiveModifier,
  queueResearch,
  cancelResearch,
  setResearchPaused,
  stepResearchAndServices,
  stepEnergyNetwork,
} from './research/system.ts'
export {
  createInitialCultureState,
  computeCulturalValue,
  startFestival,
  cancelFestival,
  stepCultureAndFestivals,
} from './culture/system.ts'
export {
  resolveSeasonForCalendar,
  createInitialWeatherState,
  createInitialEnvironmentState,
  setDisasterDifficulty,
  setReducedWeatherEffects,
  recoverEnvironmentAction,
  repairDamagedBuilding,
  stepWeatherAndEnvironment,
} from './weather/system.ts'
export {
  computeSnapshotChecksum,
  createSaveSnapshot,
  migrateSaveSnapshot,
  validateSaveSnapshot,
  restoreVillageFromSnapshot,
} from './persistence/snapshot.ts'
import type { GameConfig, GameState, GameTick } from '@langta/shared'
export type {
  GameState,
  GameConfig,
  GameClock,
  GameTick,
  Entity,
  EntityKind,
  GameEvent,
} from '@langta/shared'

export function createGameState(): GameState {
  return { clock: { tick: 0, elapsedMs: 0 }, entities: {} }
}

export function advanceTick(
  state: GameState,
  config: GameConfig,
): { state: GameState; event: GameTick } {
  if (
    !Number.isSafeInteger(config.tickDurationMs) ||
    config.tickDurationMs <= 0
  )
    throw new RangeError('Expected a positive integer tick duration')
  const clock = {
    tick: state.clock.tick + 1,
    elapsedMs: state.clock.elapsedMs + config.tickDurationMs,
  }
  return { state: { ...state, clock }, event: { type: 'clock.tick', clock } }
}
export * from './world/expansion.ts'
export { convertTerrainArea } from './economy/aquaculture.ts'
