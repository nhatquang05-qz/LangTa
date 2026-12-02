import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildingAccessOffsets,
  catalogs,
  constructionConfig,
  gameConfig,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  navigationConfig,
  skillProgressionConfig,
  startingScenario,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '../../packages/game-data/src/index.ts'
import {
  assignVillagerToJob,
  cancelConstruction,
  canTransitionJobStatus,
  canTransitionTaskStatus,
  computeWorkerEfficiency,
  createDefaultWorkerPreference,
  createInitialMovementState,
  createVillageState,
  generateWorld,
  getAllJobs,
  getJobAssignments,
  getJobByConstructionSiteId,
  getJobSummary,
  getJobWorkerCounts,
  getResourceBalance,
  isTileWalkable,
  pauseConstruction,
  placeBuilding,
  resumeConstruction,
  setAutomaticAssignment,
  setJobPriority,
  setJobWorkerLimit,
  setWorkerPreference,
  stepVillageTick,
  syncConstructionJobs,
  unassignVillagerFromJob,
  validateBuildingPlacement,
} from '../../packages/simulation/src/index.ts'

const TICK_OPTIONS = {
  jobDefs: jobDefinitions,
  schedulerConfig: jobSchedulerConfig,
  lifeStages,
  skillConfig: skillProgressionConfig,
}

function makeVillageWithVillagers(seed = 'job-seed-1', size = 32) {
  const gen = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: size, height: size },
  })
  assert.equal(gen.ok, true)
  return createVillageState(
    gen.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
  )
}

function findValidSpot(state, definitionId, minDistFromVillagers = 0) {
  const villagers = Object.values(state.villagers)
  const centerX = state.world.spawn.x + Math.floor(state.world.spawn.width / 2)
  const centerY = state.world.spawn.y + Math.floor(state.world.spawn.height / 2)
  const candidates = []
  for (let y = 1; y < state.world.height - 1; y++) {
    for (let x = 1; x < state.world.width - 1; x++) {
      candidates.push({
        x,
        y,
        dist: Math.abs(x - centerX) + Math.abs(y - centerY),
      })
    }
  }
  candidates.sort((a, b) => a.dist - b.dist || a.y - b.y || a.x - b.x)

  for (const { x, y } of candidates) {
    if (minDistFromVillagers > 0) {
      const tooClose = villagers.some(
        (v) =>
          Math.abs(v.position.x - x) + Math.abs(v.position.y - y) <
          minDistFromVillagers,
      )
      if (tooClose) continue
    }
    const errors = validateBuildingPlacement(
      state,
      { definitionId, x, y, rotation: 0 },
      catalogs,
    )
    if (errors.length === 0) return { x, y }
  }
  return null
}

function stepOnce(state) {
  return stepVillageTick(
    state,
    gameConfig,
    catalogs,
    constructionConfig,
    undefined,
    navigationConfig,
    villagerTraits,
    buildingAccessOffsets,
    undefined,
    TICK_OPTIONS,
  )
}

test('job registry, state transitions, and provider prevent duplicates and skip starting buildings', () => {
  const v0 = makeVillageWithVillagers('job-reg-1')
  // Starting buildings are completed -> 0 jobs initially.
  assert.equal(getAllJobs(v0).length, 0)

  // State machine guards
  assert.equal(canTransitionJobStatus('PENDING', 'ACTIVE'), true)
  assert.equal(canTransitionJobStatus('COMPLETED', 'ACTIVE'), false)
  assert.equal(canTransitionJobStatus('CANCELLED', 'ACTIVE'), false)
  assert.equal(canTransitionTaskStatus('TRAVELLING', 'IN_PROGRESS'), true)
  assert.equal(canTransitionTaskStatus('COMPLETED', 'IN_PROGRESS'), false)
  assert.equal(canTransitionTaskStatus('CANCELLED', 'IN_PROGRESS'), false)

  // Place a well -> creates exactly 1 construction job.
  const spot = findValidSpot(v0, 'well')
  assert.ok(spot)
  const placed = placeBuilding(
    v0,
    { definitionId: 'well', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  assert.equal(getAllJobs(placed.state).length, 1)

  const job = getJobByConstructionSiteId(placed.state, placed.site.id)
  assert.ok(job)
  assert.equal(job.type, 'construction')
  assert.equal(job.maxWorkers, placed.site.workerCapacity)
  assert.equal(job.taskIds.length, job.desiredWorkers)

  // Re-syncing must NOT duplicate the job.
  const resynced = syncConstructionJobs(placed.state, catalogs, jobDefinitions)
  assert.equal(getAllJobs(resynced.state).length, 1)
})

test('worker efficiency, eligibility, preferences, manual assignment, and worker limit reduction work accurately', () => {
  let state = makeVillageWithVillagers('job-pref-1')
  const spot = findValidSpot(state, 'straw_house', 3)
  assert.ok(spot)
  const placed = placeBuilding(
    state,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  state = placed.state

  const job = getJobByConstructionSiteId(state, placed.site.id)
  assert.ok(job)

  const villagers = Object.values(state.villagers)
  const builder =
    villagers.find((v) => v.occupationId === 'builder') ?? villagers[0]
  const nonBuilder =
    villagers.find((v) => v.occupationId !== 'builder') ?? villagers[1]

  // Efficiency: builder occupation multiplier (1.0) > fallback occupation multiplier (0.7)
  const builderEff = computeWorkerEfficiency(
    { ...builder, occupationId: 'builder', traits: [] },
    job,
    jobDefinitions,
    villagerTraits,
    skillProgressionConfig,
    jobSchedulerConfig,
  )
  const farmerEff = computeWorkerEfficiency(
    { ...nonBuilder, occupationId: 'farmer', traits: [] },
    job,
    jobDefinitions,
    villagerTraits,
    skillProgressionConfig,
    jobSchedulerConfig,
  )
  assert.equal(builderEff.occupationModifier, 1.0)
  assert.equal(farmerEff.occupationModifier, 0.7)
  assert.ok(builderEff.effectiveWorkRate > farmerEff.effectiveWorkRate)

  // Disabling automatic assignment prevents scheduler from assigning that villager.
  for (const v of villagers) {
    const dis = setAutomaticAssignment(state, v.id, false)
    assert.equal(dis.ok, true)
    state = dis.state
  }
  const tickNoAuto = stepOnce(state)
  assert.equal(getJobAssignments(tickNoAuto.state, job.id).length, 0)

  // Manual assignment works even when automaticAssignment is false.
  const man1 = assignVillagerToJob(
    tickNoAuto.state,
    builder.id,
    job.id,
    catalogs,
    jobDefinitions,
    true,
    lifeStages,
    navigationConfig,
    villagerTraits,
    jobSchedulerConfig,
    buildingAccessOffsets,
  )
  assert.equal(man1.ok, true)
  state = man1.state
  assert.equal(getJobAssignments(state, job.id).length, 1)
  assert.equal(state.villagers[builder.id].currentJobId, job.id)

  // Setting category priority DISABLED blocks auto-assign for that villager.
  const prefRes = setWorkerPreference(state, nonBuilder.id, {
    automaticAssignment: true,
    policy: 'OCCUPATION_PREFERRED',
    categoryPriorities: { construction: 'DISABLED' },
  })
  assert.equal(prefRes.ok, true)
  state = prefRes.state
  const tickCatDisabled = stepOnce(state)
  assert.equal(
    tickCatDisabled.state.villagers[nonBuilder.id].currentJobId,
    null,
  )

  // Reducing worker limit to 0 releases assigned workers cleanly.
  const reduced = setJobWorkerLimit(tickCatDisabled.state, job.id, 0)
  assert.equal(reduced.ok, true)
  assert.equal(getJobAssignments(reduced.state, job.id).length, 0)
  assert.equal(reduced.state.villagers[builder.id].currentJobId, null)
  assert.equal(reduced.state.villagers[builder.id].state, 'IDLE')
})

test('full gameplay integration loop: place -> job -> schedule -> travel (0 progress) -> arrive -> work -> complete -> EXP -> next job', () => {
  let state = makeVillageWithVillagers('job-e2e-loop', 32)
  assert.equal(Object.keys(state.villagers).length, 5)
  assert.equal(state.housingCapacity, 6)

  const initialWood = getResourceBalance(state.resources, 'wood')
  const spot = findValidSpot(state, 'straw_house', 4)
  assert.ok(spot)

  // 1. Place new straw_house
  const placed = placeBuilding(
    state,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  state = placed.state
  assert.equal(getResourceBalance(state.resources, 'wood'), initialWood - 10)
  assert.equal(state.housingCapacity, 6)

  const job = getJobByConstructionSiteId(state, placed.site.id)
  assert.ok(job)

  // 2. First tick: scheduler assigns villagers and sends movement commands (TRAVELLING).
  // Progress MUST stay 0 while villagers are travelling (and temporary workforce must NOT add progress!).
  const tick1 = stepOnce(state)
  state = tick1.state
  const countsAfterTick1 = getJobWorkerCounts(state, job.id)
  assert.ok(countsAfterTick1.assigned >= 1, 'Scheduler should assign villagers')
  assert.ok(
    countsAfterTick1.travelling >= 1,
    'Villagers far from site should be TRAVELLING first',
  )
  assert.equal(
    state.constructionSites[placed.site.id].completedWork,
    0,
    'No construction progress while workers are still travelling',
  )

  // Verify no EXP granted while travelling
  for (const v of Object.values(state.villagers)) {
    assert.equal(v.skills.construction.experience, 0)
  }

  // 3. Advance simulation ticks until construction completes.
  let buildingCompletedCount = 0
  let jobCompletedCount = 0
  let sawBuildingState = false
  let sawProgressIncrease = false

  for (let i = 0; i < 200; i++) {
    const step = stepOnce(state)
    state = step.state
    buildingCompletedCount += step.events.filter(
      (e) => e.type === 'BUILDING_COMPLETED',
    ).length
    jobCompletedCount += step.events.filter(
      (e) => e.type === 'JOB_COMPLETED',
    ).length
    if (Object.values(state.villagers).some((v) => v.state === 'BUILDING')) {
      sawBuildingState = true
    }
    const site = state.constructionSites[placed.site.id]
    if (site && site.completedWork > 0 && site.status !== 'COMPLETED') {
      sawProgressIncrease = true
    }
    if (site?.status === 'COMPLETED') break
  }

  assert.equal(
    sawBuildingState,
    true,
    'Villager should enter BUILDING state on arrival',
  )
  assert.equal(
    sawProgressIncrease,
    true,
    'Progress should increase from real work',
  )
  assert.equal(
    buildingCompletedCount,
    1,
    'BUILDING_COMPLETED emitted exactly once',
  )
  assert.equal(jobCompletedCount, 1, 'JOB_COMPLETED emitted exactly once')
  assert.equal(state.buildings[placed.building.id].status, 'completed')
  assert.equal(
    state.housingCapacity,
    9,
    'Housing capacity activated on completion',
  )
  assert.equal(
    getResourceBalance(state.resources, 'wood'),
    initialWood - 10,
    'Resources deducted only once',
  )

  // 4. All workers released, reservations cleaned, and participating villagers gained construction EXP!
  assert.equal(Object.keys(state.assignments).length, 0)
  assert.equal(Object.keys(state.workReservations).length, 0)
  const expGainVillagers = Object.values(state.villagers).filter(
    (v) =>
      v.skills.construction.level > 1 || v.skills.construction.experience > 0,
  )
  assert.ok(
    expGainVillagers.length >= 1,
    'Working villagers must gain construction skill EXP',
  )
  for (const v of Object.values(state.villagers)) {
    assert.equal(v.currentJobId, null)
    assert.equal(v.currentTaskId, null)
    assert.equal(v.state, 'IDLE')
  }

  // 5. Villagers can immediately pick up the next construction job!
  const spot2 = findValidSpot(state, 'well')
  assert.ok(spot2)
  const placed2 = placeBuilding(
    state,
    { definitionId: 'well', x: spot2.x, y: spot2.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed2.ok, true)
  const nextTick = stepOnce(placed2.state)
  const job2 = getJobByConstructionSiteId(nextTick.state, placed2.site.id)
  assert.ok(job2)
  assert.ok(
    getJobAssignments(nextTick.state, job2.id).length >= 1,
    'Released villagers should automatically accept the next job',
  )
})

test('edge scenarios: priority competition, pause/resume, cancel while travelling, unassign mid-work, and game pause', () => {
  let state = makeVillageWithVillagers('job-edge-1', 32)
  const spotA = findValidSpot(state, 'well', 3)
  assert.ok(spotA)
  const placeA = placeBuilding(
    state,
    { definitionId: 'well', x: spotA.x, y: spotA.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placeA.ok, true)
  state = placeA.state

  const spotB = findValidSpot(state, 'well', 3)
  assert.ok(spotB)
  const placeB = placeBuilding(
    state,
    { definitionId: 'well', x: spotB.x, y: spotB.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placeB.ok, true)
  state = placeB.state

  const jobA = getJobByConstructionSiteId(state, placeA.site.id)
  const jobB = getJobByConstructionSiteId(state, placeB.site.id)
  assert.ok(jobA && jobB)

  // Set Job A LOW and Job B URGENT -> Job B must get assigned first even if only 1 worker available.
  state = setJobPriority(state, jobA.id, 'LOW').state
  state = setJobPriority(state, jobB.id, 'URGENT').state

  // Limit to 1 automatic villager to verify strict priority ordering.
  const villagers = Object.values(state.villagers)
  for (let i = 1; i < villagers.length; i++) {
    state = setAutomaticAssignment(state, villagers[i].id, false).state
  }
  state = stepOnce(state).state
  assert.equal(getJobAssignments(state, jobB.id).length, 1)
  assert.equal(getJobAssignments(state, jobA.id).length, 0)

  // Cancel Job B while villager is TRAVELLING -> villager released cleanly and resources refunded!
  const stoneBeforeCancel = getResourceBalance(state.resources, 'stone')
  const cancelled = cancelConstruction(
    state,
    placeB.site.id,
    constructionConfig,
  )
  assert.equal(cancelled.ok, true)
  state = cancelled.state
  assert.equal(getJobAssignments(state, jobB.id).length, 0)
  assert.equal(state.villagers[villagers[0].id].currentJobId, null)
  assert.equal(state.villagers[villagers[0].id].state, 'IDLE')
  assert.ok(getResourceBalance(state.resources, 'stone') > stoneBeforeCancel)

  // Re-enable all villagers and let them start working on Job A.
  for (const v of villagers) {
    state = setAutomaticAssignment(state, v.id, true).state
  }
  for (let i = 0; i < 40; i++) {
    state = stepOnce(state).state
    if (state.constructionSites[placeA.site.id].completedWork > 0) break
  }
  const workBeforePause = state.constructionSites[placeA.site.id].completedWork
  assert.ok(workBeforePause > 0)

  // Pause construction -> releases workers, preserves completedWork.
  const paused = pauseConstruction(state, placeA.site.id)
  assert.equal(paused.ok, true)
  state = paused.state
  assert.equal(getJobAssignments(state, jobA.id).length, 0)
  assert.equal(
    state.constructionSites[placeA.site.id].completedWork,
    workBeforePause,
  )

  // Resume construction -> workers return and continue without losing progress.
  const resumed = resumeConstruction(state, placeA.site.id)
  assert.equal(resumed.ok, true)
  state = resumed.state
  state = stepOnce(state).state
  assert.ok(getJobAssignments(state, jobA.id).length >= 1)

  // Manual unassign mid-job releases that villager cleanly.
  const assignedV = getJobAssignments(state, jobA.id)[0].villagerId
  const un = unassignVillagerFromJob(state, assignedV, 'Manual unassign')
  assert.equal(un.ok, true)
  state = un.state
  assert.equal(state.villagers[assignedV].currentJobId, null)
  assert.equal(state.villagers[assignedV].state, 'IDLE')

  // Game pause stops all job/movement/work progression.
  const gamePaused = { ...state, paused: true }
  const afterGamePause = stepOnce(gamePaused)
  assert.equal(
    afterGamePause.state.constructionSites[placeA.site.id].completedWork,
    state.constructionSites[placeA.site.id].completedWork,
  )
})

test('job scheduler performance benchmark across 5, 50, 100, and 250 villagers', (t) => {
  const base = makeVillageWithVillagers('job-bench-1', 64)
  const walkableTiles = base.world.tiles.filter((tile) =>
    isTileWalkable(base.navigation, tile.x, tile.y),
  )
  const sampleV = Object.values(base.villagers)[0]
  const metrics = []

  for (const count of [5, 50, 100, 250]) {
    let state = { ...base }
    const villagers = {}
    for (let i = 0; i < count; i++) {
      const tile = walkableTiles[i % walkableTiles.length]
      const id = 'bench_worker_' + i
      villagers[id] = {
        ...sampleV,
        id,
        position: { x: tile.x, y: tile.y },
        currentJobId: null,
        currentTaskId: null,
        currentAssignmentId: null,
        workplaceBuildingId: null,
        workPreference: createDefaultWorkerPreference(),
        state: 'IDLE',
        movement: createInitialMovementState({ x: tile.x, y: tile.y }, 'south'),
      }
    }
    state = { ...state, villagers }

    // Place 3 construction sites.
    for (let s = 0; s < 3; s++) {
      const spot = findValidSpot(state, 'well')
      if (!spot) break
      const placed = placeBuilding(
        state,
        { definitionId: 'well', x: spot.x, y: spot.y },
        catalogs,
        constructionConfig,
      )
      if (placed.ok) state = placed.state
    }

    const t0 = performance.now()
    for (let tick = 0; tick < 5; tick++) {
      state = stepOnce(state).state
    }
    const elapsed = performance.now() - t0
    const summary = getJobSummary(state)
    metrics.push(
      `${count} NPCs: ${(elapsed / 5).toFixed(2)}ms/tick (travelling=${summary.travellingWorkers}, working=${summary.workingWorkers})`,
    )
    assert.ok(
      elapsed < 500,
      `5 job ticks for ${count} villagers took ${elapsed.toFixed(2)}ms`,
    )
  }
  t.diagnostic('Job Scheduler benchmarks: ' + metrics.join(' | '))
})
