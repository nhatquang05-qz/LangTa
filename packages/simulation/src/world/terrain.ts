import type { WorldState } from '@langta/shared'

/** Keep water depth for collision and rendering; old soil classes become ordinary land. */
export function simplifyTerrain(world: WorldState): WorldState {
  return {
    ...world,
    tiles: world.tiles.map((tile) =>
      [
        'fertile_soil',
        'forest',
        'clay_deposit',
        'stone_deposit',
        'ore_deposit',
      ].includes(tile.terrainId)
        ? { ...tile, terrainId: 'grass' as const }
        : tile,
    ),
  }
}
