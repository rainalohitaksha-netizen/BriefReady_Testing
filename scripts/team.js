/* ==========================================================================
   BriefReady — Team Page Interactions (team.html)
   Handles discipline filtering and subtle 3D hero card tilt
   ========================================================================== */

(function (global) {
  'use strict';

  function initTeamPage() {
    // Interactive Team Discipline Filter
    const filterBtns = document.querySelectorAll('[data-team-filter]');
    const memberCards = document.querySelectorAll('.member-card');

    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        const filter = btn.getAttribute('data-team-filter');
        filterBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        memberCards.forEach(function (card) {
          const disciplines = (card.getAttribute('data-disciplines') || '').split(' ');
          card.hidden = !(filter === 'all' || disciplines.indexOf(filter) !== -1);
        });
      });
    });

    // Subtle 3D Perspective Tilt on Hero Team Charter Card
    const stage = document.getElementById('team-hero-stage');
    const docCard = document.getElementById('team-hero-card');
    const reducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (stage && docCard && !reducedMotion) {
      let raf = null;
      stage.addEventListener('pointermove', function (e) {
        if (global.innerWidth < 1024) return;
        const rect = stage.getBoundingClientRect();
        const rx = (e.clientX - rect.left) / rect.width - 0.5;
        const ry = (e.clientY - rect.top) / rect.height - 0.5;
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          docCard.style.setProperty('--tilt-x', (-ry * 5.5).toFixed(2) + 'deg');
          docCard.style.setProperty('--tilt-y', (rx * 6.5).toFixed(2) + 'deg');
        });
      });

      stage.addEventListener('pointerleave', function () {
        if (raf) cancelAnimationFrame(raf);
        docCard.style.setProperty('--tilt-x', '1.5deg');
        docCard.style.setProperty('--tilt-y', '-2.5deg');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (document.body.getAttribute('data-page') === 'team') {
      initTeamPage();
    }
  });
})(window);
