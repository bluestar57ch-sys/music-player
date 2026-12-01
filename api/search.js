module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'no query', items: [] });

  let allItems = [];

  // 1. 優先搜尋台灣曲庫 (iTunes TW)，完整收錄華語、日韓、台語歌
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
      allItems = allItems.concat(items);
    }
  } catch (e) {}

  // 2. 若台灣曲庫不足 5 首，自動補上 Deezer 全球曲庫
  if (allItems.length < 5) {
    try {
      const dzHost = ['https://', 'api.', 'deezer', '.com/search?q='].join('');
      const dzRes = await fetch(dzHost + encodeURIComponent(q) + '&limit=15');
      if (dzRes.ok) {
        const dzData = await dzRes.json();
        if (dzData && dzData.data && dzData.data.length > 0) {
          const dzItems = dzData.data.map(function(item) {
            return {
              type: 'stream',
              previewUrl: item.preview,
              title: item.title || 'Unknown',
              artist: (item.artist && item.artist.name) ? item.artist.name : 'Unknown',
              album: (item.album && item.album.title) ? item.album.title : '',
              thumb: (item.album && (item.album.cover_medium || item.album.cover)) ? (item.album.cover_medium || item.album.cover) : ''
            };
          });
          allItems = allItems.concat(dzItems);
        }
      }
    } catch (e) {}
  }

  return res.status(200).json({ source: 'combined', items: allItems });
};
