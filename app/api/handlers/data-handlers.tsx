import { useState } from "react";
import type { ApiResult, ContactFormValues, Contacts, ProfileInfo } from "@/components/types/interfaces";
import { add_newContact, buildInviteLink, get_inviteLink, get_userContactInfo, get_userdata, verify_userNumber } from "../lib/data";
import { useRouter } from "next/navigation";
import { readNextPath } from "./auth-handlers";

export function useNumberExist() {
  const [error, setError] = useState("");

  // `false`  → 200, the number is already on Knock.
  // `true`   → 404, the number is not on Knock (caller should offer an invite).
  // `undefined` → the lookup failed (network / 400 / 401); the caller should
  //               treat the result as unknown, not as "exists" or "invite".
  async function checkNumberExist(num: string | undefined): Promise<boolean | undefined> {
    try {
      setError("");
      const res = await verify_userNumber(num);

      if (res.ok) return false;
      if (res.status === 404) return true;

      if (res.status === 500) {
        if (import.meta.env.DEV) {
          console.error(`Server is not working, correctly ${res.status}`);
        }
      }

      setError(`Something went wrong, please try again (HTTP ${res.status})`);
      return undefined;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again!');
      if (import.meta.env.DEV) {
        console.error("Number lookup failed:", err);
      }
      return undefined;
    }
  }

  return { checkNumberExist, error };
}

export function useHandleContact() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Submits the validated form values. Resolves to the `ApiResult` on success
  // and `null` on failure (with `error` set).
  async function handleContact(data: ContactFormValues): Promise<ApiResult<ProfileInfo> | null> {
    const contacts: Contacts = {
      firstName: data.firstName,
      lastName: data.lastName || undefined,
      number: data.phone,
    };

    setSubmitting(true);
    try {
      setError("");
      const res = await add_newContact(contacts);

      if (!res.ok) {
        setError(
          res.status === 404
            ? "Could not add Contact, please try again!."
            : `Something went wrong, please try again (HTTP ${res.status})`
        );
        return null;
      }

      if (res.status === 500) {
        if (import.meta.env.DEV) {
          console.error(`Server is not working, correctly ${res.status}`);
        }
      }

      router.replace('/chat');
      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again!');
      if (import.meta.env.DEV) {
        console.error("Add contact failed:", err);
      }
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  return { handleContact, error, submitting };
}

export function useContactInfo() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function handleUserContacInfo() {
    try {
      const res = await get_userContactInfo();

      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage())
        return;
      }

      if (!res.ok) {
        setError(`Could not load contact info (HTTP ${res.status})`)
        return;
      }

      if (res.status === 500) {
        if (import.meta.env.DEV) {
          console.error(`Server is not working, correctly ${res.status}`);
        }
      }

      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Invite link failed:', err);
      };
    }
  }
  return { error, handleUserContacInfo };
}

export function useUserData() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function handleUserData() {
    try {
      const res = await get_userdata();

      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage())
        return;
      }

      if (!res.ok) {
        setError(`Could not load account (HTTP ${res.status})`)
        return;
      }

      if (res.status === 500) {
        if (import.meta.env.DEV) {
          console.error(`Server is not working, correctly ${res.status}`);
        }
      }

      setError("");
      return res.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Fetching user data failed:', err);
      };
    }
  }
  return { error, handleUserData };
}

// Where to send an unauthenticated API caller: /login, carrying the page they
// were on (or an already-parked ?next= from the invite flow).
function loginPathForCurrentPage(): string {
  const next = readNextPath() ?? window.location.pathname;
  if (!next || next === "/login") return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}

export function useUserLink() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function handleUserLink() {
    try {
      const res = await get_inviteLink();

      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage())
        return;
      }

      if (!res.ok) {
        setError(`Could not load invite link (HTTP ${res.status})`)
        return;
      }

      if (res.status === 500) {
        if (import.meta.env.DEV) {
          console.error(`Server is not working, correctly ${res.status}`);
        }
      }

      setError("");
      return res.data?.token ? buildInviteLink(res.data.token) : undefined;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Invite link failed:', err);
      };
    }
  }
  return { error, handleUserLink };
}
