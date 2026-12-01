module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: '缺少搜尋關鍵字', items: [] });

  // 引擎 1：伺服器端直連 Deezer 全球曲庫（免瀏覽器 CORS、完整收錄周杰倫等華語與全球歌曲）
  try {
    const dzRes = await fetch('https://deezer.com' + encodeURIComponent(q) + '&limit=20');
    if (dzRes.ok) {
      const dzData = await dzRes.json();
      if (dzData && dzData.data && dzData.data.length > 0) {
        const items = dzData.data.map(function(item) {
          return {
            type: 'stream',
            previewUrl: item.preview,
            title: item.title || '未知曲目',
            artist: (item.artist && item.artist.name) ? item.artist.name : '未知歌手',
            album: (item.album && item.album.title) ? item.album.title : '',
            thumb: (item.album && (item.album.cover_medium || item.album.cover)) ? (item.album.cover_medium || item.album.cover) : ''
          };
        });
        return res.status(200).json({ source: 'deezer', items: items });
      }
    }
  } catch (e) {}

  // 引擎 2：伺服器端直連 iTunes 全球曲庫（涵蓋台/美/日全區）
  try {
    const itRes = await fetch('https://apple.com' + encodeURIComponent(q) + '&media=music&limit=20');
    if (itRes.ok) {
      const itData = await itRes.json();
      const items = (itData.results || [])
        .filter(function(item) { return item.previewUrl; })
        .map(function(item) {
          return {
            type: 'stream',
            previewUrl: item.previewUrl,
            title: item.trackName || '未知曲目',
            artist: item.artistName || '未知歌手',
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
