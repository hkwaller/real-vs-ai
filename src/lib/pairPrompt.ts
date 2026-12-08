const DRAFT_FILENAME = /^pair_([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.jpg$/

export function pairDraftId(filename: string): string | undefined {
  return DRAFT_FILENAME.exec(filename)?.[1]
}
