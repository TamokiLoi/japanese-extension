import type { Screen } from "../../popup/screens.ts";

export function materialTarget(kind: string, source: string, level: string) {
  return ["lib", kind, source, level].join("~");
}

export function parseMaterialTarget(value?: string) {
  if (!value?.startsWith("lib~")) return null;
  const [, kind, source, level] = value.split("~");
  return source && /^N[1-5]$/.test(level) ? { kind, source, level } : null;
}

export type MaterialAction = { label: string; screen: Screen; target: string };

// A book's level can differ from the app's level assigned to individual entries.
export function sourceBookLevel(source: string): string | null {
  if (source === "theo-chuong") return "N3";
  const match = source.match(/(?:^|-)n([1-5])(?:-|$)/i);
  return match ? "N" + match[1] : null;
}
