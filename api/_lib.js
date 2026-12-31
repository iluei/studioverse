import crypto from 'node:crypto';
export const SITE = 'https://studioverse-official.vercel.app';
const env = process.env;
const key = () => crypto.createHash('sha256').update(env.SESSION_SECRET).digest();

export function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url');
}
export const cookies = req => Object.fromEntries((req.headers.cookie || '').split('; ').map(p => p.split('=')));
export function session(req) {
  try {
    const b = Buffer.from(cookies(req).sv, 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const s = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]));
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}

export async function blocked(token, id) {
  const created = Number(BigInt(id) >> 22n) + 1420070400000;
  if (Date.now() - created < 30 * 864e5) return 'Your Discord account must be at least 30 days old.';
  const r = await fetch(`https://discord.com/api/users/@me/guilds/${env.DISCORD_GUILD_ID}/member`, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 404) return 'You need to be in the StudioVerse Discord server.';
  if (!r.ok) return 'Could not check your membership. Log in again.';
  return (await r.json()).pending ? 'Finish the server’s membership screening first.' : null;
}
export const github = (repo, path, options = {}) => fetch(`https://api.github.com/repos/iluei/${repo}/contents/${path}`, {
  ...options,
  headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github.raw+json' }
});
