// shortcut: English "s" plural for item labels like "Blankets"; upgrade if labels need irregular plurals.
export function plural(n: number, label: string): string {
  const one = label.endsWith("s") ? label.slice(0, -1) : label;
  return `${n.toLocaleString("en-IN")} ${(n === 1 ? one : label).toLowerCase()}`;
}
