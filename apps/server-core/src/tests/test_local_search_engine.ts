import dotenv from 'dotenv';
import path from 'path';

// Load .env explicitly for local test
dotenv.config({ path: path.resolve(process.cwd(), 'apps/server-core/.env') });

import { parseSearchIntentWithLLM, buildBranchesFilterCondition, SearchBranch } from '../modules/search.js';

interface TestCase {
  name: string;
  query: string;
  expectedIntent: 'SINGLE' | 'DISJUNCTIVE_OR' | 'OUT_OF_DOMAIN';
  expectedBranchCount: number;
  validator?: (decision: any) => boolean;
}

const TEST_CASES: TestCase[] = [
  {
    name: '1. Disjunctive Multi-Branch (Gò Vấp 5 PN OR Phú Nhuận 3 PN ~ 7 tỷ)',
    query: 'tìm giúp nhà ở 5 PN ở Gò vấp hoặc 3 PN ở phú nhuận tầm 7 tỷ',
    expectedIntent: 'DISJUNCTIVE_OR',
    expectedBranchCount: 2,
    validator: (d) => {
      const b1 = d.branches.find((b: any) => (b.district || '').toLowerCase().includes('gò vấp'));
      const b2 = d.branches.find((b: any) => (b.district || '').toLowerCase().includes('phú nhuận'));
      return Boolean(
        b1 && b1.bedrooms >= 5 && b1.target_price === 7_000_000_000 &&
        b2 && b2.bedrooms >= 3 && b2.target_price === 7_000_000_000
      );
    },
  },
  {
    name: '2. Range budget + District (Phú Nhuận 3 - 7 tỷ)',
    query: 'tìm hộ giúp nhà đất ở xung quanh quận Phú Nhuận giá trong khoảng 3 - 7 tỷ',
    expectedIntent: 'SINGLE',
    expectedBranchCount: 1,
    validator: (d) => {
      const b = d.branches[0];
      return Boolean(
        b &&
        (b.district || '').toLowerCase().includes('phú nhuận') &&
        b.min_price === 3_000_000_000 &&
        b.max_price === 7_000_000_000 &&
        b.property_type === 'HOUSE'
      );
    },
  },
  {
    name: '3. Negative Exclusion & Slang (q7 né chung cư dưới 5 tỷ)',
    query: 'tìm nhà ở q7 đừng lấy chung cư giá dưới 5 tỷ',
    expectedIntent: 'SINGLE',
    expectedBranchCount: 1,
    validator: (d) => {
      const b = d.branches[0];
      return Boolean(
        b &&
        (b.district || '').toLowerCase().includes('quận 7') &&
        b.max_price === 5_000_000_000 &&
        (b.excluded_property_type === 'APARTMENT' || b.property_type === 'HOUSE')
      );
    },
  },
  {
    name: '4. Out of Domain - Vehicle (bán xe sh 150i)',
    query: 'tìm giúp chiếc xe máy sh 150i màu đỏ giá 80 triệu',
    expectedIntent: 'OUT_OF_DOMAIN',
    expectedBranchCount: 0,
  },
  {
    name: '5. Out of Domain - Weather',
    query: 'hôm nay thời tiết Sài Gòn có mưa ngập đường không',
    expectedIntent: 'OUT_OF_DOMAIN',
    expectedBranchCount: 0,
  },
];

async function runLocalSqlBuilderTests() {
  console.log('\n======================================================');
  console.log('🧪 TEST SUITE 1: DYNAMIC SQL BUILDER (Local Deterministic)');
  console.log('======================================================');

  let passed = 0;
  let total = 0;

  // Test 1: Single branch
  total++;
  const singleBranch: SearchBranch[] = [
    { property_type: 'HOUSE', district: 'Quận 1', min_price: 3_000_000_000, max_price: 5_000_000_000, bedrooms: 2 },
  ];
  const res1 = buildBranchesFilterCondition(singleBranch, {}, 1);
  const expectedClause1 =
    '(l.price >= $1 AND l.price <= $2 AND l.bedrooms >= $3 AND l.property_type = $4 AND (immutable_unaccent(l.address) ILIKE immutable_unaccent($5) OR immutable_unaccent(l.title) ILIKE immutable_unaccent($5)))';
  if (res1.whereClause === expectedClause1 && res1.queryParams.length === 5) {
    console.log('✅ Test 1.1: Single branch SQL generated accurately');
    passed++;
  } else {
    console.error('❌ Test 1.1 Failed:', res1);
  }

  // Test 2: Disjunctive OR (2 branches)
  total++;
  const multiBranch: SearchBranch[] = [
    { property_type: 'HOUSE', district: 'Gò Vấp', bedrooms: 5, target_price: 7e9, min_price: 5e9, max_price: 8.5e9 },
    { property_type: 'HOUSE', district: 'Phú Nhuận', bedrooms: 3, target_price: 7e9, min_price: 5e9, max_price: 8.5e9 },
  ];
  const res2 = buildBranchesFilterCondition(multiBranch, {}, 3); // Start with $3
  if (
    res2.whereClause.startsWith('((') &&
    res2.whereClause.includes(') OR (') &&
    res2.whereClause.endsWith('))') &&
    res2.queryParams.length === 10
  ) {
    console.log('✅ Test 1.2: Disjunctive OR multi-branch SQL generated accurately with clean parameter offsets');
    passed++;
  } else {
    console.error('❌ Test 1.2 Failed:', res2);
  }

  // Test 3: Negative Exclusion
  total++;
  const negativeBranch: SearchBranch[] = [
    { excluded_property_type: 'APARTMENT', district: 'Quận 7', max_price: 5_000_000_000 },
  ];
  const res3 = buildBranchesFilterCondition(negativeBranch, {}, 1);
  if (res3.whereClause.includes('l.property_type != $2')) {
    console.log('✅ Test 1.3: Negative property type exclusion generated accurately');
    passed++;
  } else {
    console.error('❌ Test 1.3 Failed:', res3);
  }

  console.log(`\n📊 SQL Builder Results: ${passed}/${total} PASSED`);
}

async function runLocalLLMDecisionTests() {
  console.log('\n======================================================');
  console.log('🤖 TEST SUITE 2: 100% LLM DECISION ENGINE (Live OpenRouter)');
  console.log('======================================================');

  let passed = 0;

  for (const tc of TEST_CASES) {
    console.log(`\n▶ Running: ${tc.name}`);
    console.log(`  Query: "${tc.query}"`);
    const start = Date.now();
    try {
      const decision = await parseSearchIntentWithLLM(tc.query);
      const elapsed = Date.now() - start;
      console.log(`  ⏱️ Latency: ${elapsed}ms | Intent: ${decision.intent_type} | Branches: ${decision.branches.length}`);
      console.log(`  Summary: "${decision.summary || ''}"`);

      let isOk = decision.intent_type === tc.expectedIntent;
      if (tc.expectedIntent !== 'OUT_OF_DOMAIN') {
        isOk = isOk && decision.branches.length === tc.expectedBranchCount;
      }
      if (tc.validator) {
        isOk = isOk && tc.validator(decision);
      }

      if (isOk) {
        console.log(`  ✅ PASSED`);
        passed++;
      } else {
        console.log(`  ⚠️ MISMATCH: Expected ${tc.expectedIntent} with ${tc.expectedBranchCount} branches.`);
        console.log('  Branches:', JSON.stringify(decision.branches, null, 2));
      }
    } catch (err: any) {
      console.error(`  ❌ ERROR:`, err.message);
    }
  }

  console.log(`\n📊 LLM Decision Results: ${passed}/${TEST_CASES.length} PASSED`);
}

async function main() {
  await runLocalSqlBuilderTests();
  await runLocalLLMDecisionTests();
}

main().catch(console.error);
