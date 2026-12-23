import { uploadErrandImage } from "@/services/errands/errandMediaApi";

/**
 * Uploads reference images one by one. A failed image never blocks the rest.
 * Resolves with the number of images that could not be attached.
 */
export async function uploadErrandImages(errandId, files = [], upload = uploadErrandImage) {
  if (!errandId || files.length === 0) return 0;

  let failed = 0;

  for (const file of files) {
    try {
      await upload(errandId, file);
    } catch {
      failed += 1;
    }
  }

  return failed;
}

export function imageFailureMessage(count) {
  return `${count} image${count === 1 ? "" : "s"} could not be attached. Your errand itself was saved successfully.`;
}
