"use client"

import { NavUser } from "./nav-user";

export function NavUserWrapper({
  user,
}: {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
}) {
  return <NavUser user={user} />;
}
