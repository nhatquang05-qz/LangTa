import type { Entity } from './index.ts'
import type { Skill, VillagerNeeds } from './definitions.ts'
export type { BuildingInstance } from './buildings.ts'
export interface VillagerInstance extends Entity {
  kind: 'resident'
  definitionId: string
  name: string
  ageYears: number
  trait: string
  needs: VillagerNeeds
  skills: Record<Skill, number>
}
