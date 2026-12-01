module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const id = (req.query.id || '').trim();
  if (!id) return res.status(400).json({ error: 'missing id' });

  const nodes = new Array(
    ['https://', 'pipedapi.', 'kavin', '.rocks'].join(''),
    ['https://', 'api.piped.', 'private', '.coffee'].join(''),
    ['https://', 'pipedapi.', 'adminforge', '.de'].join('')
  );

  for (var i = 0; i < nodes.length; i++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(function() { controller.abort(); }, 5000);
      const r = await fetch(nodes[i] + '/streams/' + encodeURIComponent(id), { signal: controller.signal });
      clearTimeout(timer);
      if (r.ok) {
        const data = await r.json();
        const streams = (data && data.audioStreams) ? data.audioStreams : new Array();
        var best = null;
        for (var j = 0; j < streams.length; j++) {
          if (streams[j].url && (!best || (streams[j].bitrate || 0) > (best.bitrate || 0))) {
            best = streams[j];
          }
        }
        if (best && best.url) {
          return res.status(200).json({ audioUrl: best.url, title: data.title || '', artist: data.uploader || '' });
        }
      }
    } catch (e) {}
  }

  return res.status(200).json({ audioUrl: '' });
};
