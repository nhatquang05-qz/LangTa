import type { ConstructionConfig } from '@langta/shared'
import { balance } from './scenario.ts'

// Temporary Phase 2.2 construction configuration.
// 1 work unit = 1 constructionMinute; 1 worker produces 1 work unit per simulation tick (1 game minute at 1x).
export const constructionConfig: ConstructionConfig = Object.freeze({
  workPerConstructionMinute: 1,
  workRatePerWorkerPerTick: 1,
  defaultWorkerCapacity: 2,
  maxConstructionWorkersPerSite: 4,
  instantMaterialDelivery: true,
  refundRounding: 'floor',
  maxCatchUpTicksPerFrame: 10,
  supportedSpeeds: balance.speeds,
})
