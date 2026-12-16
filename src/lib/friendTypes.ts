export interface Friend {
  id: string;
  name: string;
  handle: string;
  avatar: import("./playerTypes").PlayerProfile["avatar"];
  icons: string[];
}

export interface FriendsView {
  incoming: Friend[];
  outgoing: Friend[];
  friends: Friend[];
  blocked: Friend[];
}
