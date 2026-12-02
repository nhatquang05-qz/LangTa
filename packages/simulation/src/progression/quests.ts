import type {
  LocalQuestDefinition,
  LocalQuestStatus,
  TutorialStepStatus,
  VillageState,
} from '@langta/shared'
import { addLedgerResource } from '../inventory/operations.ts'
import { computeGlobalResourceBalances } from '../inventory/queries.ts'
import { grantVillageExperience } from './system.ts'

export const LOCAL_QUESTS_CATALOG: readonly LocalQuestDefinition[] =
  Object.freeze([
    {
      id: 'q_ch1_build',
      chapter: 1,
      chapterName: 'Chương 1 · Khai hoang',
      title: 'Xây dựng công trình đầu tiên',
      description: 'Hoàn thành ít nhất 1 công trình mới cho làng.',
      target: 1,
      rewardExp: 15,
      rewardCoins: 15,
    },
    {
      id: 'q_ch1_farm',
      chapter: 1,
      chapterName: 'Chương 1 · Khai hoang',
      title: 'Gieo mầm đồng lúa',
      description: 'Xây và hoàn thành 1 Ruộng lúa hoặc Vườn rau.',
      target: 1,
      rewardExp: 20,
      rewardCoins: 20,
    },
    {
      id: 'q_ch2_harvest',
      chapter: 2,
      chapterName: 'Chương 2 · An cư',
      title: 'Thu hoạch vụ mùa đầu tiên',
      description: 'Thu hoạch thành công ít nhất 1 vụ mùa.',
      target: 1,
      rewardExp: 25,
      rewardCoins: 25,
    },
    {
      id: 'q_ch2_pop',
      chapter: 2,
      chapterName: 'Chương 2 · An cư',
      title: 'Đón thêm hàng xóm mới',
      description: 'Đạt dân số từ 6 dân làng trở lên.',
      target: 6,
      rewardExp: 30,
      rewardCoins: 30,
    },
    {
      id: 'q_ch3_prod',
      chapter: 3,
      chapterName: 'Chương 3 · Lập nghiệp',
      title: 'Vận hành xưởng thủ công',
      description: 'Hoàn thành 1 mẻ sản xuất tại xưởng chế biến hoặc lò nghề.',
      target: 1,
      rewardExp: 30,
      rewardCoins: 30,
    },
    {
      id: 'q_ch4_festival',
      chapter: 4,
      chapterName: 'Chương 4 · Làng nghề & Văn hóa',
      title: 'Tổ chức lễ hội truyền thống',
      description: 'Hoàn thành 1 lễ hội văn hóa trong làng.',
      target: 1,
      rewardExp: 40,
      rewardCoins: 40,
    },
    {
      id: 'q_ch5_research',
      chapter: 5,
      chapterName: 'Chương 5 · Làng phát triển',
      title: 'Nghiên cứu công nghệ đầu tiên',
      description: 'Hoàn thành 1 dự án nghiên cứu trong cây công nghệ.',
      target: 1,
      rewardExp: 50,
      rewardCoins: 50,
    },
  ])

export function evaluateLocalQuests(state: VillageState): LocalQuestStatus[] {
  const stats = state.progression.statistics
  const pop = Object.keys(state.villagers).length || state.population
  const farmCount = Object.keys(state.farms).length

  return LOCAL_QUESTS_CATALOG.map((q) => {
    let current = 0
    if (q.id === 'q_ch1_build') current = stats.totalBuildingsConstructed
    else if (q.id === 'q_ch1_farm') current = farmCount
    else if (q.id === 'q_ch2_harvest') current = stats.totalCropsHarvested
    else if (q.id === 'q_ch2_pop') current = pop
    else if (q.id === 'q_ch3_prod') current = stats.totalProductionBatches
    else if (q.id === 'q_ch4_festival') current = stats.totalFestivalsHeld
    else if (q.id === 'q_ch5_research')
      current = stats.totalTechnologiesResearched

    const claimed = Boolean(
      state.progression.awardedExpKeys[`quest_claim:${q.id}`],
    )
    return {
      questId: q.id,
      current,
      target: q.target,
      completed: current >= q.target,
      claimed,
    }
  })
}

export function claimLocalQuestReward(
  state: VillageState,
  questId: string,
): { ok: boolean; state: VillageState; error?: string } {
  const def = LOCAL_QUESTS_CATALOG.find((q) => q.id === questId)
  if (!def) return { ok: false, state, error: 'Nhiệm vụ không tồn tại.' }
  const status = evaluateLocalQuests(state).find((s) => s.questId === questId)
  if (!status || !status.completed) {
    return { ok: false, state, error: 'Nhiệm vụ chưa hoàn thành.' }
  }
  if (status.claimed) {
    return { ok: false, state, error: 'Phần thưởng nhiệm vụ đã được nhận.' }
  }
  const expRes = grantVillageExperience(
    state,
    def.rewardExp,
    `quest_claim:${questId}`,
    def.title,
  )
  const nextLedger = addLedgerResource(
    expRes.state.ledger,
    'coin',
    def.rewardCoins,
  )
  return {
    ok: true,
    state: {
      ...expRes.state,
      ledger: nextLedger,
      resources: computeGlobalResourceBalances(
        expRes.state.inventories,
        nextLedger,
        expRes.state.buildings,
      ),
    },
  }
}

// Tutorial steps verified strictly against real simulation state (never completed merely by clicking UI!)
export function evaluateTutorialSteps(
  state: VillageState,
  saveRevision = 0,
): TutorialStepStatus[] {
  const stats = state.progression.statistics
  const hasPlacedBuilding =
    Object.keys(state.constructionSites).length > 0 ||
    stats.totalBuildingsConstructed > 0
  const hasFarm = Object.keys(state.farms).length > 0
  const hasSaved = saveRevision > 0

  return [
    {
      id: 'tut_welcome',
      title: '1. Làm quen ngôi làng',
      hint: 'Dùng WASD hoặc kéo chuột giữa để quan sát 5 dân làng khởi đầu.',
      completed: state.clock.tick >= 5,
    },
    {
      id: 'tut_build',
      title: '2. Đặt công trình đầu tiên',
      hint: 'Nhấn Xây dựng (B), chọn Giếng làng hoặc Ruộng lúa và đặt lên bản đồ.',
      completed: hasPlacedBuilding,
    },
    {
      id: 'tut_complete_build',
      title: '3. Hoàn thành công trường',
      hint: 'Quan sát dân làng tự nhận việc, vận chuyển vật liệu và xây xong công trình.',
      completed: stats.totalBuildingsConstructed >= 1,
    },
    {
      id: 'tut_farm',
      title: '4. Mở rộng canh tác',
      hint: 'Xây xong 1 Ruộng lúa hoặc Vườn rau trên đất màu mỡ.',
      completed: hasFarm,
    },
    {
      id: 'tut_level_up',
      title: '5. Phát triển & Nâng cấp làng',
      hint: 'Tích lũy EXP và đáp ứng điều kiện để lên Cấp làng 2.',
      completed: state.villageLevel >= 2,
    },
    {
      id: 'tut_save',
      title: '6. Lưu ngôi làng của bạn',
      hint: 'Mở Lưu & Tài khoản và bấm Lưu ngay vào IndexedDB.',
      completed: hasSaved,
    },
  ]
}
