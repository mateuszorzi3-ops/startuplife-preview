/**
 * Startup Life — Global Seamless Router & Persistent Audio Core
 * Guarantees zero-interruption audio playback across pages (Home <-> Hosts),
 * persistent dark/light theme, and seamless feed switching.
 */

(function () {
  'use strict';

  // 1. Theme System
  window.initTheme = function () {
    var saved = localStorage.getItem('sl_theme');
    var isDark = saved === 'dark' || (!saved && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('theme-dark');
    } else {
      document.documentElement.classList.remove('theme-dark');
    }
  };

  window.toggleTheme = function () {
    var isDark = document.documentElement.classList.toggle('theme-dark');
    try {
      localStorage.setItem('sl_theme', isDark ? 'dark' : 'light');
    } catch (e) {}
  };

  // Run theme immediately
  window.initTheme();

  // 2. Seamless PJAX Page Cache & Router
  var pageCache = {};

  function normalizeRoute(href) {
    if (!href) return '/';
    var url = href.trim();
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
    if (path === '' || path === '/index.html') path = '/';
    if (path === '/hosts.html') path = '/hosts';
    return { path: path, hash: hash, fullUrl: path + hash };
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
    var navLinks = document.querySelectorAll('header nav a');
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
    var fetchUrl = targetPath === '/hosts' ? '/hosts' : '/';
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
          window.location.href = route.fullUrl;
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
        window.location.href = route.fullUrl;
      });
  };

  // 3. Intercept Link Clicks for Seamless PJAX Navigation
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a) return;

    var href = a.getAttribute('href');
    if (!href) return;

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
      // Transition seamlessly to Home and scroll to feed section
      window.navigateSeamlessly('/#feed-section', function () {
        if (typeof window.setFeedSource === 'function') {
          window.setFeedSource(source);
        }
      });
    } else {
      // Already on Home
      if (typeof window.setFeedSource === 'function') {
        window.setFeedSource(source);
      }
      if (window.pageYOffset > 400) {
        scrollToHash('#feed-section');
      }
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

})();
