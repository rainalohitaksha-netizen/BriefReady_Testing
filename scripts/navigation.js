/* ==========================================================================
   BriefReady — Shared Navigation, Icons, Clipboard & Toast Utilities
   ========================================================================== */

(function (global) {
  'use strict';

  const BR = (global.BriefReady = global.BriefReady || {});

  function refreshIcons() {
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve) {
      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
        resolve(true);
      } catch (err) {
        resolve(false);
      }
    });
  }

  function showToast(message, variant) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast' + (variant ? ' toast--' + variant : '');
    toast.setAttribute('role', 'status');
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 200);
    }, 2600);
  }

  function initMobileMenu() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-nav-drawer');
    if (!toggle || !drawer) return;

    function closeMenu() {
      drawer.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }

    toggle.addEventListener('click', function () {
      const isOpen = drawer.classList.toggle('open');
      toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    drawer.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });
  }

  function initScrollReveal() {
    const nodes = document.querySelectorAll('.reveal');
    if (!nodes.length) return;

    const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in global)) {
      nodes.forEach(function (n) { n.classList.add('is-visible'); });
      return;
    }

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

    nodes.forEach(function (n) { observer.observe(n); });
  }

  function positionToggleIndicator(bar, instant) {
    if (!bar) return;
    const indicator = bar.querySelector('.nav-toggle-indicator');
    const active = bar.querySelector('.nav-toggle-item.is-active');
    if (!indicator || !active) return;

    const width = active.offsetWidth;
    if (width === 0) {
      indicator.style.opacity = '0';
      return;
    }

    bar.classList.add('has-indicator');
    const x = active.offsetLeft;

    if (instant) {
      const prevTransition = indicator.style.transition;
      indicator.style.transition = 'none';
      indicator.style.width = width + 'px';
      indicator.style.transform = 'translate3d(' + x + 'px, 0, 0)';
      indicator.style.opacity = '1';
      void indicator.offsetWidth;
      indicator.style.transition = prevTransition || '';
    } else {
      indicator.style.width = width + 'px';
      indicator.style.transform = 'translate3d(' + x + 'px, 0, 0)';
      indicator.style.opacity = '1';
    }
  }

  function initNavToggleBars() {
    const bars = document.querySelectorAll('.nav-toggle-bar');
    if (!bars.length) return;

    bars.forEach(function (bar) {
      let indicator = bar.querySelector('.nav-toggle-indicator');
      if (!indicator) {
        indicator = document.createElement('span');
        indicator.className = 'nav-toggle-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        bar.insertBefore(indicator, bar.firstChild);
      }

      const items = Array.prototype.slice.call(bar.querySelectorAll('.nav-toggle-item'));

      // Keep scrollspy locked for the entire smooth-scroll flight (debounced on scroll settle)
      let isScrollLocked = false;
      let settleTimer = null;
      let maxLockTimer = null;

      function unlockScrollSpy() {
        isScrollLocked = false;
        if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
        if (maxLockTimer) { clearTimeout(maxLockTimer); maxLockTimer = null; }
      }

      function bumpSettleTimer() {
        if (!isScrollLocked) return;
        if (settleTimer) clearTimeout(settleTimer);
        settleTimer = setTimeout(unlockScrollSpy, 180);
      }

      function lockScrollSpy() {
        isScrollLocked = true;
        bumpSettleTimer();
        if (maxLockTimer) clearTimeout(maxLockTimer);
        maxLockTimer = setTimeout(unlockScrollSpy, 2200);
      }

      // Immediately unlock if the user manually scrolls via wheel, touch, or keyboard
      global.addEventListener('wheel', unlockScrollSpy, { passive: true });
      global.addEventListener('touchstart', unlockScrollSpy, { passive: true });
      global.addEventListener('keydown', function (e) {
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].indexOf(e.key) !== -1) {
          unlockScrollSpy();
        }
      });

      items.forEach(function (item) {
        item.addEventListener('click', function (e) {
          const href = item.getAttribute('href');
          if (!href || href.charAt(0) === '#') {
            lockScrollSpy();
            items.forEach(function (el) { el.classList.remove('is-active'); });
            item.classList.add('is-active');
            positionToggleIndicator(bar, false);

            if (href && href.length > 1) {
              const target = document.querySelector(href);
              if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                if (global.history && global.history.replaceState) {
                  global.history.replaceState(null, '', href);
                }
              }
            }
          }
        });
      });

      // Section scrollspy for anchor toggle links (only updates on manual user scroll)
      const sectionLinks = items.filter(function (el) {
        const href = el.getAttribute('href');
        return href && href.charAt(0) === '#' && href.length > 1;
      });

      if (sectionLinks.length > 0) {
        const pairs = sectionLinks.map(function (link) {
          return {
            link: link,
            section: document.querySelector(link.getAttribute('href'))
          };
        }).filter(function (p) { return Boolean(p.section); });

        let scrollRaf = null;
        function syncActiveFromScroll() {
          scrollRaf = null;
          if (isScrollLocked || pairs.length === 0) return;

          const headerOffset = 140;
          let current = pairs[0];

          for (let i = 0; i < pairs.length; i++) {
            const top = pairs[i].section.getBoundingClientRect().top;
            if (top <= headerOffset) {
              current = pairs[i];
            }
          }

          // If scrolled to the very bottom, activate the last section
          if (global.innerHeight + global.scrollY >= document.documentElement.scrollHeight - 24) {
            current = pairs[pairs.length - 1];
          }

          if (!current.link.classList.contains('is-active')) {
            sectionLinks.forEach(function (link) {
              link.classList.toggle('is-active', link === current.link);
            });
            positionToggleIndicator(bar, false);
          }
        }

        global.addEventListener('scroll', function () {
          if (isScrollLocked) {
            bumpSettleTimer();
            return;
          }
          if (scrollRaf) return;
          scrollRaf = requestAnimationFrame(syncActiveFromScroll);
        }, { passive: true });
      }

      // Position immediately without flicker, then re-sync after fonts load & resizes
      positionToggleIndicator(bar, true);
      setTimeout(function () { positionToggleIndicator(bar, true); }, 80);

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          positionToggleIndicator(bar, true);
        });
      }

      if ('ResizeObserver' in global) {
        const ro = new ResizeObserver(function () {
          positionToggleIndicator(bar, true);
        });
        ro.observe(bar);
      }
    });

    global.addEventListener('resize', function () {
      bars.forEach(function (bar) { positionToggleIndicator(bar, true); });
    });
  }

  const WELCOME_STORAGE_KEY = 'briefready_welcome_seen_v1';

  function hasSeenWelcome() {
    try {
      if (global.localStorage.getItem(WELCOME_STORAGE_KEY) === '1') return true;
    } catch (err) {}
    try {
      if (global.sessionStorage.getItem(WELCOME_STORAGE_KEY) === '1') return true;
    } catch (err) {}
    return false;
  }

  function markWelcomeSeen() {
    try {
      global.localStorage.setItem(WELCOME_STORAGE_KEY, '1');
    } catch (err) {}
    try {
      global.sessionStorage.setItem(WELCOME_STORAGE_KEY, '1');
    } catch (err) {}
  }

  function initWelcomeModal() {
    if (hasSeenWelcome()) return;

    const previousFocus = document.activeElement;
    const backdrop = document.createElement('div');
    backdrop.className = 'welcome-modal-backdrop no-print';
    backdrop.id = 'welcome-modal';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'welcome-modal-title');

    backdrop.innerHTML =
      '<div class="welcome-modal-card">' +
        '<span class="welcome-modal-kicker">BriefReady · Welcome</span>' +
        '<h2 id="welcome-modal-title" class="welcome-modal-heading">Hello!</h2>' +
        '<p class="welcome-modal-lead">Team E-Genesis welcomes you.</p>' +
        '<div class="welcome-modal-body">' +
          '<p>We appreciate you taking the time to explore our website. To get the best experience, we recommend opening the website on a PC or laptop, as some features and layouts are better experienced on a larger screen.</p>' +
          '<p>Thank you for visiting and supporting our work.</p>' +
          '<p>We hope you have a smooth and pleasant experience!</p>' +
        '</div>' +
        '<p class="welcome-modal-signoff">Warm regards,<br><strong>Team E-Genesis</strong></p>' +
        '<div class="welcome-modal-actions">' +
          '<button type="button" id="welcome-continue-btn" class="btn btn-primary">Continue to Website</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(backdrop);
    const prevOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const continueBtn = document.getElementById('welcome-continue-btn');

    function closeWelcome() {
      markWelcomeSeen();
      backdrop.classList.remove('is-open');
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.removeEventListener('keydown', onKeyDown);
      setTimeout(function () {
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        if (previousFocus && typeof previousFocus.focus === 'function') {
          previousFocus.focus();
        }
      }, 200);
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeWelcome();
      } else if (e.key === 'Tab' && continueBtn) {
        e.preventDefault();
        continueBtn.focus();
      }
    }

    if (continueBtn) {
      continueBtn.addEventListener('click', closeWelcome);
    }

    document.addEventListener('keydown', onKeyDown);

    requestAnimationFrame(function () {
      backdrop.classList.add('is-open');
      if (continueBtn) continueBtn.focus();
    });
  }

  BR.UI = {
    refreshIcons: refreshIcons,
    escapeHtml: escapeHtml,
    copyText: copyText,
    showToast: showToast,
    initMobileMenu: initMobileMenu,
    initScrollReveal: initScrollReveal,
    positionToggleIndicator: positionToggleIndicator
  };

  document.addEventListener('DOMContentLoaded', function () {
    initMobileMenu();
    initScrollReveal();
    initNavToggleBars();
    initWelcomeModal();
    refreshIcons();
  });
})(window);
