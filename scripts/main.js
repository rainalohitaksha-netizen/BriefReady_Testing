/* ==========================================================================
   BriefReady — Main Application Controller
   Handles Landing Page (3D hero tilt + SVG trace) & Workspace / Analyser
   ========================================================================== */

(function (global) {
  'use strict';

  const BR = (global.BriefReady = global.BriefReady || {});

  /* ========================================================================
     LANDING PAGE CONTROLLER
     ======================================================================== */

  function initLandingPage() {
    const stage = document.getElementById('hero-3d-stage');
    const card = document.getElementById('hero-visual');

    // Interactive subtle 3D perspective tilt on pointer move
    const reducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (stage && card && !reducedMotion) {
      let rafId = null;
      stage.addEventListener('pointermove', function (e) {
        if (global.innerWidth < 1024) return;
        const rect = stage.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width - 0.5;
        const relY = (e.clientY - rect.top) / rect.height - 0.5;
        const tiltY = (relX * 7).toFixed(2) + 'deg';
        const tiltX = (-relY * 6).toFixed(2) + 'deg';
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(function () {
          card.style.setProperty('--tilt-x', tiltX);
          card.style.setProperty('--tilt-y', tiltY);
        });
      });

      stage.addEventListener('pointerleave', function () {
        if (rafId) cancelAnimationFrame(rafId);
        card.style.setProperty('--tilt-x', '1.5deg');
        card.style.setProperty('--tilt-y', '-2.5deg');
      });
    }

    // Hero SVG proofreader connector lines (bridging cleanly across the gutter)
    const msgBox = document.getElementById('hv-msg-box');
    const pScope = document.getElementById('hv-phrase-scope');
    const cConfirmed = document.getElementById('hv-card-confirmed');
    const pModern = document.getElementById('hv-phrase-modern');
    const cUnclear = document.getElementById('hv-card-unclear');

    function connectHero(phraseEl, cardEl, pathId, dotAId, dotBId, yOffset) {
      const path = document.getElementById(pathId);
      const dotA = document.getElementById(dotAId);
      const dotB = document.getElementById(dotBId);
      if (!card || !msgBox || !path || !phraseEl || !cardEl || global.innerWidth < 768) {
        if (path) path.setAttribute('d', '');
        if (dotA) dotA.setAttribute('opacity', '0');
        if (dotB) dotB.setAttribute('opacity', '0');
        return;
      }

      const cRect = card.getBoundingClientRect();
      const mRect = msgBox.getBoundingClientRect();
      const tRect = cardEl.getBoundingClientRect();

      const x1 = mRect.right - cRect.left;
      const y1 = mRect.top + mRect.height * yOffset - cRect.top;
      const x2 = tRect.left - cRect.left;
      const y2 = tRect.top + tRect.height / 2 - cRect.top;
      const midX = (x1 + x2) / 2;

      path.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' C ' + midX + ' ' + y1 + ', ' + midX + ' ' + y2 + ', ' + x2 + ' ' + y2);
      dotA.setAttribute('cx', x1);
      dotA.setAttribute('cy', y1);
      dotA.setAttribute('opacity', '1');
      dotB.setAttribute('cx', x2);
      dotB.setAttribute('cy', y2);
      dotB.setAttribute('opacity', '1');
    }

    function drawHeroLines() {
      connectHero(pScope, cConfirmed, 'hero-line-1', 'hero-dot-1a', 'hero-dot-1b', 0.36);
      connectHero(pModern, cUnclear, 'hero-line-2', 'hero-dot-2a', 'hero-dot-2b', 0.62);
    }

    global.addEventListener('resize', drawHeroLines);
    setTimeout(drawHeroLines, 120);
  }

  /* ========================================================================
     WORKSPACE & ANALYSER CONTROLLER
     ======================================================================== */

  function initWorkspacePage() {
    const Storage = BR.Storage;
    const Analyzer = BR.Analyzer;
    const Questions = BR.Questions;
    const UI = BR.UI;

    // DOM Elements
    const headerProjectName = document.getElementById('header-project-name');
    const headerReadiness = document.getElementById('header-readiness');
    const topOpenBriefLink = document.getElementById('top-open-brief-link');
    const titleInput = document.getElementById('project-title-input');
    const requestInput = document.getElementById('client-request-input');
    const charCount = document.getElementById('char-count');
    const wordCount = document.getElementById('word-count');
    const inputError = document.getElementById('input-error');
    const inputErrorTitle = document.getElementById('input-error-title');
    const inputErrorBody = document.getElementById('input-error-body');
    const composerFormBody = document.getElementById('composer-form-body');
    const analysisLoading = document.getElementById('analysis-loading');
    const loadingBarFill = document.getElementById('loading-bar-fill');

    const tryExampleBtn = document.getElementById('try-example-btn');
    const clearBtn = document.getElementById('clear-request-btn');
    const analyseBtn = document.getElementById('analyse-request-btn');
    const newProjectBtn = document.getElementById('new-project-btn');
    const saveProjectBtn = document.getElementById('save-project-btn');
    const editSourceBtn = document.getElementById('edit-source-btn');

    const resultsSection = document.getElementById('results-section');
    const resultsTitle = document.getElementById('results-project-title');
    const reviewStatusPill = document.getElementById('review-status-pill');
    const completenessLabel = document.getElementById('completeness-label');
    const annotatedMsg = document.getElementById('annotated-message');

    // Lens Popover
    const lensPopover = document.getElementById('vague-lens-popover');
    const lensWord = document.getElementById('lens-word');
    const lensReason = document.getElementById('lens-reason');
    const lensQuestion = document.getElementById('lens-question');
    const lensCloseBtn = document.getElementById('lens-close-btn');
    const lensCopyBtn = document.getElementById('lens-copy-btn');
    const lensCopyLabel = document.getElementById('lens-copy-label');

    // Lists
    const listConfirmed = document.getElementById('list-confirmed');
    const listUnclear = document.getElementById('list-unclear');
    const listMissing = document.getElementById('list-missing');
    const listReview = document.getElementById('list-review');
    const groupConfirmed = document.getElementById('group-confirmed');
    const groupUnclear = document.getElementById('group-unclear');
    const groupMissing = document.getElementById('group-missing');
    const groupReview = document.getElementById('group-review');

    const checklistEl = document.getElementById('workspace-checklist');
    const checklistProgressBadge = document.getElementById('checklist-progress-badge');
    const questionsListEl = document.getElementById('workspace-questions-list');
    const compiledMsgEl = document.getElementById('ws-compiled-message');
    const copyAllQBtn = document.getElementById('ws-copy-all-questions');
    const copyMsgBtn = document.getElementById('ws-copy-message-btn');

    const recentListEl = document.getElementById('recent-projects-list');
    const recentEmptyEl = document.getElementById('recent-projects-empty');

    // SVG Evidence Trace
    const reviewSplit = document.getElementById('review-split');
    const svgLine = document.getElementById('evidence-line');
    const dotStart = document.getElementById('evidence-dot-start');
    const dotEnd = document.getElementById('evidence-dot-end');

    // State
    let currentProject = null;
    let activeFilter = 'all';
    let activeSubtab = 'requirements';
    let activeTracedItemId = null;
    let sampleCycleIndex = 0;
    const sampleKeys = Object.keys(Analyzer.SAMPLES);

    /* ----------------------------------------------------------------------
       Counters & Validation
       ---------------------------------------------------------------------- */

    function updateCounters() {
      const val = requestInput.value;
      charCount.textContent = val.length;
      const trimmed = val.trim();
      wordCount.textContent = trimmed ? trimmed.split(/\s+/).length : 0;
    }

    function showInputError(title, msg) {
      inputErrorTitle.textContent = title;
      inputErrorBody.textContent = msg;
      inputError.hidden = false;
      requestInput.classList.add('has-error');
      requestInput.setAttribute('aria-invalid', 'true');
    }

    function clearInputError() {
      inputError.hidden = true;
      requestInput.classList.remove('has-error');
      requestInput.setAttribute('aria-invalid', 'false');
    }

    requestInput.addEventListener('input', function () {
      updateCounters();
      if (requestInput.value.trim().length > 0) {
        clearInputError();
      }
    });

    /* ----------------------------------------------------------------------
       Sample Loaders & Clear
       ---------------------------------------------------------------------- */

    function loadSample(key, autoAnalyse) {
      const sample = Analyzer.SAMPLES[key] || Analyzer.SAMPLES.ecommerce;
      titleInput.value = sample.title;
      requestInput.value = sample.text;
      updateCounters();
      clearInputError();
      if (autoAnalyse) {
        runAnalysis(false);
      } else {
        requestInput.focus();
        UI.showToast('Loaded "' + sample.title + '" example', 'confirmed');
      }
    }

    document.querySelectorAll('.sample-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        loadSample(btn.getAttribute('data-sample'), false);
      });
    });

    tryExampleBtn.addEventListener('click', function () {
      const key = sampleKeys[sampleCycleIndex % sampleKeys.length];
      sampleCycleIndex++;
      loadSample(key, false);
    });

    clearBtn.addEventListener('click', function () {
      titleInput.value = '';
      requestInput.value = '';
      updateCounters();
      clearInputError();
      requestInput.focus();
      UI.showToast('Input cleared');
    });

    newProjectBtn.addEventListener('click', function () {
      currentProject = null;
      Storage.clearActiveProject();
      titleInput.value = '';
      requestInput.value = '';
      updateCounters();
      clearInputError();
      resultsSection.hidden = true;
      headerReadiness.hidden = true;
      topOpenBriefLink.hidden = true;
      headerProjectName.textContent = 'New Project';
      setActiveStep('paste');
      renderRecentProjects();
      requestInput.focus();
      UI.showToast('Started a fresh project');
    });

    if (editSourceBtn) {
      editSourceBtn.addEventListener('click', function () {
        document.getElementById('composer-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(function () { requestInput.focus(); }, 250);
      });
    }

    /* ----------------------------------------------------------------------
       Step Indicator & Sub-Tabs
       ---------------------------------------------------------------------- */

    function setActiveStep(stepName) {
      ['step-paste', 'step-review', 'step-questions'].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('is-active');
      });

      const pasteEl = document.getElementById('step-paste');
      const reviewEl = document.getElementById('step-review');
      const qEl = document.getElementById('step-questions');

      if (stepName === 'paste' && pasteEl) {
        pasteEl.classList.add('is-active');
      } else if (stepName === 'review' && reviewEl) {
        reviewEl.classList.add('is-active');
      } else if (stepName === 'questions' && qEl) {
        qEl.classList.add('is-active');
      }

      const navBar = document.getElementById('workspace-nav-toggle');
      if (navBar && UI.positionToggleIndicator) {
        UI.positionToggleIndicator(navBar);
      }
    }

    function setSubtab(name) {
      activeSubtab = name;
      document.querySelectorAll('[data-subtab]').forEach(function (tab) {
        const isCurrent = tab.getAttribute('data-subtab') === name;
        tab.classList.toggle('is-active', isCurrent);
        tab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });

      document.getElementById('subpane-requirements').hidden = name !== 'requirements';
      document.getElementById('subpane-checklist').hidden = name !== 'checklist';
      document.getElementById('subpane-questions').hidden = name !== 'questions';

      if (name === 'questions') {
        setActiveStep('questions');
        clearTraceLine();
      } else if (currentProject) {
        setActiveStep('review');
        if (name === 'requirements') {
          setTimeout(redrawActiveTrace, 80);
        } else {
          clearTraceLine();
        }
      }
    }

    document.querySelectorAll('[data-subtab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        setSubtab(tab.getAttribute('data-subtab'));
      });
    });

    document.querySelectorAll('[data-jump-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const step = btn.getAttribute('data-jump-step');
        if (step === 'paste') {
          setActiveStep('paste');
          document.getElementById('composer-section').scrollIntoView({ behavior: 'smooth' });
        } else if (step === 'review') {
          if (!currentProject) {
            UI.showToast('Analyse a client request first', 'error');
            return;
          }
          setSubtab('requirements');
          resultsSection.scrollIntoView({ behavior: 'smooth' });
        } else if (step === 'questions') {
          if (!currentProject) {
            UI.showToast('Analyse a client request first', 'error');
            return;
          }
          setSubtab('questions');
          resultsSection.scrollIntoView({ behavior: 'smooth' });
        }
      });
    });

    // Mobile Pane Tabs (Original Message vs Analysis & Tools)
    const mobTabOriginal = document.getElementById('mobile-tab-original');
    const mobTabAnalysis = document.getElementById('mobile-tab-analysis');
    const paneOriginal = document.getElementById('pane-original');
    const paneAnalysis = document.getElementById('pane-analysis');

    function setMobilePane(which) {
      const isOrig = which === 'original';
      mobTabOriginal.classList.toggle('is-active', isOrig);
      mobTabOriginal.setAttribute('aria-selected', isOrig ? 'true' : 'false');
      mobTabAnalysis.classList.toggle('is-active', !isOrig);
      mobTabAnalysis.setAttribute('aria-selected', !isOrig ? 'true' : 'false');

      if (global.innerWidth <= 767) {
        paneOriginal.classList.toggle('mobile-hidden-pane', !isOrig);
        paneAnalysis.classList.toggle('mobile-hidden-pane', isOrig);
      } else {
        paneOriginal.classList.remove('mobile-hidden-pane');
        paneAnalysis.classList.remove('mobile-hidden-pane');
      }
    }

    mobTabOriginal.addEventListener('click', function () { setMobilePane('original'); });
    mobTabAnalysis.addEventListener('click', function () { setMobilePane('analysis'); });
    global.addEventListener('resize', function () {
      if (global.innerWidth > 767) {
        paneOriginal.classList.remove('mobile-hidden-pane');
        paneAnalysis.classList.remove('mobile-hidden-pane');
        redrawActiveTrace();
      } else {
        clearTraceLine();
      }
    });

    /* ----------------------------------------------------------------------
       Run Analysis Flow
       ---------------------------------------------------------------------- */

    function runAnalysis(scrollToResults) {
      const text = requestInput.value.trim();
      if (!text) {
        showInputError('Message is empty', 'Paste a client message or click "Load Example Request" so BriefReady can trace its requirements.');
        requestInput.focus();
        return;
      }
      if (text.length < 12) {
        showInputError('Message is too short', 'Please enter at least a short sentence (12+ characters) describing the client request.');
        requestInput.focus();
        return;
      }

      clearInputError();

      const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delay = reduced ? 30 : 380;

      composerFormBody.hidden = true;
      analysisLoading.hidden = false;
      loadingBarFill.classList.remove('loading-bar-fill');
      void loadingBarFill.offsetWidth;
      loadingBarFill.classList.add('loading-bar-fill');

      setTimeout(function () {
        const customTitle = titleInput.value.trim();
        currentProject = Analyzer.analyzeRequest(text, customTitle);
        Storage.setActiveProject(currentProject);

        composerFormBody.hidden = false;
        analysisLoading.hidden = true;

        renderActiveProject();
        setActiveStep('review');
        setSubtab('requirements');

        if (scrollToResults !== false) {
          resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        UI.showToast('Analysis ready — ' + currentProject.analysis.confirmed.length + ' confirmed, ' + currentProject.analysis.unclear.length + ' unclear, ' + currentProject.analysis.missing.length + ' missing', 'confirmed');
      }, delay);
    }

    analyseBtn.addEventListener('click', function () { runAnalysis(true); });

    // Ctrl+Enter / Cmd+Enter quick analyse shortcut
    requestInput.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        runAnalysis(true);
      }
    });

    /* ----------------------------------------------------------------------
       Render Active Project (Message, Cards, Checklist, Questions, Metrics)
       ---------------------------------------------------------------------- */

    function renderActiveProject() {
      if (!currentProject) return;

      resultsSection.hidden = false;
      headerReadiness.hidden = false;
      topOpenBriefLink.hidden = false;

      headerProjectName.textContent = currentProject.title;
      resultsTitle.textContent = currentProject.title;

      updateReadinessUI();
      renderAnnotatedMessage();
      renderRequirementCards();
      renderChecklist();
      renderQuestions();
      renderRecentProjects();
      setMobilePane('analysis');
      UI.refreshIcons();

      // Open Vague Word Lens automatically on first unclear term if available
      if (currentProject.analysis.unclear.length > 0) {
        const firstUnclear = currentProject.analysis.unclear[0];
        openVagueLens(firstUnclear);
        setTimeout(function () {
          traceItem(firstUnclear.id);
        }, 140);
      } else {
        lensPopover.hidden = true;
        if (currentProject.analysis.confirmed.length > 0) {
          setTimeout(function () {
            traceItem(currentProject.analysis.confirmed[0].id);
          }, 140);
        } else {
          clearTraceLine();
        }
      }
    }

    function updateReadinessUI() {
      const m = Analyzer.getReadinessMetrics(currentProject.analysis);

      document.getElementById('count-confirmed').textContent = m.confirmed;
      document.getElementById('count-unclear').textContent = m.unclear;
      document.getElementById('count-missing').textContent = m.missing;
      document.getElementById('bar-confirmed').style.width = m.pct + '%';
      document.getElementById('bar-unclear').style.width = m.unclearPct + '%';
      document.getElementById('bar-missing').style.width = m.missingPct + '%';
      document.getElementById('readiness-pct').textContent = m.pct + '% ready';

      document.getElementById('res-bar-confirmed').style.width = m.pct + '%';
      document.getElementById('res-bar-unclear').style.width = m.unclearPct + '%';
      document.getElementById('res-bar-missing').style.width = m.missingPct + '%';
      completenessLabel.textContent = m.pct + '% confirmed (' + m.confirmed + ' of ' + m.total + ' tracked items)';

      reviewStatusPill.className = 'status-pill ' + m.statusClass;
      reviewStatusPill.textContent = m.statusLabel;

      // Update filter & tab badges
      document.getElementById('flt-all').textContent = m.total;
      document.getElementById('flt-confirmed').textContent = m.confirmed;
      document.getElementById('flt-unclear').textContent = m.unclear;
      document.getElementById('flt-missing').textContent = m.missing;
      document.getElementById('tab-badge-req').textContent = '(' + m.total + ')';
      document.getElementById('tab-badge-chk').textContent = '(' + (currentProject.checklist || []).length + ')';
      document.getElementById('tab-badge-q').textContent = '(' + (currentProject.questions || []).length + ')';
    }

    function renderAnnotatedMessage() {
      const raw = currentProject.originalRequest;
      const spans = (currentProject.analysis.spans || []).slice().sort(function (a, b) {
        return a.start - b.start;
      });

      let html = '';
      let cursor = 0;

      spans.forEach(function (span, idx) {
        if (span.start < cursor) return;
        html += UI.escapeHtml(raw.slice(cursor, span.start));
        const cls = span.status === 'unclear' ? 'phrase-mark--unclear' : 'phrase-mark--confirmed';
        const delay = (idx * 65) + 'ms';
        html += '<button type="button" class="phrase-mark phrase-sweep ' + cls + '" style="--sweep-delay:' + delay + '" data-span-item="' + UI.escapeHtml(span.itemId) + '" data-span-status="' + span.status + '">' +
          UI.escapeHtml(raw.slice(span.start, span.end)) +
          '</button>';
        cursor = span.end;
      });

      html += UI.escapeHtml(raw.slice(cursor));
      annotatedMsg.innerHTML = html;

      annotatedMsg.querySelectorAll('[data-span-item]').forEach(function (btn) {
        const itemId = btn.getAttribute('data-span-item');
        btn.addEventListener('mouseenter', function () { traceItem(itemId); });
        btn.addEventListener('click', function () {
          traceItem(itemId);
          const unclearItem = currentProject.analysis.unclear.find(function (u) { return u.id === itemId; });
          if (unclearItem) {
            openVagueLens(unclearItem);
          }
          // On mobile, let user tap phrase to inspect without losing message
        });
      });
    }

    function openVagueLens(unclearItem) {
      if (!unclearItem) return;
      lensWord.textContent = unclearItem.quote || unclearItem.term;
      lensReason.textContent = unclearItem.whyUnclear;
      lensQuestion.textContent = '"' + unclearItem.question + '"';
      lensCopyLabel.textContent = 'Copy question';
      lensCopyBtn.classList.remove('btn-copied');
      lensPopover.hidden = false;
      lensPopover.setAttribute('data-lens-question', unclearItem.question);
    }

    lensCloseBtn.addEventListener('click', function () {
      lensPopover.hidden = true;
    });

    lensCopyBtn.addEventListener('click', function () {
      const qText = lensPopover.getAttribute('data-lens-question') || lensQuestion.textContent;
      UI.copyText(qText).then(function () {
        lensCopyLabel.textContent = 'Copied';
        lensCopyBtn.classList.add('btn-copied');
        UI.showToast('Client question copied', 'confirmed');
        setTimeout(function () {
          lensCopyLabel.textContent = 'Copy question';
          lensCopyBtn.classList.remove('btn-copied');
        }, 1800);
      });
    });

    /* ----------------------------------------------------------------------
       Requirement Cards (Confirmed / Unclear / Missing / Needs Review)
       ---------------------------------------------------------------------- */

    function renderRequirementCards() {
      const a = currentProject.analysis;

      // Confirmed
      document.getElementById('grp-count-confirmed').textContent = a.confirmed.length;
      if (a.confirmed.length === 0) {
        listConfirmed.innerHTML = '<div class="paper-card paper-card--compact paper-card--tinted body-md">No explicit requirements matched automatically. Review the original message or record client answers below.</div>';
      } else {
        listConfirmed.innerHTML = a.confirmed.map(function (item, idx) {
          const isAnswer = item.sourceType === 'client_answer';
          const badgeHtml = isAnswer
            ? '<span class="status-pill status-pill--answer">Client Answer</span>'
            : '<span class="status-pill status-pill--confirmed"><i data-lucide="check-circle-2" class="icon-sm" aria-hidden="true"></i>Confirmed</span>';
          const sourceLabel = isAnswer ? 'Client confirmed' : 'Evidence quote';
          return (
            '<article class="status-card stagger-in" style="--stagger-delay:' + (idx * 50) + 'ms" tabindex="0" data-card-item="' + UI.escapeHtml(item.id) + '" data-status="confirmed">' +
              '<header class="status-card-header">' +
                '<div>' +
                  '<span class="label-sm" style="color: var(--color-outline); text-transform: uppercase; letter-spacing: 0.05em;">' + UI.escapeHtml(item.category) + '</span>' +
                  '<h4 class="title-md">' + UI.escapeHtml(item.title) + '</h4>' +
                '</div>' +
                badgeHtml +
              '</header>' +
              '<p class="body-md" style="color: var(--color-on-surface);">' + UI.escapeHtml(item.description) + '</p>' +
              '<div class="status-card-quote"><strong>' + sourceLabel + ':</strong> <span>"' + UI.escapeHtml(item.quote) + '"</span></div>' +
            '</article>'
          );
        }).join('');
      }

      // Unclear
      document.getElementById('grp-count-unclear').textContent = a.unclear.length;
      if (a.unclear.length === 0) {
        listUnclear.innerHTML = '<div class="paper-card paper-card--compact paper-card--tinted body-md">No vague or ambiguous terms remaining.</div>';
      } else {
        listUnclear.innerHTML = a.unclear.map(function (item, idx) {
          return (
            '<article class="status-card stagger-in" style="--stagger-delay:' + (idx * 50) + 'ms" tabindex="0" data-card-item="' + UI.escapeHtml(item.id) + '" data-status="unclear">' +
              '<header class="status-card-header">' +
                '<div>' +
                  '<span class="label-sm" style="color: var(--color-outline); text-transform: uppercase; letter-spacing: 0.05em;">' + UI.escapeHtml(item.category) + '</span>' +
                  '<h4 class="title-md">' + UI.escapeHtml(item.title) + '</h4>' +
                '</div>' +
                '<span class="status-pill status-pill--unclear"><i data-lucide="help-circle" class="icon-sm" aria-hidden="true"></i>Unclear</span>' +
              '</header>' +
              '<p class="body-md" style="color: var(--color-on-surface);">' + UI.escapeHtml(item.whyUnclear) + '</p>' +
              '<div class="status-card-quote"><strong>Original phrase:</strong> <span>"' + UI.escapeHtml(item.quote) + '"</span></div>' +
              '<div class="gap-closer">' +
                '<input type="text" class="text-input input-sm gap-input" placeholder="Record client\'s clarification to mark Confirmed..." aria-label="Record client clarification for ' + UI.escapeHtml(item.title) + '">' +
                '<button type="button" class="btn btn-primary btn-sm gap-save-btn" data-resolve-id="' + UI.escapeHtml(item.id) + '">Add Answer</button>' +
              '</div>' +
            '</article>'
          );
        }).join('');
      }

      // Missing
      document.getElementById('grp-count-missing').textContent = a.missing.length;
      if (a.missing.length === 0) {
        listMissing.innerHTML = '<div class="paper-card paper-card--compact paper-card--tinted body-md">All essential scoping details have been confirmed.</div>';
      } else {
        listMissing.innerHTML = a.missing.map(function (item, idx) {
          return (
            '<article class="status-card stagger-in" style="--stagger-delay:' + (idx * 50) + 'ms" tabindex="0" data-card-item="' + UI.escapeHtml(item.id) + '" data-status="missing">' +
              '<header class="status-card-header">' +
                '<div>' +
                  '<span class="label-sm" style="color: var(--color-outline); text-transform: uppercase; letter-spacing: 0.05em;">' + UI.escapeHtml(item.category) + '</span>' +
                  '<h4 class="title-md">' + UI.escapeHtml(item.title) + '</h4>' +
                '</div>' +
                '<span class="status-pill status-pill--missing"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.75" stroke-dasharray="3 2.5"></circle></svg>Missing</span>' +
              '</header>' +
              '<p class="body-md" style="color: var(--color-on-surface);">' + UI.escapeHtml(item.explanation) + '</p>' +
              '<div class="status-card-quote"><strong>Status:</strong> <span>Not mentioned in request · Marked "To be confirmed"</span></div>' +
              '<div class="gap-closer">' +
                '<input type="text" class="text-input input-sm gap-input" placeholder="Type client\'s answer once received..." aria-label="Record client answer for ' + UI.escapeHtml(item.title) + '">' +
                '<button type="button" class="btn btn-primary btn-sm gap-save-btn" data-resolve-id="' + UI.escapeHtml(item.id) + '">Add Answer</button>' +
              '</div>' +
            '</article>'
          );
        }).join('');
      }

      // Needs Manual Review (Unclassified Clauses)
      if (a.needsReview && a.needsReview.length > 0) {
        groupReview.hidden = false;
        document.getElementById('grp-count-review').textContent = a.needsReview.length;
        listReview.innerHTML = a.needsReview.map(function (item) {
          return (
            '<article class="status-card" data-status="review">' +
              '<header class="status-card-header">' +
                '<h4 class="title-md">Unclassified sentence</h4>' +
                '<span class="status-pill status-pill--review">Needs Review</span>' +
              '</header>' +
              '<div class="status-card-quote"><strong>Quote:</strong> <span>"' + UI.escapeHtml(item.quote) + '"</span></div>' +
              '<p class="body-md">' + UI.escapeHtml(item.note) + '</p>' +
            '</article>'
          );
        }).join('');
      } else {
        groupReview.hidden = true;
      }

      // Bind Evidence Trace hover/focus/click
      document.querySelectorAll('.status-card[data-card-item]').forEach(function (card) {
        const itemId = card.getAttribute('data-card-item');
        card.addEventListener('mouseenter', function () { traceItem(itemId); });
        card.addEventListener('focus', function () { traceItem(itemId); });
        card.addEventListener('click', function (e) {
          if (e.target.closest('input, button')) return;
          traceItem(itemId);
          const u = currentProject.analysis.unclear.find(function (x) { return x.id === itemId; });
          if (u) openVagueLens(u);
        });
      });

      // Bind Close-the-Gap buttons
      document.querySelectorAll('.gap-save-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const itemId = btn.getAttribute('data-resolve-id');
          const card = btn.closest('.status-card');
          const input = card.querySelector('.gap-input');
          const answer = input.value.trim();
          if (!answer) {
            input.focus();
            UI.showToast('Enter the client\'s answer first', 'error');
            return;
          }
          currentProject = Analyzer.resolveGapItem(currentProject, itemId, answer);
          Storage.setActiveProject(currentProject);
          renderActiveProject();
          UI.showToast('Marked Confirmed & synced to Editable Brief', 'confirmed');
        });
      });

      applyFilter(activeFilter);
    }

    function applyFilter(filter) {
      activeFilter = filter;
      document.querySelectorAll('.filter-chip').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.getAttribute('data-filter') === filter);
      });

      groupConfirmed.hidden = !(filter === 'all' || filter === 'confirmed');
      groupUnclear.hidden = !(filter === 'all' || filter === 'unclear');
      groupMissing.hidden = !(filter === 'all' || filter === 'missing');
      if (currentProject && currentProject.analysis.needsReview && currentProject.analysis.needsReview.length > 0) {
        groupReview.hidden = filter !== 'all';
      }
      setTimeout(redrawActiveTrace, 50);
    }

    document.querySelectorAll('.filter-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyFilter(btn.getAttribute('data-filter'));
      });
    });

    /* ----------------------------------------------------------------------
       SVG Evidence Trace Line
       ---------------------------------------------------------------------- */

    function clearTraceLine() {
      if (svgLine) svgLine.setAttribute('d', '');
      if (dotStart) dotStart.setAttribute('opacity', '0');
      if (dotEnd) dotEnd.setAttribute('opacity', '0');
    }

    function traceItem(itemId) {
      activeTracedItemId = itemId;
      document.querySelectorAll('.status-card.is-traced').forEach(function (el) { el.classList.remove('is-traced'); });
      document.querySelectorAll('.phrase-mark.is-traced').forEach(function (el) { el.classList.remove('is-traced'); });

      const cardEl = document.querySelector('.status-card[data-card-item="' + itemId + '"]');
      const phraseEl = annotatedMsg.querySelector('[data-span-item="' + itemId + '"]');

      if (cardEl) cardEl.classList.add('is-traced');
      if (phraseEl) phraseEl.classList.add('is-traced');

      if (!cardEl || !phraseEl || global.innerWidth < 1024 || activeSubtab !== 'requirements') {
        clearTraceLine();
        return;
      }

      const cRect = reviewSplit.getBoundingClientRect();
      const mRect = annotatedMsg.getBoundingClientRect();
      const sRect = phraseEl.getBoundingClientRect();
      const tRect = cardEl.getBoundingClientRect();

      if (tRect.width === 0 || sRect.width === 0) {
        clearTraceLine();
        return;
      }

      const x1 = mRect.right - cRect.left;
      const y1 = sRect.top + sRect.height / 2 - cRect.top;
      const x2 = tRect.left - cRect.left;
      const y2 = tRect.top + Math.min(34, tRect.height / 2) - cRect.top;
      const midX = (x1 + x2) / 2;

      svgLine.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' C ' + midX + ' ' + y1 + ', ' + midX + ' ' + y2 + ', ' + x2 + ' ' + y2);
      dotStart.setAttribute('cx', x1);
      dotStart.setAttribute('cy', y1);
      dotStart.setAttribute('opacity', '1');
      dotEnd.setAttribute('cx', x2);
      dotEnd.setAttribute('cy', y2);
      dotEnd.setAttribute('opacity', '1');
    }

    function redrawActiveTrace() {
      if (activeTracedItemId) traceItem(activeTracedItemId);
    }

    global.addEventListener('scroll', function () {
      if (activeTracedItemId && global.innerWidth >= 1024 && activeSubtab === 'requirements') {
        redrawActiveTrace();
      }
    }, { passive: true });

    /* ----------------------------------------------------------------------
       Deliverables Checklist Renderer
       ---------------------------------------------------------------------- */

    function renderChecklist() {
      const items = currentProject.checklist || [];
      const doneCount = items.filter(function (i) { return i.checked; }).length;
      checklistProgressBadge.textContent = doneCount + ' / ' + items.length + ' done';

      if (items.length === 0) {
        checklistEl.innerHTML = '<li class="body-md">No deliverables tracked yet.</li>';
        return;
      }

      checklistEl.innerHTML = items.map(function (item) {
        const isConfirmed = item.status === 'confirmed';
        const tag = isConfirmed
          ? '<span class="label-sm" style="color: var(--color-confirmed);">Confirmed scope</span>'
          : '<span class="label-sm" style="color: var(--color-unclear);">To be confirmed</span>';
        return (
          '<li class="checklist-item' + (item.checked ? ' is-checked' : '') + '">' +
            '<input type="checkbox" id="' + UI.escapeHtml(item.id) + '" data-chk-id="' + UI.escapeHtml(item.id) + '"' + (item.checked ? ' checked' : '') + '>' +
            '<label for="' + UI.escapeHtml(item.id) + '" style="display: flex; flex-direction: column; gap: 3px; cursor: pointer; flex: 1;">' +
              '<span class="checklist-text label-lg" style="color: var(--color-on-surface);">' + UI.escapeHtml(item.label) + '</span>' +
              tag +
            '</label>' +
          '</li>'
        );
      }).join('');

      checklistEl.querySelectorAll('input[type="checkbox"]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          const id = chk.getAttribute('data-chk-id');
          const found = currentProject.checklist.find(function (c) { return c.id === id; });
          if (found) found.checked = chk.checked;
          Storage.setActiveProject(currentProject);
          renderChecklist();
        });
      });
    }

    /* ----------------------------------------------------------------------
       Prioritised Client Questions Renderer
       ---------------------------------------------------------------------- */

    function renderQuestions() {
      const questions = currentProject.questions || [];

      if (questions.length === 0) {
        questionsListEl.innerHTML = '<div class="paper-card paper-card--compact body-md">All tracked questions are resolved! Your brief has no remaining clarification blockers.</div>';
        compiledMsgEl.value = 'No open client questions remaining.';
        return;
      }

      questionsListEl.innerHTML = questions.map(function (q, index) {
        const prioClass = q.priority === 'High' ? 'priority-chip--high' : q.priority === 'Medium' ? 'priority-chip--medium' : 'priority-chip--low';
        return (
          '<article class="question-card">' +
            '<input type="checkbox" id="wsq_' + UI.escapeHtml(q.id) + '" data-q-id="' + UI.escapeHtml(q.id) + '"' + (q.selected !== false ? ' checked' : '') + '>' +
            '<div class="question-body">' +
              '<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;">' +
                '<label for="wsq_' + UI.escapeHtml(q.id) + '" class="title-md" style="cursor: pointer;">' + (index + 1) + '. ' + UI.escapeHtml(q.title) + '</label>' +
                '<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">' +
                  '<span class="priority-chip ' + prioClass + '">' + UI.escapeHtml(q.priority) + '</span>' +
                  '<span class="category-chip">' + UI.escapeHtml(q.category) + '</span>' +
                  '<button type="button" class="btn btn-secondary btn-sm question-copy-btn" data-copy-q="' + UI.escapeHtml(q.question) + '">' +
                    '<i data-lucide="copy" class="icon-sm" aria-hidden="true"></i><span>Copy</span>' +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<p style="font-size: 14.5px; color: var(--color-on-surface);">"' + UI.escapeHtml(q.question) + '"</p>' +
              '<p class="question-why"><strong style="color: var(--color-on-surface);">Why it matters:</strong> ' + UI.escapeHtml(q.whyItMatters) + '</p>' +
            '</div>' +
          '</article>'
        );
      }).join('');

      questionsListEl.querySelectorAll('input[type="checkbox"]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          const id = chk.getAttribute('data-q-id');
          const found = currentProject.questions.find(function (q) { return q.id === id; });
          if (found) found.selected = chk.checked;
          Storage.setActiveProject(currentProject);
          compiledMsgEl.value = Questions.composeClientMessage(currentProject.title, currentProject.questions);
        });
      });

      questionsListEl.querySelectorAll('.question-copy-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const text = btn.getAttribute('data-copy-q');
          UI.copyText(text).then(function () {
            btn.classList.add('btn-copied');
            btn.innerHTML = '<span>Copied</span>';
            UI.showToast('Question copied to clipboard', 'confirmed');
            setTimeout(function () {
              btn.classList.remove('btn-copied');
              btn.innerHTML = '<i data-lucide="copy" class="icon-sm" aria-hidden="true"></i><span>Copy</span>';
              UI.refreshIcons();
            }, 1600);
          });
        });
      });

      compiledMsgEl.value = Questions.composeClientMessage(currentProject.title, currentProject.questions);
    }

    copyAllQBtn.addEventListener('click', function () {
      if (!currentProject) return;
      const listText = Questions.formatAllQuestionsList(currentProject.questions);
      UI.copyText(listText).then(function () {
        UI.showToast('All client questions copied', 'confirmed');
      });
    });

    copyMsgBtn.addEventListener('click', function () {
      UI.copyText(compiledMsgEl.value).then(function () {
        UI.showToast('Client follow-up message copied', 'confirmed');
      });
    });

    /* ----------------------------------------------------------------------
       Save, Load & Delete Projects (LocalStorage)
       ---------------------------------------------------------------------- */

    saveProjectBtn.addEventListener('click', function () {
      if (!currentProject) return;
      currentProject = Storage.saveProject(currentProject);
      renderRecentProjects();
      UI.showToast('Saved "' + currentProject.title + '" to LocalStorage', 'confirmed');
    });

    function renderRecentProjects() {
      const projects = Storage.getProjects();
      recentEmptyEl.hidden = projects.length > 0;

      recentListEl.innerHTML = projects.map(function (proj) {
        const m = Analyzer.getReadinessMetrics(proj.analysis);
        const isActive = currentProject && currentProject.id === proj.id;
        return (
          '<div class="project-item' + (isActive ? ' is-active' : '') + '">' +
            '<div class="project-item-top">' +
              '<button type="button" class="project-item-title" data-load-proj="' + UI.escapeHtml(proj.id) + '">' + UI.escapeHtml(proj.title) + '</button>' +
              '<button type="button" class="btn btn-danger-ghost btn-icon" data-delete-proj="' + UI.escapeHtml(proj.id) + '" aria-label="Delete ' + UI.escapeHtml(proj.title) + '" title="Delete project">' +
                '<i data-lucide="trash-2" class="icon-sm" aria-hidden="true"></i>' +
              '</button>' +
            '</div>' +
            '<div class="project-item-meta">' +
              '<span>' + Storage.formatShortDate(proj.updatedAt) + '</span>' +
              '<span class="tabular-nums" style="font-weight: 600; color: var(--color-primary);">' + m.pct + '% ready</span>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      recentListEl.querySelectorAll('[data-load-proj]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const proj = Storage.getProjectById(btn.getAttribute('data-load-proj'));
          if (!proj) return;
          currentProject = proj;
          Storage.setActiveProject(proj);
          titleInput.value = proj.title;
          requestInput.value = proj.originalRequest;
          updateCounters();
          clearInputError();
          renderActiveProject();
          setActiveStep('review');
          UI.showToast('Loaded "' + proj.title + '"');
        });
      });

      recentListEl.querySelectorAll('[data-delete-proj]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-delete-proj');
          const target = Storage.getProjectById(id);
          Storage.deleteProject(id);
          if (currentProject && currentProject.id === id) {
            currentProject = Storage.getActiveProject();
            if (currentProject) {
              titleInput.value = currentProject.title;
              requestInput.value = currentProject.originalRequest;
              updateCounters();
              renderActiveProject();
            } else {
              resultsSection.hidden = true;
              headerReadiness.hidden = true;
              topOpenBriefLink.hidden = true;
              headerProjectName.textContent = 'New Project';
              titleInput.value = '';
              requestInput.value = '';
              updateCounters();
            }
          }
          renderRecentProjects();
          UI.showToast('Deleted "' + (target ? target.title : 'project') + '"');
        });
      });

      UI.refreshIcons();
    }

    /* ----------------------------------------------------------------------
       Initial Hydration (Starts clean/empty unless ?sample= or #review return)
       ---------------------------------------------------------------------- */

    const params = new URLSearchParams(global.location.search);
    const urlSample = params.get('sample');
    const isReturningToReview = global.location.hash === '#review';
    renderRecentProjects();

    if (urlSample && Analyzer.SAMPLES[urlSample]) {
      loadSample(urlSample, true);
    } else if (isReturningToReview) {
      const savedActive = Storage.getActiveProject();
      if (savedActive && savedActive.originalRequest) {
        currentProject = savedActive;
        titleInput.value = savedActive.title || '';
        requestInput.value = savedActive.originalRequest || '';
        updateCounters();
        renderActiveProject();
        setActiveStep('review');
      } else {
        updateCounters();
      }
    } else {
      // Always start as a clean, empty New Project workspace
      titleInput.value = '';
      requestInput.value = '';
      resultsSection.hidden = true;
      headerReadiness.hidden = true;
      topOpenBriefLink.hidden = true;
      headerProjectName.textContent = 'New Project';
      setActiveStep('paste');
      updateCounters();
    }
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */

  document.addEventListener('DOMContentLoaded', function () {
    const page = document.body.getAttribute('data-page');
    if (page === 'landing') {
      initLandingPage();
    } else if (page === 'workspace') {
      initWorkspacePage();
    }
  });
})(window);
