// Project organization document API (Y-22): per-human groups / assignments /
// archive / sort / custom orders, stored in AgentTeams DB.
// Path: /agentteams-proxy/controller/api/v1/project-org.
// GET returns the whole document + ETag; PUT replaces it with If-Match.
// Error status classification lives here so callers can distinguish conflict,
// unsupported (404/405), permission (401/403) and transport failures.

import { httpErrorStatus, requestJsonFull } from "../shared.ts";

export const PROJECT_ORG_PATH =
  "/agentteams-proxy/controller/api/v1/project-org";

export type ProjectOrgSort = "recent" | "name" | "custom";
export type ProjectGroupOrders = Record<string, string[]>;

export interface ProjectOrgGroupInput {
  id: string;
  name: string;
  pinned: boolean;
  sort_order: number;
}

export interface ProjectOrgPutBody {
  groups: ProjectOrgGroupInput[];
  assignments: Record<string, string>;
  archived: string[];
  sort: ProjectOrgSort;
  custom_order: string[];
  group_orders: ProjectGroupOrders;
}

export interface ProjectOrgFetchResult {
  /** Raw document payload; normalized by lib/projectOrgStore. */
  document: unknown;
  /** Canonical ETag (W/ prefix and surrounding quotes stripped). */
  etag: string;
  status: number;
}

/** Keep one canonical ETag form for comparison and If-Match. */
export function normalizeProjectOrgEtag(
  value: string | null | undefined,
): string {
  let raw = String(value ?? "").trim();
  if (/^W\//i.test(raw)) raw = raw.slice(2).trim();
  while (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
    raw = raw.slice(1, -1).trim();
  }
  return raw;
}

function etagFromResponse(response: Response | null, payload: unknown): string {
  const header = normalizeProjectOrgEtag(response?.headers?.get("etag") || "");
  let bodyEtag = "";
  if (payload && typeof payload === "object") {
    const candidate = (payload as Record<string, unknown>).etag;
    if (typeof candidate === "string") {
      bodyEtag = normalizeProjectOrgEtag(candidate);
    }
  }
  return header || bodyEtag;
}

function etagFromPayloadVersion(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const version = Number((payload as Record<string, unknown>).version);
  return Number.isFinite(version) && version >= 0
    ? `org-${Math.floor(version)}`
    : "";
}

export async function fetchProjectOrgDocument(): Promise<ProjectOrgFetchResult> {
  const { payload, response } = await requestJsonFull(
    PROJECT_ORG_PATH,
    { method: "GET" },
    30000,
  );
  return {
    document: payload,
    etag:
      etagFromResponse(response, payload) ||
      etagFromPayloadVersion(payload),
    status: response?.status ?? 200,
  };
}

export async function putProjectOrgDocument(
  body: ProjectOrgPutBody,
  etag: string,
): Promise<ProjectOrgFetchResult> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const ifMatch = normalizeProjectOrgEtag(etag);
  if (ifMatch) headers["If-Match"] = ifMatch;
  const { payload, response } = await requestJsonFull(
    PROJECT_ORG_PATH,
    {
      method: "PUT",
      headers,
      body: JSON.stringify(body),
    },
    30000,
  );
  return {
    document: payload,
    etag:
      etagFromResponse(response, payload) ||
      etagFromPayloadVersion(payload),
    status: response?.status ?? 200,
  };
}

export type ProjectOrgErrorKind =
  | "conflict"
  | "unsupported"
  | "permission"
  | "offline"
  | "error";

export function projectOrgErrorKind(error: unknown): ProjectOrgErrorKind {
  const status = httpErrorStatus(error);
  if (status === 409 || status === 412 || status === 428) return "conflict";
  if (status === 401 || status === 403) return "permission";
  if (status === 404 || status === 405 || status === 501) return "unsupported";
  if (status === null) return "offline";
  return "error";
}

export function projectOrgErrorStatus(error: unknown): number | null {
  return httpErrorStatus(error);
}

export function projectOrgErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error ?? "");
}
