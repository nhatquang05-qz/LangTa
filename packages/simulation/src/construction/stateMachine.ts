import type { ConstructionPriority, ConstructionStatus } from '@langta/shared'

export const ALLOWED_CONSTRUCTION_TRANSITIONS: Readonly<
  Record<ConstructionStatus, readonly ConstructionStatus[]>
> = Object.freeze({
  PLANNED: ['WAITING_MATERIALS', 'CANCELLED'],
  WAITING_MATERIALS: [
    'WAITING_WORKERS',
    'UNDER_CONSTRUCTION',
    'PAUSED',
    'CANCELLED',
  ],
  WAITING_WORKERS: ['UNDER_CONSTRUCTION', 'PAUSED', 'CANCELLED'],
  UNDER_CONSTRUCTION: ['WAITING_WORKERS', 'PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: [
    'WAITING_MATERIALS',
    'WAITING_WORKERS',
    'UNDER_CONSTRUCTION',
    'CANCELLED',
  ],
  COMPLETED: ['DEMOLISHED'],
  CANCELLED: [],
  DEMOLISHED: [],
})

export const PRIORITY_WEIGHT: Readonly<Record<ConstructionPriority, number>> =
  Object.freeze({
    URGENT: 4,
    HIGH: 3,
    NORMAL: 2,
    LOW: 1,
  })

export function canTransitionConstructionStatus(
  from: ConstructionStatus,
  to: ConstructionStatus,
): boolean {
  return ALLOWED_CONSTRUCTION_TRANSITIONS[from].includes(to)
}

export function isActiveConstructionStatus(
  status: ConstructionStatus,
): boolean {
  return (
    status === 'PLANNED' ||
    status === 'WAITING_MATERIALS' ||
    status === 'WAITING_WORKERS' ||
    status === 'UNDER_CONSTRUCTION' ||
    status === 'PAUSED'
  )
}
