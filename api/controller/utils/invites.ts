import crypto from 'crypto'

// create a invite token e.g. "kR9$mX2@pL7nQ5vW8&jT4"
export async function generateInviteToken() {
  return crypto.randomBytes(16).toString('base64url');
}
 