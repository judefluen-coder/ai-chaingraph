const snapshots = `${import.meta.env.BASE_URL}snapshots/`;

function normalizeGraphData(data) {
  if (!Array.isArray(data?.entities) || !Array.isArray(data?.relations) || !String(data?.meta?.contract_version || "").startsWith("1.1")) {
    throw new Error("The graph source does not implement the v1.1 transmission contract.");
  }
  return {
    ...data,
    source_documents: data.source_documents || [],
    claims: data.claims || [],
    shock_events: data.shock_events || [],
    meta: {
      ...data.meta,
      source: "public_snapshot",
    },
  };
}

async function fetchJson(url) {
  // Fixed snapshot URLs must revalidate so a new graph is not paired with cached old history.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  try {
    const response = await fetch(url, { cache: "no-cache", signal: controller.signal });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function loadGraphData() {
  return normalizeGraphData(await fetchJson(snapshots + "graph-core.json"));
}

const evidenceRequests = new Map();
export async function loadEvidence(chunk, id, updatedAt) {
  const key = updatedAt + ":" + chunk;
  if (!evidenceRequests.has(key)) {
    const request = fetchJson(snapshots + "evidence-" + chunk + ".json").then(data => {
      if (data.updated_at !== updatedAt || !data.evidence) throw new Error("Evidence version mismatch");
      return data.evidence;
    }).catch(error => {
      evidenceRequests.delete(key);
      throw error;
    });
    evidenceRequests.set(key, request);
  }
  const rows = (await evidenceRequests.get(key))[id];
  if (!rows?.length) {
    evidenceRequests.delete(key);
    throw new Error("Missing evidence");
  }
  return rows;
}

export async function loadReleaseHistory(graph) {
  const history = await fetchJson(`${import.meta.env.BASE_URL}snapshots/release-history.json`);
  const validHistory = history?.schema_version === "1.0.0" && history.data_updated_at === graph.meta?.updated_at
    && Array.isArray(history.events) && Array.isArray(history.batches) && Array.isArray(history.archived_relations);
  if (!validHistory) throw new Error("The release history does not match the current graph snapshot.");
  return history;
}
