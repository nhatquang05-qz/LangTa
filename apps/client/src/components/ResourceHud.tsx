import { lifeStages, registry } from '@langta/game-data'
import { getPopulationSummary, getResourceBalance } from '@langta/simulation'
import { useGameView } from '../game/bridge'

const HUD_RESOURCES = [
  'wood',
  'stone',
  'bamboo',
  'rice',
  'water',
  'coin',
] as const

export function ResourceHud() {
  const village = useGameView((s) => s.village)
  if (!village) return null

  const pop = getPopulationSummary(village, lifeStages)

  return (
    <section className="resource-hud" aria-label="Tài nguyên làng">
      <div className="hud-items">
        {HUD_RESOURCES.map((id) => {
          const def = registry.resources.get(id)
          const amount = getResourceBalance(village.resources, id)
          return (
            <div key={id} className="hud-chip" data-resource={id}>
              <span>{def?.name ?? id}</span>
              <strong>{amount}</strong>
            </div>
          )
        })}
      </div>
      <div className="hud-items hud-village">
        <div className="hud-chip" data-stat="population">
          <span>Dân số</span>
          <strong>
            {pop.total}/{pop.housingCapacity}
          </strong>
        </div>
        <div className="hud-chip" data-stat="housing-free">
          <span>Chỗ trống</span>
          <strong>{pop.availableHousing}</strong>
        </div>
        <div className="hud-chip" data-stat="working-age">
          <span>Lao động</span>
          <strong>{pop.workingAge}</strong>
        </div>
        <div className="hud-chip" data-stat="happiness">
          <span>Hạnh phúc TB</span>
          <strong>{pop.averageHappiness}</strong>
        </div>
        <div className="hud-chip" data-stat="storage">
          <span>Kho</span>
          <strong>{village.storageCapacity}</strong>
        </div>
        <div className="hud-chip" data-stat="level">
          <span>Cấp làng</span>
          <strong>{village.villageLevel}</strong>
        </div>
      </div>
    </section>
  )
}
