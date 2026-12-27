"use client";

import { ResetPasswordForm } from "@/components/features/Auth/new-password-form";
import {
  RecoveryCard,
  actionStyle,
} from "@/components/features/Auth/recovery-card";
import { Button } from "@/components/ui/button";

export default function ResetPasswordClient({
  token,
}: {
  token: string | null;
}) {
  if (token === null) {
    return (
      <RecoveryCard
        title="We couldn’t check this link"
        description="Check your connection and try again."
      >
        <Button
          className={actionStyle}
          onClick={() => window.location.reload()}
        >
          Try again
        </Button>
      </RecoveryCard>
    );
  }
  return <ResetPasswordForm key={token} token={token} />;
}
