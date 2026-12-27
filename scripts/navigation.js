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

  function positionToggleIndicator(bar) {
    if (!bar) return;
    const indicator = bar.querySelector('.nav-toggle-indicator');
    const active = bar.querySelector('.nav-toggle-item.is-active');
    if (!indicator || !active) return;

    const barRect = bar.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    if (activeRect.width === 0) {
      indicator.style.opacity = '0';
      return;
    }

    bar.classList.add('has-indicator');
    const offsetX = activeRect.left - barRect.left - 4;
    indicator.style.width = activeRect.width + 'px';
    indicator.style.transform = 'translateX(' + offsetX + 'px)';
    indicator.style.opacity = '1';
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

      const items = bar.querySelectorAll('.nav-toggle-item');
      items.forEach(function (item) {
        item.addEventListener('click', function () {
          // Only toggle active visual state immediately for in-page controls / anchor links
          const href = item.getAttribute('href');
          if (!href || href.charAt(0) === '#') {
            items.forEach(function (el) { el.classList.remove('is-active'); });
            item.classList.add('is-active');
            positionToggleIndicator(bar);
          }
        });
      });

      // Landing page section scrollspy for anchor toggle links
      const sectionLinks = Array.prototype.slice.call(items).filter(function (el) {
        const href = el.getAttribute('href');
        return href && href.charAt(0) === '#' && href.length > 1;
      });

      if (sectionLinks.length > 0 && 'IntersectionObserver' in global) {
        const sections = sectionLinks.map(function (link) {
          return document.querySelector(link.getAttribute('href'));
        }).filter(Boolean);

        const spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              const id = '#' + entry.target.id;
              sectionLinks.forEach(function (link) {
                link.classList.toggle('is-active', link.getAttribute('href') === id);
              });
              positionToggleIndicator(bar);
            }
          });
        }, { rootMargin: '-28% 0px -58% 0px', threshold: 0.01 });

        sections.forEach(function (sec) { spy.observe(sec); });
      }

      setTimeout(function () { positionToggleIndicator(bar); }, 60);
    });

    global.addEventListener('resize', function () {
      bars.forEach(positionToggleIndicator);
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
    refreshIcons();
  });
})(window);
