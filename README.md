# Knock

A real-time chat application for one-to-one and group conversations.

Knock pairs a Next.js front end with an Express + WebSocket API so messages,
presence, and media show up live. Accounts are protected with email/password
or Google sign-in, phone verification via Firebase, and email-based password
reset through Resend.

## Features

- Real-time messaging over WebSockets with MQTT fan-out across server instances
- One-to-one and group chats, contact management, blocking and reporting
- Media sharing (images, video, audio, documents) with previews and thumbnails
- Voice messages and message attachments
- Phone number verification (Firebase OTP) and Google sign-in
- Password reset by email (Resend + React Email)
- Read receipts, presence tracking, and conversation history paging
- Responsive UI built with Tailwind CSS and Base UI components

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | Next.js 16, React 19, Tailwind CSS 4, React Hook Form |
| Backend | Express 5, WebSocket (`ws`), MQTT |
| Database | PostgreSQL, Prisma 7 |
| Services | Redis, Firebase Auth/OTP, Resend, S3-compatible storage |

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in the values (the API also reads
   the server-side variables listed in `api/.env.example`: `DATABASE_URL`,
   `JWT_SECRET`, Firebase keys, `EXPRESS_URL`, `RESEND_API_KEY`, `EMAIL_FROM`,
   `APP_URL`, storage settings, …).

3. Apply database migrations and generate the Prisma client:

   ```bash
   npm run prisma:migrate
   ```

4. Start the API server and the Next.js app in separate terminals:

   ```bash
   npm run server
   npm run dev
   ```

5. Run the tests:

   ```bash
   npm test
   ```

The app is under active development.
