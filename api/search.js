module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'no query', items: [] });

  // 1. 透過 Vercel 後台向公開索引節點抓取完整版 YouTube 歌曲（免 API Key、可播整首）
  const nodes = [
    ['https://', 'pipedapi.', 'kavin', '.rocks'].join(''),
    ['https://', 'api.piped.', 'private', '.coffee'].join(''),
    ['https://', 'pipedapi.', 'adminforge', '.de'].join('')
  ];

  for (let n = 0; n < nodes.length; n++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(function() { controller.abort(); }, 4500);
      const url = nodes[n] + '/search?q=' + encodeURIComponent(q) + '&filter=music_songs';
      const r = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) {
        const data = await r.json();
        const raw = (data && data.items) ? data.items : [];
        const items = [];
        for (let i = 0; i < raw.length; i++) {
          const it = raw[i];
          const m = (it.url || '').match(/[?&]v=([^&]+)/);
          if (m && m) {
            items.push({
              type: 'youtube',
              videoId: m,
              title: it.title || '未知曲目',
              artist: it.uploaderName || 'YouTube 音樂',
              thumb: it.thumbnail || ('https://ytimg.com' + m + '/mqdefault.jpg')
            });
          }
        }
        if (items.length > 0) {
          return res.status(200).json({ source: 'full-yt', items: items.slice(0, 20) });
        }
      }
    } catch (e) {}
  }

  // 2. 備援：iTunes 台灣曲庫
  try {
    const itHost = ['https://', 'itunes.', 'apple', '.com/search?term='].join('');
    const itRes = await fetch(itHost + encodeURIComponent(q) + '&media=music&limit=20&country=TW');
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
      return res.status(200).json({ source: 'itunes', items: items });
    }
  } catch (e) {}

  return res.status(200).json({ source: 'none', items: [] });
};
