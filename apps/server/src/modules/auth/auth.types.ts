import { IdentityType } from "@cunning-card/shared";

export type RegisteredAuthPayload = {
  identityType: IdentityType.Registered;
  userId: string;
};

export type GuestAuthPayload = {
  identityType: IdentityType.Guest;
  guestId: string;
  nickname: string;
};

export type AuthPayload = RegisteredAuthPayload | GuestAuthPayload;
