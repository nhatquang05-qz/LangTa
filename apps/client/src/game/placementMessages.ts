import { registry } from '@langta/game-data'
import type { DemolitionErrorCode, PlacementError } from '@langta/shared'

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
  }
}
