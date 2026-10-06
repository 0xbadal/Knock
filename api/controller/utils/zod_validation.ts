import * as z from "zod";
import * as db from "./db_validation.ts";

const usernameSchema = z.string()
    .min(2, { message: "Username must be at least 2 characters" })
    .max(32, { message: "Username cannot exceed 32 characters" })
    .regex(/^[a-zA-Z0-9_]+$/, { message: "Username can only contain letters, numbers, and underscores" })
    .refine(
        async (username) => {
            const isUnique = await db.checkUsernameInDatabase(username)
            return isUnique
        },
        { message: "Username already taken" }
    );

const emailSchema = z
    .string()
    .trim()
    .pipe(z.email("Invalid email address"))
    .refine(
        async (email) => {
            const isUnique = await db.checkEmailInDatabase(email)
            return isUnique
        },
        { message: "Email already exists" }
    );

const passwordSchema = z.string()
    .trim()
    .min(8, "Password must be at least 8 characters")
    .max(25, "Password is too long")
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/, {
        message: "Password must include uppercase, lowercase, number, and special character",
    });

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
  email: z.string().trim().pipe(z.email("Invalid email address")),
  password: z.string().min(1, "Password is required"),
});

const joinSchema = z.object({
  room: z.string()
    .trim()
    .min(8, { message: "Invalid invite link" })
    .max(64, { message: "Invalid invite link" })
    .regex(/^[a-zA-Z0-9_-]+$/, { message: "Invalid invite link" }),
});

export { signupSchema, loginSchema, joinSchema };
