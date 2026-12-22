import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { useState } from 'react';

export default function NewPasswordForm() {
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    function handleNewPasswordSubmit() {
        const form = new FormData;
        const newPass = String(form.get("new-password"));
        const confirmPass = String(form.get("confirm-password"));
        setNewPassword(newPass);
    }

    return (
        <>
            <form onSubmit={handleNewPasswordSubmit}>
                <h1>Forgot your password?</h1>
                <p>Enter your email and we'll send you a reset link.</p>
                <Input
                    id="new-password"
                    type="new-password"
                    placeholder=""
                    value={newPassword}
                    aria-label="new-password"
                    required
                >
                    New Password</Input>
                <Input
                    id="confirm-password"
                    type="confirm-password"
                    placeholder=""
                    value={confirmPassword}
                    aria-label="new-password"
                    required
                >
                    Confirm Password</Input>
                <button type="submit">Update Password</button>
                <p>Remember your password?
                    <Link href={"/signup"}>Signup</Link>
                </p>
            </form>
        </>
    );
}
