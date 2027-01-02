/** Landings found anywhere in one score, kept per staff layer and target-notes choice. */
export type SongFinds = Readonly<Record<string, ReadonlySet<string>>>;

export function songFindsKey(staffLayer: string, targetNotes: string) {
  return `${staffLayer}:${targetNotes}`;
}

/** Add this pass's finds under one choice. Returns the same object when nothing is new. */
export function recordSongFinds(finds: SongFinds, key: string, ids: readonly string[]): SongFinds {
  const current = finds[key];
  const fresh = ids.filter((id) => !current?.has(id));
  return fresh.length ? { ...finds, [key]: new Set([...(current ?? []), ...fresh]) } : finds;
}
