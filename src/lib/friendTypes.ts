export interface Friend {
  id: string;
  name: string;
  handle: string;
  avatar: "primary" | "secondary" | "accent";
  icons: string[];
}

export interface FriendsView {
  incoming: Friend[];
  outgoing: Friend[];
  friends: Friend[];
  blocked: Friend[];
}
