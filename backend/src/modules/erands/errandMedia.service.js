import { supabaseAdmin } from "../../config/supabase.js";

export const ERRAND_MEDIA_BUCKET = "errand-media";

const SIGNED_URL_EXPIRY = 3600;

let missingMediaTableWarningShown = false;

function isMissingMediaTable(error) {
  return (
    error?.code === "42P01" &&
    String(error?.message || "").includes("erand_media_attachments")
  );
}

function warnMissingMediaTableOnce() {
  if (missingMediaTableWarningShown) return;

  missingMediaTableWarningShown = true;

  console.warn(
    "ERANDER media attachments table is missing. Errand and offer details will load without images until backend/database/migrations/20261119_erand_media_attachments.sql is applied."
  );
}

/**
 * Generates signed URLs for media attachment rows.
 *
 * The bucket is private, so storage paths must never be returned
 * directly as frontend image URLs.
 */
async function signRows(rows) {
  if (!supabaseAdmin || !rows.length) {
    return [];
  }

  const signed = await Promise.all(
    rows.map(async (row) => {
      try {
        const { data, error } = await supabaseAdmin.storage
          .from(ERRAND_MEDIA_BUCKET)
          .createSignedUrl(row.storage_path, SIGNED_URL_EXPIRY);

        if (error || !data?.signedUrl) {
          console.error(
            "Unable to sign errand media:",
            error?.message || "No signed URL returned."
          );

          return null;
        }

        return {
          id: row.id,
          errand_id: row.errand_id,
          offer_id: row.offer_id,
          media_scope: row.media_scope,
          attachment_purpose: row.attachment_purpose || "general",
          erand_item_id: row.erand_item_id || null,
          version_number: row.version_number,
          original_filename: row.original_filename,
          mime_type: row.mime_type,
          size_bytes: row.size_bytes,
          created_at: row.created_at,
          url: data.signedUrl,
        };
      } catch (error) {
        console.error(
          "Unable to create a signed errand media URL:",
          error?.message || error
        );

        return null;
      }
    })
  );

  return signed.filter(Boolean);
}

/**
 * Retrieves and signs media for one errand or one offer.
 */
export async function getSignedMediaForEntity(
  database,
  { errandId = null, offerId = null } = {}
) {
  if (!supabaseAdmin || (!errandId && !offerId)) {
    return [];
  }

  let result;

  try {
    result = await database.query(
      `
        SELECT
          id,
          errand_id,
          offer_id,
          media_scope,
          attachment_purpose,
          erand_item_id,
          version_number,
          original_filename,
          mime_type,
          size_bytes,
          created_at,
          storage_path
        FROM public.erand_media_attachments
        WHERE ($1::uuid IS NULL OR errand_id = $1)
          AND CASE
                WHEN $2::uuid IS NOT NULL
                THEN offer_id = $2
                ELSE media_scope = 'errand'
              END
        ORDER BY created_at ASC
      `,
      [errandId, offerId]
    );
  } catch (error) {
    if (!isMissingMediaTable(error)) {
      throw error;
    }

    warnMissingMediaTableOnce();

    return [];
  }

  return signRows(result.rows);
}

/**
 * Retrieves and signs errand images for multiple errands in one query.
 *
 * Returns:
 * Map {
 *   errandId: [signedAttachment, signedAttachment]
 * }
 *
 * Only customer-uploaded errand images are included.
 * Offer attachments are deliberately excluded.
 */
export async function getSignedMediaForErrands(
  database,
  errandIds = []
) {
  if (
    !supabaseAdmin ||
    !Array.isArray(errandIds) ||
    errandIds.length === 0
  ) {
    return new Map(errandIds.map((id) => [id, []]));
  }

  const grouped = new Map(
    errandIds.map((id) => [id, []])
  );

  let result;

  try {
    result = await database.query(
      `
        SELECT
          id,
          errand_id,
          offer_id,
          media_scope,
          attachment_purpose,
          erand_item_id,
          version_number,
          original_filename,
          mime_type,
          size_bytes,
          created_at,
          storage_path
        FROM public.erand_media_attachments
        WHERE errand_id = ANY($1::uuid[])
          AND media_scope = 'errand'
          AND attachment_purpose = 'general'
          AND offer_id IS NULL
        ORDER BY created_at ASC, id ASC
      `,
      [errandIds]
    );
  } catch (error) {
    if (!isMissingMediaTable(error)) {
      throw error;
    }

    warnMissingMediaTableOnce();

    return grouped;
  }

  const signedMedia = await signRows(result.rows);

  for (const attachment of signedMedia) {
    if (!grouped.has(attachment.errand_id)) {
      grouped.set(attachment.errand_id, []);
    }

    grouped.get(attachment.errand_id).push(attachment);
  }

  return grouped;
}

/**
 * Retrieves and signs images for multiple offers in one query.
 */
export async function getSignedMediaForOffers(
  database,
  offerIds = []
) {
  if (
    !supabaseAdmin ||
    !Array.isArray(offerIds) ||
    offerIds.length === 0
  ) {
    return new Map(
      offerIds.map((id) => [id, []])
    );
  }

  let result;

  try {
    result = await database.query(
      `
        SELECT
          id,
          errand_id,
          offer_id,
          media_scope,
          attachment_purpose,
          erand_item_id,
          version_number,
          original_filename,
          mime_type,
          size_bytes,
          created_at,
          storage_path
        FROM public.erand_media_attachments
        WHERE offer_id = ANY($1::uuid[])
          AND media_scope = 'offer'
        ORDER BY created_at ASC, id ASC
      `,
      [offerIds]
    );
  } catch (error) {
    if (!isMissingMediaTable(error)) {
      throw error;
    }

    warnMissingMediaTableOnce();

    return new Map(
      offerIds.map((id) => [id, []])
    );
  }

  const media = await signRows(result.rows);

  const grouped = new Map(
    offerIds.map((id) => [id, []])
  );

  for (const attachment of media) {
    if (!grouped.has(attachment.offer_id)) {
      grouped.set(attachment.offer_id, []);
    }

    grouped.get(attachment.offer_id).push(attachment);
  }

  return grouped;
}