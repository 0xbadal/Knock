"use client"

import { useUserLink } from "@/app/api/handlers/data-handlers";
import { NavUser } from "./nav-user";
import { useEffect, useState } from "react";

export function NavUserWrapper({
  user,
}: {
  user: {
    username: string;
    email: string;
    avatar: string;
  };
}) {
  const { handleUserLink } = useUserLink();
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    handleUserLink()
      .then((link) => {
        if (!cancelled) setInviteLink(link ?? null);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, []);

  return <NavUser user={user} inviteLink={inviteLink} />;
}
