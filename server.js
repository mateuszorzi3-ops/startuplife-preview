const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = parseInt(process.env.PORT, 10) || 3000;

function fetchUrl(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 6) return reject(new Error('Too many redirects'));
    const client = url.startsWith('https') ? https : http;
    client.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cookie': 'CONSENT=YES+cb.20240101-01-p0.pt+FX+999'
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).toString();
        return resolve(fetchUrl(nextUrl, redirectCount + 1));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    }).on('error', reject);
  });
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  let s = String(str);
  // Decode up to 2 passes to handle double-escaped entities (e.g. &amp;lt;p&amp;gt; or &lt;p&gt;)
  for (let i = 0; i < 2; i++) {
    s = s
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&nbsp;/gi, ' ')
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/&amp;/gi, '&');
  }
  return s
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .replace(/Edi\uFFFD+ão/g, 'Edição');
}

function cleanEpisodeTitle(rawTitle) {
  let t = decodeHtmlEntities(rawTitle)
    .replace(/<[^>]*>?/gm, '')
    .replace(/^Amanhã:\s*/i, '')
    .replace(/([a-zà-ú0-9])\.([A-ZÀ-Ú])/g, '$1. $2')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
}

const CURATED_EPISODE_SUMMARIES = [
  {
    match: 'jomar silva',
    summary: 'Neste episódio do Startup Life, Layon Lopes e Lucas Euzébio recebem Jomar Silva, da NVIDIA, para uma conversa sobre inteligência artificial generativa, infraestrutura de computação acelerada e como a IA está transformando negócios, tecnologia e inovação.'
  },
  {
    match: 'janssen lobo',
    summary: 'Neste episódio do Startup Life, Layon Lopes e Lucas Euzébio conversam com Janssen Lobo (Digibee) e Lígia Lopes (Teros) sobre integração de sistemas, inteligência de dados, hiperautomação e escala de produtos tecnológicos no mercado corporativo.'
  },
  {
    match: 'widelabs',
    summary: 'Neste episódio do Startup Life, Beatriz Ferrareto e André Beck, da WideLabs, compartilham os bastidores do desenvolvimento de inteligência artificial aplicada e como transformar pesquisa de ponta em soluções reais para grandes negócios.'
  },
  {
    match: 'rafael souza',
    summary: 'Neste episódio do Startup Life, recebemos Rafael Souza, CEO e cofundador da Ubots, para debater o avanço dos agentes de inteligência artificial, experiência do cliente e os aprendizados práticos na escala de empresas de tecnologia B2B.'
  },
  {
    match: 'marcelo clara',
    summary: 'Neste episódio do Startup Life, Marcelo Clara, da Quod, analisa o uso estratégico de dados, inteligência analítica, prevenção a fraudes e a evolução tecnológica do mercado de crédito no Brasil.'
  },
  {
    match: 'amanda bassini',
    summary: 'Neste episódio do Fintech Life, Amanda Bassini e Guilherme Pagoto, da Dock, discutem infraestrutura de serviços financeiros, meios de pagamento, regulação e a tecnologia por trás do crescimento de bancos digitais e fintechs.'
  },
  {
    match: 'paulo humait',
    summary: 'Neste episódio do Startup Life, recebemos Paulo Humaitá para uma conversa franca sobre trajetória empreendedora, liderança estratégica, gestão e os desafios reais de construir e expandir negócios inovadores.'
  },
  {
    match: 'alexandre soncini',
    summary: 'Neste episódio do Startup Life, Alexandre Soncini, executivo da VTEX, compartilha sua visão sobre internacionalização de empresas de tecnologia, digital commerce em escala global e liderança em mercados competitivos.'
  },
  {
    match: 'thiago brand',
    summary: 'Neste episódio do Startup Life, Thiago Brandão, fundador da Loyalme, discute inteligência artificial aplicada à retenção de clientes, fidelização orientada a dados e estratégias de crescimento para negócios digitais.'
  },
  {
    match: 'gustavo bresler',
    summary: 'Neste episódio do Startup Life, Gustavo Bresler, do Iniciador, aborda a evolução do Open Finance no Brasil, iniciação de pagamentos via Pix e como a infraestrutura regulada impulsiona novos modelos de negócios.'
  },
  {
    match: 'marcello gon',
    summary: 'Neste episódio do Startup Life, Marcello Gonçalves, sócio-fundador da Domo.vc, analisa o ecossistema de Venture Capital no Brasil, critérios de investimento, ciclos de liquidez e o que diferencia fundadores de alta performance.'
  },
  {
    match: 'igor senra',
    summary: 'Neste episódio do Startup Life, Igor Senra, fundador e CEO da Cora, compartilha a jornada de construção e escala de uma das principais instituições financeiras digitais focadas em pequenas e médias empresas no país.'
  },
  {
    match: 'grazi sbardelotto',
    summary: 'Neste episódio do Startup Life, Grazi Sbardelotto, da Pmweb, conversa sobre tecnologia para marketing, CRM, inteligência de dados e relacionamento em larga escala para grandes marcas e varejistas.'
  },
  {
    match: 'manuel beaudroit',
    summary: 'Neste episódio do Startup Life, Manuel Beaudroit, CEO da Belo, analisa a convergência entre finanças tradicionais e criptoativos, pagamentos internacionais e a adoção de stablecoins na América Latina.'
  },
  {
    match: 'cláudia dias',
    summary: 'Neste episódio do Fintech Life, Cláudia Dias, do Stark Bank, discute infraestrutura bancária para empresas de alto crescimento, tecnologia financeira, governança e inovação no ecossistema B2B.'
  },
  {
    match: 'rogério melfi',
    summary: 'Neste episódio do Fintech Life, Rogério Melfi, da ABFintechs, analisa o amadurecimento do Open Finance no Brasil, a agenda regulatória do Banco Central e as novas fronteiras de inovação no setor financeiro.'
  }
];

function cleanEpisodeDescription(rawDesc, title, program = 'Startup Life') {
  const cleanTitle = cleanEpisodeTitle(title);
  const lowerTitle = cleanTitle.toLowerCase();

  // 1. Decode HTML entities (&lt;p&gt;, &amp;, etc.) and strip HTML tags
  let text = decodeHtmlEntities(rawDesc)
    .replace(/<[^>]*>?/gm, ' ')
    // Remove boilerplate blocks (Links, Conheça, Oferecimento, Divulgação, Edição, Trilhas)
    .replace(/Conhe[çc]a\s+e\s+conecte-se\s+com\s+o\s+convidado[\s\S]*$/i, '')
    .replace(/Links\s+e\s+Contatos\s*:?[\s\S]*$/i, '')
    .replace(/Oferecimento\s*:?\s*Silva\s+Lopes\s+Advogados[\s\S]*$/i, '')
    .replace(/Divulgação\s*:?\s*Startup\s+Life[\s\S]*$/i, '')
    .replace(/Edi[çc][ãa]o\s+por\s*:[\s\S]*$/i, '')
    .replace(/Trilhas\s*:?\s*Licensed\s+under\s+Envato[\s\S]*$/i, '')
    // Clean stray prefixes or random characters at the beginning of the text
    .replace(/^[\s•·\-–—:|<>.,;!?'"`~@#$%^&*()_+=\[\]{}\\/]+/, '')
    .replace(/^Amanhã:\s*/i, '')
    // Ensure proper spacing after periods between sentences
    .replace(/([a-zà-ú0-9])\.([A-ZÀ-Ú])/g, '$1. $2')
    .replace(/\s+/g, ' ')
    .trim();

  // 2. Check curated episode descriptions if text is empty or only had agency credits
  for (const item of CURATED_EPISODE_SUMMARIES) {
    if (lowerTitle.includes(item.match)) {
      if (!text || text.length < 30) {
        text = item.summary;
      }
      break;
    }
  }

  // 3. Fallback if description is still empty after stripping boilerplate
  if (!text || text.length < 15) {
    if (program === 'Versão Final (2)') {
      text = `Episódio do Versão Final (2), apresentado por Matheus Frozzi, com foco em gestão jurídica estratégica, Legal Operations, tecnologia e inovação.`;
    } else if (program === 'Fintech Life') {
      text = `Episódio do Fintech Life sobre negócios financeiros, infraestrutura tecnológica, meios de pagamento e inovação no mercado regulado.`;
    } else {
      text = `Episódio do Startup Life — o seu podcast sobre negócios, tecnologia e inovação, apresentado por Layon Lopes e Lucas Euzébio.`;
    }
  }

  return text.length > 260 ? text.slice(0, 257).trim() + '...' : text;
}

function extractTag(xml, tag) {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = xml.match(regex);
  if (!match) return '';
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
}

function extractAttr(xml, tag, attr) {
  const regex = new RegExp(`<${tag}[^>]*?\\s${attr}=["']([^"']+)["'][^>]*>`, 'i');
  const match = xml.match(regex);
  return match ? match[1] : '';
}

function classifyProgram(title, desc, forcedProgram = null) {
  if (forcedProgram) return forcedProgram;
  const lowerTitle = (title || '').toLowerCase();
  const lowerAll = ((title || '') + ' ' + (desc || '')).toLowerCase();
  if (lowerTitle.includes('versão final') || lowerTitle.includes('versao final')) {
    return 'Versão Final (2)';
  }
  if (lowerAll.includes('fintech') || lowerAll.includes('bacen') || lowerAll.includes('open finance')) {
    return 'Fintech Life';
  }
  return 'Startup Life';
}

function parseRssItems(xmlText, channelImage, forcedProgram = null, idBase = 1000, maxItems = 150) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match;
  let idx = 0;
  while ((match = itemRegex.exec(xmlText)) !== null && idx < maxItems) {
    const block = match[1];
    const title = cleanEpisodeTitle(extractTag(block, 'title'));
    const pubDateRaw = extractTag(block, 'pubDate');
    const duration = extractTag(block, 'itunes:duration') || '45:00';
    const epNum = extractTag(block, 'itunes:episode') || '';
    const itemImage = extractAttr(block, 'itunes:image', 'href') || extractAttr(block, 'media:thumbnail', 'url') || channelImage;
    const audioUrl = extractAttr(block, 'enclosure', 'url');
    const rawDesc = extractTag(block, 'description') || extractTag(block, 'itunes:summary');

    let formattedDate = pubDateRaw;
    let timestamp = 0;
    try {
      const d = new Date(pubDateRaw);
      if (!isNaN(d)) {
        timestamp = d.getTime();
        formattedDate = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
      }
    } catch (e) {}

    let durationSec = 2700;
    if (/^\d+$/.test(duration)) {
      durationSec = parseInt(duration, 10);
    } else if (duration.includes(':')) {
      const parts = duration.split(':').map(Number);
      if (parts.length === 3) durationSec = parts[0] * 3600 + parts[1] * 60 + parts[2];
      else if (parts.length === 2) durationSec = parts[0] * 60 + parts[1];
    }

    const formatDur = (sec) => {
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const program = classifyProgram(title, rawDesc, forcedProgram);
    const summary = cleanEpisodeDescription(rawDesc, title, program);

    items.push({
      id: idBase - idx,
      timestamp,
      sourceType: 'spotify',
      code: epNum ? `EP #${epNum}` : `EP #${idx + 1}`,
      program,
      category: program,
      date: formattedDate,
      duration: duration.includes(':') ? duration : formatDur(durationSec),
      durationSec,
      title,
      thumbUrl: itemImage,
      audioUrl,
      youtubeVideoId: null,
      summary
    });
    idx++;
  }
  return items;
}

function parseYouTubeAtomFeed(xmlText, forcedProgram = null, idBase = 2000) {
  const entries = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
  let match;
  let idx = 0;
  while ((match = entryRegex.exec(xmlText)) !== null && idx < 30) {
    const block = match[1];
    const videoId = extractTag(block, 'yt:videoId');
    const title = cleanEpisodeTitle(extractTag(block, 'title'));
    const publishedRaw = extractTag(block, 'published');
    const author = extractTag(block, 'name') || 'Startup Life';
    const rawDesc = extractTag(block, 'media:description') || '';
    const thumbUrl = videoId
      ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
      : extractAttr(block, 'media:thumbnail', 'url');

    let formattedDate = publishedRaw;
    let timestamp = 0;
    try {
      const d = new Date(publishedRaw);
      if (!isNaN(d)) {
        timestamp = d.getTime();
        formattedDate = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
      }
    } catch (e) {}

    const program = classifyProgram(title, rawDesc, forcedProgram);
    const summary = cleanEpisodeDescription(rawDesc, title, program);

    entries.push({
      id: idBase - idx,
      timestamp,
      sourceType: 'youtube',
      code: `YT #${idx + 1}`,
      program,
      category: program,
      date: formattedDate,
      duration: 'VÍDEO',
      durationSec: 2700,
      title,
      guest: author,
      thumbUrl,
      audioUrl: null,
      youtubeVideoId: videoId,
      summary
    });
    idx++;
  }
  return entries;
}

function parseYouTubeInitialDataVideos(html, forcedProgram = null, idBase = 2000) {
  const entries = [];
  const regex = /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"([^"]+)"\}\]/g;
  let match;
  const seen = new Set();
  let idx = 0;
  while ((match = regex.exec(html)) !== null && idx < 30) {
    const videoId = match[1];
    const title = cleanEpisodeTitle(
      match[2]
        .replace(/\\u0026/g, '&')
        .replace(/\\"/g, '"')
    );
    if (seen.has(videoId)) continue;
    seen.add(videoId);

    const program = classifyProgram(title, '', forcedProgram);
    entries.push({
      id: idBase - idx,
      timestamp: Date.now() - idx * 86400000,
      sourceType: 'youtube',
      code: `YT #${idx + 1}`,
      program,
      category: program,
      date: 'RECENTE',
      duration: 'VÍDEO',
      durationSec: 2700,
      title,
      thumbUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      audioUrl: null,
      youtubeVideoId: videoId,
      summary: cleanEpisodeDescription('', title, program)
    });
    idx++;
  }
  return entries;
}

async function fetchYouTubeChannelEpisodes(handle, forcedProgram = null, idBase = 2000) {
  const cleanHandle = handle.startsWith('@') ? handle : `@${handle}`;
  const urlsToTry = [
    `https://www.youtube.com/${cleanHandle}/videos`,
    `https://www.youtube.com/${cleanHandle}/streams`,
    `https://www.youtube.com/${cleanHandle}`
  ];

  let channelId = null;
  let htmlFallbackEntries = [];

  for (const url of urlsToTry) {
    try {
      const page = await fetchUrl(url);
      if (page.status === 200 && page.body) {
        const idMatch =
          page.body.match(/<meta\s+itemprop="identifier"\s+content="(UC[a-zA-Z0-9_-]+)"/i) ||
          page.body.match(/<meta\s+itemprop="channelId"\s+content="(UC[a-zA-Z0-9_-]+)"/i) ||
          page.body.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]+)/i) ||
          page.body.match(/"externalId":"(UC[a-zA-Z0-9_-]+)"/) ||
          page.body.match(/"browseId":"(UC[a-zA-Z0-9_-]+)"/);

        if (idMatch && idMatch[1]) {
          channelId = idMatch[1];
        }

        const parsedFromHtml = parseYouTubeInitialDataVideos(page.body, forcedProgram, idBase);
        if (parsedFromHtml.length > htmlFallbackEntries.length) {
          htmlFallbackEntries = parsedFromHtml;
        }
        if (channelId && htmlFallbackEntries.length > 0) break;
      }
    } catch (e) {}
  }

  if (channelId) {
    try {
      const xmlFeedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
      const xmlRes = await fetchUrl(xmlFeedUrl);
      if (xmlRes.status === 200 && xmlRes.body.includes('<entry>')) {
        const atomEntries = parseYouTubeAtomFeed(xmlRes.body, forcedProgram, idBase);
        if (atomEntries.length > 0) {
          return { channelId, feedUrl: xmlFeedUrl, episodes: atomEntries };
        }
      }
    } catch (e) {}
  }

  return {
    channelId: channelId || cleanHandle,
    feedUrl: `https://www.youtube.com/${cleanHandle}/videos`,
    episodes: htmlFallbackEntries
  };
}

// IDs fixos dos canais: o RSS por channel_id é mais estável que raspar a página do canal
const YT_CHANNEL_IDS = {
  '@startup-life-podcast': 'UCFzpjCsvQUYS9hRNrh3T1qw',
  '@Versao-Final-2-Podcast': 'UChXN9a1mp-YeHPWJJNtSaCA'
};

async function fetchYouTubeRss(xmlFeedUrl, forcedProgram, idBase) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const xmlRes = await fetchUrl(xmlFeedUrl);
      if (xmlRes.status === 200 && xmlRes.body.includes('<entry>')) {
        const entries = parseYouTubeAtomFeed(xmlRes.body, forcedProgram, idBase);
        if (entries.length > 0) return entries;
      } else {
        console.warn(`[feed] YouTube RSS respondeu ${xmlRes.status} (tentativa ${attempt + 1}): ${xmlFeedUrl}`);
      }
    } catch (e) {
      console.warn(`[feed] Falha no YouTube RSS (tentativa ${attempt + 1}): ${xmlFeedUrl}`, e.message);
    }
  }
  return [];
}

async function fetchYouTubeChannel(handle, forcedProgram = null, idBase = 2000) {
  const knownId = YT_CHANNEL_IDS[handle];
  if (knownId) {
    const xmlFeedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${knownId}`;
    const entries = await fetchYouTubeRss(xmlFeedUrl, forcedProgram, idBase);
    if (entries.length > 0) return { channelId: knownId, feedUrl: xmlFeedUrl, episodes: entries };
  }
  // Plano B: descobrir o canal pela página (método antigo)
  return fetchYouTubeChannelEpisodes(handle, forcedProgram, idBase);
}

// Última lista boa do YouTube e cópia salva em assets/feed-data.js, para o YouTube nunca ficar vazio
let lastGoodYoutube = null;
function loadStaticYoutubeEpisodes() {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'assets', 'feed-data.js'), 'utf8');
    const data = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    return Array.isArray(data.youtubeEpisodes) ? data.youtubeEpisodes : [];
  } catch (e) {
    console.warn('[feed] Não foi possível ler a cópia salva do YouTube:', e.message);
    return [];
  }
}

async function fetchYouTubePlaylistEpisodes(playlistId, forcedProgram = 'Fintech Life', idBase = 6000) {
  const xmlFeedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`;
  const atomEntries = await fetchYouTubeRss(xmlFeedUrl, forcedProgram, idBase);
  return { playlistId, feedUrl: xmlFeedUrl, episodes: atomEntries };
}

function fetchSpotifyShowHtml(url, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) return reject(new Error('Too many redirects'));
    https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const nextUrl = new URL(res.headers.location, url).toString();
        return resolve(fetchSpotifyShowHtml(nextUrl, redirectCount + 1));
      }
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    }).on('error', reject);
  });
}

let cachedVfSpotifyEpisodes = [];
const STARTUP_LIFE_SPOTIFY_SHOW_ID = '1a13foC0FSy4dkoF7jWoPU';
const VERSAO_FINAL_SPOTIFY_SHOW_ID = '46eyQfHyBXKM3DQJW8sfSp';
const VERSAO_FINAL_RSS_URL = process.env.VERSAO_FINAL_RSS_URL || 'https://anchor.fm/s/10eebb234/podcast/rss';

function normalizeTitleKey(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function fetchSpotifyShowEpisodeUrlMap(showId) {
  const map = new Map();
  try {
    const showRes = await fetchSpotifyShowHtml(`https://open.spotify.com/show/${showId}`);
    if (showRes.status === 200 && showRes.body) {
      const stateMatch = showRes.body.match(/<script id="initialState" type="text\/plain">([\s\S]*?)<\/script>/);
      if (stateMatch && stateMatch[1]) {
        const stateJson = JSON.parse(Buffer.from(stateMatch[1].trim(), 'base64').toString('utf8'));
        const showObj = stateJson?.entities?.items?.[`spotify:show:${showId}`];
        const rawEpisodes = (showObj?.pages?.items || [])
          .map(it => it?.entity?.data)
          .filter(d => d && d.__typename === 'Episode');
        for (const ep of rawEpisodes) {
          if (ep.id && ep.name) {
            const key = normalizeTitleKey(cleanEpisodeTitle(ep.name));
            if (key) map.set(key, `https://open.spotify.com/episode/${ep.id}`);
          }
        }
      }
    }
  } catch (e) {}
  return map;
}

function resolveSpotifyEpisodeUrl(title, urlMap, defaultShowId) {
  const norm = normalizeTitleKey(title);
  if (urlMap && urlMap.has(norm)) {
    return urlMap.get(norm);
  }
  if (urlMap) {
    for (const [k, url] of urlMap.entries()) {
      if (k.length > 10 && (norm.includes(k) || k.includes(norm))) {
        return url;
      }
    }
  }
  return `https://open.spotify.com/show/${defaultShowId}`;
}

async function fetchVersaoFinalSpotifyEpisodes(vfYoutubeEpisodes) {
  const spotifyShowId = VERSAO_FINAL_SPOTIFY_SHOW_ID;
  let vfShowCoverUrl = 'https://i.scdn.co/image/ab6765630000ba8a40a75f8c044b22bb78a62b4b';
  const spotifyNativeEpisodes = [];

  // 0. If direct RSS URL is configured for Versão Final (2), parse native RSS items directly
  if (VERSAO_FINAL_RSS_URL) {
    try {
      const [rssRes, vfUrlMap] = await Promise.all([
        fetchUrl(VERSAO_FINAL_RSS_URL),
        fetchSpotifyShowEpisodeUrlMap(spotifyShowId)
      ]);
      if (rssRes.status === 200 && rssRes.body.includes('<item>')) {
        const rssImg = extractAttr(rssRes.body, 'itunes:image', 'href') || vfShowCoverUrl;
        const parsed = parseRssItems(rssRes.body, rssImg, 'Versão Final (2)', 3000).map(ep => ({
          ...ep,
          spotifyShowId,
          spotifyUrl: resolveSpotifyEpisodeUrl(ep.title, vfUrlMap, spotifyShowId)
        }));
        if (parsed.length > 0) {
          cachedVfSpotifyEpisodes = parsed;
          return parsed;
        }
      }
    } catch (e) {}
  }

  // 1. Fetch official Spotify Show page initialState from https://open.spotify.com/show/46eyQfHyBXKM3DQJW8sfSp
  try {
    const showRes = await fetchSpotifyShowHtml(`https://open.spotify.com/show/${spotifyShowId}`);
    if (showRes.status === 200 && showRes.body) {
      const stateMatch = showRes.body.match(/<script id="initialState" type="text\/plain">([\s\S]*?)<\/script>/);
      if (stateMatch && stateMatch[1]) {
        const stateJson = JSON.parse(Buffer.from(stateMatch[1].trim(), 'base64').toString('utf8'));
        const showObj = stateJson?.entities?.items?.[`spotify:show:${spotifyShowId}`];
        const showCover = (showObj?.coverArt?.sources || []).find(s => s.width >= 600)?.url || showObj?.coverArt?.sources?.[0]?.url;
        if (showCover) vfShowCoverUrl = showCover;

        const pageItems = showObj?.pages?.items || [];
        const rawEpisodes = pageItems
          .map(it => it?.entity?.data)
          .filter(d => d && d.__typename === 'Episode');

        rawEpisodes.forEach((ep, idx) => {
          const epThumb =
            (ep.coverArt?.sources || []).find(s => s.width >= 600)?.url ||
            (ep.coverArt?.sources || []).find(s => s.width >= 300)?.url ||
            ep.coverArt?.sources?.[0]?.url ||
            vfShowCoverUrl;

          const audioUrl =
            ep.previewPlayback?.audioPreview?.cdnUrl ||
            ep.audio?.items?.[0]?.url ||
            null;

          const durSec = Math.floor((ep.duration?.totalMilliseconds || 2796000) / 1000);
          const m = Math.floor(durSec / 60);
          const s = Math.floor(durSec % 60);
          const durStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

          let formattedDate = 'RECENTE';
          let timestamp = Date.now() - idx * 86400000;
          if (ep.releaseDate?.isoString) {
            try {
              const d = new Date(ep.releaseDate.isoString);
              if (!isNaN(d.getTime())) {
                timestamp = d.getTime();
                formattedDate = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
              }
            } catch (e) {}
          }

          const cleanTitle = cleanEpisodeTitle(ep.name || 'Versão Final (2)');
          const summary = cleanEpisodeDescription(ep.description || '', cleanTitle, 'Versão Final (2)');

          // Match with full-length episode stream so playback starts at 00:00 instead of Spotify's 30s middle preview
          const matchedYt = (vfYoutubeEpisodes || []).find(yt => {
            const spWords = (cleanTitle || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+|\|/).filter(w => w.length > 4);
            const ytNorm = (yt.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            return spWords.some(w => ytNorm.includes(w) && w !== 'versao' && w !== 'final');
          }) || null;

          spotifyNativeEpisodes.push({
            id: 3000 - idx,
            timestamp,
            sourceType: 'spotify',
            spotifyEpisodeId: ep.id || null,
            spotifyShowId,
            spotifyUrl: ep.id ? `https://open.spotify.com/episode/${ep.id}` : `https://open.spotify.com/show/${spotifyShowId}`,
            code: `VF #${rawEpisodes.length - idx}`,
            program: 'Versão Final (2)',
            category: 'Versão Final (2)',
            date: formattedDate,
            duration: durStr,
            durationSec: durSec,
            title: cleanTitle,
            thumbUrl: epThumb,
            audioUrl: matchedYt?.youtubeVideoId ? null : audioUrl,
            youtubeAudioId: matchedYt?.youtubeVideoId || null,
            youtubeVideoId: null,
            summary
          });
        });
      }
    }
  } catch (e) {}

  if (spotifyNativeEpisodes.length > 0) {
    cachedVfSpotifyEpisodes = spotifyNativeEpisodes;
    return spotifyNativeEpisodes;
  }

  if (cachedVfSpotifyEpisodes.length > 0) {
    return cachedVfSpotifyEpisodes;
  }

  return [];
}

async function getLiveFeedData() {
  // 1. Fetch Startup Life Spotify / Simplecast RSS Feed
  const searchUrl = 'https://itunes.apple.com/search?term=Startup+Life+Silva+Lopes&country=BR&media=podcast&entity=podcast&limit=5';
  const searchRes = await fetchUrl(searchUrl);
  const searchJson = JSON.parse(searchRes.body);

  let rssFeedUrl = 'https://feeds.simplecast.com/startuplife';
  let channelImage = '';

  if (searchJson.results && searchJson.results.length > 0) {
    const show = searchJson.results.find(r =>
      (r.collectionName && r.collectionName.toLowerCase().includes('startup life')) ||
      (r.artistName && r.artistName.toLowerCase().includes('silva lopes'))
    ) || searchJson.results[0];

    if (show.feedUrl) rssFeedUrl = show.feedUrl;
    if (show.artworkUrl600) channelImage = show.artworkUrl600;
  }

  const [rssRes, slUrlMap] = await Promise.all([
    fetchUrl(rssFeedUrl),
    fetchSpotifyShowEpisodeUrlMap(STARTUP_LIFE_SPOTIFY_SHOW_ID)
  ]);
  const rssChannelImg = extractAttr(rssRes.body, 'itunes:image', 'href') || channelImage;
  const slSpotifyEpisodes = parseRssItems(rssRes.body, rssChannelImg, 'Startup Life', 1000).map(ep => ({
    ...ep,
    spotifyShowId: STARTUP_LIFE_SPOTIFY_SHOW_ID,
    spotifyUrl: resolveSpotifyEpisodeUrl(ep.title, slUrlMap, STARTUP_LIFE_SPOTIFY_SHOW_ID)
  }));

  // 2. Fetch YouTube channels and Fintech Life playlist in parallel
  const [slYtData, vfYtData, ftlYtData] = await Promise.all([
    fetchYouTubeChannel('@startup-life-podcast', null, 2000),
    fetchYouTubeChannel('@Versao-Final-2-Podcast', 'Versão Final (2)', 4000),
    fetchYouTubePlaylistEpisodes('PLHA9dlpmDGwJtCFvw0bjPWS-VoLAUz5Jg', 'Fintech Life', 6000)
  ]);

  // 3. Fetch Versão Final (2) Spotify show (46eyQfHyBXKM3DQJW8sfSp)
  const vfSpotifyEpisodes = await fetchVersaoFinalSpotifyEpisodes(vfYtData.episodes);

  // De-duplicate YouTube videos (Fintech Life takes priority for videos in that playlist)
  const seenYtVideos = new Set();
  const allYoutube = [];

  for (const ep of ftlYtData.episodes) {
    if (ep.youtubeVideoId && !seenYtVideos.has(ep.youtubeVideoId)) {
      seenYtVideos.add(ep.youtubeVideoId);
      allYoutube.push(ep);
    }
  }

  for (const ep of vfYtData.episodes) {
    if (ep.youtubeVideoId && !seenYtVideos.has(ep.youtubeVideoId)) {
      seenYtVideos.add(ep.youtubeVideoId);
      allYoutube.push(ep);
    }
  }

  for (const ep of slYtData.episodes) {
    if (ep.youtubeVideoId && !seenYtVideos.has(ep.youtubeVideoId)) {
      seenYtVideos.add(ep.youtubeVideoId);
      allYoutube.push(ep);
    }
  }

  // Merge and sort by timestamp (newest first)
  const allSpotify = [...slSpotifyEpisodes, ...vfSpotifyEpisodes].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  allYoutube.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  console.log(`[feed] YouTube: Startup Life ${slYtData.episodes.length}, Versão Final ${vfYtData.episodes.length}, Fintech Life ${ftlYtData.episodes.length}`);
  let youtubeFromBackup = false;
  if (allYoutube.length > 0) {
    lastGoodYoutube = allYoutube.slice();
  } else {
    // YouTube não respondeu: usa a última lista boa ou a cópia salva
    const backup = (lastGoodYoutube && lastGoodYoutube.length) ? lastGoodYoutube : loadStaticYoutubeEpisodes();
    allYoutube.push(...backup);
    youtubeFromBackup = true;
    console.warn(`[feed] YouTube veio vazio; usando ${allYoutube.length} episódios da cópia de segurança`);
  }

  return {
    rssSource: rssFeedUrl,
    youtubeSource: slYtData.feedUrl,
    versaoFinalYoutubeSource: vfYtData.feedUrl,
    fintechLifeYoutubeSource: ftlYtData.feedUrl,
    versaoFinalRssSource: VERSAO_FINAL_RSS_URL,
    versaoFinalSpotifyShow: 'https://open.spotify.com/show/46eyQfHyBXKM3DQJW8sfSp',
    channelImage: rssChannelImg,
    spotifyCount: allSpotify.length,
    youtubeCount: allYoutube.length,
    youtubeFromBackup,
    spotifyEpisodes: allSpotify,
    youtubeEpisodes: allYoutube
  };
}

let cachedFeed = null;
let lastFetchTime = 0;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff'
};

const GA_ID = process.env.GA_MEASUREMENT_ID || 'G-STARTUPLIFE';

function sendCompressedResponse(req, res, statusCode, headers, body) {
  headers['X-Content-Type-Options'] = 'nosniff';
  headers['X-Frame-Options'] = 'SAMEORIGIN';
  headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';

  let content = body;
  if (typeof content === 'string' && GA_ID !== 'G-STARTUPLIFE' && headers['Content-Type']?.includes('text/html')) {
    content = content.replace(/G-STARTUPLIFE/g, GA_ID);
  }

  const acceptEncoding = req.headers['accept-encoding'] || '';
  const isCompressible = /text|javascript|json|xml|svg/i.test(headers['Content-Type'] || '');

  if (isCompressible && acceptEncoding.includes('gzip')) {
    zlib.gzip(content, (err, compressed) => {
      if (err) {
        res.writeHead(statusCode, headers);
        return res.end(content);
      }
      headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = compressed.length;
      res.writeHead(statusCode, headers);
      res.end(compressed);
    });
  } else {
    res.writeHead(statusCode, headers);
    res.end(content);
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  // Defense in depth: rewrite or redirect any requests with /hosts/ prefix
  if (req.url.startsWith('/hosts/index.html')) {
    res.writeHead(302, { Location: '/' });
    return res.end();
  }
  if (req.url.startsWith('/hosts/assets/')) {
    req.url = req.url.replace('/hosts/assets/', '/assets/');
  }
  if (req.url.startsWith('/hosts/api/')) {
    req.url = req.url.replace('/hosts/api/', '/api/');
  }

  // Cloud Run Health Check
  if (req.url === '/health' || req.url === '/_ah/health' || req.url === '/ping') {
    return sendCompressedResponse(req, res, 200, { 'Content-Type': 'text/plain; charset=utf-8' }, 'OK');
  }

  // Robots.txt
  if (req.url === '/robots.txt') {
    const robotsPath = path.join(__dirname, 'robots.txt');
    return fs.readFile(robotsPath, (err, content) => {
      if (err) {
        res.writeHead(404);
        return res.end('Not found');
      }
      sendCompressedResponse(req, res, 200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=86400'
      }, content);
    });
  }

  // Sitemap.xml
  if (req.url === '/sitemap.xml') {
    const sitemapPath = path.join(__dirname, 'sitemap.xml');
    return fs.readFile(sitemapPath, (err, content) => {
      if (err) {
        res.writeHead(404);
        return res.end('Not found');
      }
      sendCompressedResponse(req, res, 200, {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=86400'
      }, content);
    });
  }

  // Favicon.ico
  if (req.url === '/favicon.ico') {
    const iconPath = path.join(__dirname, 'assets', 'logo-dark.png');
    return fs.readFile(iconPath, (err, content) => {
      if (err) {
        res.writeHead(404);
        return res.end();
      }
      sendCompressedResponse(req, res, 200, {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable'
      }, content);
    });
  }

  // Static Assets (no-cache for js/css to prevent stale scripts; immutable for images/fonts)
  if (req.url.startsWith('/assets/')) {
    const rawPath = req.url.split('?')[0].replace('/assets/', '');
    const safePath = path.normalize(rawPath).replace(/^(\.\.[\/\\])+/, '');
    const assetPath = path.join(__dirname, 'assets', safePath);
    const ext = path.extname(assetPath).toLowerCase();
    return fs.readFile(assetPath, (err, content) => {
      if (err) {
        res.writeHead(404);
        return res.end('Asset not found');
      }
      const isCode = ext === '.js' || ext === '.css';
      const cacheControl = isCode ? 'no-cache, no-store, must-revalidate' : 'public, max-age=31536000, immutable';
      sendCompressedResponse(req, res, 200, { 
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': cacheControl
      }, content);
    });
  }

  // Live Feed API
  if (req.url.startsWith('/api/feed')) {
    try {
      const now = Date.now();
      // ?refresh=1 só força nova busca se o cache tiver mais de 60s (evita que visitantes martelem os feeds)
      const forceRefresh = req.url.includes('refresh=1') && now - lastFetchTime > 60 * 1000;
      if (forceRefresh || !cachedFeed || now - lastFetchTime > 5 * 60 * 1000) {
        cachedFeed = await getLiveFeedData();
        lastFetchTime = now;
      }
      return sendCompressedResponse(req, res, 200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=180, stale-while-revalidate=300'
      }, JSON.stringify(cachedFeed));
    } catch (err) {
      console.error('Falha ao montar o feed:', err);
      return sendCompressedResponse(req, res, 500, {
        'Content-Type': 'application/json; charset=utf-8'
      }, JSON.stringify({ error: 'Feed temporariamente indisponível' }));
    }
  }

  // Dark Mode Route
  if (req.url === '/dark' || req.url === '/dark.html' || req.url.startsWith('/dark?') || req.url === '/dark/') {
    const darkPath = path.join(__dirname, 'dark.html');
    return fs.readFile(darkPath, (err, content) => {
      if (err) {
        res.writeHead(500);
        return res.end('Error loading dark.html');
      }
      sendCompressedResponse(req, res, 200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }, content);
    });
  }

  // Hosts Route
  if (req.url === '/hosts' || req.url === '/hosts.html' || req.url.startsWith('/hosts?') || req.url === '/hosts/') {
    const hostsPath = path.join(__dirname, 'hosts.html');
    return fs.readFile(hostsPath, (err, content) => {
      if (err) {
        res.writeHead(500);
        return res.end('Error loading hosts.html');
      }
      sendCompressedResponse(req, res, 200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }, content);
    });
  }

  // Root / Index Route
  const filePath = path.join(__dirname, 'index.html');
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(500);
      return res.end('Error loading index.html');
    }
    sendCompressedResponse(req, res, 200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    }, content);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Startup Life Server rodando na porta ${PORT}`);
});
