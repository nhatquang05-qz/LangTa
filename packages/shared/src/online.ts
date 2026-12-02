import type { RegionId } from './culture.ts'

export const GAME_VERSION = 'v0.1.0-beta.1'

export type ProfileVisibility = 'public' | 'friends' | 'private'
export type DifficultyPreset = 'relaxed' | 'normal' | 'challenging'
export type GraphicsQuality = 'low' | 'medium' | 'high'

// === PHASE 10.1: SOCIAL & FRIENDS ===
export interface PublicPlayerProfile {
  userId: string
  username: string
  displayName: string
  avatarKey: string
  bio: string
  selectedTitle: string
  visibility: ProfileVisibility
  allowFriendRequests: boolean
  allowVillageVisits: boolean
  createdAt: string
}

export type FriendRequestStatus =
  'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'

export interface FriendRequestRecord {
  id: string
  fromUserId: string
  fromUsername: string
  toUserId: string
  toUsername: string
  status: FriendRequestStatus
  createdAt: string
}

export interface FriendSummary {
  userId: string
  username: string
  displayName: string
  avatarKey: string
  since: string
}

export interface SanitizedBuildingView {
  definitionId: string
  x: number
  y: number
  rotation: number
  level: number
}

export interface PublicVillageSnapshot {
  id: string
  ownerUserId: string
  ownerUsername: string
  ownerDisplayName: string
  villageName: string
  regionId: RegionId
  schemaVersion: number
  worldWidth: number
  worldHeight: number
  seed: string
  // Clearly labeled as client-reported display summary (not server-verified competitive rank)
  reportedVillageLevel: number
  reportedPopulation: number
  buildings: SanitizedBuildingView[]
  likesCount: number
  publishedAt: string
}

// === PHASE 10.2: SERVER-AUTHORITATIVE ONLINE ECONOMY & MARKETPLACE ===
export interface OnlineWallet {
  userId: string
  onlineCoins: number // integer only
  updatedAt: string
}

export interface OnlineInventory {
  userId: string
  items: Record<string, number> // integer quantities only
  escrow: Record<string, number>
}

export interface OnlineDailyContract {
  id: string
  title: string
  description: string
  rewardCoins: number
  rewardItems: Record<string, number>
  claimedToday: boolean
}

export type ListingStatus =
  'ACTIVE' | 'PARTIALLY_SOLD' | 'SOLD_OUT' | 'CANCELLED' | 'EXPIRED'

export interface MarketplaceListing {
  id: string
  sellerUserId: string
  sellerUsername: string
  resourceId: string
  quantity: number
  remainingQuantity: number
  unitPrice: number // integer
  status: ListingStatus
  createdAt: string
  expiresAt: string
}

export interface OnlineTransactionRecord {
  id: string
  kind:
    | 'contract_reward'
    | 'market_buy'
    | 'market_sell'
    | 'gift'
    | 'coop_contribution'
    | 'event_reward'
  userId: string
  counterpartyUserId?: string
  resourceId?: string
  quantity?: number
  coinDelta: number
  createdAt: string
}

export interface FriendGiftRecord {
  id: string
  fromUserId: string
  toUserId: string
  resourceId: string
  quantity: number
  message: string
  createdAt: string
}

// === PHASE 10.3: COOPERATIVE SYSTEM ===
export type CooperativeRole = 'LEADER' | 'DEPUTY' | 'MEMBER'

export interface CooperativeMember {
  userId: string
  username: string
  role: CooperativeRole
  contributionPoints: number
  joinedAt: string
}

export interface CooperativeProject {
  id: string
  cooperativeId: string
  title: string
  resourceId: string
  targetQuantity: number
  currentQuantity: number
  rewardCoins: number
  completed: boolean
  claimedByUserIds: string[]
}

export interface CooperativeRecord {
  id: string
  name: string
  description: string
  emblem: string
  leaderUserId: string
  level: number
  memberCapacity: number
  publicVisibility: boolean
  members: CooperativeMember[]
  projects: CooperativeProject[]
  createdAt: string
}

// === PHASE 10.4: ONLINE EVENTS, MISSIONS, LEADERBOARDS & NOTIFICATIONS ===
export interface OnlineEventRecord {
  id: string
  name: string
  description: string
  startsAtUtc: string
  endsAtUtc: string
  objectiveTarget: number
  rewardCoins: number
  status: 'UPCOMING' | 'ACTIVE' | 'ENDED'
}

export interface LeaderboardEntry {
  rank: number
  userId: string
  username: string
  displayName: string
  score: number
  category: 'online_trade' | 'coop_contribution' | 'event_participation'
}

export interface GameNotification {
  id: string
  scope: 'local' | 'online'
  category: string
  title: string
  message: string
  read: boolean
  createdAt: string
}

export interface BetaFeedbackPayload {
  category: 'bug' | 'suggestion' | 'balance' | 'ui'
  description: string
  gameVersion: string
  includeDiagnostics: boolean
  diagnostics?: {
    regionId?: string
    villageLevel?: number
    population?: number
    tick?: number
  }
}

// === PHASE 10.2.6 LOCAL NPC MERCHANT & PHASE 11.4 QUESTS/TUTORIAL ===
export interface LocalMerchantOffer {
  resourceId: string
  name: string
  buyPrice: number
  sellPrice: number
  stock: number
}

export interface LocalQuestDefinition {
  id: string
  chapter: number
  chapterName: string
  title: string
  description: string
  target: number
  rewardExp: number
  rewardCoins: number
}

export interface LocalQuestStatus {
  questId: string
  current: number
  target: number
  completed: boolean
  claimed: boolean
}

export interface TutorialStepStatus {
  id: string
  title: string
  hint: string
  completed: boolean
}
