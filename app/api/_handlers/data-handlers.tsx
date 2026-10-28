import { useRef, useState } from "react";
import type { ApiResult, ContactFormValues, Contacts, ProfileInfo } from "@/components/types/interfaces";
import { add_newContact, get_inviteLink, get_userContactInfo, get_userdata, get_userMessages, verify_userNumber } from "../_lib/data";
import { useRouter } from "next/navigation";
import { buildInviteLink, loginPathForCurrentPage } from "@/app/api/helper"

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
      console.log("contact variables: ", contacts)
      const res = await add_newContact(contacts);
      console.log("contact response: ", res)

      if (!res.ok) {
        setError(
          res.status === 404
            ? "Could not add Contact, please try again!."
            : `Something went wrong, please try again (HTTP ${res.status})`
        );
        return null;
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
  const redirected = useRef(false);

  async function handleUserContacInfo() {
    try {
      const res = await get_userContactInfo();

      if (res.status === 401) {
        if (redirected.current) return;
        redirected.current = true;
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage());
        return;
      }

      if (!res.ok) {
        setError(`Could not load contact info (HTTP ${res.status})`)
        return;
      }

      setError("");
      console.log(res)
      return res;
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
  const redirected = useRef(false);

  async function handleUserData() {
    try {
      const res = await get_userdata();
      if (res.status === 401) {
        if (redirected.current) return;
        redirected.current = true;
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage());
        return;
      }

      if (!res.ok) {
        setError(`Could not load account (HTTP ${res.status})`)
        return;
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

export function useUserLink() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const redirected = useRef(false);

  async function handleUserLink() {
    try {
      const res = await get_inviteLink();
      
      if (res.status === 401) {
        if (redirected.current) return;
        redirected.current = true;
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage());
        return;
      }

      if (!res.ok) {
        setError(`Could not load invite link (HTTP ${res.status})`)
        return;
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
