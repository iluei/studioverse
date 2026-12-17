// a




















export default async function handler(req, res) {
  const username = String(req.query.username || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({ error: 'Invalid username' });
  }

  try {
    
    const lookup = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: false })
    }).then(r => r.json());

    const found = lookup.data && lookup.data[0];
    if (!found) return res.status(404).json({ error: 'User not found' });

    const id = found.id;

    
    const [user, thumb] = await Promise.all([
      fetch(`https://users.roblox.com/v1/users/${id}`).then(r => r.json()),
      fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=150x150&format=Png&isCircular=false`).then(r => r.json())
    ]);

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json({
      id,
      name: user.name,
      displayName: user.displayName,
      avatar: thumb.data && thumb.data[0] ? thumb.data[0].imageUrl : null,
      profile: `https://www.roblox.com/users/${id}/profile`
    });
  } catch (err) {
    return res.status(502).json({ error: 'Roblox request failed' });
  }
}