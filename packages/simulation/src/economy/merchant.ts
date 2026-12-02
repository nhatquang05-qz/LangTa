import type {
  GameCatalogs,
  LocalMerchantOffer,
  VillageState,
} from '@langta/shared'
import { addLedgerResource } from '../inventory/operations.ts'
import {
  computeGlobalResourceBalances,
  deductVillageResources,
  depositToVillageStorage,
} from '../inventory/queries.ts'

// Strictly Local Village Economy NPC Merchant (never touches Online Wallet).
// Buy price is ALWAYS strictly higher than sell price to prevent simple coin arbitrage!
const BASE_MERCHANT_ITEMS: ReadonlyArray<{
  resourceId: string
  buyPrice: number
  sellPrice: number
  baseStock: number
}> = Object.freeze([
  { resourceId: 'wood', buyPrice: 4, sellPrice: 2, baseStock: 30 },
  { resourceId: 'bamboo', buyPrice: 3, sellPrice: 1, baseStock: 30 },
  { resourceId: 'stone', buyPrice: 5, sellPrice: 2, baseStock: 25 },
  { resourceId: 'clay', buyPrice: 4, sellPrice: 2, baseStock: 25 },
  { resourceId: 'rice', buyPrice: 5, sellPrice: 2, baseStock: 40 },
  { resourceId: 'fish', buyPrice: 6, sellPrice: 3, baseStock: 20 },
  { resourceId: 'brick', buyPrice: 9, sellPrice: 4, baseStock: 15 },
  { resourceId: 'pottery', buyPrice: 14, sellPrice: 7, baseStock: 10 },
])

export function getLocalMerchantOffers(
  state: Pick<VillageState, 'culture'>,
  catalogs: Pick<GameCatalogs, 'resources'>,
): LocalMerchantOffer[] {
  const region = state.culture?.regionId ?? 'bac_bo'
  return BASE_MERCHANT_ITEMS.map((item) => {
    const def = catalogs.resources.find((r) => r.id === item.resourceId)
    // Regional supply bonus (e.g., Trung Bộ has more stone, Nam Bộ has more fish)
    const regionalStock =
      (region === 'trung_bo' && item.resourceId === 'stone') ||
      (region === 'nam_bo' && item.resourceId === 'fish')
        ? item.baseStock + 15
        : item.baseStock
    return {
      resourceId: item.resourceId,
      name: def?.name ?? item.resourceId,
      buyPrice: item.buyPrice,
      sellPrice: item.sellPrice,
      stock: regionalStock,
    }
  })
}

export function buyFromLocalMerchant(
  state: VillageState,
  resourceId: string,
  quantity: number,
  catalogs: Pick<GameCatalogs, 'resources'>,
): { ok: boolean; state: VillageState; error?: string } {
  const qty = Math.floor(quantity)
  if (!Number.isFinite(qty) || qty <= 0 || qty > 50) {
    return { ok: false, state, error: 'Số lượng mua phải từ 1 đến 50.' }
  }
  const offer = getLocalMerchantOffers(state, catalogs).find(
    (o) => o.resourceId === resourceId,
  )
  if (!offer) {
    return { ok: false, state, error: 'Thương nhân không bán mặt hàng này.' }
  }
  const totalCost = offer.buyPrice * qty
  const ded = deductVillageResources(
    state,
    [{ resourceId: 'coin', amount: totalCost }],
    catalogs.resources,
  )
  if (!ded.ok) {
    return {
      ok: false,
      state,
      error: `Không đủ xu (cần ${totalCost} xu).`,
    }
  }
  const dep = depositToVillageStorage(
    ded.state,
    resourceId,
    qty,
    catalogs.resources,
  )
  if (!dep.ok) {
    return { ok: false, state, error: 'Kho chứa làng không đủ chỗ trống.' }
  }
  return { ok: true, state: dep.state }
}

export function sellToLocalMerchant(
  state: VillageState,
  resourceId: string,
  quantity: number,
  catalogs: Pick<GameCatalogs, 'resources'>,
): { ok: boolean; state: VillageState; error?: string } {
  const qty = Math.floor(quantity)
  if (!Number.isFinite(qty) || qty <= 0 || qty > 50) {
    return { ok: false, state, error: 'Số lượng bán phải từ 1 đến 50.' }
  }
  const offer = getLocalMerchantOffers(state, catalogs).find(
    (o) => o.resourceId === resourceId,
  )
  if (!offer) {
    return {
      ok: false,
      state,
      error: 'Thương nhân không thu mua mặt hàng này.',
    }
  }
  const ded = deductVillageResources(
    state,
    [{ resourceId, amount: qty }],
    catalogs.resources,
  )
  if (!ded.ok) {
    return { ok: false, state, error: 'Không đủ hàng trong kho để bán.' }
  }
  const revenue = offer.sellPrice * qty
  const nextLedger = addLedgerResource(ded.state.ledger, 'coin', revenue)
  return {
    ok: true,
    state: {
      ...ded.state,
      ledger: nextLedger,
      resources: computeGlobalResourceBalances(
        ded.state.inventories,
        nextLedger,
        ded.state.buildings,
      ),
    },
  }
}
