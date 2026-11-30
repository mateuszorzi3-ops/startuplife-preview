/**
 * Startup Life — Global Seamless Router & Persistent Audio Core
 * Guarantees zero-interruption audio playback across pages (Home <-> Hosts),
 * persistent dark/light theme, and seamless feed switching.
 */

(function () {
  'use strict';

  // 1. Theme System (Defaults to system theme, only overridden by user interaction with theme toggle button)
  function getSystemTheme() {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function getEffectiveTheme() {
    try {
      var manual = localStorage.getItem('sl_manual_theme');
      if (manual === 'dark' || manual === 'light') {
        return manual;
      }
    } catch (e) {}
    return getSystemTheme();
  }

  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.classList.add('theme-dark');
    } else {
      document.documentElement.classList.remove('theme-dark');
    }
  }

  window.initTheme = function () {
    applyTheme(getEffectiveTheme());
  };

  window.toggleTheme = function () {
    var isDark = document.documentElement.classList.contains('theme-dark');
    var newTheme = isDark ? 'light' : 'dark';
    applyTheme(newTheme);
    try {
      var sysTheme = getSystemTheme();
      if (newTheme === sysTheme) {
        localStorage.removeItem('sl_manual_theme');
      } else {
        localStorage.setItem('sl_manual_theme', newTheme);
      }
      localStorage.setItem('sl_theme', newTheme);
    } catch (e) {}
  };

  // Run theme immediately
  window.initTheme();

  // Listen to OS theme changes if user hasn't chosen a manual theme
  if (window.matchMedia) {
    var mql = window.matchMedia('(prefers-color-scheme: dark)');
    var onSystemThemeChange = function(e) {
      try {
        var manual = localStorage.getItem('sl_manual_theme');
        if (!manual) {
          applyTheme(e.matches ? 'dark' : 'light');
        }
      } catch (err) {}
    };
    if (mql.addEventListener) {
      mql.addEventListener('change', onSystemThemeChange);
    } else if (mql.addListener) {
      mql.addListener(onSystemThemeChange);
    }
  }

  // 2. Seamless PJAX Page Cache & Router
  var pageCache = {};

  // Preserve subpath deployments (e.g. '/startuplife-preview/' on GitHub Pages vs '/' on Cloud Run / localhost)
  var BASE_DIR = (function () {
    var p = window.location.pathname || '/';
    if (p.endsWith('/hosts') || p.endsWith('/hosts/')) {
      return p.replace(/\/hosts\/?$/, '/');
    }
    var lastSlash = p.lastIndexOf('/');
    return lastSlash >= 0 ? p.slice(0, lastSlash + 1) : '/';
  })();

  function normalizeRoute(href) {
    if (!href) return '/';
    var url = href.trim();
    if (BASE_DIR !== '/' && url.indexOf(BASE_DIR) === 0) {
      url = '/' + url.slice(BASE_DIR.length);
    }
    // Strip trailing index.html
    url = url.replace(/^index\.html/, '/').replace(/^\/index\.html/, '/');
    url = url.replace(/^hosts\.html/, '/hosts').replace(/^\/hosts\.html/, '/hosts');
    if (url === '') url = '/';
    return url;
  }

  function getNormalizedPathAndHash(href) {
    var norm = normalizeRoute(href);
    var parts = norm.split('#');
    var path = parts[0] || '/';
    var hash = parts[1] ? '#' + parts[1] : '';
    if (path === '' || path === '/index.html' || path === 'index.html') path = '/';
    if (path === '/hosts.html' || path === 'hosts.html' || path.indexOf('/hosts') === 0) path = '/hosts';
    var browserUrl = BASE_DIR !== '/'
      ? BASE_DIR + (path === '/hosts' ? 'hosts.html' : '') + hash
      : path + hash;
    return { path: path, hash: hash, fullUrl: browserUrl };
  }

  function getCurrentPath() {
    var p = window.location.pathname;
    if (p.includes('hosts')) return '/hosts';
    return '/';
  }

  function scrollToHash(hash) {
    if (!hash || hash === '#') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    var targetId = hash.replace(/^#/, '');
    var el = document.getElementById(targetId);
    if (el) {
      var header = document.querySelector('header');
      var headerHeight = header ? header.getBoundingClientRect().height : 80;
      var elPosition = el.getBoundingClientRect().top + window.pageYOffset;
      // Posiciona exatamente no limite superior da seção, compensando a altura exata do header
      var targetScrollTop = Math.max(0, Math.round(elPosition - headerHeight));
      window.scrollTo({
        top: targetScrollTop,
        behavior: 'smooth'
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  window.scrollToHash = scrollToHash;

  function updateHeaderNavState(activePath) {
    var isHosts = activePath === '/hosts';
    var navLinks = document.querySelectorAll('header nav:not(#mobile-menu) a');
    navLinks.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var norm = normalizeRoute(href);
      if (norm.startsWith('/hosts') || norm === 'hosts.html') {
        if (isHosts) {
          link.className = 'text-[#0A192F] font-semibold border-b-2 border-[#0A192F] pb-0.5';
        } else {
          link.className = 'hover:text-[#0A192F] transition-colors';
        }
      } else {
        if (isHosts) {
          link.className = 'hover:text-[#0A192F] transition-colors';
        }
      }
    });
  }

  // Cache initial page content as soon as DOM is ready
  function cacheCurrentPage() {
    var mainEl = document.getElementById('main-content');
    if (!mainEl) return;
    var currentPath = getCurrentPath();
    pageCache[currentPath] = {
      html: mainEl.innerHTML,
      title: document.title
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', cacheCurrentPage);
  } else {
    cacheCurrentPage();
  }

  function executeScriptsInElement(element) {
    var scripts = element.querySelectorAll('script');
    scripts.forEach(function (oldScript) {
      var newScript = document.createElement('script');
      Array.from(oldScript.attributes).forEach(function (attr) {
        newScript.setAttribute(attr.name, attr.value);
      });
      newScript.appendChild(document.createTextNode(oldScript.innerHTML));
      oldScript.parentNode.replaceChild(newScript, oldScript);
    });
  }

  window.navigateSeamlessly = function (href, onComplete, isPopState) {
    var route = getNormalizedPathAndHash(href);

    // Aberto direto do disco: não há servidor para o fetch nem rotas /hosts.
    // Mesma página só rola; outra página vira navegação normal para o arquivo .html.
    if (window.location.protocol === 'file:') {
      if (route.path === getCurrentPath()) {
        if (route.hash) scrollToHash(route.hash); else window.scrollTo({ top: 0, behavior: 'smooth' });
        if (typeof onComplete === 'function') onComplete();
        return;
      }
      window.location.href = (route.path === '/hosts' ? 'hosts.html' : 'index.html') + route.hash;
      return;
    }
    var targetPath = route.path;
    var targetHash = route.hash;
    var currentPath = getCurrentPath();
    var mainEl = document.getElementById('main-content');

    if (!mainEl) {
      window.location.href = href;
      return;
    }

    // Always update cache of current page before leaving it
    pageCache[currentPath] = {
      html: mainEl.innerHTML,
      title: document.title
    };

    function applyTargetView(html, title) {
      mainEl.innerHTML = html;
      if (title) document.title = title;
      document.body.dataset.page = targetPath === '/hosts' ? 'hosts' : 'home';
      updateHeaderNavState(targetPath);

      if (!isPopState) {
        history.pushState(null, '', route.fullUrl);
      }

      if (targetPath === '/' || targetPath === '') {
        if (typeof window.initHomePage === 'function') {
          window.initHomePage();
        }
      }

      if (targetHash) {
        requestAnimationFrame(function () {
          setTimeout(function () {
            scrollToHash(targetHash);
          }, 80);
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      if (typeof onComplete === 'function') {
        onComplete();
      }
    }

    // Same path: just scroll to target hash or top
    if (targetPath === currentPath) {
      if (!isPopState) {
        history.pushState(null, '', route.fullUrl);
      }
      if (targetHash) {
        scrollToHash(targetHash);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    // If cached, restore immediately
    if (pageCache[targetPath]) {
      applyTargetView(pageCache[targetPath].html, pageCache[targetPath].title);
      return;
    }

    // Fetch target HTML
    // Caminho relativo à BASE_DIR: funciona no servidor Node (/) e em subpastas do GitHub Pages (/repo/).
    var fetchUrl = BASE_DIR + (targetPath === '/hosts' ? 'hosts.html' : 'index.html');
    var fileUrl = fetchUrl + targetHash;
    fetch(fetchUrl)
      .then(function (res) {
        if (!res.ok) throw new Error('Falha ao carregar página: ' + res.status);
        return res.text();
      })
      .then(function (htmlStr) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(htmlStr, 'text/html');
        var fetchedMain = doc.getElementById('main-content');
        var fetchedTitle = doc.title || (targetPath === '/hosts' ? 'Equipe e Apresentadores | Startup Life Podcast' : 'Startup Life | O Podcast Oficial de Negócios e Inovação');

        if (!fetchedMain) {
          window.location.href = fileUrl;
          return;
        }

        // Cache page
        pageCache[targetPath] = {
          html: fetchedMain.innerHTML,
          title: fetchedTitle
        };

        // If target is home and home scripts are not yet registered, execute them
        if (targetPath === '/' && typeof window.initHomePage !== 'function') {
          var homeScripts = doc.querySelectorAll('body script');
          homeScripts.forEach(function (s) {
            if (s.src && !s.src.includes('player-core.js')) {
              var sc = document.createElement('script');
              sc.src = s.src;
              document.body.appendChild(sc);
            } else if (!s.src && s.textContent.includes('applyFeedSourceSelection')) {
              var inlineSc = document.createElement('script');
              inlineSc.textContent = s.textContent;
              document.body.appendChild(inlineSc);
            }
          });
        }

        applyTargetView(fetchedMain.innerHTML, fetchedTitle);
      })
      .catch(function (err) {
        console.warn('Seamless transition fallback to hard navigation:', err);
        window.location.href = fileUrl;
      });
  };

  // 3. Intercept Link Clicks for Seamless PJAX Navigation
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;

    var href = a.getAttribute('href');
    if (!href) return;

    // Aberto direto do disco (duplo clique): sem servidor para buscar as páginas,
    // então deixa o navegador seguir o link relativo normalmente.
    if (window.location.protocol === 'file:') return;

    // Ignore external, tel, mailto, target="_blank", or javascript links
    if (
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('javascript:') ||
      a.getAttribute('target') === '_blank'
    ) {
      return;
    }

    // Internal navigation targets
    var isInternal = (
      href.startsWith('#') ||
      href === '/' ||
      href.startsWith('/#') ||
      href === '/hosts' ||
      href.startsWith('/hosts#') ||
      href === 'hosts.html' ||
      href.startsWith('hosts.html#') ||
      href === 'index.html' ||
      href.startsWith('index.html#') ||
      href.startsWith('/index.html')
    );

    if (isInternal) {
      e.preventDefault();
      window.navigateSeamlessly(href);
    }
  });

  // Handle browser Back / Forward buttons without reloading or stopping audio
  window.addEventListener('popstate', function () {
    if (window.location.protocol === 'file:') return;
    var route = window.location.pathname + window.location.hash;
    window.navigateSeamlessly(route, null, true);
  });

  // 4. Feed Source Switcher (Spotify / YouTube)
  window.switchFeedSource = function (source) {
    try {
      sessionStorage.setItem('sl_active_source', source);
    } catch (e) {}

    // Update buttons styling in header immediately
    var spBtn = document.getElementById('src-sp-btn');
    var ytBtn = document.getElementById('src-yt-btn');
    if (spBtn && ytBtn) {
      if (source === 'youtube') {
        ytBtn.className = 'flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#0A192F] text-white transition-all cursor-pointer shadow-xs';
        spBtn.className = 'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-slate-600 hover:text-[#0A192F] transition-all cursor-pointer';
      } else {
        spBtn.className = 'flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-[#0A192F] text-white transition-all cursor-pointer shadow-xs';
        ytBtn.className = 'flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-slate-600 hover:text-[#0A192F] transition-all cursor-pointer';
      }
    }

    var currentPath = getCurrentPath();
    if (currentPath === '/hosts') {
      // Transition seamlessly to Home and scroll to the player section above
      window.navigateSeamlessly('/#player-hero', function () {
        if (typeof window.setFeedSource === 'function') {
          window.setFeedSource(source);
        }
      });
    } else {
      // Already on Home: switch feed source and scroll smoothly to the player section above
      if (typeof window.setFeedSource === 'function') {
        window.setFeedSource(source);
      }
      scrollToHash('#player-hero');
    }
  };

  // 5. Initial load with hash alignment
  if (window.location.hash) {
    window.addEventListener('DOMContentLoaded', function () {
      setTimeout(function () {
        scrollToHash(window.location.hash);
      }, 100);
    });
  }

  // 6. Interactive Volume Control System
  var currentVolume = 100;
  var previousVolume = 100;

  function getVolumeIconSvg(val) {
    if (val === 0) {
      return '<path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>';
    } else if (val < 50) {
      return '<path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/>';
    } else {
      return '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>';
    }
  }

  function updateVolumeUI(val) {
    var iconSvg = getVolumeIconSvg(val);
    var label = val + '%';

    ['main', 'mini'].forEach(function(prefix) {
      var slider = document.getElementById(prefix + '-volume-slider');
      if (slider) slider.value = val;
      var lbl = document.getElementById(prefix + '-volume-label');
      if (lbl) lbl.textContent = label;
      var icon = document.getElementById(prefix + '-volume-icon');
      if (icon) icon.innerHTML = iconSvg;
    });
  }

  window.setAudioVolume = function (val) {
    val = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
    currentVolume = val;
    try {
      localStorage.setItem('sl_audio_volume', val);
    } catch (e) {}

    var audioEl = document.getElementById('real-podcast-audio');
    if (audioEl) {
      audioEl.volume = val / 100;
      audioEl.muted = (val === 0);
    }

    if (window.bgYtPlayer && typeof window.bgYtPlayer.setVolume === 'function') {
      window.bgYtPlayer.setVolume(val);
      if (val === 0) {
        window.bgYtPlayer.mute();
      } else {
        window.bgYtPlayer.unMute();
      }
    }

    updateVolumeUI(val);
  };

  window.toggleMute = function () {
    if (currentVolume > 0) {
      previousVolume = currentVolume;
      window.setAudioVolume(0);
    } else {
      window.setAudioVolume(previousVolume > 0 ? previousVolume : 80);
    }
  };

  window.toggleVolumePopover = function (prefix, event) {
    if (event) event.stopPropagation();
    var popover = document.getElementById(prefix + '-volume-popover');
    if (!popover) return;
    var isHidden = popover.classList.contains('hidden');
    document.querySelectorAll('.volume-popover').forEach(function(p) {
      p.classList.add('hidden');
    });
    if (isHidden) {
      popover.classList.remove('hidden');
    }
  };

  // Close volume popover when clicking anywhere outside
  document.addEventListener('click', function(e) {
    if (!e.target.closest('.volume-control-wrap')) {
      document.querySelectorAll('.volume-popover').forEach(function(p) {
        p.classList.add('hidden');
      });
    }
  });

  // Initialize volume on load
  function initVolume() {
    var savedVol = 100;
    try {
      var v = localStorage.getItem('sl_audio_volume');
      if (v !== null) savedVol = parseInt(v, 10);
    } catch(e) {}
    window.setAudioVolume(savedVol);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initVolume);
  } else {
    initVolume();
  }

  // 7. Ensure sticky mini player works even on pages without full feed script (e.g. direct load of /hosts)
  function initStandaloneMiniPlayer() {
    if (typeof window.togglePlay === 'function') return;

    var audioEl = document.getElementById('real-podcast-audio');
    if (!audioEl) return;

    var episodes = (window.STATIC_FEED_DATA && window.STATIC_FEED_DATA.spotifyEpisodes) ? window.STATIC_FEED_DATA.spotifyEpisodes : [];
    if (!episodes.length) return;
    // Prefere a entrevista mais recente (os resumos diários do Trends SL têm menos de 15 min)
    var activeEp = episodes.filter(function (e) { return e.durationSec >= 15 * 60; })[0] || episodes[0];
    var isPlaying = false;
    var currentSec = 0;
    var playbackSpeed = 1.0;

    function formatTime(sec) {
      var sTotal = Math.max(0, Math.floor(sec || 0));
      var m = Math.floor(sTotal / 60);
      var s = Math.floor(sTotal % 60);
      return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }

    function updateMiniUI() {
      var miniCurTime = document.getElementById('mini-current-time');
      if (miniCurTime) miniCurTime.textContent = formatTime(currentSec);
      var miniTotalTime = document.getElementById('mini-total-time');
      if (miniTotalTime) miniTotalTime.textContent = activeEp.duration || formatTime(activeEp.durationSec);
      var miniProgressBar = document.getElementById('mini-progress-bar');
      if (miniProgressBar && activeEp.durationSec > 0) {
        var ratio = Math.min(1, currentSec / activeEp.durationSec);
        miniProgressBar.style.width = (ratio * 100).toFixed(1) + '%';
      }
      var miniIcon = document.getElementById('mini-play-icon');
      if (miniIcon) {
        miniIcon.innerHTML = isPlaying
          ? '<path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>'
          : '<path d="M8 5v14l11-7z"/>';
      }
    }

    // Populate mini player initial data
    var miniThumb = document.getElementById('mini-ep-thumb');
    if (miniThumb && activeEp.thumbUrl) miniThumb.src = activeEp.thumbUrl;
    var miniProg = document.getElementById('mini-ep-program');
    if (miniProg) miniProg.textContent = activeEp.program || 'Startup Life';
    var miniTitle = document.getElementById('mini-ep-title');
    if (miniTitle) miniTitle.textContent = activeEp.title || '';
    updateMiniUI();

    window.togglePlay = function() {
      isPlaying = !isPlaying;
      if (isPlaying) {
        if (!audioEl.src && activeEp.audioUrl) {
          audioEl.src = activeEp.audioUrl;
          audioEl.currentTime = currentSec;
        }
        audioEl.play().catch(function(){});
      } else {
        audioEl.pause();
      }
      updateMiniUI();
    };

    window.skipSeconds = function(delta) {
      currentSec = Math.max(0, Math.min(activeEp.durationSec || 300, currentSec + delta));
      if (audioEl.src) audioEl.currentTime = currentSec;
      updateMiniUI();
    };

    window.cycleSpeed = function() {
      var speeds = [1.0, 1.25, 1.5, 2.0];
      playbackSpeed = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
      audioEl.playbackRate = playbackSpeed;
      var label = playbackSpeed.toFixed(playbackSpeed % 1 === 0 ? 1 : 2) + 'x';
      var miniSpeedBtn = document.getElementById('mini-speed-btn');
      if (miniSpeedBtn) miniSpeedBtn.textContent = label;
    };

    window.scrubFromStickyBar = function(e) {
      var rect = e.currentTarget.getBoundingClientRect();
      var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      currentSec = Math.floor(ratio * (activeEp.durationSec || 300));
      if (audioEl.src) audioEl.currentTime = currentSec;
      updateMiniUI();
    };

    audioEl.addEventListener('timeupdate', function() {
      if (!audioEl.paused) {
        currentSec = Math.floor(audioEl.currentTime);
        if (audioEl.duration && !isNaN(audioEl.duration) && audioEl.duration > 120) {
          activeEp.durationSec = Math.floor(audioEl.duration);
        }
        updateMiniUI();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStandaloneMiniPlayer);
  } else {
    initStandaloneMiniPlayer();
  }

  // 8. Barra fixa só aparece quando o player principal sai da tela
  //    (na página de hosts não há player principal, então ela fica sempre visível)
  function updateStickyVisibility() {
    var bar = document.getElementById('sticky-mini-player');
    if (!bar) return;
    var hero = document.getElementById('player-hero');
    var hide = false;
    if (hero) {
      var r = hero.getBoundingClientRect();
      var headerEl = document.querySelector('header');
      var top = headerEl ? headerEl.getBoundingClientRect().bottom : 0;
      var heroVisible = r.bottom > top + 80 && r.top < window.innerHeight - 40;
      var scrolledPast = r.bottom <= top + 80;
      // Na home a barra aparece quando o player principal já ficou para trás,
      // ou quando algo está tocando e o player não está na tela.
      hide = heroVisible || (!scrolledPast && !window.slIsPlaying);
    }
    bar.classList.toggle('mini-offscreen', hide);
  }
  window.updateStickyVisibility = updateStickyVisibility;
  window.addEventListener('scroll', updateStickyVisibility, { passive: true });
  window.addEventListener('resize', updateStickyVisibility);
  function watchMainContent() {
    updateStickyVisibility();
    var main = document.getElementById('main-content');
    if (main && window.MutationObserver) {
      new MutationObserver(function () { updateStickyVisibility(); }).observe(main, { childList: true });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchMainContent);
  } else {
    watchMainContent();
  }

  // 9. Menu do celular
  window.toggleMobileMenu = function (forceOpen) {
    var menu = document.getElementById('mobile-menu');
    var btn = document.getElementById('mobile-menu-btn');
    if (!menu) return;
    var open = typeof forceOpen === 'boolean' ? forceOpen : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !open);
    if (btn) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    }
  };
  document.addEventListener('click', function (e) {
    if (e.target.closest('#mobile-menu a')) window.toggleMobileMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') window.toggleMobileMenu(false);
  });

})();
