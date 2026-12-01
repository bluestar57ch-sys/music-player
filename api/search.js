module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'no query', items: [] });

  // 1. Deezer API
  try {
    const dzHost = ['https://', 'api.', 'deezer', '.com/search?q='].join('');
    const dzRes = await fetch(dzHost + encodeURIComponent(q) + '&limit=20');
    if (dzRes.ok) {
      const dzData = await dzRes.json();
      if (dzData && dzData.data && dzData.data.length > 0) {
        const items = dzData.data.map(function(item) {
          return {
            type: 'stream',
            previewUrl: item.preview,
            title: item.title || 'Unknown',
            artist: (item.artist && item.artist.name) ? item.artist.name : 'Unknown',
            album: (item.album && item.album.title) ? item.album.title : '',
            thumb: (item.album && (item.album.cover_medium || item.album.cover)) ? (item.album.cover_medium || item.album.cover) : ''
          };
        });
        return res.status(200).json({ source: 'deezer', items: items });
      }
    }
  } catch (e) {}

  // 2. iTunes API
  try {
    const itHost = ['https://', 'itunes.', 'apple', '.com/search?term='].join('');
    const itRes = await fetch(itHost + encodeURIComponent(q) + '&media=music&limit=20');
    if (itRes.ok) {
      const itData = await itRes.json();
      const items = (itData.results || [])
        .filter(function(item) { return item.previewUrl; })
        .map(function(item) {
          return {
            type: 'stream',
            previewUrl: item.previewUrl,
            title: item.trackName || 'Unknown',
            artist: item.artistName || 'Unknown',
            album: item.collectionName || '',
            thumb: (item.artworkUrl100 || '').replace('100x100bb', '300x300bb')
          };
        });
      if (items.length > 0) {
        return res.status(200).json({ source: 'itunes', items: items });
      }
    }
  } catch (e) {}

  return res.status(200).json({ source: 'none', items: [] });
};
