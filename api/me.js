import { session, blocked } from './_lib.js';
export default async function handler(req, res) {
  const s = session(req);
  res.setHeader('Cache-Control', 'no-store');
  if (!s) return res.status(401).json({});
  res.json({ name: s.name, error: await blocked(s.token, s.id) });
}
