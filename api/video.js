export default async function handler(req, res) {
  const id = String(req.query.id || '');
  if (!/^[\w-]{11}$/.test(id)) return res.status(400).json({ error: 'Bad video id.' });
  const page = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'Accept-Language': 'en', Cookie: 'SOCS=CAI' } })
    .then(r => r.text()).catch(() => '');
  const date = (page.match(/itemprop="(?:datePublished|uploadDate)" content="(\d{4}-\d{2}-\d{2})/) || page.match(/"(?:publishDate|uploadDate)":"(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
  res.setHeader('Cache-Control', date ? 'public, s-maxage=604800' : 'no-store');
  res.json({ date });
}
