const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export type ClaimStatus = "CLAIMED" | "DELIVERED" | "LAPSED";

export type Claim = {
  claimId: string;
  volunteerId: string;
  volunteerName: string;
  qty: number;
  status: ClaimStatus;
  claimedAt: string;
  expiresAt: string;
  executionArn?: string;
  deliveredAt?: string;
  lapsedAt?: string;
};

export type Need = {
  needId: string;
  shelterId: string;
  shelterName: string;
  shelterArea: string;
  nightId: string;
  item: string;
  itemLabel: string;
  forWhom: string | null;
  total: number;
  remaining: number;
  pending: number;
  delivered: number;
  deadline: string;
  originalText: string;
  language: string;
  createdAt: string;
  claims: Record<string, Claim>;
  status: "OPEN" | "COVERED" | "DONE";
  pastDeadline: boolean;
};

export type Shelter = { shelterId: string; name: string; area: string };

export type Confidence = "high" | "medium" | "low";

export type DraftNeed = {
  item: string;
  itemLabel: string;
  quantity: number | null;
  forWhom: string | null;
  deadline: string | null;
  confidence: Confidence;
};

export type IntakeResponse = { draftId: string; language: string; needs: DraftNeed[]; questions: string[] };

export type UncoveredShelter = {
  shelter: Shelter;
  needs: { needId: string; item: string; itemLabel: string; remaining: number; deadline: string; minutesLeft: number }[];
};

export type ApprovedNeed = { item: string; itemLabel: string; quantity: number; forWhom: string | null; deadline: string };

export type ErrorBody = { code?: string; message?: string; remaining?: number; status?: ClaimStatus; draftId?: string };

export class ApiError extends Error {
  status: number; // HTTP status
  code: string;
  detail: ErrorBody; // whole error object: remaining, status (claim status), draftId
  constructor(status: number, detail: ErrorBody) {
    super(detail.message ?? "Request failed");
    this.status = status;
    this.code = detail.code ?? "ERROR";
    this.detail = detail;
  }
}

async function call<T>(method: string, path: string, body?: unknown, key?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (key) headers["x-coordinator-key"] = key;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, json?.error ?? { message: "Request failed" });
  }
  return json as T;
}

export const getShelters = () => call<Shelter[]>("GET", "/shelters");
export const intake = (key: string, shelterId: string, text: string) =>
  call<IntakeResponse>("POST", "/intake", { shelterId, text }, key);
export const approveNeeds = (key: string, draftId: string, needs: ApprovedNeed[]) =>
  call<{ needs: Need[] }>("POST", "/needs", { draftId, needs }, key);
export const getNeeds = () => call<Need[]>("GET", "/needs");
export const getUncovered = () => call<UncoveredShelter[]>("GET", "/uncovered");
export const claim = (needId: string, volunteerId: string, volunteerName: string, qty: number) =>
  call<{ claim: Claim; need: Need }>("POST", `/needs/${needId}/claims`, { volunteerId, volunteerName, qty });
export const delivered = (needId: string, claimId: string, volunteerId: string) =>
  call<{ claim: Claim; need: Need }>("POST", `/needs/${needId}/claims/${claimId}/delivered`, { volunteerId });
export const getClaims = (volunteerId: string) =>
  call<{ claim: Claim; need: Need }[]>("GET", `/claims?volunteer=${encodeURIComponent(volunteerId)}`);
export type SummaryFacts = {
  sheltersServed: number;
  itemsDelivered: Record<string, number>;
  requestsCovered: number;
  claimsLapsed: number;
  requestsMissed: number;
};
export const summary = (key: string) =>
  call<{ text: string; facts: SummaryFacts }>("POST", "/summary", {}, key);

export type Weather = { city: string; tempC: number; feelsLikeC: number; description: string; updatedAt: string };
export const getWeather = () => call<Weather>("GET", "/weather");
