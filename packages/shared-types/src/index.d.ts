export type UserRole = 'ADMIN' | 'SELLER' | 'END_USER';
export interface User {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
    phone?: string;
    avatarUrl?: string;
    createdAt: string;
}
export type ListingStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'HIDDEN' | 'SOLD' | 'REJECTED';
export type PropertyType = 'APARTMENT' | 'HOUSE' | 'VILLA' | 'LAND' | 'OFFICE';
export type LegalStatus = 'SO_HONG' | 'SO_DO' | 'HOP_DONG_MUA_BAN' | 'DANG_CHO_SO' | 'KHAC';
export type Direction = 'DONG' | 'TAY' | 'NAM' | 'BAC' | 'DONG_NAM' | 'DONG_BAC' | 'TAY_NAM' | 'TAY_BAC';
export type RoomTag = 'LIVING_ROOM' | 'BEDROOM' | 'KITCHEN' | 'BATHROOM' | 'BALCONY' | 'FACADE' | 'OTHER';
export interface ListingImage {
    id: string;
    listingId: string;
    url: string;
    roomTag: RoomTag;
    isThumbnail: boolean;
    blurScore: number;
    isBlurry: boolean;
    orderIndex: number;
}
export interface Listing {
    id: string;
    sellerId: string;
    title: string;
    description: string;
    price: number;
    area: number;
    bedrooms: number;
    bathrooms: number;
    propertyType: PropertyType;
    legalStatus: LegalStatus;
    direction?: Direction;
    address: string;
    latitude: number;
    longitude: number;
    status: ListingStatus;
    rejectionReason?: string;
    images?: ListingImage[];
    nearbyPoiCount?: number;
    createdAt: string;
    updatedAt: string;
}
export type PoiCategory = 'SCHOOL' | 'HOSPITAL' | 'MARKET' | 'MALL' | 'PARK' | 'BUS_STATION';
export interface Poi {
    id: string;
    name: string;
    category: PoiCategory;
    latitude: number;
    longitude: number;
    distanceMeters?: number;
}
export interface NlpExtractionResult {
    title?: string;
    propertyType?: PropertyType;
    price?: number;
    area?: number;
    bedrooms?: number;
    bathrooms?: number;
    direction?: Direction;
    legalStatus?: LegalStatus;
    address?: string;
    rawSummary?: string;
}
export interface ImageInspectionItem {
    filename: string;
    roomTag: RoomTag;
    blurScore: number;
    isBlurry: boolean;
    confidence: number;
    isRecommendedThumbnail: boolean;
    suggestedOrder: number;
}
export interface ImageInspectionResponse {
    images: ImageInspectionItem[];
}
export interface HybridSearchQuery {
    query: string;
    minPrice?: number;
    maxPrice?: number;
    minArea?: number;
    maxArea?: number;
    bedrooms?: number;
    propertyType?: PropertyType;
    latitude?: number;
    longitude?: number;
    radiusMeters?: number;
}
export interface NearestPoiInfo {
    category: PoiCategory | string;
    name: string;
    distance_meters: number;
}
export interface SearchResultItem {
    listing?: Listing;
    id?: string;
    title?: string;
    description?: string;
    price?: number;
    area?: number;
    bedrooms?: number;
    bathrooms?: number;
    property_type?: PropertyType | string;
    address?: string;
    latitude?: number;
    longitude?: number;
    thumbnail_url?: string | null;
    ranking_score?: number;
    semantic_score?: number;
    distance_score?: number;
    freshness_score?: number;
    distance_meters?: number | null;
    nearbyPoiCount?: number;
    nearest_pois?: NearestPoiInfo[];
    nearest_poi?: NearestPoiInfo | null;
    rankingScore?: number;
    semanticScore?: number;
    distanceScore?: number;
    freshnessScore?: number;
    distanceMeters?: number;
}
export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}
export interface ChatConsultantResponse {
    reply: string;
    suggestedListings?: Listing[];
    comparisonTable?: {
        attributes: string[];
        listings: Array<{
            id: string;
            title: string;
            values: Record<string, string | number>;
        }>;
    };
}
