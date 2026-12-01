module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const q = (req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: '缺少搜尋關鍵字', items: [] });

  // 引擎 1：直連 YouTube 搜尋解析（免 API Key，直接抓完整 MV 與歌曲影片）
  try {
    const ytRes = await fetch('https://youtube.com' + encodeURIComponent(q), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8'
      }
    });
    const html = await ytRes.text();
    const match = html.match(/var ytInitialData = ({.+?});<\/script>/);
    if (match && match) {
      const data = JSON.parse(match);
      const contents = data && data.contents && data.contents.twoColumnSearchResultsRenderer && data.contents.twoColumnSearchResultsRenderer.primaryContents && data.contents.twoColumnSearchResultsRenderer.primaryContents.sectionListRenderer && data.contents.twoColumnSearchResultsRenderer.primaryContents.sectionListRenderer.contents || [];
      const items = [];

      for (let s = 0; s < contents.length; s++) {
        const list = (contents[s].itemSectionRenderer && contents[s].itemSectionRenderer.contents) || [];
        for (let i = 0; i < list.length; i++) {
          const v = list[i].videoRenderer;
          if (v && v.videoId) {
            const titleRuns = (v.title && v.title.runs) || [];
            const artistRuns = (v.ownerText && v.ownerText.runs) || [];
            items.push({
              type: 'youtube',
              videoId: v.videoId,
              title: titleRuns.map(function(r) { return r.text; }).join('') || '未知影片',
              artist: artistRuns.map(function(r) { return r.text; }).join('') || 'YouTube 頻道',
              duration: (v.lengthText && v.lengthText.simpleText) || '',
              thumb: 'https://ytimg.com' + v.videoId + '/mqdefault.jpg'
            });
            if (items.length >= 20) break;
          }
        }
        if (items.length >= 20) break;
      }

      if (items.length > 0) {
        return res.status(200).json({ source: 'youtube', items: items });
      }
    }
  } catch (e) {}

  // 引擎 2：高穩定 iTunes 全球曲庫備援（Vercel 伺服器直接抓，100% 不會被擋）
  try {
    const itRes = await fetch('https://apple.com' + encodeURIComponent(q) + '&media=music&limit=20&country=TW');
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
    return res.status(200).json({ source: 'itunes', items: items });
  } catch (e) {
    return res.status(500).json({ error: '搜尋服務暫時無法連線', items: [] });
  }
};
