import "next-auth";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    /** When the access token stops working, epoch ms. */
    accessTokenExpires?: number;
    /** Set when the access token could not be refreshed; signing in again fixes it. */
    error?: string;
  }
}
