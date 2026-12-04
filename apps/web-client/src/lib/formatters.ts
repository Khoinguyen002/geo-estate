/**
 * Geo-Estate UI Presentation Mapping & Formatters
 * Converts database ENUMs and technical values into natural Vietnamese for users.
 */

export const PROPERTY_TYPE_MAP: Record<string, string> = {
  APARTMENT: 'Căn hộ chung cư',
  HOUSE: 'Nhà phố',
  VILLA: 'Biệt thự đơn lập',
  LAND: 'Đất nền thổ cư',
  OFFICE: 'Văn phòng cho thuê',
};

export const LEGAL_STATUS_MAP: Record<string, string> = {
  SO_HONG: 'Sổ hồng riêng chính chủ',
  SO_DO: 'Sổ đỏ lâu dài',
  HOP_DONG_MUA_BAN: 'Hợp đồng mua bán (HĐMB)',
  DANG_CHO_SO: 'Đang chờ cấp sổ',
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

export const POI_CATEGORY_MAP: Record<string, string> = {
  HOSPITAL: 'Bệnh viện & Y tế',
  SCHOOL: 'Trường học các cấp',
  MARKET: 'Chợ dân sinh',
  MALL: 'Trung tâm thương mại',
  PARK: 'Công viên cây xanh',
  BUS_STATION: 'Bến xe & Trạm trung chuyển',
};

export const LISTING_STATUS_MAP: Record<string, { label: string; bg: string; text: string }> = {
  PENDING: { label: 'Chờ kiểm duyệt', bg: 'bg-amber-50 text-amber-700 border-amber-200', text: 'text-amber-700' },
  PUBLISHED: { label: 'Đã xuất bản', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', text: 'text-emerald-700' },
  REJECTED: { label: 'Đã từ chối', bg: 'bg-red-50 text-red-700 border-red-200', text: 'text-red-700' },
  HIDDEN: { label: 'Đã tạm ẩn', bg: 'bg-slate-100 text-slate-600 border-slate-200', text: 'text-slate-600' },
};

export const ROOM_TAG_MAP: Record<string, string> = {
  LIVING_ROOM: 'Phòng khách',
  BEDROOM: 'Phòng ngủ',
  KITCHEN: 'Phòng bếp',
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

export function formatPoiCategory(category?: string): string {
  if (!category) return 'Tiện ích';
  return POI_CATEGORY_MAP[category] || category;
}

export function formatRoomTag(tag?: string): string {
  if (!tag) return 'Ảnh bất động sản';
  return ROOM_TAG_MAP[tag] || tag;
}

export function formatListingStatus(status?: string) {
  if (!status) return LISTING_STATUS_MAP.PENDING;
  return LISTING_STATUS_MAP[status] || { label: status, bg: 'bg-slate-100 text-slate-700 border-slate-200', text: 'text-slate-700' };
}

export function formatCurrencyBillion(price: number | string): string {
  const num = Number(price);
  if (isNaN(num) || num <= 0) return '0 VNĐ';
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(2)} Tỷ`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(0)} Triệu`;
  }
  return num.toLocaleString('vi-VN') + ' VNĐ';
}

export function formatCurrencyVietnamese(price: number | string): string {
  const num = Number(price);
  if (isNaN(num) || num <= 0) return '';
  if (num >= 1_000_000_000) {
    const b = num / 1_000_000_000;
    return `≈ ${b.toFixed(2)} Tỷ VNĐ`;
  }
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `≈ ${m.toFixed(0)} Triệu VNĐ`;
  }
  return `≈ ${num.toLocaleString('vi-VN')} VNĐ`;
}
