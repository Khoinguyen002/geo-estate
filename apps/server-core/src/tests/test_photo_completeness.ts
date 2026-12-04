import { evaluatePhotoCompleteness } from '../services/photoCompletenessService.js';
import { computeHammingDistance } from '../modules/cv.js';

console.log('=== TEST 1: Hamming Distance ===');
const hash1 = '0000000000000000';
const hash2 = '0000000000000001'; // 1 bit diff
const hash3 = '00000000000000ff'; // 8 bit diff
const hash4 = 'ffffffffffffffff'; // 64 bit diff
console.log('dist(hash1, hash2):', computeHammingDistance(hash1, hash2), 'Expected: 1');
console.log('dist(hash1, hash3):', computeHammingDistance(hash1, hash3), 'Expected: 8');
console.log('dist(hash1, hash4):', computeHammingDistance(hash1, hash4), 'Expected: 64');

console.log('\n=== TEST 2: Scoped Near-Duplicate Detection ===');
const photosWithDupes = [
  {
    id: 'p1',
    filename: 'living1.jpg',
    room_tag: 'LIVING_ROOM',
    dhash: '1111222233334444',
    is_low_texture: false,
  },
  {
    id: 'p2',
    filename: 'living_duplicate.jpg',
    room_tag: 'LIVING_ROOM',
    dhash: '1111222233334445', // Hamming 1 bit diff -> DUPLICATE!
    is_low_texture: false,
  },
  {
    id: 'p3',
    filename: 'bed1.jpg',
    room_tag: 'BEDROOM',
    dhash: '1111222233334445', // Same dhash as living room, but DIFFERENT room_tag -> SCOPED, NOT DUPLICATE!
    is_low_texture: false,
  },
  {
    id: 'p4',
    filename: 'plain_wall.jpg',
    room_tag: 'LIVING_ROOM',
    dhash: '1111222233334444',
    is_low_texture: true, // LOW TEXTURE GUARD -> NOT DUPLICATE!
  },
];

const resDupes = evaluatePhotoCompleteness(photosWithDupes, { property_type: 'APARTMENT', bedrooms: 2, bathrooms: 1 });
console.log('Total Photos:', resDupes.total_photos);
console.log('Unique Angles Count:', resDupes.unique_angles_count, 'Expected: 3 (p1, p3, p4; p2 is dupe)');
console.log('Duplicate Warnings:', resDupes.duplicate_warnings);

console.log('\n=== TEST 3: Studio Adaptive Matrix ===');
const studioPhotos = [
  { filename: 'facade.jpg', room_tag: 'FACADE' },
  { filename: 'studio_living_bed.jpg', room_tag: 'LIVING_BED_COMBO' },
  { filename: 'studio_angle2.jpg', room_tag: 'LIVING_BED_COMBO' },
  { filename: 'kitchen.jpg', room_tag: 'KITCHEN' },
  { filename: 'bath.jpg', room_tag: 'BATHROOM' },
];

const studioRes = evaluatePhotoCompleteness(studioPhotos, { property_type: 'APARTMENT', layout_type: 'STUDIO' });
console.log('Studio Score:', studioRes.completeness_score, 'Grade:', studioRes.grade);
console.log('Studio Checklist:', studioRes.checklist.map((c) => `${c.title}: ${c.status} (${c.current_count}/${c.target_count})`));

console.log('\n=== TEST 4: Raw House Adaptive Matrix ===');
const rawPhotos = [
  { filename: 'facade.jpg', room_tag: 'FACADE' },
  { filename: 'structure1.jpg', room_tag: 'STRUCTURE' },
  { filename: 'structure2.jpg', room_tag: 'STRUCTURE' },
];
const rawRes = evaluatePhotoCompleteness(rawPhotos, { property_type: 'HOUSE', handover_status: 'RAW' });
console.log('Raw House Score:', rawRes.completeness_score, 'Grade:', rawRes.grade);
console.log('Raw Checklist:', rawRes.checklist.map((c) => `${c.title}: ${c.status} (${c.current_count}/${c.target_count})`));

console.log('\n=== TEST 5: Zero Photos (Empty State) ===');
const emptyRes = evaluatePhotoCompleteness([], { property_type: 'APARTMENT', bedrooms: 2 });
console.log('Empty Score:', emptyRes.completeness_score, 'Expected: 0');
console.log('Empty Suggestions Count:', emptyRes.actionable_suggestions.length, 'Expected: 0');

console.log('\nALL TESTS EXECUTED SUCCESSFULLY!');
