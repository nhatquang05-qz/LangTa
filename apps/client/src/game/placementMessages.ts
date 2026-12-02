import { registry } from '@langta/game-data'
import type {
  ConstructionErrorCode,
  ConstructionPriority,
  ConstructionStatus,
  DemolitionErrorCode,
  FacingDirection,
  JobErrorCode,
  JobPriority,
  JobStatus,
  MovementStatus,
  PlacementError,
  TaskStatus,
  VillagerErrorCode,
  VillagerState,
} from '@langta/shared'

export function formatPlacementError(error: PlacementError): string {
  switch (error.code) {
    case 'UNKNOWN_BUILDING':
      return 'Không tìm thấy định nghĩa công trình.'
    case 'UNSUPPORTED_BUILDING':
      return 'Công trình này thuộc giai đoạn tương lai (Coming Soon).'
    case 'OUT_OF_BOUNDS':
      return 'Vị trí vượt ngoài ranh giới bản đồ.'
    case 'OCCUPIED_TILE':
      return 'Chồng lấn lên công trình khác.'
    case 'BLOCKED_BY_VILLAGER':
      return 'Có dân làng đang đứng tại vị trí này.'
    case 'INVALID_TERRAIN': {
      const name = error.detail
        ? (registry.terrain.get(error.detail)?.name ?? error.detail)
        : ''
      return name
        ? `Địa hình không phù hợp (${name}).`
        : 'Địa hình không phù hợp.'
    }
    case 'BLOCKED_BY_NATURAL_OBJECT':
      return 'Bị cản bởi vật thể tự nhiên.'
    case 'PROTECTED_RESOURCE': {
      const name = error.detail
        ? (registry.resources.get(error.detail)?.name ?? error.detail)
        : ''
      return name
        ? `Không thể xây đè lên nguồn tài nguyên (${name}).`
        : 'Không thể xây đè lên nguồn tài nguyên được bảo vệ.'
    }
    case 'INSUFFICIENT_RESOURCES': {
      const name = error.resourceId
        ? (registry.resources.get(error.resourceId)?.name ?? error.resourceId)
        : 'tài nguyên'
      return `Không đủ ${name} (cần ${error.required ?? 0}, hiện có ${error.available ?? 0}).`
    }
    case 'BUILDING_LOCKED':
      return `Cần làng đạt cấp ${error.required ?? '?'} (hiện tại cấp ${error.available ?? 1}).`
    case 'TECHNOLOGY_REQUIRED': {
      const tech = error.detail
        ? (registry.technologies.get(error.detail)?.name ?? error.detail)
        : ''
      return tech
        ? `Cần nghiên cứu công nghệ: ${tech}.`
        : 'Cần nghiên cứu công nghệ.'
    }
  }
}

export function formatPlacementErrors(
  errors: readonly PlacementError[],
): string {
  return errors.map(formatPlacementError).join(' ')
}

export function formatDemolitionError(code: DemolitionErrorCode): string {
  switch (code) {
    case 'BUILDING_NOT_FOUND':
      return 'Không tìm thấy công trình để phá dỡ.'
    case 'ALREADY_DEMOLISHED':
      return 'Công trình này đã được phá dỡ.'
    case 'PROTECTED_STARTING_HOUSING':
      return 'Không thể phá dỡ: tổng chỗ ở không được thấp hơn dân số hiện tại của làng.'
    case 'PROTECTED_STARTING_STORAGE':
      return 'Không thể phá dỡ kho chứa cuối cùng của làng.'
    case 'STORAGE_NOT_EMPTY':
      return 'Không thể phá dỡ kho đang còn chứa tài nguyên hoặc hàng đã đặt chỗ.'
  }
}

export function formatConstructionError(code: ConstructionErrorCode): string {
  switch (code) {
    case 'SITE_NOT_FOUND':
      return 'Không tìm thấy công trường.'
    case 'INVALID_TRANSITION':
      return 'Không thể chuyển trạng thái công trường lúc này.'
    case 'SITE_NOT_ACTIVE':
      return 'Công trường không ở trạng thái hoạt động.'
    case 'INVALID_WORKER_COUNT':
      return 'Số nhân công không hợp lệ.'
    case 'EXCEEDS_WORKER_CAPACITY':
      return 'Vượt quá số nhân công tối đa của công trường.'
    case 'INSUFFICIENT_WORKFORCE_POOL':
      return 'Không đủ nhân công mô phỏng còn trống.'
    case 'ALREADY_COMPLETED':
      return 'Công trình đã hoàn thành.'
    case 'ALREADY_CANCELLED':
      return 'Công trường đã bị hủy.'
    case 'INVALID_SPEED':
      return 'Tốc độ game không hợp lệ.'
  }
}

export const CONSTRUCTION_STATUS_LABELS: Record<ConstructionStatus, string> = {
  PLANNED: 'Đã lên kế hoạch',
  WAITING_MATERIALS: 'Chờ nguyên liệu',
  WAITING_WORKERS: 'Chờ nhân công',
  UNDER_CONSTRUCTION: 'Đang thi công',
  PAUSED: 'Tạm dừng',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
  DEMOLISHED: 'Đã phá dỡ',
}

export const CONSTRUCTION_PRIORITY_LABELS: Record<
  ConstructionPriority,
  string
> = {
  LOW: 'Thấp',
  NORMAL: 'Bình thường',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
}

export const VILLAGER_STATE_LABELS: Record<VillagerState, string> = {
  IDLE: 'Đang nghỉ',
  MOVING: 'Đang di chuyển',
  WAITING: 'Đang chờ',
  WORKING: 'Đang làm việc',
  GATHERING: 'Đang khai thác',
  BUILDING: 'Đang xây dựng',
  TRANSPORTING: 'Đang vận chuyển',
  EATING: 'Đang ăn',
  DRINKING: 'Đang uống nước',
  RESTING: 'Đang nghỉ ngơi',
  SLEEPING: 'Đang ngủ',
  SOCIALIZING: 'Đang giao lưu',
  SICK: 'Đang ốm',
  UNAVAILABLE: 'Không sẵn sàng',
}

export function formatVillagerError(code: VillagerErrorCode): string {
  switch (code) {
    case 'VILLAGER_NOT_FOUND':
      return 'Không tìm thấy dân làng.'
    case 'UNKNOWN_OCCUPATION':
      return 'Nghề nghiệp không tồn tại.'
    case 'OCCUPATION_LOCKED':
      return 'Nghề nghiệp này chưa được mở khóa.'
    case 'OCCUPATION_UNSUPPORTED':
      return 'Nghề nghiệp thuộc nội dung tương lai (Coming Soon).'
    case 'INELIGIBLE_FOR_OCCUPATION':
      return 'Dân làng không trong độ tuổi đảm nhận nghề nghiệp.'
    case 'HOME_NOT_FOUND':
      return 'Không tìm thấy công trình nhà ở.'
    case 'HOME_NOT_COMPLETED':
      return 'Nhà ở chưa hoàn thành thi công.'
    case 'HOME_NO_CAPACITY':
      return 'Công trình này không phải nhà ở.'
    case 'HOME_FULL':
      return 'Nhà ở này đã đủ số người.'
    case 'INVALID_STATE_TRANSITION':
      return 'Không thể chuyển trạng thái dân làng.'
    case 'INVALID_SKILL':
      return 'Kỹ năng không hợp lệ.'
    case 'INVALID_EXPERIENCE':
      return 'Kinh nghiệm không hợp lệ.'
  }
}

export const MOVEMENT_STATUS_LABELS: Record<MovementStatus, string> = {
  IDLE: 'Đứng yên',
  PATH_PENDING: 'Chờ tìm đường',
  MOVING: 'Đang đi',
  BLOCKED: 'Bị chặn đường',
  ARRIVED: 'Đã tới nơi',
  FAILED: 'Không thể tới',
  CANCELLED: 'Đã hủy lệnh',
}

export const FACING_LABELS: Record<FacingDirection, string> = {
  NORTH: 'Bắc',
  SOUTH: 'Nam',
  EAST: 'Đông',
  WEST: 'Tây',
}

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  PENDING: 'Chờ nhân công',
  ACTIVE: 'Đang hoạt động',
  PAUSED: 'Tạm dừng',
  BLOCKED: 'Bị chặn',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
  FAILED: 'Thất bại',
}

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: 'Chờ nhận',
  RESERVED: 'Đã giữ chỗ',
  ASSIGNED: 'Đã phân công',
  TRAVELLING: 'Đang di chuyển',
  IN_PROGRESS: 'Đang thi công',
  SUSPENDED: 'Tạm ngưng',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
  FAILED: 'Thất bại',
}

export const JOB_PRIORITY_LABELS: Record<JobPriority, string> = {
  DISABLED: 'Tắt',
  LOW: 'Thấp',
  NORMAL: 'Bình thường',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
}

export function formatJobError(code: JobErrorCode): string {
  switch (code) {
    case 'VILLAGER_NOT_FOUND':
      return 'Không tìm thấy dân làng.'
    case 'VILLAGER_INELIGIBLE':
      return 'Dân làng không đủ điều kiện nhận công việc này.'
    case 'VILLAGER_BUSY_NON_INTERRUPTIBLE':
      return 'Dân làng đang làm nhiệm vụ không thể gián đoạn.'
    case 'JOB_NOT_FOUND':
      return 'Không tìm thấy công việc.'
    case 'JOB_NOT_ACTIVE':
      return 'Công việc không ở trạng thái hoạt động.'
    case 'JOB_UNIMPLEMENTED':
      return 'Loại công việc này thuộc phase tiếp theo (Coming Soon).'
    case 'JOB_FULL':
      return 'Công việc đã đủ nhân công.'
    case 'TARGET_UNREACHABLE':
      return 'Không tìm được đường tiếp cận nơi làm việc.'
    case 'INVALID_PRIORITY':
      return 'Mức ưu tiên không hợp lệ.'
    case 'INVALID_WORKER_LIMIT':
      return 'Giới hạn nhân công không hợp lệ.'
    case 'NOT_ASSIGNED':
      return 'Dân làng chưa được phân công công việc.'
  }
}
