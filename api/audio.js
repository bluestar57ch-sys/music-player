module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const id = (req.query.id || '').trim();
  if (!id) return res.status(400).json({ error: 'missing id' });

  // 1. 優先向 Invidious 節點取得純音訊串流 (m4a / webm)
  const invNodes = new Array(
    ['https://', 'inv.', 'nadeko', '.net'].join(''),
    ['https://', 'invidious.', 'nerdvpn', '.de'].join(''),
    ['https://', 'yt.', 'artemislena', '.eu'].join('')
  );

  for (var i = 0; i < invNodes.length; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(function() { controller.abort(); }, 4500);
      const r = await fetch(invNodes[i] + '/api/v1/videos/' + encodeURIComponent(id), { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) {
        const data = await r.json();
        const formats = (data && data.adaptiveFormats) ? data.adaptiveFormats : new Array();
        var bestAudio = null;
        for (var j = 0; j < formats.length; j++) {
          var f = formats[j];
          if (f && f.url && f.type && f.type.indexOf('audio/') === 0) {
            if (!bestAudio || (parseInt(f.bitrate, 10) || 0) > (parseInt(bestAudio.bitrate, 10) || 0)) {
              bestAudio = f;
            }
          }
        }
        if (bestAudio && bestAudio.url) {
          return res.status(200).json({ audioUrl: bestAudio.url, source: 'invidious' });
        }
      }
    } catch (e) {}
  }

  // 2. 備援：Piped 節點
  const pipedNodes = new Array(
    ['https://', 'pipedapi.', 'kavin', '.rocks'].join(''),
    ['https://', 'api.piped.', 'private', '.coffee'].join('')
  );

  for (var k = 0; k < pipedNodes.length; k++) {
    try {
      const c2 = new AbortController();
      const t2 = setTimeout(function() { c2.abort(); }, 4500);
      const r2 = await fetch(pipedNodes[k] + '/streams/' + encodeURIComponent(id), { signal: c2.signal });
      clearTimeout(t2);
      if (r2.ok) {
        const d2 = await r2.json();
        const streams = (d2 && d2.audioStreams) ? d2.audioStreams : new Array();
        if (streams.length > 0 && streams[0].url) {
          return res.status(200).json({ audioUrl: streams[0].url, source: 'piped' });
        }
      }
    } catch (e) {}
  }

  return res.status(200).json({ audioUrl: '', source: 'none' });
};
