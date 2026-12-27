import * as z from "zod";

const usernameSchema = z.string()
    .min(2, { message: "Username must be at least 2 characters" })
    .max(32, { message: "Username cannot exceed 32 characters" })
    .regex(/^[a-zA-Z0-9_]+$/, { message: "Username can only contain letters, numbers, and underscores" })

const emailSchema = z
        .string()
        .trim()
        .pipe(z.email("Invalid email address"));

const passwordSchema = z.string()
    .trim()
    .min(8, "Password must be at least 8 characters")
    .max(25, "Password is too long")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/, {
        message: "Password must include uppercase, lowercase, number, and special character",
    });


const loginPasswordScema = z
    .string()
    .trim()
    .nonempty("Empty Field is not allowed");

const signupSchema = z.object({
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirm_password: z.string(),
}).refine(
    async (data) => data.password === data.confirm_password,
    {
        message: "Passwords do not match",
        path: ["confirm_password"],
    }
);

const loginSchema = z.object({
    email: emailSchema,
    password: loginPasswordScema,
});

const otpSchema = z.object({
    otp: z.string().regex(/^\d{6}$/, "OTP must be exactly 6 digits"),
})

// The phone number the user is trying to verify, in E.164 format.
const phoneNumberSchema = z.object({
    number: z.e164("Enter a valid phone number in international format"),
})

// Firebase signs the user in with a short-lived ID token after the SMS code is
// accepted; the server verifies that token before trusting the phone number.
const otpVerifySchema = z.object({
    idToken: z.string().trim().min(20, "Missing verification token"),
})

const joinSchema = z.object({
    token: z.string()
        .trim()
        .min(8, { message: "Invalid invite link" })
        .max(64, { message: "Invalid invite link" })
        .regex(/^[a-zA-Z0-9_-]+$/, { message: "Invalid invite link" }),
});

const jwtSchema = z.object({
    jwt: z.string().jwt({ alg: 'HS256' })
});

const numberExistSchema = z.object({
    number: z.e164()
});

const forgetPasswordSchema = z.object({
    email: emailSchema,
});

const resetPasswordSchema = z.object({
    token: z.string().trim().min(32, { message: "Invalid reset link" }),
    password: passwordSchema,
    confirm_password: z.string(),
}).refine(
    async (data) => data.password === data.confirm_password,
    {
        message: "Passwords do not match",
        path: ["confirm_password"],
    }
);

const contactSchema = z.object({
    firstName: z.string().trim().min(1, { message: "First name is required" }),
    lastName: z.string().trim().optional(),
    number: z.e164()
});

// Contact actions (clear chat, block, report, delete chat) all address the
// other user by the phone number shown in the contact drawer.
const contactActionSchema = z.object({
    contactNumber: z.string().trim().min(1, { message: "Contact is required" }).max(32),
});

const reportUserSchema = contactActionSchema.extend({
    reason: z.string().trim().max(500).optional(),
});

// Renaming a contact only changes the caller's private `contactName`; it never
// touches the other user's account.
const editContactSchema = z.object({
    contactNumber: z.string().trim().min(1, { message: "Contact is required" }).max(32),
    firstName: z.string().trim().min(1, { message: "First name is required" }).max(32),
    lastName: z.string().trim().max(32).optional().default(""),
});

export {
    signupSchema,
    loginSchema,
    otpSchema,
    phoneNumberSchema,
    otpVerifySchema,
    forgetPasswordSchema,
    resetPasswordSchema,
    joinSchema,
    jwtSchema,
    numberExistSchema,
    contactSchema,
    contactActionSchema,
    reportUserSchema,
    editContactSchema,
};
