export type DeckRole = "view" | "edit";

export interface DeckRights {
  edit: boolean;
  copy: boolean;
  /** Sharing, invites and other people's access stay with the owner. */
  manage: boolean;
}

/** What someone may do with a list, or null if the list does not exist for them. */
export function deckRights(input: { owner: boolean; role: DeckRole | null; friend: boolean; viaInvite: boolean; copyable: boolean }): DeckRights | null {
  if (input.owner) return { edit: true, copy: true, manage: true };
  if (input.role) return { edit: input.role === "edit", copy: true, manage: false };
  if (input.friend || input.viaInvite) return { edit: false, copy: input.copyable, manage: false };
  return null;
}
