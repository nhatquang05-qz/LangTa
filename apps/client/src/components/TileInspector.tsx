import { registry, landExpansionConfig } from '@langta/game-data'
import { tileAt, isLandUnlocked } from '@langta/simulation'
import { useGameView } from '../game/bridge'

export function TileInspector() {
  const world = useGameView((s) => s.world)
  const selection = useGameView((s) => s.selection)
  const village = useGameView((s) => s.village)
  const actions = useGameView.getState()
  const tile =
    world && selection?.kind === 'tile'
      ? tileAt(world, selection.tile.x, selection.tile.y)
      : undefined
  if (!world || !tile) return null
  const unlocked = isLandUnlocked(world, tile.x, tile.y)
  const object = tile.naturalObjectId
    ? world.objects[tile.naturalObjectId]
    : undefined
  const deposit = tile.depositId ? world.deposits[tile.depositId] : undefined
  const job =
    village &&
    Object.values(village.jobs).find(
      (j) =>
        j.status !== 'COMPLETED' &&
        j.status !== 'CANCELLED' &&
        ((j.target.kind === 'natural_object' &&
          j.target.objectId === object?.id) ||
          (j.target.kind === 'deposit' && j.target.depositId === deposit?.id)),
    )
  const required =
    1 +
    ((world.landExpansions ?? 0) + 1) * landExpansionConfig.levelsPerExpansion
  return (
    <section aria-label="Thông tin ô">
      <div className="section-head">
        <h2>{unlocked ? 'Đất làng' : 'Vùng chưa mở'}</h2>
        <button onClick={actions.clearSelection}>Đóng</button>
      </div>
      <p>
        ({tile.x}, {tile.y}) ·{' '}
        {tile.waterBody || tile.terrainId.includes('water')
          ? 'Nước'
          : tile.terrainId === 'sand'
            ? 'Cát'
            : tile.terrainId === 'dirt'
              ? 'Đường đất nện'
              : 'Đất thường'}
      </p>
      {!unlocked ? (
        <>
          <p>Mở thêm đất khi làng đạt cấp {required}.</p>
          <button
            disabled={(village?.villageLevel ?? 1) < required}
            onClick={actions.expandLandAction}
          >
            Mở rộng đất
          </button>
        </>
      ) : (
        <>
          {object && (
            <button onClick={() => actions.gatherNaturalObject(object.id)}>
              Khai thác · Còn {object.remaining}
            </button>
          )}
          {deposit && (
            <button onClick={() => actions.gatherDeposit(deposit.id)}>
              Khai thác {registry.resources.get(deposit.resourceId)?.name} · Còn{' '}
              {deposit.remaining}
            </button>
          )}
          {!object &&
            !deposit &&
            !tile.buildingId &&
            !tile.waterBody &&
            tile.terrainId !== 'sand' && (
              <div className="switches">
                <button
                  onClick={() =>
                    actions.terraformTileAction(
                      tile.terrainId === 'dirt'
                        ? 'level_ground'
                        : 'build_dirt_road',
                      tile,
                    )
                  }
                >
                  {tile.terrainId === 'dirt'
                    ? 'Đổi thành đất thường'
                    : 'Làm đường'}{' '}
                  · Miễn phí
                </button>
                <button
                  onClick={() => actions.terraformTileAction('dig_pond', tile)}
                >
                  Đào ao
                </button>
                <button
                  onClick={() => actions.startTerrainTool('build_dirt_road')}
                >
                  Kéo vùng làm đường
                </button>
                <button
                  onClick={() => actions.startTerrainTool('level_ground')}
                >
                  Kéo vùng đổi thành đất
                </button>
              </div>
            )}
          {job && (
            <div>
              <p>{job.title}</p>
              <progress max={job.requiredWork} value={job.completedWork} />
              <p>
                {job.blockedReason ??
                  `${Math.round(job.completedWork)}/${job.requiredWork}`}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
