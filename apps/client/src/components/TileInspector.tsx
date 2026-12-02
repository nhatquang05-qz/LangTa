import { registry, worldGenerationConfig } from '@langta/game-data'
import { tileAt } from '@langta/simulation'
import { useGameView } from '../game/bridge'

const objectDefs = new Map(
  worldGenerationConfig.objects.map((entry) => [entry.id, entry]),
)

export function TileInspector() {
  const world = useGameView((s) => s.world)
  const selection = useGameView((s) => s.selection)
  const hoveredTile = useGameView((s) => s.hoveredTile)
  const clearSelection = useGameView((s) => s.clearSelection)
  const gatherNaturalObject = useGameView((s) => s.gatherNaturalObject)
  const gatherDeposit = useGameView((s) => s.gatherDeposit)

  const selectedTile =
    world && selection?.kind === 'tile'
      ? tileAt(world, selection.tile.x, selection.tile.y)
      : undefined
  const terrain = selectedTile
    ? registry.terrain.get(selectedTile.terrainId)
    : undefined
  const deposit =
    selectedTile?.depositId && world
      ? world.deposits[selectedTile.depositId]
      : undefined
  const depositResource = deposit
    ? registry.resources.get(deposit.resourceId)
    : undefined
  const naturalObject =
    selectedTile?.naturalObjectId && world
      ? world.objects[selectedTile.naturalObjectId]
      : undefined
  const naturalObjectDef = naturalObject
    ? objectDefs.get(naturalObject.definitionId)
    : undefined
  const naturalObjectResource = naturalObjectDef?.resourceId
    ? registry.resources.get(naturalObjectDef.resourceId)
    : undefined

  return (
    <section aria-label="Thông tin ô">
      <div className="section-head">
        <h2>Thông tin ô</h2>
        {selectedTile && (
          <button type="button" className="ghost-btn" onClick={clearSelection}>
            Bỏ chọn
          </button>
        )}
      </div>
      {hoveredTile && (
        <p className="hover-coord">
          Con trỏ: ({hoveredTile.x}, {hoveredTile.y})
        </p>
      )}
      {selectedTile && terrain ? (
        <dl>
          <dt>Tọa độ</dt>
          <dd>
            ({selectedTile.x}, {selectedTile.y})
          </dd>
          <dt>Địa hình</dt>
          <dd>
            {terrain.name} <code>{selectedTile.terrainId}</code>
          </dd>
          <dt>Độ cao / ẩm / độ phì</dt>
          <dd>
            {[
              selectedTile.elevation,
              selectedTile.moisture,
              selectedTile.fertility,
            ]
              .map((n) => n.toFixed(2))
              .join(' / ')}
          </dd>
          <dt>Đi bộ</dt>
          <dd>{terrain.walkable ? 'Có' : 'Không'}</dd>
          <dt>Xây dựng</dt>
          <dd>{terrain.buildable ? 'Có' : 'Không'}</dd>
          <dt>Canh tác</dt>
          <dd>{terrain.farmable ? 'Có' : 'Không'}</dd>
          <dt>Đào</dt>
          <dd>{terrain.diggable ? 'Có' : 'Không'}</dd>
          <dt>Chi phí di chuyển</dt>
          <dd>{terrain.movementCost}</dd>
          {deposit && (
            <>
              <dt>Nguồn tài nguyên</dt>
              <dd>
                {depositResource?.name ?? deposit.resourceId} (
                {deposit.remaining}) <code>{deposit.resourceId}</code>
              </dd>
            </>
          )}
          {naturalObject && (
            <>
              <dt>Vật thể tự nhiên</dt>
              <dd>
                {naturalObjectResource
                  ? `${naturalObjectResource.name} (${naturalObject.remaining})`
                  : naturalObject.definitionId}{' '}
                <code>{naturalObject.definitionId}</code>
              </dd>
            </>
          )}
        </dl>
      ) : (
        <p>
          Nhấp chuột trái vào một ô trên bản đồ để xem chi tiết. Chuột phải hoặc
          phím Esc để bỏ chọn.
        </p>
      )}
      {(naturalObject || deposit) && (
        <div className="inspector-actions">
          {naturalObject && naturalObject.remaining > 0 && (
            <button
              type="button"
              onClick={() => gatherNaturalObject(naturalObject.id)}
            >
              Khai thác vật thể ({naturalObject.remaining})
            </button>
          )}
          {deposit && deposit.remaining > 0 && (
            <button type="button" onClick={() => gatherDeposit(deposit.id)}>
              Khai thác mỏ ({deposit.remaining})
            </button>
          )}
        </div>
      )}
    </section>
  )
}
