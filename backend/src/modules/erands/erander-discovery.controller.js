import { getDatabasePool } from "../../config/database.js";

const CATEGORIES = new Set([
  "shopping", "delivery", "confidential", "pickup", "home_help",
  "personal_assistance", "business_support", "other",
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class DiscoveryError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(status, message) { throw new DiscoveryError(status, message); }
function normalize(value) { return String(value ?? "").trim(); }
function normalizeRoles(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim().toLowerCase());
  if (typeof value === "string") {
    try { const parsed = JSON.parse(value); if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim().toLowerCase()); } catch { return value.split(/[;,]/).map((item) => item.trim().toLowerCase()).filter(Boolean); }
  }
  return [];
}
function sendError(res, error) {
  if (error instanceof DiscoveryError) return res.status(error.status).json({ success: false, message: error.message });
  if (error?.code === "23503" || error?.code === "23514" || error?.code === "22P02") return res.status(400).json({ success: false, message: "Some discovery settings are invalid. Review the details and try again." });
  if (error?.code === "42P01") return res.status(503).json({ success: false, message: "The erander discovery migration has not been installed yet." });
  console.error("Erander discovery error:", error);
  return res.status(500).json({ success: false, message: "We couldn't complete this discovery request. Please try again." });
}
async function requireActiveErander(db, userId) {
  const result = await db.query(
    `SELECT id, user_roles, account_status FROM public.profiles WHERE id = $1 LIMIT 1`,
    [userId]
  );
  const profile = result.rows[0];
  if (!profile || profile.account_status !== "active" || !normalizeRoles(profile.user_roles).includes("erander")) {
    fail(403, "An active erander account is required.");
  }
  return profile;
}
function parseArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; } }
  return [];
}
function validTimezone(value) {
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(); return true; } catch { return false; }
}
function timeParts(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { day: days[map.weekday], minutes: Number(map.hour) * 60 + Number(map.minute) };
}
function scheduleMatches(schedules, scheduledFor, timezone) {
  if (!Array.isArray(schedules) || schedules.length === 0) return false;
  if (!scheduledFor) return true;
  const date = new Date(scheduledFor);
  if (Number.isNaN(date.getTime())) return false;
  const local = timeParts(date, timezone);
  return schedules.some((slot) => {
    if (!slot.is_available) return false;
    const start = Number(String(slot.start_time).slice(0, 2)) * 60 + Number(String(slot.start_time).slice(3, 5));
    const end = Number(String(slot.end_time).slice(0, 2)) * 60 + Number(String(slot.end_time).slice(3, 5));
    const day = Number(slot.day_of_week);
    if (start < end) return local.day === day && local.minutes >= start && local.minutes < end;
    // Overnight shifts belong to the day on which the shift started.
    const previousDay = (local.day + 6) % 7;
    return (local.day === day && local.minutes >= start) || (previousDay === day && local.minutes < end);
  });
}
function areaMatch(area, location) {
  const same = (a, b) => normalize(a).toLocaleLowerCase() === normalize(b).toLocaleLowerCase();
  const sameCity = same(area.country, location.country) && same(area.state, location.state) && same(area.city, location.city);
  if (location.latitude == null || location.longitude == null || area.latitude == null || area.longitude == null) {
    return { matches: sameCity, distanceKm: null };
  }
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const lat1 = toRadians(Number(location.latitude));
  const lat2 = toRadians(Number(area.latitude));
  const deltaLat = toRadians(Number(area.latitude) - Number(location.latitude));
  const deltaLng = toRadians(Number(area.longitude) - Number(location.longitude));
  const haversine = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  const distanceKm = 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  return { matches: sameCity || distanceKm <= Number(area.radius_km || 0), distanceKm: Number(distanceKm.toFixed(1)) };
}

export async function listAvailableErrandersForCustomer(req, res) {
  try {
    // Business sessions search on behalf of the business; the errand requester
    // is the customer party, and favourites come from the business list.
    const businessId = req.business?.business_id || null;
    let customerId = req.user?.id;
    const errandId = normalize(req.params.id);
    if (!customerId) fail(401, "Authentication is required.");
    if (!UUID.test(errandId)) fail(400, "The errand ID is invalid.");
    const db = getDatabasePool();
    const errandResult = await db.query(
      `SELECT id, requested_by, business_id, status, category, scheduled_for, location_snapshot
         FROM public.erands WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [errandId]
    );
    const errand = errandResult.rows[0];
    if (businessId) {
      if (!errand || errand.business_id !== businessId) fail(404, "This errand could not be found.");
      customerId = errand.requested_by;
    } else if (!errand || errand.requested_by !== customerId || errand.business_id) {
      fail(404, "This errand could not be found.");
    }
    if (!CATEGORIES.has(errand.category)) fail(400, "This errand has an unsupported category.");
    if (String(errand.status || '').toLowerCase() !== 'open') {
      fail(409, "Erander discovery is available before an erander has been assigned.");
    }
    const snapshot = typeof errand.location_snapshot === "string" ? JSON.parse(errand.location_snapshot) : (errand.location_snapshot || {});
    const latitude = req.query.latitude === undefined || req.query.latitude === "" ? null : Number(req.query.latitude);
    const longitude = req.query.longitude === undefined || req.query.longitude === "" ? null : Number(req.query.longitude);
    if ((latitude === null) !== (longitude === null) || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      fail(400, "The current-location coordinates are invalid.");
    }
    const location = {
      country: normalize(req.query.country || snapshot.country),
      state: normalize(req.query.state || snapshot.state),
      city: normalize(req.query.city || snapshot.city),
      latitude,
      longitude,
    };
    if ((!location.country || !location.state || !location.city) && latitude === null) fail(400, "The errand location is incomplete. Update the errand location before searching.");
    const search = normalize(req.query.search).slice(0, 80).toLowerCase();
    const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page || "1", 10) || 1));
    const limit = Math.max(1, Math.min(40, Number.parseInt(req.query.limit || "12", 10) || 12));

    const result = await db.query(
      `SELECT
         p.id AS erander_id, p.first_name, p.last_name, p.other_names,
         p.display_name, p.avatar_url, p.created_at AS member_since, p.last_seen_at,
         (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM public.user_reviews r WHERE r.reviewee_id = p.id AND r.reviewee_role = 'erander') AS rating,
         (SELECT COUNT(*)::int FROM public.user_reviews r WHERE r.reviewee_id = p.id AND r.reviewee_role = 'erander') AS review_count,
         (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (t.created_at - t.prev_at)) / 60)
            FROM (SELECT sender_id, created_at,
                         LAG(sender_id) OVER w AS prev_sender, LAG(created_at) OVER w AS prev_at
                    FROM public.erand_chat_messages
                   WHERE created_at > now() - interval '90 days'
                     AND chat_id IN (SELECT chat_id FROM public.erand_chat_messages WHERE sender_id = p.id)
                  WINDOW w AS (PARTITION BY chat_id ORDER BY created_at)) t
           WHERE t.sender_id = p.id AND t.prev_sender <> p.id) AS reply_minutes,
         dp.timezone, dp.timezone_confirmed, dp.location_last_confirmed_at, dp.response_reliability_score,
         dp.discovery_suspended_until,
         COALESCE((SELECT jsonb_agg(jsonb_build_object('category', sc.category) ORDER BY sc.category)
                   FROM public.erander_service_categories sc WHERE sc.erander_id = p.id), '[]'::jsonb) AS categories,
         COALESCE((SELECT jsonb_agg(jsonb_build_object(
                    'id', sa.id, 'label', sa.label, 'country', sa.country, 'state', sa.state,
                    'city', sa.city, 'neighbourhood', sa.neighbourhood,
                    'latitude', sa.latitude, 'longitude', sa.longitude, 'radius_km', sa.radius_km,
                    'is_primary', sa.is_primary, 'location_confirmed_at', sa.location_confirmed_at
                  ) ORDER BY sa.is_primary DESC, sa.city)
                   FROM public.erander_service_areas sa
                   WHERE sa.erander_id = p.id AND sa.is_active = true), '[]'::jsonb) AS service_areas,
         COALESCE((SELECT jsonb_agg(jsonb_build_object(
                    'day_of_week', av.day_of_week, 'start_time', av.start_time,
                    'end_time', av.end_time, 'is_available', av.is_available, 'timezone', av.timezone
                  ) ORDER BY av.day_of_week, av.start_time)
                   FROM public.erander_availability av WHERE av.erander_id = p.id AND av.is_available = true), '[]'::jsonb) AS availability,
         CASE WHEN $2::uuid IS NOT NULL
              THEN EXISTS (SELECT 1 FROM public.business_favorite_erranders bf WHERE bf.business_id = $2::uuid AND bf.erander_id = p.id)
              ELSE EXISTS (SELECT 1 FROM public.favorite_erranders f WHERE f.customer_id = $1 AND f.erander_id = p.id)
         END AS is_favorite
       FROM public.profiles p
       JOIN public.erander_discovery_profiles dp ON dp.erander_id = p.id
       WHERE p.account_status = 'active'
         AND p.id <> $1
         AND dp.profile_completed_at IS NOT NULL
         AND (dp.discovery_suspended_until IS NULL OR dp.discovery_suspended_until <= NOW())
       ORDER BY p.created_at DESC`,
      [customerId, businessId]
    );

    const candidates = result.rows.filter((row) => {
      const categories = parseArray(row.categories).map((item) => item.category);
      const areas = parseArray(row.service_areas);
      const availability = parseArray(row.availability);
      if (!categories.includes(errand.category)) return false;
      if (!areas.some((area) => areaMatch(area, location).matches)) return false;
      if (row.timezone_confirmed !== true || !validTimezone(row.timezone) || !scheduleMatches(availability, errand.scheduled_for, row.timezone)) return false;
      if (search) {
        const name = [row.display_name, row.first_name, row.last_name, row.other_names].filter(Boolean).join(" ").toLowerCase();
        if (!name.includes(search)) return false;
      }
      return true;
    }).map((row) => {
      const areas = parseArray(row.service_areas);
      const matchingAreas = areas.map((area) => ({ area, match: areaMatch(area, location) })).filter((entry) => entry.match.matches);
      const score = Number(row.response_reliability_score ?? 100);
      const locationFresh = row.location_last_confirmed_at && (Date.now() - new Date(row.location_last_confirmed_at).getTime()) <= 90 * 24 * 60 * 60 * 1000;
      const newcomerBoost = Date.now() - new Date(row.member_since).getTime() < 60 * 24 * 60 * 60 * 1000 ? 3 : 0;
      const rankScore = 50 + (locationFresh ? 15 : 0) + (score * 0.3) + newcomerBoost;
      return {
        erander_id: row.erander_id,
        name: row.display_name || [row.first_name, row.other_names, row.last_name].filter(Boolean).join(" ").trim() || "ERANDER member",
        avatar_url: row.avatar_url || null,
        member_since: row.member_since,
        categories: parseArray(row.categories).map((item) => item.category),
        service_areas: matchingAreas.map(({ area, match }) => ({
          id: area.id, label: area.label, country: area.country, state: area.state,
          city: area.city, neighbourhood: area.neighbourhood, radius_km: area.radius_km,
          is_primary: area.is_primary, distance_km: match.distanceKm,
        })),
        availability: parseArray(row.availability),
        location_last_confirmed_at: row.location_last_confirmed_at,
        location_is_recent: Boolean(locationFresh),
        is_favorite: row.is_favorite,
        rating: row.rating === null ? null : Number(row.rating),
        review_count: row.review_count,
        reply_minutes: row.reply_minutes === null ? null : Math.round(row.reply_minutes),
        last_seen_at: row.last_seen_at,
        _rank: rankScore,
      };
    }).sort((a, b) => b._rank - a._rank || String(a.name).localeCompare(String(b.name)));

    const total = candidates.length;
    const items = candidates.slice((page - 1) * limit, page * limit).map(({ _rank, ...item }) => item);
    return res.json({ success: true, data: {
      errand: { id: errand.id, category: errand.category, scheduled_for: errand.scheduled_for },
      location, erranders: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total },
    }});
  } catch (error) { return sendError(res, error); }
}

export async function getMyEranderDiscoverySettings(req, res) {
  try {
    const userId = req.user?.id;
    if (!userId) fail(401, "Authentication is required.");
    const db = getDatabasePool();
    await requireActiveErander(db, userId);
    const [profile, categories, areas, availability] = await Promise.all([
      db.query(`SELECT service_radius_km, timezone, timezone_confirmed, profile_completed_at, location_last_confirmed_at, discovery_suspended_until FROM public.erander_discovery_profiles WHERE erander_id = $1`, [userId]),
      db.query(`SELECT category FROM public.erander_service_categories WHERE erander_id = $1 ORDER BY category`, [userId]),
      db.query(`SELECT id, label, country, state, city, neighbourhood, latitude, longitude, radius_km, is_primary, is_active, location_confirmed_at FROM public.erander_service_areas WHERE erander_id = $1 ORDER BY is_primary DESC, id`, [userId]),
      db.query(`SELECT id, day_of_week, start_time, end_time, is_available, timezone FROM public.erander_availability WHERE erander_id = $1 ORDER BY day_of_week, start_time`, [userId]),
    ]);
    return res.json({ success: true, data: {
      profile: profile.rows[0] || { service_radius_km: 25, timezone: null, timezone_confirmed: false },
      categories: categories.rows.map((row) => row.category),
      service_areas: areas.rows,
      availability: availability.rows,
    }});
  } catch (error) { return sendError(res, error); }
}

export async function updateMyEranderDiscoverySettings(req, res) {
  const userId = req.user?.id;
  if (!userId) return sendError(res, new DiscoveryError(401, "Authentication is required."));
  const body = req.body || {};
  const categories = Array.isArray(body.categories) ? [...new Set(body.categories.map(normalize))] : null;
  const areas = Array.isArray(body.service_areas) ? body.service_areas : null;
  const availability = Array.isArray(body.availability) ? body.availability : null;
  const timezone = normalize(body.timezone);
  const radius = Number(body.service_radius_km ?? 25);
  if (!timezone || !validTimezone(timezone)) return sendError(res, new DiscoveryError(400, "Choose and confirm your local IANA time zone."));
  if (!Number.isFinite(radius) || radius <= 0 || radius > 500) return sendError(res, new DiscoveryError(400, "Service radius must be between 1 and 500 kilometres."));
  if (!categories || !categories.length || categories.some((category) => !CATEGORIES.has(category))) return sendError(res, new DiscoveryError(400, "Select at least one valid errand category."));
  if (!areas || !areas.length || areas.length > 20) return sendError(res, new DiscoveryError(400, "Add at least one service area (up to 20)."));
  if (!availability || !availability.length || availability.length > 21) return sendError(res, new DiscoveryError(400, "Add at least one availability period."));
  for (const area of areas) {
    if (!normalize(area.country) || !normalize(area.state) || !normalize(area.city)) return sendError(res, new DiscoveryError(400, "Every service area needs a country, state and city."));
    const lat = area.latitude === "" || area.latitude == null ? null : Number(area.latitude);
    const lng = area.longitude === "" || area.longitude == null ? null : Number(area.longitude);
    if ((lat === null) !== (lng === null) || (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180))) return sendError(res, new DiscoveryError(400, "A service area's coordinates are invalid."));
  }
  for (const slot of availability) {
    if (!Number.isInteger(Number(slot.day_of_week)) || Number(slot.day_of_week) < 0 || Number(slot.day_of_week) > 6 || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(slot.start_time)) || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(slot.end_time)) || String(slot.start_time).slice(0, 5) === String(slot.end_time).slice(0, 5)) return sendError(res, new DiscoveryError(400, "Check each availability day and time. Start and end times must differ."));
  }
  const weeklyWindows = availability.map((slot) => {
    const toMinutes = (value) => Number(String(value).slice(0, 2)) * 60 + Number(String(value).slice(3, 5));
    const start = Number(slot.day_of_week) * 1440 + toMinutes(slot.start_time);
    let end = Number(slot.day_of_week) * 1440 + toMinutes(slot.end_time);
    if (end <= start) end += 1440;
    return { start, end };
  });
  for (let left = 0; left < weeklyWindows.length; left += 1) {
    for (let right = left + 1; right < weeklyWindows.length; right += 1) {
      const a = weeklyWindows[left];
      const b = weeklyWindows[right];
      const overlaps = [-10080, 0, 10080].some((offset) => Math.max(a.start, b.start + offset) < Math.min(a.end, b.end + offset));
      if (overlaps) return sendError(res, new DiscoveryError(400, "Working-hours periods cannot overlap. Adjust the affected days or times."));
    }
  }
  const db = getDatabasePool();
  const client = await db.connect();
  try {
    await requireActiveErander(client, userId);
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO public.erander_discovery_profiles (erander_id, service_radius_km, timezone, timezone_confirmed, location_last_confirmed_at, updated_at)
       VALUES ($1, $2, $3, true, NOW(), NOW())
       ON CONFLICT (erander_id) DO UPDATE SET service_radius_km = EXCLUDED.service_radius_km,
         timezone = EXCLUDED.timezone, timezone_confirmed = true, location_last_confirmed_at = NOW(), updated_at = NOW()`,
      [userId, radius, timezone]
    );
    await client.query(`DELETE FROM public.erander_service_categories WHERE erander_id = $1`, [userId]);
    for (const category of categories) await client.query(`INSERT INTO public.erander_service_categories (erander_id, category) VALUES ($1, $2)`, [userId, category]);
    await client.query(`DELETE FROM public.erander_service_areas WHERE erander_id = $1`, [userId]);
    const requestedPrimaryIndex = areas.findIndex((area) => Boolean(area.is_primary));
    const primaryAreaIndex = requestedPrimaryIndex >= 0 ? requestedPrimaryIndex : 0;
    for (let index = 0; index < areas.length; index += 1) {
      const area = areas[index];
      await client.query(
        `INSERT INTO public.erander_service_areas
          (erander_id, label, country, state, city, neighbourhood, latitude, longitude, radius_km, is_primary, is_active, location_confirmed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,NOW())`,
        [userId, normalize(area.label) || `Service area ${index + 1}`, normalize(area.country), normalize(area.state), normalize(area.city), normalize(area.neighbourhood) || null,
          area.latitude === "" || area.latitude == null ? null : Number(area.latitude), area.longitude === "" || area.longitude == null ? null : Number(area.longitude),
          Number(area.radius_km || radius), index === primaryAreaIndex]
      );
    }
    await client.query(`DELETE FROM public.erander_availability WHERE erander_id = $1`, [userId]);
    for (const slot of availability) {
      await client.query(
        `INSERT INTO public.erander_availability (erander_id, day_of_week, start_time, end_time, is_available, timezone)
         VALUES ($1,$2,$3,$4,true,$5)`,
        [userId, Number(slot.day_of_week), String(slot.start_time).slice(0, 8), String(slot.end_time).slice(0, 8), timezone]
      );
    }
    const completeness = categories.length > 0 && areas.length > 0 && availability.length > 0;
    await client.query(`UPDATE public.erander_discovery_profiles SET profile_completed_at = CASE WHEN $2 THEN COALESCE(profile_completed_at, NOW()) ELSE NULL END, updated_at = NOW() WHERE erander_id = $1`, [userId, completeness]);
    await client.query("COMMIT");
    return res.json({ success: true, message: "Your service areas, categories and availability have been updated.", data: { profile_completed: completeness } });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    return sendError(res, error);
  } finally { client.release(); }
}
