import crypto from 'node:crypto';
import { SITE } from '../_lib.js';
export default function handler(req, res) {
  const state = crypto.randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', `state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`);
  res.redirect('https://discord.com/oauth2/authorize?' + new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID, response_type: 'code', state,
    redirect_uri: `${SITE}/api/auth/callback`, scope: 'identify guilds.members.read'
  }));
}
