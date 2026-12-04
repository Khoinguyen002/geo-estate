/**
 * Geo-Estate Admin Formatters
 */

export const PROPERTY_TYPE_MAP: Record<string, string> = {
  APARTMENT: 'Căn hộ chung cư',
  HOUSE: 'Nhà phố',
  VILLA: 'Biệt thự đơn lập',
  LAND: 'Đất nền',
  OFFICE: 'Văn phòng',
};

export const LEGAL_STATUS_MAP: Record<string, string> = {
  SO_HONG: 'Sổ hồng riêng',
  SO_DO: 'Sổ đỏ chính chủ',
  HOP_DONG_MUA_BAN: 'Hợp đồng mua bán',
  DANG_CHO_SO: 'Đang chờ sổ',
  KHAC: 'Giấy tờ khác',
};

export const DIRECTION_MAP: Record<string, string> = {
  DONG: 'Đông',
  TAY: 'Tây',
  NAM: 'Nam',
  BAC: 'Bắc',
  DONG_NAM: 'Đông Nam',
  DONG_BAC: 'Đông Bắc',
  TAY_NAM: 'Tây Nam',
  TAY_BAC: 'Tây Bắc',
};

export const ROOM_TAG_MAP: Record<string, string> = {
  LIVING_ROOM: 'Phòng khách',
  BEDROOM: 'Phòng ngủ',
  KITCHEN: 'Bếp',
  BATHROOM: 'Phòng tắm / WC',
  FACADE: 'Mặt tiền',
  BALCONY: 'Ban công',
  DINING: 'Phòng ăn',
  OTHER: 'Khu vực khác',
  SPAM_OR_AD: 'Ảnh không hợp lệ',
};

export function formatPropertyType(type?: string): string {
  if (!type) return 'Bất động sản';
  return PROPERTY_TYPE_MAP[type] || type;
}

export function formatLegalStatus(status?: string): string {
  if (!status) return 'Sổ hồng riêng';
  return LEGAL_STATUS_MAP[status] || status;
}

export function formatDirection(direction?: string): string {
  if (!direction) return 'Đang cập nhật';
  return DIRECTION_MAP[direction] || direction;
}

export const LISTING_STATUS_MAP: Record<string, string> = {
  PENDING: 'Chờ thẩm định',
  PUBLISHED: 'Đã xuất bản',
  REJECTED: 'Đã từ chối',
  HIDDEN: 'Đã ẩn (Gỡ tin)',
};

export function formatListingStatus(status?: string): string {
  if (!status) return 'Chờ thẩm định';
  return LISTING_STATUS_MAP[status] || status;
}

export function formatRoomTag(tag?: string): string {
  if (!tag) return 'Khác';
  return ROOM_TAG_MAP[tag] || tag;
}

