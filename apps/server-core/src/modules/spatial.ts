import { Router, Request, Response } from 'express';
import { db } from '../db/index.js';

export const spatialRouter = Router();

// User Story 4.2: Spatial Search within radius X meters
spatialRouter.get('/radius', async (req: Request, res: Response) => {
  try {
    const { lat, lon, radius = 3000 } = req.query;

    if (lat == null || lon == null) {
      return res.status(400).json({ error: 'lat and lon are required' });
    }

    const latitude = Number(lat);
    const longitude = Number(lon);
    const radiusMeters = Number(radius);

    const sql = `
      SELECT 
        l.id, l.title, l.description, 
        l.price::numeric as price, l.area::numeric as area, 
        l.bedrooms, l.bathrooms, l.property_type as "propertyType", 
        l.address,
        ST_Y(l.location::geometry) as latitude,
        ST_X(l.location::geometry) as longitude,
        ROUND(ST_Distance(l.location::geography, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)) as "distanceMeters",
        COALESCE(
          (SELECT img.url FROM listing_images img WHERE img.listing_id = l.id AND img.is_thumbnail = true LIMIT 1),
          (SELECT img.url FROM listing_images img WHERE img.listing_id = l.id LIMIT 1)
        ) as "thumbnailUrl"
      FROM listings l
      WHERE l.status = 'PUBLISHED'
        AND ST_DWithin(l.location::geography, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)
      ORDER BY "distanceMeters" ASC;
    `;

    const queryRes = await db.query(sql, [longitude, latitude, radiusMeters]);

    return res.json({
      center: { latitude, longitude },
      radiusMeters,
      count: queryRes.rows.length,
      listings: queryRes.rows
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// Viewport Spatial Search within bounding box (minLat, minLon, maxLat, maxLon)
spatialRouter.get('/bounds', async (req: Request, res: Response) => {
  try {
    const { minLat, minLon, maxLat, maxLon, limit = 1000 } = req.query;

    if (minLat == null || minLon == null || maxLat == null || maxLon == null) {
      return res.status(400).json({ error: 'minLat, minLon, maxLat, maxLon are required' });
    }

    const southWestLon = Math.min(Number(minLon), Number(maxLon));
    const southWestLat = Math.min(Number(minLat), Number(maxLat));
    const northEastLon = Math.max(Number(minLon), Number(maxLon));
    const northEastLat = Math.max(Number(minLat), Number(maxLat));

    const sql = `
      SELECT 
        l.id, l.title, l.description, 
        l.price::numeric as price, l.area::numeric as area, 
        l.bedrooms, l.bathrooms, l.property_type as "propertyType", 
        l.address,
        ST_Y(l.location::geometry) as latitude,
        ST_X(l.location::geometry) as longitude,
        COALESCE(
          (SELECT img.url FROM listing_images img WHERE img.listing_id = l.id AND img.is_thumbnail = true LIMIT 1),
          (SELECT img.url FROM listing_images img WHERE img.listing_id = l.id LIMIT 1)
        ) as "thumbnailUrl"
      FROM listings l
      WHERE l.status = 'PUBLISHED'
        AND l.location && ST_MakeEnvelope($1, $2, $3, $4, 4326)
      ORDER BY l.created_at DESC
      LIMIT $5;
    `;

    const queryRes = await db.query(sql, [southWestLon, southWestLat, northEastLon, northEastLat, Math.min(Number(limit), 2000)]);

    return res.json({
      bounds: { southWestLat, southWestLon, northEastLat, northEastLon },
      count: queryRes.rows.length,
      listings: queryRes.rows
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// All POIs or by category
spatialRouter.get('/pois', async (req: Request, res: Response) => {
  try {
    const { category } = req.query;
    let sql = `
      SELECT 
        id, name, category,
        ST_Y(location::geometry) as latitude,
        ST_X(location::geometry) as longitude
      FROM pois
    `;
    const params: any[] = [];

    if (category) {
      sql += ` WHERE category = $1`;
      params.push(category);
    }

    const queryRes = await db.query(sql, params);
    return res.json({ pois: queryRes.rows });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});
