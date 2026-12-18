export type Volunteer = { id: string; name: string };

const KEY = "kambal-volunteer";

export function getVolunteer(): Volunteer | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Volunteer) : null;
  } catch {
    return null;
  }
}

export function saveVolunteer(name: string): Volunteer {
  const v = { id: getVolunteer()?.id ?? crypto.randomUUID(), name: name.trim() };
  localStorage.setItem(KEY, JSON.stringify(v));
  return v;
}
