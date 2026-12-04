import bcrypt from 'bcryptjs';
import { db } from './index.js';

async function seed() {
  console.log('--- Seeding Database ---');

  try {
    // 0. Ensure extensions & search_vector column exist
    await db.query(`
      CREATE EXTENSION IF NOT EXISTS postgis;
      CREATE EXTENSION IF NOT EXISTS vector;
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE EXTENSION IF NOT EXISTS unaccent;

      CREATE OR REPLACE FUNCTION immutable_unaccent(text)
        RETURNS text AS
      $func$
      SELECT public.unaccent('public.unaccent', $1)
      $func$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;

      ALTER TABLE listings 
      ADD COLUMN IF NOT EXISTS search_vector TSVECTOR GENERATED ALWAYS AS (
          setweight(to_tsvector('simple', immutable_unaccent(coalesce(title, ''))), 'A') ||
          setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
          setweight(to_tsvector('simple', immutable_unaccent(coalesce(address, ''))), 'B') ||
          setweight(to_tsvector('simple', coalesce(address, '')), 'B') ||
          setweight(to_tsvector('simple', immutable_unaccent(coalesce(description, ''))), 'C') ||
          setweight(to_tsvector('simple', coalesce(description, '')), 'C')
      ) STORED;

      CREATE INDEX IF NOT EXISTS idx_listings_search_vector ON listings USING GIN (search_vector);
    `);

    // 1. Create Users
    const passwordHash = await bcrypt.hash('123456', 10);

    const adminRes = await db.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id;`,
      ['admin@geoestate.com', passwordHash, 'Nguyễn Quản Trị (Admin)', 'ADMIN', '0901112222']
    );

    const sellerRes = await db.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id;`,
      ['seller@geoestate.com', passwordHash, 'Trần Môi Giới (Seller)', 'SELLER', '0903334444']
    );

    await db.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name;`,
      ['user@geoestate.com', passwordHash, 'Lê Khách Hàng (User)', 'END_USER', '0905556666']
    );

    const sellerId = sellerRes.rows[0].id;
    console.log('Users seeded successfully.');

    // 2. Create POIs (only if empty to preserve comprehensive POIs)
    const poiCountRes = await db.query('SELECT COUNT(*) FROM pois;');
    const poiCount = parseInt(poiCountRes.rows[0].count, 10);
    if (poiCount === 0) {
      const pois = [
        { name: 'Đại học Bách Khoa TP.HCM', category: 'SCHOOL', lat: 10.7725, lon: 106.6578 },
        { name: 'Đại học Khoa Học Tự Nhiên TP.HCM', category: 'SCHOOL', lat: 10.7632, lon: 106.6822 },
        { name: 'Bệnh viện Chợ Rẫy', category: 'HOSPITAL', lat: 10.7554, lon: 106.6601 },
        { name: 'Bệnh viện Từ Dũ', category: 'HOSPITAL', lat: 10.7686, lon: 106.6874 },
        { name: 'Bệnh viện Đại học Y Dược', category: 'HOSPITAL', lat: 10.7559, lon: 106.6657 },
        { name: 'Chợ Bến Thành', category: 'MARKET', lat: 10.7720, lon: 106.6983 },
        { name: 'Chợ Tân Bình', category: 'MARKET', lat: 10.7909, lon: 106.6534 },
        { name: 'Vincom Center Đồng Khởi', category: 'MALL', lat: 10.7778, lon: 106.7022 },
        { name: 'Landmark 81', category: 'MALL', lat: 10.7950, lon: 106.7218 },
        { name: 'Công viên Tao Đàn', category: 'PARK', lat: 10.7744, lon: 106.6926 },
        { name: 'Bến xe Miền Đông', category: 'BUS_STATION', lat: 10.8143, lon: 106.7118 },
      ];

      for (const p of pois) {
        await db.query(
          `INSERT INTO pois (name, category, location)
           VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326));`,
          [p.name, p.category, p.lon, p.lat]
        );
      }
      console.log(`Seeded ${pois.length} default POIs.`);
    } else {
      console.log(`ℹ️ POIs table already contains ${poiCount} entries. Skipping overwrite.`);
    }

    // 3. Create sample Listings (only if empty to preserve real scraped listings)
    const listingCountRes = await db.query('SELECT COUNT(*) FROM listings;');
    const listingCount = parseInt(listingCountRes.rows[0].count, 10);
    if (listingCount > 0) {
      console.log(`ℹ️ Listings table already contains ${listingCount} entries. Skipping sample overwrite.`);
      console.log('--- Seeding Completed Successfully ---');
      return;
    }

    const sampleListings = [
      {
        title: 'Căn hộ cao cấp 2PN Vinhomes Central Park view sông Sài Gòn',
        description: 'Chính chủ cần bán gấp căn hộ 2 phòng ngủ, 2 WC tại tòa Landmark 2 Vinhomes Central Park. Đầy đủ nội thất cao cấp nhập khẩu châu Âu, tầng cao thoáng mát, view trực diện sông Sài Gòn và công viên 14ha. Tiện ích nội khu đầy đủ: hồ bơi, gym, bệnh viện Vinmec, trường Vinschool. Sổ hồng chính chủ, sang tên ngay.',
        price: 5200000000,
        area: 79.5,
        bedrooms: 2,
        bathrooms: 2,
        property_type: 'APARTMENT',
        legal_status: 'SO_HONG',
        direction: 'DONG_NAM',
        address: '208 Nguyễn Hữu Cảnh, Phường 22, Bình Thạnh, TP.HCM',
        lat: 10.7935,
        lon: 106.7210,
        status: 'PUBLISHED',
        images: [
          { url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800', tag: 'LIVING_ROOM', is_thumb: true },
          { url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800', tag: 'BEDROOM', is_thumb: false },
          { url: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=800', tag: 'KITCHEN', is_thumb: false },
          { url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=800', tag: 'BATHROOM', is_thumb: false },
        ]
      },
      {
        title: 'Căn hộ Masteri Thảo Điền 2 phòng ngủ giá tốt gần ga Metro',
        description: 'Bán căn hộ Masteri Thảo Điền, Tháp T3, diện tích 68m2 gồm 2 phòng ngủ, 2 toilet. Nhà đã làm nội thất cơ bản, đang cho thuê 16 triệu/tháng. Vị trí đắc địa ngay mặt tiền Xa lộ Hà Nội, kết nối thẳng ga Metro An Phú, cách trung tâm Quận 1 chỉ 10 phút. Tiện ích ngoại khu gần siêu thị Mega Market, trường quốc tế BIS.',
        price: 3650000000,
        area: 68.0,
        bedrooms: 2,
        bathrooms: 2,
        property_type: 'APARTMENT',
        legal_status: 'SO_HONG',
        direction: 'DONG_BAC',
        address: '159 Xa Lộ Hà Nội, Phường Thảo Điền, TP. Thủ Đức, TP.HCM',
        lat: 10.8035,
        lon: 106.7410,
        status: 'PUBLISHED',
        images: [
          { url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800', tag: 'LIVING_ROOM', is_thumb: true },
          { url: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=800', tag: 'BEDROOM', is_thumb: false },
          { url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800', tag: 'KITCHEN', is_thumb: false },
        ]
      },
      {
        title: 'Nhà phố 3 tầng hẻm xe hơi đường Lý Thường Kiệt gần ĐH Bách Khoa',
        description: 'Cần bán gấp nhà phố 1 trệt 2 lầu đúc kiên cố, diện tích 4.2x14m (58m2). Hẻm nhựa 6m xe hơi ngủ trong nhà. Gồm 3 phòng ngủ rộng rãi, 3WC, sân thượng phơi đồ. Khu an ninh dân trí cao, cách cổng trường ĐH Bách Khoa chỉ 300m, gần Bệnh viện Chợ Rẫy và Bệnh viện Đại học Y Dược. Rất thuận tiện ở kết hợp kinh doanh hoặc cho sinh viên thuê.',
        price: 7800000000,
        area: 58.8,
        bedrooms: 3,
        bathrooms: 3,
        property_type: 'HOUSE',
        legal_status: 'SO_HONG',
        direction: 'NAM',
        address: '268 Lý Thường Kiệt, Phường 14, Quận 10, TP.HCM',
        lat: 10.7710,
        lon: 106.6590,
        status: 'PUBLISHED',
        images: [
          { url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800', tag: 'FACADE', is_thumb: true },
          { url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800', tag: 'LIVING_ROOM', is_thumb: false },
          { url: 'https://images.unsplash.com/photo-1540518614846-7ede433c4b49?w=800', tag: 'BEDROOM', is_thumb: false },
        ]
      },
      {
        title: 'Studio nhỏ xinh trung tâm Quận 1 gần Chợ Bến Thành',
        description: 'Chuyển định cư nước ngoài cần nhượng lại căn studio 35m2 ngay trung tâm Quận 1, cách Chợ Bến Thành 400m. Thiết kế phong cách Bắc Âu hiện đại, bàn giao full nội thất cao cấp. Rất thích hợp làm căn hộ dịch vụ Airbnb cho khách du lịch nước ngoài thuê với tỷ suất sinh lời cực cao.',
        price: 2950000000,
        area: 35.0,
        bedrooms: 1,
        bathrooms: 1,
        property_type: 'APARTMENT',
        legal_status: 'SO_HONG',
        direction: 'BAC',
        address: '88 Lê Lai, Phường Bến Thành, Quận 1, TP.HCM',
        lat: 10.7715,
        lon: 106.6970,
        status: 'PUBLISHED',
        images: [
          { url: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800', tag: 'LIVING_ROOM', is_thumb: true },
          { url: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=800', tag: 'BEDROOM', is_thumb: false },
        ]
      },
      {
        title: 'Căn hộ chung cư Hà Đô Centrosa 1PN+1 Quận 10 chờ duyệt',
        description: 'Bán căn hộ Hà Đô Centrosa 3/2 Quận 10. Diện tích 61m2 thiết kế 1PN+1 (có thể làm thêm 1 phòng làm việc hoặc phòng ngủ nhỏ). Nội thất bàn giao liền tường cao cấp từ chủ đầu tư. Khu phức hợp đẳng cấp nhất Quận 10 với hồ bơi vô cực tràn bờ, công viên cây xanh, trường mầm non quốc tế.',
        price: 4600000000,
        area: 61.0,
        bedrooms: 1,
        bathrooms: 1,
        property_type: 'APARTMENT',
        legal_status: 'HOP_DONG_MUA_BAN',
        direction: 'DONG',
        address: '200 Đường 3 Tháng 2, Phường 12, Quận 10, TP.HCM',
        lat: 10.7762,
        lon: 106.6775,
        status: 'PENDING',
        images: [
          { url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800', tag: 'LIVING_ROOM', is_thumb: true },
        ]
      },
      {
        title: 'Biệt thự Thảo Điền ven sông 300m2 sang trọng đẳng cấp',
        description: 'Biệt thự đơn lập Thảo Điền Quận 2, diện tích khuôn viên 300m2, diện tích sàn 550m2 gồm hầm, trệt, 2 lầu. Có hồ bơi riêng, sân vườn thoáng mát, garage để được 3 xe hơi. Pháp lý sổ hồng hoàn công đầy đủ.',
        price: 45000000000,
        area: 300.0,
        bedrooms: 5,
        bathrooms: 6,
        property_type: 'VILLA',
        legal_status: 'SO_HONG',
        direction: 'NAM',
        address: 'Nguyễn Văn Hưởng, Phường Thảo Điền, TP. Thủ Đức, TP.HCM',
        lat: 10.8105,
        lon: 106.7350,
        status: 'PUBLISHED',
        images: [
          { url: 'https://images.unsplash.com/photo-1613977257363-707ba9348227?w=800', tag: 'FACADE', is_thumb: true },
          { url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800', tag: 'LIVING_ROOM', is_thumb: false },
        ]
      }
    ];

    for (const item of sampleListings) {
      const listingRes = await db.query(
        `INSERT INTO listings (
          seller_id, title, description, price, area, bedrooms, bathrooms,
          property_type, legal_status, direction, address, location, status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, ST_SetSRID(ST_MakePoint($12, $13), 4326), $14)
        RETURNING id;`,
        [
          sellerId, item.title, item.description, item.price, item.area, item.bedrooms, item.bathrooms,
          item.property_type, item.legal_status, item.direction, item.address, item.lon, item.lat, item.status
        ]
      );
      const listingId = listingRes.rows[0].id;

      let idx = 0;
      for (const img of item.images) {
        await db.query(
          `INSERT INTO listing_images (listing_id, url, room_tag, is_thumbnail, order_index, blur_score, is_blurry)
           VALUES ($1, $2, $3, $4, $5, $6, $7);`,
          [listingId, img.url, img.tag, img.is_thumb, idx++, 150.0, false]
        );
      }
    }
    console.log(`Seeded ${sampleListings.length} listings with images.`);
    console.log('--- Seeding Completed Successfully ---');
  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    await db.pool.end();
  }
}

seed();
