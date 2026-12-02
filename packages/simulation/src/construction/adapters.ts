import type {
  BuildingDefinition,
  ConstructionConfig,
  ConstructionMaterial,
  ConstructionRequirements,
  ConstructionSite,
} from '@langta/shared'

export const FALLBACK_CONSTRUCTION_CONFIG: ConstructionConfig = Object.freeze({
  workPerConstructionMinute: 1,
  workRatePerWorkerPerTick: 1,
  defaultWorkerCapacity: 2,
  maxConstructionWorkersPerSite: 4,
  instantMaterialDelivery: true,
  refundRounding: 'floor',
  maxCatchUpTicksPerFrame: 10,
  supportedSpeeds: [0, 1, 2, 5, 10],
})

// Extension point for Phase 4.2 Logistics System.
export interface MaterialDeliveryAdapter {
  deliver(materials: readonly ConstructionMaterial[]): ConstructionMaterial[]
}

export const instantMaterialDeliveryAdapter: MaterialDeliveryAdapter = {
  deliver(materials) {
    return materials.map((m) => ({
      ...m,
      delivered: m.reserved,
    }))
  },
}

// Extension point for Phase 3.3 Job System (actual NPC work contributions).
export interface WorkforceContributionAdapter {
  computeWorkDelta(site: ConstructionSite, config: ConstructionConfig): number
}

export const temporaryWorkforceAdapter: WorkforceContributionAdapter = {
  computeWorkDelta(site, config) {
    if (site.status !== 'UNDER_CONSTRUCTION' || site.paused) return 0
    if (site.assignedWorkers <= 0) return 0
    return site.assignedWorkers * config.workRatePerWorkerPerTick
  },
}

export function deriveConstructionRequirements(
  def: BuildingDefinition,
  config: ConstructionConfig,
): ConstructionRequirements {
  const requiredWork = Math.max(
    1,
    Math.round(def.constructionMinutes * config.workPerConstructionMinute),
  )
  const rawWorkers = Math.max(def.workerCapacity, config.defaultWorkerCapacity)
  const maxWorkers = Math.max(
    1,
    Math.min(rawWorkers, config.maxConstructionWorkersPerSite),
  )
  return {
    materials: def.constructionCost.map((m) => ({ ...m })),
    requiredWork,
    maxWorkers,
  }
}

export function areMaterialsDelivered(site: ConstructionSite): boolean {
  return site.materials.every((m) => m.delivered >= m.required)
}

export function computeConsumedAmount(
  required: number,
  ratio: number,
  rounding: ConstructionConfig['refundRounding'],
): number {
  const clamped = Math.max(0, Math.min(1, ratio))
  const exact = required * clamped
  const rounded =
    rounding === 'ceil'
      ? Math.ceil(exact)
      : rounding === 'round'
        ? Math.round(exact)
        : Math.floor(exact)
  return Math.max(0, Math.min(required, rounded))
}

export function calculateCancellationRefund(
  site: ConstructionSite,
  config: ConstructionConfig,
): { refunded: Record<string, number>; consumed: Record<string, number> } {
  const ratio =
    site.requiredWork > 0 ? site.completedWork / site.requiredWork : 0
  const refunded: Record<string, number> = {}
  const consumed: Record<string, number> = {}
  for (const m of site.materials) {
    const used = Math.max(
      m.consumed,
      computeConsumedAmount(m.required, ratio, config.refundRounding),
    )
    const back = Math.max(0, m.reserved - used)
    consumed[m.resourceId] = used
    if (back > 0) refunded[m.resourceId] = back
  }
  return { refunded, consumed }
}
