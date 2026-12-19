import { useState } from "react";
import type { ApiResult, ContactFormValues, Contacts, ProfileInfo } from "@/components/types/interfaces";
import { add_newContact, get_inviteLink, verify_userNumber } from "../_lib/nodejs/data";
import { buildInviteLink } from "@/app/api/helper"

export function useNumberExist() {
  const [error, setError] = useState("");

  async function checkNumberExist(num: string | undefined): Promise<boolean | undefined> {
    try {
      setError("");
      const res = await verify_userNumber(num);
      if (res.ok) return res.data?.exist; // true = exists, false = not on Knock
      setError(`Something went wrong (HTTP ${res.status})`);
      return undefined;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (process.env.NODE_ENV !== "production") {
        console.error("Number lookup failed:", err);
      }
      return undefined;
    }
  }

  return { checkNumberExist, error };
}

export function useHandleContact() {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Submits the validated form values. Resolves to the `ApiResult` on success
  // and `null` on failure (with `error` set). Navigation stays with the caller
  // so it can refresh the contact list before opening the new conversation.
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
            ? "This number isn't on Knock yet. Send them an invite instead."
            : `Something went wrong, please try again (HTTP ${res.status})`
        );
        return null;
      }

      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again!');
      if (process.env.NODE_ENV !== "production") {
        console.error("Add contact failed:", err);
      }
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  return { handleContact, error, submitting };
}

export function useUserLink() {
  const [error, setError] = useState<string | null>(null);

  async function handleUserLink() {
    try {
      const res = await get_inviteLink();
      
      // 401s redirect to /login?next=… via authFetch.
      if (!res.ok) {
        setError(`Could not load invite link (HTTP ${res.status})`)
        return;
      }

      setError("");
      return res.data?.token ? buildInviteLink(res.data.token) : undefined;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (process.env.NODE_ENV !== "production") {
        console.error('Invite link failed:', err);
      };
    }
  }
  return { error, handleUserLink };
}
