import { apiRequest } from "../api";

export function createErrand(payload) {
  return apiRequest("/erands", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getMyErrands(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const query = params.toString();

  return apiRequest(
    `/erands${query ? `?${query}` : ""}`
  );
}

export function getErrandById(errandId) {
  if (!errandId) {
    throw new Error("An errand ID is required.");
  }

  return apiRequest(
    `/erands/${encodeURIComponent(errandId)}`
  );
}

export function updateErrand(errandId, payload) {
  if (!errandId) {
    throw new Error("An errand ID is required.");
  }

  return apiRequest(
    `/erands/${encodeURIComponent(errandId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function closeErrand(errandId) {
  if (!errandId) {
    throw new Error("An errand ID is required.");
  }

  return apiRequest(
    `/erands/${encodeURIComponent(errandId)}/close`,
    {
      method: "POST",
      body: JSON.stringify({}),
    }
  );
}


export function deleteErrand(errandId) {
  if (!errandId) {
    throw new Error("An errand ID is required.");
  }

  return apiRequest(
    `/erands/${encodeURIComponent(errandId)}`,
    {
      method: "DELETE",
      body: JSON.stringify({}),
    }
  );
}



export function startErrandExecution(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/start`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function submitErrandCompletion(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/submit-completion`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function confirmErrandCompletion(errandId) {
  if (!errandId) throw new Error("An errand ID is required.");
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/confirm-completion`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}


export function submitItemPurchase(errandId, itemId, payload) {
  if (!errandId || !itemId) throw new Error("An errand and item ID are required.");
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/items/${encodeURIComponent(itemId)}/purchase`, {
    method: "PATCH",
    body: JSON.stringify(payload || {}),
  });
}

export function reviewItemPurchase(errandId, itemId, payload) {
  if (!errandId || !itemId) throw new Error("An errand and item ID are required.");
  return apiRequest(`/business/erands/${encodeURIComponent(errandId)}/items/${encodeURIComponent(itemId)}/procurement-review`, {
    method: "PATCH",
    body: JSON.stringify(payload || {}),
    notifyUnauthenticated: false,
  });
}

export function uploadErrandEvidence(errandId, file, { purpose = "receipt", itemId } = {}) {
  if (!errandId || !(file instanceof File) || !itemId) throw new Error("An errand, item and evidence image are required.");
  const form = new FormData();
  form.append("image", file);
  form.append("purpose", purpose);
  form.append("item_id", itemId);
  return apiRequest(`/erands/${encodeURIComponent(errandId)}/images`, { method: "POST", body: form });
}


export function duplicateErrand(errandId) {
  if (!errandId) {
    throw new Error("An errand ID is required.");
  }

  return apiRequest(`/erands/${encodeURIComponent(errandId)}/duplicate`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}
