/**
 * Startup Life — Unified Player Core & Seamless Navigation
 * Provides:
 * 1. Global continuous audio playback across page transitions
 * 2. Theme management (Dark / Light) with localStorage persistence
 * 3. Seamless PJAX routing (instant DOM swapping of #main-content without audio reload)
 */

// =============================================================================
// 1. THEME MANAGEMENT
// =============================================================================
function initTheme() {
  const saved = localStorage.getItem('sl_theme');
  const isDark = saved === 'dark' || (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (isDark) {
    document.documentElement.classList.add('theme-dark');
  } else {
    document.documentElement.classList.remove('theme-dark');
  }
}

function toggleTheme() {
  const isCurrentlyDark = document.documentElement.classList.contains('theme-dark');
  const newTheme = isCurrentlyDark ? 'light' : 'dark';
  if (newTheme === 'dark') {
    document.documentElement.classList.add('theme-dark');
  } else {
    document.documentElement.classList.remove('theme-dark');
  }
  localStorage.setItem('sl_theme', newTheme);
}

// Ensure theme is applied immediately
initTheme();

// =============================================================================
// 2. AUDIO PLAYER STATE & CONTROLS
// =============================================================================
let activeEpisode = (typeof rawEpisodes !== 'undefined' && rawEpisodes.length > 0) ? rawEpisodes[0] : null;
let isPlaying = false;
let currentSec = 0;
let playbackSpeed = 1.0;
const speedOptions = [1.0, 1.25, 1.5, 2.0];

let audioEl = null;
let bgYtPlayer = null;
let bgYtReady = false;
let pendingBgYtAction = null;

function getAudioElement() {
  if (!audioEl) {
    audioEl = document.getElementById('real-podcast-audio');
    if (audioEl) {
      audioEl.addEventListener('timeupdate', () => {
        if (!audioEl.paused) {
          currentSec = Math.floor(audioEl.currentTime);
          if (audioEl.duration && !isNaN(audioEl.duration) && audioEl.duration > 120) {
            if (activeEpisode) activeEpisode.durationSec = Math.floor(audioEl.duration);
          }
          updatePlayerUI();
        }
      });
      audioEl.addEventListener('ended', () => {
        isPlaying = false;
        updatePlayerUI();
      });
    }
  }
  return audioEl;
}

// YouTube Background Audio Setup
window.onYouTubeIframeAPIReady = function () {
  const container = document.getElementById('bg-yt-audio-player');
  if (!container) return;
  bgYtPlayer = new YT.Player('bg-yt-audio-player', {
    height: '1',
    width: '1',
    playerVars: { autoplay: 0, controls: 0, rel: 0, playsinline: 1 },
    events: {
      onReady: () => {
        bgYtReady = true;
        if (pendingBgYtAction) {
          const act = pendingBgYtAction;
          pendingBgYtAction = null;
          if (act.autoPlay) {
            bgYtPlayer.loadVideoById({ videoId: act.videoId, startSeconds: act.startSeconds || 0 });
            bgYtPlayer.setPlaybackRate(playbackSpeed);
            bgYtPlayer.playVideo();
          } else {
            bgYtPlayer.cueVideoById({ videoId: act.videoId, startSeconds: act.startSeconds || 0 });
          }
        }
      }
    }
  });
};

// Interval for YouTube playback tracking & storage sync
setInterval(() => {
  if (isPlaying && activeEpisode) {
    if (activeEpisode.sourceType !== 'youtube' && activeEpisode.youtubeAudioId && bgYtReady && bgYtPlayer && typeof bgYtPlayer.getCurrentTime === 'function') {
      const t = bgYtPlayer.getCurrentTime();
      if (typeof t === 'number' && !isNaN(t)) {
        currentSec = Math.floor(t);
      }
      const d = typeof bgYtPlayer.getDuration === 'function' ? bgYtPlayer.getDuration() : 0;
      if (d && !isNaN(d) && d > 120) {
        activeEpisode.durationSec = Math.floor(d);
      }
      updatePlayerUI();
    } else {
      const el = getAudioElement();
      if (el && (el.paused || !el.src)) {
        currentSec = Math.min(activeEpisode.durationSec || 2700, currentSec + Math.round(playbackSpeed));
        updatePlayerUI();
      }
    }
    // Save state
    try {
      sessionStorage.setItem('sl_active_ep_id', activeEpisode.id);
      sessionStorage.setItem('sl_current_sec', currentSec);
      sessionStorage.setItem('sl_is_playing', isPlaying ? '1' : '0');
    } catch (e) {}
  }
}, 500);

function formatTime(sec) {
  if (isNaN(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function updatePlayerUI() {
  if (!activeEpisode) return;

  // 1. Update Sticky Mini-Player (Present on ALL pages)
  const stickyMiniPlayer = document.getElementById('sticky-mini-player');
  if (stickyMiniPlayer) {
    stickyMiniPlayer.style.display = 'block';
    
    const miniThumb = document.getElementById('mini-ep-thumb');
    if (miniThumb) {
      miniThumb.src = activeEpisode.cover || 'assets/cover-startuplife.jpg';
      miniThumb.alt = activeEpisode.title;
    }

    const miniProg = document.getElementById('mini-ep-program');
    if (miniProg) miniProg.textContent = activeEpisode.program || 'Startup Life';

    const miniTitle = document.getElementById('mini-ep-title');
    if (miniTitle) miniTitle.textContent = activeEpisode.title;

    const miniCur = document.getElementById('mini-current-time');
    if (miniCur) miniCur.textContent = formatTime(currentSec);

    const dur = activeEpisode.durationSec || 2700;
    const miniTot = document.getElementById('mini-total-time');
    if (miniTot) miniTot.textContent = formatTime(dur);

    const miniBar = document.getElementById('mini-progress-bar');
    if (miniBar) {
      const pct = Math.min(100, Math.max(0, (currentSec / dur) * 100));
      miniBar.style.width = pct + '%';
    }

    const miniIcon = document.getElementById('mini-play-icon');
    if (miniIcon) {
      miniIcon.innerHTML = isPlaying 
        ? '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>' 
        : '<path d="M8 5v14l11-7z"/>';
    }

    const miniSpeedBtn = document.getElementById('mini-speed-btn');
    if (miniSpeedBtn) miniSpeedBtn.textContent = playbackSpeed + 'x';

    const miniSpOpen = document.getElementById('mini-sp-open-btn');
    if (miniSpOpen && activeEpisode.spotifyUrl) {
      miniSpOpen.href = activeEpisode.spotifyUrl;
    }
  }

  // 2. If Home page Hero Player is in DOM, update it too
  if (typeof renderWaveform === 'function') {
    renderWaveform();
  }
  if (typeof syncPlayIcons === 'function') {
    syncPlayIcons();
  }
}

function loadEpisodeIntoPlayer(ep, autoPlay = false) {
  if (!ep) return;
  activeEpisode = ep;
  currentSec = 0;
  isPlaying = !!autoPlay;

  const el = getAudioElement();
  if (ep.sourceType === 'youtube') {
    if (el) el.pause();
    // YouTube video handling if iframe exists on Home
    const ytIframe = document.getElementById('yt-video-frame');
    if (ytIframe) {
      ytIframe.src = 'https://www.youtube.com/embed/' + ep.youtubeId + '?autoplay=' + (autoPlay ? '1' : '0') + '&rel=0';
    }
  } else {
    if (ep.audioUrl && el) {
      el.src = ep.audioUrl;
      el.playbackRate = playbackSpeed;
      if (autoPlay) {
        el.play().catch(() => {});
      }
    } else if (ep.youtubeAudioId) {
      if (el) el.pause();
      if (bgYtReady && bgYtPlayer && typeof bgYtPlayer.loadVideoById === 'function') {
        if (autoPlay) {
          bgYtPlayer.loadVideoById({ videoId: ep.youtubeAudioId, startSeconds: 0 });
          bgYtPlayer.setPlaybackRate(playbackSpeed);
          bgYtPlayer.playVideo();
        } else {
          bgYtPlayer.cueVideoById({ videoId: ep.youtubeAudioId, startSeconds: 0 });
        }
      } else {
        pendingBgYtAction = { videoId: ep.youtubeAudioId, autoPlay, startSeconds: 0 };
      }
    }
  }

  updatePlayerUI();
}

function playEpisodeById(id) {
  if (typeof rawEpisodes === 'undefined') return;
  const ep = rawEpisodes.find(e => e.id === Number(id));
  if (!ep) return;
  loadEpisodeIntoPlayer(ep, true);
}

function togglePlay() {
  if (!activeEpisode) {
    if (typeof rawEpisodes !== 'undefined' && rawEpisodes.length > 0) {
      loadEpisodeIntoPlayer(rawEpisodes[0], true);
      return;
    }
  }

  const el = getAudioElement();
  if (isPlaying) {
    isPlaying = false;
    if (el && !el.paused) el.pause();
    if (bgYtReady && bgYtPlayer && typeof bgYtPlayer.pauseVideo === 'function') {
      bgYtPlayer.pauseVideo();
    }
  } else {
    isPlaying = true;
    if (activeEpisode && activeEpisode.audioUrl && el) {
      el.playbackRate = playbackSpeed;
      el.play().catch(() => {});
    } else if (activeEpisode && activeEpisode.youtubeAudioId && bgYtReady && bgYtPlayer && typeof bgYtPlayer.playVideo === 'function') {
      bgYtPlayer.setPlaybackRate(playbackSpeed);
      bgYtPlayer.playVideo();
    }
  }
  updatePlayerUI();
}

function skipSeconds(sec) {
  if (!activeEpisode) return;
  const dur = activeEpisode.durationSec || 2700;
  currentSec = Math.max(0, Math.min(dur, currentSec + sec));

  const el = getAudioElement();
  if (el && el.src) {
    el.currentTime = currentSec;
  }
  if (activeEpisode.youtubeAudioId && bgYtReady && bgYtPlayer && typeof bgYtPlayer.seekTo === 'function') {
    bgYtPlayer.seekTo(currentSec, true);
  }
  updatePlayerUI();
}

function cycleSpeed() {
  const idx = speedOptions.indexOf(playbackSpeed);
  playbackSpeed = speedOptions[(idx + 1) % speedOptions.length];

  const el = getAudioElement();
  if (el) el.playbackRate = playbackSpeed;
  if (bgYtReady && bgYtPlayer && typeof bgYtPlayer.setPlaybackRate === 'function') {
    bgYtPlayer.setPlaybackRate(playbackSpeed);
  }
  updatePlayerUI();
}

function scrubFromStickyBar(event) {
  if (!activeEpisode) return;
  const rect = event.currentTarget.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const dur = activeEpisode.durationSec || 2700;
  currentSec = Math.floor(ratio * dur);

  const el = getAudioElement();
  if (el && el.src) el.currentTime = currentSec;
  if (activeEpisode.youtubeAudioId && bgYtReady && bgYtPlayer && typeof bgYtPlayer.seekTo === 'function') {
    bgYtPlayer.seekTo(currentSec, true);
  }
  updatePlayerUI();
}

// Restore saved player state if available
function restorePlayerState() {
  try {
    const savedId = sessionStorage.getItem('sl_active_ep_id');
    const savedSec = sessionStorage.getItem('sl_current_sec');
    const savedPlaying = sessionStorage.getItem('sl_is_playing') === '1';

    if (savedId && typeof rawEpisodes !== 'undefined') {
      const found = rawEpisodes.find(e => e.id === Number(savedId));
      if (found) {
        activeEpisode = found;
        if (savedSec) currentSec = Number(savedSec);
        if (savedPlaying) {
          loadEpisodeIntoPlayer(found, true);
          if (savedSec) skipSeconds(Number(savedSec));
        } else {
          loadEpisodeIntoPlayer(found, false);
          if (savedSec) currentSec = Number(savedSec);
        }
      }
    }
  } catch (e) {}
  updatePlayerUI();
}

// =============================================================================
// 3. SEAMLESS NAVIGATION (PJAX)
// =============================================================================
function initSeamlessNavigation() {
  document.addEventListener('click', function (e) {
    const link = e.target.closest('a');
    if (!link) return;

    const href = link.getAttribute('href');
    if (!href) return;

    // Ignore external, target blank, tel, mailto, anchor only
    if (link.target === '_blank' || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return;
    if (href.startsWith('#')) return; // same-page hash

    const currentUrl = new URL(window.location.href);
    const targetUrl = new URL(link.href, window.location.origin);

    // Only handle internal links
    if (targetUrl.origin !== currentUrl.origin) return;

    // If same page with hash
    if (targetUrl.pathname === currentUrl.pathname && targetUrl.hash) {
      const targetElem = document.querySelector(targetUrl.hash);
      if (targetElem) {
        e.preventDefault();
        targetElem.scrollIntoView({ behavior: 'smooth' });
        history.pushState({}, '', targetUrl.href);
      }
      return;
    }

    // Intercept page navigation
    e.preventDefault();
    performSeamlessTransition(targetUrl.href);
  });

  window.addEventListener('popstate', function () {
    performSeamlessTransition(window.location.href, false);
  });
}

async function performSeamlessTransition(url, updateHistory = true) {
  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      window.location.href = url;
      return;
    }
    const htmlText = await resp.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlText, 'text/html');

    const newMain = doc.getElementById('main-content');
    const curMain = document.getElementById('main-content');

    if (!newMain || !curMain) {
      window.location.href = url;
      return;
    }

    // Smoothly swap main content
    curMain.innerHTML = newMain.innerHTML;
    document.title = doc.title;

    if (updateHistory) {
      history.pushState({}, '', url);
    }

    // Update active nav link classes
    const targetPath = new URL(url).pathname;
    const isHosts = targetPath.includes('hosts');
    document.querySelectorAll('header nav a').forEach(a => {
      const aHref = a.getAttribute('href') || '';
      if (isHosts && aHref.includes('hosts')) {
        a.classList.add('text-[#0A192F]', 'font-semibold');
        a.classList.remove('text-slate-500', 'text-slate-400');
      } else if (!isHosts && (aHref.includes('index') || aHref === '#' || aHref.startsWith('#'))) {
        a.classList.remove('font-semibold');
      }
    });

    // Check if target URL has a hash
    const targetHash = new URL(url).hash;
    if (targetHash) {
      setTimeout(() => {
        const el = document.querySelector(targetHash);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    // Run page-specific initialization
    if (typeof onPageNavigated === 'function') {
      onPageNavigated(targetPath);
    }

    // Keep player state active & synchronized!
    updatePlayerUI();
  } catch (err) {
    console.error('Seamless transition error, fallback to normal navigation:', err);
    window.location.href = url;
  }
}

// Global page navigated callback
function onPageNavigated(path) {
  const isHosts = path.includes('hosts');
  if (!isHosts && typeof renderFeed === 'function') {
    // We came back to Home: re-render feed and waveform
    renderCategoryFilters();
    renderFeed();
    renderWaveform();
  }
}

// On initial DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initSeamlessNavigation();
  restorePlayerState();
});
