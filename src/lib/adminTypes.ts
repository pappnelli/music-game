import type { Friend } from "./friendTypes";

export interface AdminsView {
  me: string;
  /** Head administrators first. */
  admins: (Friend & { head: boolean })[];
  /** Accepted friends of the signed-in admin who are not admins yet. */
  friends: Friend[];
}
