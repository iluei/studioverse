import { SITE, seal, cookies } from '../_lib.js';
export default async function handler(req, res) {
  const { code, state } = req.query;
  if (!code || !state || state !== cookies(req).state) return res.redirect('/editor.html');
  const token = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code', code, redirect_uri: `${SITE}/api/auth/callback`
    })
  }).then(r => r.json());
  if (!token.access_token) return res.status(502).send('Discord login failed. Check the client ID and secret.');
  const user = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${token.access_token}` } }).then(r => r.json());
  const s = seal({ id: user.id, name: user.username, token: token.access_token, exp: Date.now() + 432e5 });
  res.setHeader('Set-Cookie', `sv=${s}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`);
  res.redirect('/editor.html');
}
