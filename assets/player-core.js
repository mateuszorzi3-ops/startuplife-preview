/**
 * Startup Life — Global Player Core & Seamless Router (for Hosts page)
 */

// 1. Theme Management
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
  const isDark = document.documentElement.classList.toggle('theme-dark');
  localStorage.setItem('sl_theme', isDark ? 'dark' : 'light');
}

// 2. Feed Source Switcher (Spotify / YouTube)
window.switchFeedSource = function (source) {
  try {
    sessionStorage.setItem('sl_active_source', source);
  } catch (e) {}

  if (typeof setFeedSource === 'function' && document.getElementById('feed-section')) {
    setFeedSource(source);
    const sec = document.getElementById('feed-section');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
  } else {
    window.location.href = 'index.html#feed-section';
  }
};

// Run immediately
initTheme();
