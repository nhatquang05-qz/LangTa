import type {
  AnimalDefinition,
  BuildingInstanceId,
  CropDefinition,
  FarmInstance,
  GameEvent,
  JobCategory,
  JobDefinition,
  JobInstance,
  JobPriority,
  JobStatus,
  JobType,
  RecipeDefinition,
  TaskInstance,
  TaskType,
  VillageState,
  WorkplaceSubTaskKind,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { getInventoryRemainingCapacity } from '../inventory/operations.ts'
import { releaseJobWorkers } from './commands.ts'

function hasVillageResources(
  state: VillageState,
  costs: readonly { resourceId: string; amount: number }[],
): boolean {
  for (const c of costs) {
    if ((state.resources[c.resourceId] ?? 0) < c.amount) return false
  }
  return true
}

function findJobForBuildingAndType(
  jobs: Record<string, JobInstance>,
  buildingId: BuildingInstanceId,
  jobType: JobType,
): JobInstance | undefined {
  return Object.values(jobs).find(
    (j) =>
      j.type === jobType &&
      j.target.kind === 'building' &&
      j.target.buildingId === buildingId &&
      j.status !== 'CANCELLED' &&
      j.status !== 'COMPLETED',
  )
}

export function determineFarmSubTask(
  state: VillageState,
  farm: FarmInstance,
  cropDef: CropDefinition | undefined,
): {
  subTask: WorkplaceSubTaskKind | null
  blockedReason: string | null
  label: string
} {
  if (!cropDef) {
    return { subTask: null, blockedReason: 'Chưa chọn giống cây.', label: '' }
  }
  if (farm.paused) {
    return { subTask: null, blockedReason: null, label: 'Đang tạm dừng' }
  }
  if (farm.state === 'HARVESTED' && !farm.autoReplant) {
    return { subTask: null, blockedReason: null, label: 'Đã thu hoạch xong' }
  }
  if (
    farm.state === 'EMPTY' ||
    farm.state === 'PREPARING_SOIL' ||
    (farm.state === 'HARVESTED' && farm.autoReplant)
  ) {
    return {
      subTask: 'PREPARE_SOIL',
      blockedReason: null,
      label: 'Làm đất',
    }
  }
  if (farm.state === 'READY_TO_PLANT' || farm.state === 'WAITING_SEEDS') {
    if (
      cropDef.seedCost.length > 0 &&
      !hasVillageResources(state, cropDef.seedCost)
    ) {
      return {
        subTask: null,
        blockedReason: 'Chờ giống trong kho làng.',
        label: 'Chờ giống',
      }
    }
    return {
      subTask: 'PLANT_CROP',
      blockedReason: null,
      label: 'Gieo hạt',
    }
  }
  if (farm.state === 'READY_TO_HARVEST') {
    const outInv = state.inventories[farm.outputInventoryId]
    const totalOut = cropDef.harvest.reduce((s, h) => s + h.amount, 0)
    if (outInv && getInventoryRemainingCapacity(outInv) < totalOut) {
      return {
        subTask: null,
        blockedReason: 'Kho đầu ra ruộng đã đầy.',
        label: 'Kho đầu ra đầy',
      }
    }
    return {
      subTask: 'HARVEST_CROP',
      blockedReason: null,
      label: 'Thu hoạch',
    }
  }
  if (farm.pendingFertilize) {
    if (
      !hasVillageResources(state, [{ resourceId: 'fertilizer', amount: 1 }])
    ) {
      return {
        subTask: null,
        blockedReason: 'Chờ phân bón.',
        label: 'Chờ phân bón',
      }
    }
    return {
      subTask: 'FERTILIZE_CROP',
      blockedReason: null,
      label: 'Bón phân',
    }
  }
  // Growing stages: need watering when soil moisture drops below 45.
  if (farm.soilMoisture < 45) {
    if (!hasVillageResources(state, [{ resourceId: 'water', amount: 1 }])) {
      return {
        subTask: null,
        blockedReason: 'Chờ nước tưới trong kho làng.',
        label: 'Chờ nước',
      }
    }
    return {
      subTask: 'WATER_CROP',
      blockedReason: null,
      label: 'Tưới nước',
    }
  }
  // Growing naturally with sufficient moisture -> no active farmer needed right now.
  return {
    subTask: null,
    blockedReason: null,
    label: 'Cây đang phát triển tự nhiên',
  }
}

interface WorkplaceJobSpec {
  buildingId: BuildingInstanceId
  definitionId: string
  jobType: JobType
  category: JobCategory
  taskType: TaskType
  title: string
  priority: JobPriority
  desiredWorkers: number
  maxWorkers: number
  subTaskKind: WorkplaceSubTaskKind | null
  blockedReason: string | null
  paused: boolean
  active: boolean
}

function syncSingleWorkplaceJob(
  state: VillageState,
  spec: WorkplaceJobSpec,
  jobDefs: readonly JobDefinition[],
): { state: VillageState; events: GameEvent[] } {
  const def = jobDefs.find((d) => d.type === spec.jobType && d.implemented)
  if (!def) return { state, events: [] }

  let current = state
  const events: GameEvent[] = []
  const existing = findJobForBuildingAndType(
    current.jobs,
    spec.buildingId,
    spec.jobType,
  )

  if (!spec.active || spec.paused || !spec.subTaskKind) {
    // No labor needed right now (paused, blocked, or crop growing naturally):
    // Release any assigned workers so they are free in the shared labor pool!
    if (existing) {
      const targetStatus: JobStatus = spec.paused
        ? 'PAUSED'
        : spec.blockedReason
          ? 'BLOCKED'
          : 'PAUSED'
      const hasAssigned = existing.taskIds.some((tid) => {
        const t = current.tasks[tid]
        return t && t.assignedVillagerId !== null
      })
      if (hasAssigned) {
        const rel = releaseJobWorkers(
          current,
          existing.id,
          spec.blockedReason ?? 'Workplace idle',
          'SUSPENDED',
        )
        current = rel.state
        events.push(...rel.events)
      }
      const curJob = current.jobs[existing.id]
      if (
        curJob &&
        (curJob.status !== targetStatus ||
          curJob.blockedReason !== spec.blockedReason ||
          curJob.priority !== spec.priority ||
          curJob.desiredWorkers !== spec.desiredWorkers)
      ) {
        current = {
          ...current,
          jobs: {
            ...current.jobs,
            [existing.id]: {
              ...curJob,
              status: targetStatus,
              priority: spec.priority,
              desiredWorkers: spec.desiredWorkers,
              blockedReason: spec.blockedReason,
              updatedAtTick: current.clock.tick,
            },
          },
        }
      }
    }
    return { state: current, events }
  }

  // Active workplace needs real workers!
  if (!existing) {
    let nextJobSeq = current.nextJobSeq
    let nextTaskSeq = current.nextTaskSeq
    const jobId = 'job_' + nextJobSeq++
    const taskIds: string[] = []
    const nextTasks = { ...current.tasks }
    const slotCount = Math.max(
      1,
      Math.min(spec.desiredWorkers, spec.maxWorkers),
    )
    for (let i = 0; i < slotCount; i++) {
      const taskId = 'task_' + nextTaskSeq++
      nextTasks[taskId] = {
        id: taskId,
        jobId,
        type: spec.taskType,
        subTaskKind: spec.subTaskKind,
        status: 'PENDING',
        priority: spec.priority,
        assignedVillagerId: null,
        assignmentId: null,
        movementCommandId: null,
        targetAccessTile: null,
        workPointTile: null,
        workContributed: 0,
        retryCount: 0,
        nextRetryTick: 0,
        createdAtTick: current.clock.tick,
        startedAtTick: null,
        completedAtTick: null,
        failureReason: null,
      }
      taskIds.push(taskId)
      events.push({ type: 'TASK_CREATED', taskId, jobId })
    }
    const job: JobInstance = {
      id: jobId,
      definitionId: def.id,
      type: spec.jobType,
      category: spec.category,
      title: spec.title,
      target: {
        kind: 'building',
        buildingId: spec.buildingId,
        definitionId: spec.definitionId,
      },
      status: 'PENDING',
      priority: spec.priority,
      maxWorkers: spec.maxWorkers,
      desiredWorkers: Math.min(spec.desiredWorkers, spec.maxWorkers),
      requiredWork: 100,
      completedWork: 0,
      createdAtTick: current.clock.tick,
      updatedAtTick: current.clock.tick,
      completedAtTick: null,
      blockedReason: null,
      taskIds,
    }
    events.push({
      type: 'JOB_CREATED',
      jobId,
      jobType: spec.jobType,
      target: job.target,
    })
    return {
      state: {
        ...current,
        jobs: { ...current.jobs, [jobId]: job },
        tasks: nextTasks,
        nextJobSeq,
        nextTaskSeq,
      },
      events,
    }
  }

  // Existing job: resume suspended tasks, update subTaskKind/priority/desiredWorkers, ensure slots exist.
  let nextTasks = current.tasks
  let tasksCopied = false
  let nextTaskSeq = current.nextTaskSeq
  const ensureTasks = () => {
    if (!tasksCopied) {
      nextTasks = { ...current.tasks }
      tasksCopied = true
    }
  }

  const updatedTaskIds = existing.taskIds.slice()
  const activeSlots: TaskInstance[] = []
  for (const tid of updatedTaskIds) {
    const t = nextTasks[tid]
    if (!t) continue
    if (
      t.status === 'PENDING' ||
      t.status === 'RESERVED' ||
      t.status === 'ASSIGNED' ||
      t.status === 'TRAVELLING' ||
      t.status === 'IN_PROGRESS' ||
      t.status === 'SUSPENDED'
    ) {
      if (
        t.status === 'SUSPENDED' ||
        t.subTaskKind !== spec.subTaskKind ||
        t.priority !== spec.priority
      ) {
        ensureTasks()
        nextTasks[tid] = {
          ...t,
          status: t.status === 'SUSPENDED' ? 'PENDING' : t.status,
          subTaskKind: spec.subTaskKind,
          priority: spec.priority,
          retryCount: t.status === 'SUSPENDED' ? 0 : t.retryCount,
          nextRetryTick: t.status === 'SUSPENDED' ? 0 : t.nextRetryTick,
        }
      }
      activeSlots.push(nextTasks[tid])
    }
  }

  const desired = Math.max(0, Math.min(spec.desiredWorkers, spec.maxWorkers))
  if (activeSlots.length < desired) {
    ensureTasks()
    const toAdd = desired - activeSlots.length
    for (let i = 0; i < toAdd; i++) {
      const taskId = 'task_' + nextTaskSeq++
      nextTasks[taskId] = {
        id: taskId,
        jobId: existing.id,
        type: spec.taskType,
        subTaskKind: spec.subTaskKind,
        status: 'PENDING',
        priority: spec.priority,
        assignedVillagerId: null,
        assignmentId: null,
        movementCommandId: null,
        targetAccessTile: null,
        workPointTile: null,
        workContributed: 0,
        retryCount: 0,
        nextRetryTick: 0,
        createdAtTick: current.clock.tick,
        startedAtTick: null,
        completedAtTick: null,
        failureReason: null,
      }
      updatedTaskIds.push(taskId)
      events.push({ type: 'TASK_CREATED', taskId, jobId: existing.id })
    }
  }

  const hasWorking = updatedTaskIds.some((tid) => {
    const t = nextTasks[tid]
    return (
      t &&
      (t.status === 'ASSIGNED' ||
        t.status === 'TRAVELLING' ||
        t.status === 'IN_PROGRESS')
    )
  })
  const nextStatus: JobStatus = hasWorking ? 'ACTIVE' : 'PENDING'

  const changedJob =
    existing.status !== nextStatus ||
    existing.priority !== spec.priority ||
    existing.desiredWorkers !== desired ||
    existing.blockedReason !== null ||
    existing.title !== spec.title ||
    updatedTaskIds.length !== existing.taskIds.length

  if (!changedJob && !tasksCopied) return { state: current, events }

  return {
    state: {
      ...current,
      tasks: nextTasks,
      nextTaskSeq,
      jobs: {
        ...current.jobs,
        [existing.id]: {
          ...existing,
          title: spec.title,
          status: nextStatus,
          priority: spec.priority,
          desiredWorkers: desired,
          maxWorkers: spec.maxWorkers,
          blockedReason: null,
          taskIds: updatedTaskIds,
          updatedAtTick: current.clock.tick,
        },
      },
    },
    events,
  }
}

export function syncWorkplaceJobs(
  state: VillageState,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  jobDefs: readonly JobDefinition[],
  crops: readonly CropDefinition[] = [],
  animals: readonly AnimalDefinition[] = [],
  recipes: readonly RecipeDefinition[] = [],
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  // 1. Farming Jobs
  for (const farm of Object.values(current.farms)) {
    const b = current.buildings[farm.buildingId]
    if (!b || b.status !== 'completed') continue
    const bDef = catalogs.buildings.find((d) => d.id === b.definitionId)
    const cropDef = crops.find((c) => c.id === farm.cropId)
    const analysis = determineFarmSubTask(current, farm, cropDef)
    const res = syncSingleWorkplaceJob(
      current,
      {
        buildingId: b.id,
        definitionId: b.definitionId,
        jobType: 'farming',
        category: 'farming',
        taskType: 'farm_plot',
        title: `Canh tác ${bDef?.name ?? b.definitionId}${analysis.label ? ` (${analysis.label})` : ''}`,
        priority: farm.priority,
        desiredWorkers: farm.desiredWorkers ?? 2,
        maxWorkers: 3,
        subTaskKind: analysis.subTask,
        blockedReason: analysis.blockedReason,
        paused: farm.paused,
        active: !farm.paused && analysis.subTask !== null,
      },
      jobDefs,
    )
    current = res.state
    if (res.events.length > 0) events.push(...res.events)
  }

  // 2. Animal Enclosure Jobs
  for (const enc of Object.values(current.enclosures)) {
    const b = current.buildings[enc.buildingId]
    if (!b || b.status !== 'completed') continue
    const bDef = catalogs.buildings.find((d) => d.id === b.definitionId)
    const species = animals.find((a) => a.id === enc.speciesId)
    let subTask: WorkplaceSubTaskKind | null = null
    let blockedReason: string | null = null
    if (!enc.paused && enc.count > 0 && species) {
      if (enc.productionProgress >= 1) {
        subTask = 'COLLECT_ANIMAL'
      } else if (enc.feedStock < 2 || enc.waterStock < 2) {
        const feedId = species.dailyFeed[0]?.resourceId
        const canFeed =
          !feedId ||
          enc.feedStock >= 2 ||
          hasVillageResources(current, [{ resourceId: feedId, amount: 1 }])
        const canWater =
          enc.waterStock >= 2 ||
          hasVillageResources(current, [{ resourceId: 'water', amount: 1 }])
        if (
          (enc.feedStock < 2 && canFeed) ||
          (enc.waterStock < 2 && canWater)
        ) {
          subTask = 'FEED_ANIMALS'
        } else {
          blockedReason = 'Thiếu thức ăn hoặc nước cho vật nuôi.'
        }
      }
    }
    const res = syncSingleWorkplaceJob(
      current,
      {
        buildingId: b.id,
        definitionId: b.definitionId,
        jobType: 'animal_care',
        category: 'farming',
        taskType: 'animal_care',
        title: `Chăn nuôi ${bDef?.name ?? b.definitionId}`,
        priority: 'NORMAL',
        desiredWorkers: enc.desiredWorkers ?? 1,
        maxWorkers: 2,
        subTaskKind: subTask,
        blockedReason,
        paused: enc.paused,
        active: !enc.paused && subTask !== null,
      },
      jobDefs,
    )
    current = res.state
    if (res.events.length > 0) events.push(...res.events)
  }

  // 3. Aquaculture Pond Jobs
  for (const pond of Object.values(current.ponds)) {
    const b = current.buildings[pond.buildingId]
    if (!b || b.status !== 'completed') continue
    const bDef = catalogs.buildings.find((d) => d.id === b.definitionId)
    let subTask: WorkplaceSubTaskKind | null = null
    let blockedReason: string | null = null
    if (!pond.paused && pond.stockCount > 0) {
      if (pond.stage === 'READY_TO_HARVEST' || pond.growthProgress >= 1) {
        subTask = 'HARVEST_POND'
      } else if (pond.feedStock < 2) {
        if (
          hasVillageResources(current, [{ resourceId: 'rice_bran', amount: 1 }])
        ) {
          subTask = 'FEED_POND'
        } else {
          blockedReason = 'Thiếu cám gạo cho cá.'
        }
      }
    }
    const res = syncSingleWorkplaceJob(
      current,
      {
        buildingId: b.id,
        definitionId: b.definitionId,
        jobType: 'fishing',
        category: 'farming',
        taskType: 'aquaculture_care',
        title: `Chăm sóc ${bDef?.name ?? b.definitionId}`,
        priority: 'NORMAL',
        desiredWorkers: pond.desiredWorkers ?? 1,
        maxWorkers: 2,
        subTaskKind: subTask,
        blockedReason,
        paused: pond.paused,
        active: !pond.paused && subTask !== null,
      },
      jobDefs,
    )
    current = res.state
    if (res.events.length > 0) events.push(...res.events)
  }

  // 4. Production Workshop Jobs (cooking & manufacturing)
  for (const prod of Object.values(current.productions)) {
    const b = current.buildings[prod.buildingId]
    if (!b || b.status !== 'completed') continue
    const bDef = catalogs.buildings.find((d) => d.id === b.definitionId)
    const recipe = prod.order?.active
      ? recipes.find((r) => r.id === prod.order?.recipeId)
      : undefined
    const jobType: JobType =
      b.definitionId === 'communal_kitchen' ? 'cooking' : 'manufacturing'

    let subTask: WorkplaceSubTaskKind | null = null
    let blockedReason: string | null = null

    if (!prod.paused && prod.order?.active && recipe) {
      const maintainSatisfied =
        !prod.inputsConsumedForBatch &&
        prod.order.mode === 'MAINTAIN_STOCK' &&
        recipe.outputs[0] &&
        (current.resources[recipe.outputs[0].resourceId] ?? 0) >=
          prod.order.targetQuantity

      const outInv = current.inventories[prod.outputInventoryId]
      const totalOut = recipe.outputs.reduce((s, o) => s + o.amount, 0)
      const outputFull =
        !outInv || getInventoryRemainingCapacity(outInv) < totalOut

      if (maintainSatisfied) {
        subTask = null
      } else if (outputFull) {
        blockedReason = 'Kho đầu ra xưởng đã đầy.'
      } else if (
        !prod.inputsConsumedForBatch &&
        !hasVillageResources(current, recipe.inputs)
      ) {
        blockedReason = 'Chờ nguyên liệu sản xuất.'
      } else {
        subTask = 'PRODUCE_BATCH'
      }
    }

    const res = syncSingleWorkplaceJob(
      current,
      {
        buildingId: b.id,
        definitionId: b.definitionId,
        jobType,
        category: 'production',
        taskType: 'craft_recipe',
        title: `${bDef?.name ?? b.definitionId}${recipe ? ` · ${recipe.name}` : ''}`,
        priority: prod.priority,
        desiredWorkers:
          prod.desiredWorkers ?? Math.max(1, recipe?.workers ?? 1),
        maxWorkers: Math.max(2, recipe?.workers ?? 2),
        subTaskKind: subTask,
        blockedReason,
        paused: prod.paused,
        active: !prod.paused && subTask !== null,
      },
      jobDefs,
    )
    current = res.state
    if (res.events.length > 0) events.push(...res.events)
  }

  return { state: current, events }
}
