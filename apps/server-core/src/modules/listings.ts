import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../db/index.js';
import { authenticate, authorize, getJwtSecret } from '../middleware/auth.js';
import { getEmbedding } from '../services/openrouter.js';

async function triggerEmbedding(listingId: string) {
  try {
    const r = await db.query(
      `SELECT id, title, description, price, area, bedrooms, bathrooms, 
              property_type, legal_status, direction, address 
       FROM listings WHERE id = $1;`,
      [listingId]
    );
    if (r.rows.length === 0) return;
    const row = r.rows[0];
    const priceTy = row.price ? `${(parseFloat(row.price) / 1e9).toFixed(2)} Tỷ VNĐ` : '';
    const descSnippet = (row.description || '').split(/\s+/).slice(0, 50).join(' ');
    const text = `Tiêu đề: ${row.title}. Loại: ${row.property_type}. Giá: ${priceTy}. Diện tích: ${row.area}m². Phòng ngủ: ${row.bedrooms} PN, ${row.bathrooms} WC. Pháp lý: ${row.legal_status}. Hướng: ${row.direction || 'Đang cập nhật'}. Vị trí: ${row.address}. Mô tả: ${descSnippet}`;

    const emb = await getEmbedding(text);
    if (emb) {
      await db.query('UPDATE listings SET embedding = $1::vector WHERE id = $2;', [
        `[${emb.join(',')}]`,
        listingId,
      ]);
      console.log(`[Listing Embed Success] Vector generated internally for listing ${listingId}`);
    }
  } catch (err: any) {
    console.error(`[Listing Embed Error] Failed for ${listingId}:`, err.message);
  }
}

function getAuthUser(req: Request): { user: any | null; error?: string } {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return { user: null, error: 'NO_HEADER' };
  }
  if (!authHeader.startsWith('Bearer ')) {
    return { user: null, error: 'MALFORMED_HEADER' };
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as any;
    return { user: decoded };
  } catch (err: any) {
    console.warn(`[Listings getAuthUser] Token verification failed (${err.name}): ${err.message}`);
    return { user: null, error: err.name || 'INVALID_TOKEN' };
  }
}

export const listingRouter = Router();

// Public / Filtered Listing list (User Story 1.3)
listingRouter.get('/', async (req: Request, res: Response) => {
  try {
    const {
      status,
      minPrice,
      maxPrice,
      minArea,
      maxArea,
      bedrooms,
      propertyType,
      sellerId,
      ids,
      page = 1,
      limit = 12
    } = req.query;

    const offset = (Number(page) - 1) * Number(limit);
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (ids) {
      const idList = Array.isArray(ids)
        ? ids.map(String)
        : String(ids).split(',').map((s) => s.trim()).filter(Boolean);
      if (idList.length > 0) {
        conditions.push(`l.id = ANY($${paramIndex++}::uuid[])`);
        params.push(idList);
      }
    }

    const { user, error: authError } = getAuthUser(req);

    const isOwnerSeller = user?.role === 'SELLER' && sellerId && user?.id === sellerId;

    if (status === 'ALL') {
      if (user?.role !== 'ADMIN' && !isOwnerSeller) {
        conditions.push(`l.status = 'PUBLISHED'`);
      }
      // If admin or owner seller querying their own listings, all statuses allowed
    } else if (status && status !== 'PUBLISHED') {
      if (!user) {
        return res.status(401).json({
          error: authError === 'TokenExpiredError'
            ? 'Unauthorized: Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
            : 'Unauthorized: Bạn cần đăng nhập để xem danh sách tin đăng ở trạng thái này.',
          code: authError || 'UNAUTHORIZED'
        });
      }

      if (user.role !== 'ADMIN' && !isOwnerSeller) {
        return res.status(403).json({
          error: 'Forbidden: Bạn không có quyền xem danh sách tin đăng ở trạng thái này.'
        });
      }
      conditions.push(`l.status = $${paramIndex++}`);
      params.push(status);
    } else {
      conditions.push(`l.status = 'PUBLISHED'`);
    }

    if (sellerId) {
      conditions.push(`l.seller_id = $${paramIndex++}`);
      params.push(sellerId);
    }

    if (minPrice) {
      conditions.push(`l.price >= $${paramIndex++}`);
      params.push(Number(minPrice));
    }

    if (maxPrice) {
      conditions.push(`l.price <= $${paramIndex++}`);
      params.push(Number(maxPrice));
    }

    if (minArea) {
      conditions.push(`l.area >= $${paramIndex++}`);
      params.push(Number(minArea));
    }

    if (maxArea) {
      conditions.push(`l.area <= $${paramIndex++}`);
      params.push(Number(maxArea));
    }

    if (bedrooms) {
      conditions.push(`l.bedrooms = $${paramIndex++}`);
      params.push(Number(bedrooms));
    }

    if (propertyType) {
      conditions.push(`l.property_type = $${paramIndex++}`);
      params.push(propertyType);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT 
        l.id, l.seller_id as "sellerId", l.title, l.description, 
        l.price::numeric as price, l.area::numeric as area, 
        l.bedrooms, l.bathrooms, l.property_type as "propertyType", 
        l.legal_status as "legalStatus", l.direction, l.address,
        ST_Y(l.location::geometry) as latitude,
        ST_X(l.location::geometry) as longitude,
        l.status, l.rejection_reason as "rejectionReason",
        l.created_at as "createdAt", l.updated_at as "updatedAt",
        (SELECT img.url FROM listing_images img WHERE img.listing_id = l.id AND img.is_thumbnail = true LIMIT 1) as thumbnail_url,
        (SELECT img.url FROM listing_images img WHERE img.listing_id = l.id AND img.is_thumbnail = true LIMIT 1) as "thumbnailUrl",
        u.full_name as "sellerName", u.phone as "sellerPhone",
        (SELECT COUNT(*)::int FROM pois p WHERE ST_DWithin(p.location::geography, l.location::geography, 3000)) as "nearbyPoiCount",
        (
          SELECT json_agg(np) FROM (
            SELECT DISTINCT ON (p.category)
              p.category,
              p.name,
              ROUND(ST_Distance(l.location::geography, p.location::geography))::int as distance_meters
            FROM pois p
            WHERE ST_DWithin(p.location::geography, l.location::geography, 3000)
            ORDER BY p.category, ST_Distance(l.location::geography, p.location::geography) ASC
            LIMIT 6
          ) np
        ) as nearest_pois,
        COALESCE(
          json_agg(
            json_build_object(
              'id', img.id,
              'url', img.url,
              'roomTag', img.room_tag,
              'isThumbnail', img.is_thumbnail,
              'blurScore', img.blur_score,
              'isBlurry', img.is_blurry,
              'orderIndex', img.order_index
            ) ORDER BY img.is_thumbnail DESC, img.order_index ASC
          ) FILTER (WHERE img.id IS NOT NULL), '[]'
        ) as images
      FROM listings l
      LEFT JOIN users u ON l.seller_id = u.id
      LEFT JOIN listing_images img ON l.id = img.listing_id
      ${whereClause}
      GROUP BY l.id, u.full_name, u.phone
      ORDER BY l.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(Number(limit), offset);

    const countSql = `SELECT COUNT(*) FROM listings l ${whereClause}`;
    const [listRes, countRes] = await Promise.all([
      db.query(sql, params),
      db.query(countSql, params.slice(0, paramIndex - 3))
    ]);

    const total = parseInt(countRes.rows[0].count, 10);

    return res.json({
      data: listRes.rows,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit))
      }
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Listing Detail + nearby POIs (User Story 1.3 & 4.3)
listingRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const detailSql = `
      SELECT 
        l.id, l.seller_id as "sellerId", l.title, l.description, 
        l.price::numeric as price, l.area::numeric as area, 
        l.bedrooms, l.bathrooms, l.property_type as "propertyType", 
        l.legal_status as "legalStatus", l.direction, l.address,
        ST_Y(l.location::geometry) as latitude,
        ST_X(l.location::geometry) as longitude,
        l.status, l.rejection_reason as "rejectionReason",
        l.created_at as "createdAt", l.updated_at as "updatedAt",
        u.full_name as "sellerName", u.phone as "sellerPhone", u.email as "sellerEmail",
        COALESCE(
          json_agg(
            json_build_object(
              'id', img.id,
              'url', img.url,
              'roomTag', img.room_tag,
              'isThumbnail', img.is_thumbnail,
              'blurScore', img.blur_score,
              'isBlurry', img.is_blurry,
              'orderIndex', img.order_index
            ) ORDER BY img.is_thumbnail DESC, img.order_index ASC
          ) FILTER (WHERE img.id IS NOT NULL), '[]'
        ) as images
      FROM listings l
      LEFT JOIN users u ON l.seller_id = u.id
      LEFT JOIN listing_images img ON l.id = img.listing_id
      WHERE l.id = $1
      GROUP BY l.id, u.full_name, u.phone, u.email
    `;

    const detailRes = await db.query(detailSql, [id]);
    if (detailRes.rows.length === 0) {
      return res.status(404).json({ error: 'Listing not found' });
    }

    const listing = detailRes.rows[0];

    // Access control: If listing is NOT published, only ADMIN or the owner SELLER can view it
    if (listing.status !== 'PUBLISHED') {
      const { user } = getAuthUser(req);
      const isAuthorized = user?.role === 'ADMIN' || (user?.role === 'SELLER' && user?.id === listing.sellerId);

      if (!isAuthorized) {
        return res.status(403).json({
          error: 'Forbidden: Tin đăng đang ở trạng thái chờ duyệt (PENDING) hoặc đã bị ẩn, không thể truy cập công khai.'
        });
      }
    }

    // POIs within dynamic radius (User Story 4.3)
    const radiusMeters = Math.min(Math.max(Number(req.query.radius) || 3000, 500), 10000);

    const poiSql = `
      SELECT 
        p.id, p.name, p.category,
        ST_Y(p.location::geometry) as latitude,
        ST_X(p.location::geometry) as longitude,
        ROUND(ST_Distance(p.location::geography, l.location::geography)) as "distanceMeters"
      FROM pois p, (SELECT location FROM listings WHERE id = $1) l
      WHERE ST_DWithin(p.location::geography, l.location::geography, $2)
      ORDER BY "distanceMeters" ASC
      LIMIT 20;
    `;

    const poiRes = await db.query(poiSql, [id, radiusMeters]);

    return res.json({
      listing,
      radiusMeters,
      nearbyPois: poiRes.rows
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Create Listing (User Story 1.1 & 4.1)
listingRouter.post('/', authenticate, async (req: Request, res: Response) => {
  const client = await db.pool.connect();
  try {
    const user = req.user!;
    const {
      title, description, price, area, bedrooms = 1, bathrooms = 1,
      propertyType = 'APARTMENT', legalStatus = 'SO_HONG', direction,
      address, latitude, longitude, images = [],
      photoCompletenessScore
    } = req.body;

    // SEC-02 Fix: Sellers can NEVER self-publish. Status is strictly PENDING.
    const finalStatus = (user.role === 'ADMIN' && req.body.status) ? req.body.status : 'PENDING';
    const completenessScore = photoCompletenessScore != null ? Math.min(100, Math.max(0, Number(photoCompletenessScore))) : 50;

    if (!title || !description || !price || !area || !address || latitude == null || longitude == null) {
      return res.status(400).json({ error: 'Missing required fields (title, price, area, address, coordinates)' });
    }

    await client.query('BEGIN');

    const insertRes = await client.query(
      `INSERT INTO listings (
        seller_id, title, description, price, area, bedrooms, bathrooms,
        property_type, legal_status, direction, address, location, status,
        photo_completeness_score
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, ST_SetSRID(ST_MakePoint($12, $13), 4326), $14, $15)
      RETURNING id;`,
      [
        user.id, title, description, price, area, bedrooms, bathrooms,
        propertyType, legalStatus, direction, address, longitude, latitude, finalStatus,
        completenessScore
      ]
    );

    const listingId = insertRes.rows[0].id;

    if (Array.isArray(images) && images.length > 0) {
      // Strictly determine exactly ONE thumbnail index
      const explicitThumbIndex = images.findIndex((img: any) => Boolean(img.isThumbnail));
      const chosenThumbIndex = explicitThumbIndex !== -1 ? explicitThumbIndex : 0;

      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        const isThumbnail = (i === chosenThumbIndex);
        await client.query(
          `INSERT INTO listing_images (listing_id, url, room_tag, is_thumbnail, order_index, blur_score, is_blurry)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            listingId,
            img.url,
            img.roomTag || 'OTHER',
            isThumbnail,
            img.orderIndex ?? i,
            img.blurScore || 100,
            img.isBlurry || false
          ]
        );
      }
    }

    await client.query('COMMIT');

    // Trigger async vector embedding generation (liquid/lfm-2.5-embedding-350m:free)
    triggerEmbedding(listingId);

    return res.status(201).json({ id: listingId, message: 'Listing created successfully' });
  } catch (err: any) {
    await client.query('ROLLBACK');
    return res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Update Listing Status (Approve / Reject / Unpublish / Publish-again) (User Story 1.2)
listingRouter.patch('/:id/status', authenticate, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const { status, rejectionReason } = req.body;

    if (!['PUBLISHED', 'REJECTED', 'HIDDEN', 'PENDING'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const check = await db.query('SELECT seller_id, status FROM listings WHERE id = $1', [id]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Listing not found' });
    const currentListing = check.rows[0];

    // RBAC:
    // Admin has full power: can set any status.
    // Seller can only set 'HIDDEN' (unpublish/tạm gỡ) or 'PENDING' (gửi duyệt lại) for their OWN listing.
    if (user.role !== 'ADMIN') {
      if (currentListing.seller_id !== user.id) {
        return res.status(403).json({ error: 'Forbidden: Bạn chỉ có thể thao tác với tin đăng của chính mình.' });
      }
      if (!['HIDDEN', 'PENDING'].includes(status)) {
        return res.status(403).json({ error: 'Forbidden: Môi giới chỉ có quyền Gỡ tin (HIDDEN) hoặc Gửi duyệt lại (PENDING).' });
      }
    }

    const updateRes = await db.query(
      `UPDATE listings 
       SET status = $1, rejection_reason = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING id, status, rejection_reason as "rejectionReason"`,
      [status, rejectionReason || null, id]
    );

    if (status === 'PUBLISHED') {
      triggerEmbedding(id as string);
    }

    return res.json({ listing: updateRes.rows[0], message: `Trạng thái tin đăng đã cập nhật thành ${status}` });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Update Listing (User Story 1.1)
listingRouter.put('/:id', authenticate, async (req: Request, res: Response) => {
  const client = await db.pool.connect();
  try {
    const user = req.user!;
    const { id } = req.params;
    const body = req.body;

    const check = await client.query('SELECT seller_id, status FROM listings WHERE id = $1', [id]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Listing not found' });
    const currentListing = check.rows[0];

    if (currentListing.seller_id !== user.id && user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: Bạn không có quyền chỉnh sửa tin đăng này.' });
    }

    const {
      title, description, price, area, bedrooms, bathrooms,
      propertyType, legalStatus, direction, address, latitude, longitude, status, images
    } = body;

    // RBAC: If Seller edits a PUBLISHED listing, revert to PENDING
    let nextStatus: string | null = null;
    if (user.role === 'ADMIN') {
      nextStatus = status || null;
    } else {
      if (currentListing.status === 'PUBLISHED') {
        nextStatus = 'PENDING';
      }
    }

    await client.query('BEGIN');

    await client.query(
      `UPDATE listings 
      SET 
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        price = COALESCE($3, price),
        area = COALESCE($4, area),
        bedrooms = COALESCE($5, bedrooms),
        bathrooms = COALESCE($6, bathrooms),
        property_type = COALESCE($7, property_type),
        legal_status = COALESCE($8, legal_status),
        direction = COALESCE($9, direction),
        address = COALESCE($10, address),
        location = CASE WHEN $11::numeric IS NOT NULL AND $12::numeric IS NOT NULL 
                        THEN ST_SetSRID(ST_MakePoint($12, $11), 4326) 
                        ELSE location END,
        status = COALESCE($13, status),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $14`,
      [title, description, price, area, bedrooms, bathrooms, propertyType, legalStatus, direction, address, latitude, longitude, nextStatus, id]
    );

    // If images array is provided in update payload, replace images cleanly
    if (Array.isArray(images)) {
      await client.query('DELETE FROM listing_images WHERE listing_id = $1', [id]);

      if (images.length > 0) {
        const explicitThumbIndex = images.findIndex((img: any) => Boolean(img.isThumbnail));
        const chosenThumbIndex = explicitThumbIndex !== -1 ? explicitThumbIndex : 0;

        for (let i = 0; i < images.length; i++) {
          const img = images[i];
          const isThumbnail = (i === chosenThumbIndex);
          await client.query(
            `INSERT INTO listing_images (listing_id, url, room_tag, is_thumbnail, order_index, blur_score, is_blurry)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              id,
              img.url,
              img.roomTag || 'OTHER',
              isThumbnail,
              img.orderIndex ?? i + 1,
              img.blurScore || 100,
              img.isBlurry || false
            ]
          );
        }
      }
    }

    await client.query('COMMIT');

    // Trigger re-embedding
    triggerEmbedding(id as string);

    return res.json({ 
      message: 'Cập nhật tin đăng thành công!', 
      statusRevertedToPending: user.role !== 'ADMIN' && currentListing.status === 'PUBLISHED' 
    });
  } catch (err: any) {
    await client.query('ROLLBACK');
    return res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Hard Delete Listing (User Story 1.1)
listingRouter.delete('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { id } = req.params;

    const check = await db.query('SELECT seller_id, title FROM listings WHERE id = $1', [id]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Listing not found' });
    if (check.rows[0].seller_id !== user.id && user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Forbidden: Bạn không có quyền xóa tin đăng này.' });
    }

    // Hard delete from database (CASCADE removes images and pois references)
    await db.query(`DELETE FROM listings WHERE id = $1`, [id]);
    return res.json({ message: 'Tin đăng đã được xóa hoàn toàn khỏi hệ thống.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});
