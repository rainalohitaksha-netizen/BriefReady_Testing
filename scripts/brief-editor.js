/* ==========================================================================
   BriefReady — Editable Project Brief Controller (brief.html)
   Hydrates active project, manages editing, saving, clipboard copy,
   interactive deliverables checklist, client questions & Print/PDF export.
   ========================================================================== */

(function (global) {
  'use strict';

  const BR = (global.BriefReady = global.BriefReady || {});

  function initBriefPage() {
    const Storage = BR.Storage;
    const Analyzer = BR.Analyzer;
    const Questions = BR.Questions;
    const UI = BR.UI;

    // Fields
    const fieldMap = {
      title: document.getElementById('brief-title'),
      overview: document.getElementById('brief-overview'),
      objectives: document.getElementById('brief-objectives'),
      confirmedText: document.getElementById('brief-confirmed'),
      unresolvedText: document.getElementById('brief-unresolved'),
      deliverablesText: document.getElementById('brief-deliverables'),
      clientResponsibilities: document.getElementById('brief-client-resp'),
      developerResponsibilities: document.getElementById('brief-dev-resp'),
      questionsText: document.getElementById('brief-questions-text')
    };

    const headerProjectName = document.getElementById('brief-header-project-name');
    const pageHeading = document.getElementById('brief-page-heading');
    const originalQuoteEl = document.getElementById('brief-original-quote');
    const demoBanner = document.getElementById('brief-demo-banner');

    const checklistEl = document.getElementById('brief-checklist');
    const qCardsEl = document.getElementById('brief-questions-cards');
    const savedListEl = document.getElementById('brief-saved-list');

    const saveBtn = document.getElementById('save-brief-btn');
    const copyBtn = document.getElementById('copy-brief-btn');
    const copyLabel = document.getElementById('copy-brief-label');
    const printBtn = document.getElementById('print-brief-btn');
    const copyAllQBtn = document.getElementById('brief-copy-all-q-btn');
    const sidebarCopyAllQBtn = document.getElementById('sidebar-copy-all-q');

    let project = Storage.getActiveProject();
    let isEmptyDraft = false;

    if (!project || !project.analysis) {
      project = {
        id: Storage.generateId('proj'),
        title: 'New Project',
        originalRequest: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        saved: false,
        analysis: {
          confirmed: [],
          unclear: [],
          missing: [],
          needsReview: [],
          spans: []
        },
        checklist: [],
        questions: [],
        brief: {
          title: '',
          overview: '',
          objectives: '',
          confirmedText: '',
          unresolvedText: '',
          deliverablesText: '',
          clientResponsibilities: '',
          developerResponsibilities: '',
          questionsText: '',
          userEdited: false
        }
      };
      isEmptyDraft = true;
    }

    if (isEmptyDraft && demoBanner) {
      demoBanner.hidden = false;
    }

    function syncPrintMirrors() {
      Object.keys(fieldMap).forEach(function (key) {
        const input = fieldMap[key];
        if (!input) return;
        const mirror = document.querySelector('[data-print-for="' + input.id + '"]');
        if (mirror) {
          mirror.textContent = input.value || 'To be confirmed';
        }
      });

      const stamp = document.getElementById('print-date-stamp');
      const summary = document.getElementById('print-readiness-summary');
      const m = Analyzer.getReadinessMetrics(project.analysis);
      if (stamp) {
        stamp.textContent = 'Generated via BriefReady · ' + new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      }
      if (summary) {
        summary.textContent = m.confirmed + ' Confirmed · ' + m.unclear + ' Unclear · ' + m.missing + ' Missing (' + m.pct + '% ready)';
      }
    }

    function hydrateBrief() {
      if (!project.brief) {
        project.brief = Analyzer.buildBriefFromAnalysis(project);
      }

      const b = project.brief;
      const m = Analyzer.getReadinessMetrics(project.analysis);

      const displayTitle = b.title || (isEmptyDraft ? 'New Project' : project.title);
      headerProjectName.textContent = displayTitle;
      pageHeading.textContent = b.title ? 'Project Brief: ' + b.title : 'New Project Brief';
      document.getElementById('brief-count-confirmed').textContent = m.confirmed;
      document.getElementById('brief-count-unclear').textContent = m.unclear;
      document.getElementById('brief-count-missing').textContent = m.missing;

      // Update section badges honestly based on whether unresolved items remain
      const badgeUnresolved = document.getElementById('badge-unresolved');
      if (m.total === 0) {
        badgeUnresolved.className = 'tbc-chip';
        badgeUnresolved.textContent = 'To be confirmed';
      } else if (m.unclear === 0 && m.missing === 0) {
        badgeUnresolved.className = 'status-pill status-pill--confirmed';
        badgeUnresolved.textContent = 'All Confirmed';
      } else {
        badgeUnresolved.className = 'tbc-chip';
        badgeUnresolved.textContent = 'To be confirmed (' + (m.unclear + m.missing) + ')';
      }

      Object.keys(fieldMap).forEach(function (key) {
        if (fieldMap[key]) {
          fieldMap[key].value = b[key] || '';
        }
      });

      originalQuoteEl.textContent = project.originalRequest
        ? '"' + project.originalRequest + '"'
        : 'No client request pasted yet. Analyse a request in the Workspace to link original client wording.';

      syncPrintMirrors();
      renderChecklist();
      renderSidebarQuestions();
      renderSavedProjects();
      UI.refreshIcons();
    }

    // Live field edit tracking
    Object.keys(fieldMap).forEach(function (key) {
      const el = fieldMap[key];
      if (!el) return;
      el.addEventListener('input', function () {
        project.brief[key] = el.value;
        project.brief.userEdited = true;
        if (key === 'title') {
          project.title = el.value.trim() || 'Untitled Project';
          headerProjectName.textContent = project.title;
          pageHeading.textContent = 'Project Brief: ' + project.title;
        }
        syncPrintMirrors();
      });
    });

    function persistBrief() {
      Object.keys(fieldMap).forEach(function (key) {
        if (fieldMap[key]) project.brief[key] = fieldMap[key].value;
      });
      project.title = (fieldMap.title.value || '').trim() || project.title;
      project = Storage.saveProject(project);
      renderSavedProjects();
      UI.showToast('Project brief saved to LocalStorage', 'confirmed');
    }

    saveBtn.addEventListener('click', persistBrief);

    // Format Full Brief for Clipboard
    function buildPlainTextBrief() {
      return [
        '==================================================',
        'PROJECT BRIEF: ' + (fieldMap.title.value || project.title).toUpperCase(),
        '==================================================',
        '',
        '1. PROJECT OVERVIEW',
        fieldMap.overview.value,
        '',
        '2. PROJECT OBJECTIVES',
        fieldMap.objectives.value,
        '',
        '3. CONFIRMED REQUIREMENTS',
        fieldMap.confirmedText.value,
        '',
        '4. UNRESOLVED REQUIREMENTS (TO BE CONFIRMED)',
        fieldMap.unresolvedText.value,
        '',
        '5. DELIVERABLES',
        fieldMap.deliverablesText.value,
        '',
        '6. CLIENT RESPONSIBILITIES',
        fieldMap.clientResponsibilities.value,
        '',
        '7. DEVELOPER RESPONSIBILITIES',
        fieldMap.developerResponsibilities.value,
        '',
        '8. QUESTIONS REQUIRING CLIENT APPROVAL',
        fieldMap.questionsText.value,
        '',
        '--------------------------------------------------',
        'ORIGINAL CLIENT REQUEST (VERBATIM):',
        '"' + project.originalRequest + '"'
      ].join('\n');
    }

    copyBtn.addEventListener('click', function () {
      UI.copyText(buildPlainTextBrief()).then(function () {
        copyBtn.classList.add('btn-copied');
        copyLabel.textContent = 'Copied Brief';
        UI.showToast('Full project brief copied to clipboard', 'confirmed');
        setTimeout(function () {
          copyBtn.classList.remove('btn-copied');
          copyLabel.textContent = 'Copy Brief';
        }, 1800);
      });
    });

    printBtn.addEventListener('click', function () {
      syncPrintMirrors();
      global.print();
    });

    function copyAllQuestions() {
      const text = Questions.formatAllQuestionsList(project.questions);
      UI.copyText(text).then(function () {
        UI.showToast('All client questions copied', 'confirmed');
      });
    }

    copyAllQBtn.addEventListener('click', copyAllQuestions);
    sidebarCopyAllQBtn.addEventListener('click', copyAllQuestions);

    /* ----------------------------------------------------------------------
       Deliverables Checklist Sidebar
       ---------------------------------------------------------------------- */

    function renderChecklist() {
      const items = project.checklist || [];
      if (items.length === 0) {
        checklistEl.innerHTML = '<li class="body-md">No checklist items available.</li>';
        return;
      }

      checklistEl.innerHTML = items.map(function (item) {
        const isConfirmed = item.status === 'confirmed';
        const tag = isConfirmed
          ? '<span class="label-sm" style="color: var(--color-confirmed);">Confirmed</span>'
          : '<span class="label-sm" style="color: var(--color-unclear);">To be confirmed</span>';
        return (
          '<li class="checklist-item' + (item.checked ? ' is-checked' : '') + '">' +
            '<input type="checkbox" id="b_' + UI.escapeHtml(item.id) + '" data-bchk="' + UI.escapeHtml(item.id) + '"' + (item.checked ? ' checked' : '') + '>' +
            '<label for="b_' + UI.escapeHtml(item.id) + '" style="display: flex; flex-direction: column; gap: 2px; cursor: pointer; flex: 1;">' +
              '<span class="checklist-text label-md" style="color: var(--color-on-surface); font-size: 13.5px;">' + UI.escapeHtml(item.label) + '</span>' +
              tag +
            '</label>' +
          '</li>'
        );
      }).join('');

      checklistEl.querySelectorAll('input[type="checkbox"]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          const id = chk.getAttribute('data-bchk');
          const found = project.checklist.find(function (c) { return c.id === id; });
          if (found) found.checked = chk.checked;
          Storage.setActiveProject(project);
          renderChecklist();
        });
      });
    }

    /* ----------------------------------------------------------------------
       Sidebar Client Questions (Copy Individual)
       ---------------------------------------------------------------------- */

    function renderSidebarQuestions() {
      const list = project.questions || [];
      if (list.length === 0) {
        qCardsEl.innerHTML = '<p class="body-md">No open questions remaining.</p>';
        return;
      }

      qCardsEl.innerHTML = list.map(function (q) {
        const prioClass = q.priority === 'High' ? 'priority-chip--high' : q.priority === 'Medium' ? 'priority-chip--medium' : 'priority-chip--low';
        return (
          '<div style="padding: 10px 12px; border-radius: var(--radius-md); background: var(--color-surface); border: 1px solid var(--color-outline-variant); display: flex; flex-direction: column; gap: 6px;">' +
            '<div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">' +
              '<div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">' +
                '<span class="priority-chip ' + prioClass + '">' + UI.escapeHtml(q.priority) + '</span>' +
                '<span class="category-chip">' + UI.escapeHtml(q.category) + '</span>' +
              '</div>' +
              '<button type="button" class="btn btn-ghost btn-sm sidebar-q-copy" data-q="' + UI.escapeHtml(q.question) + '" style="padding: 3px 8px; font-size: 11.5px;">Copy</button>' +
            '</div>' +
            '<p style="font-size: 13px; color: var(--color-on-surface); line-height: 1.45;">' + UI.escapeHtml(q.question) + '</p>' +
          '</div>'
        );
      }).join('');

      qCardsEl.querySelectorAll('.sidebar-q-copy').forEach(function (btn) {
        btn.addEventListener('click', function () {
          UI.copyText(btn.getAttribute('data-q')).then(function () {
            btn.textContent = 'Copied';
            btn.classList.add('btn-copied');
            UI.showToast('Question copied', 'confirmed');
            setTimeout(function () {
              btn.textContent = 'Copy';
              btn.classList.remove('btn-copied');
            }, 1500);
          });
        });
      });
    }

    /* ----------------------------------------------------------------------
       Saved Briefs Switcher
       ---------------------------------------------------------------------- */

    function renderSavedProjects() {
      const list = Storage.getProjects();
      if (list.length === 0) {
        savedListEl.innerHTML = '<p class="body-md" style="font-size: 13px;">Click <strong>Save</strong> above to store this brief in your browser.</p>';
        return;
      }

      savedListEl.innerHTML = list.map(function (p) {
        const isCurrent = p.id === project.id;
        return (
          '<div class="project-item' + (isCurrent ? ' is-active' : '') + '">' +
            '<div class="project-item-top">' +
              '<button type="button" class="project-item-title" data-switch-brief="' + UI.escapeHtml(p.id) + '">' + UI.escapeHtml(p.title) + '</button>' +
              '<button type="button" class="btn btn-danger-ghost btn-icon" data-del-brief="' + UI.escapeHtml(p.id) + '" aria-label="Delete ' + UI.escapeHtml(p.title) + '">' +
                '<i data-lucide="trash-2" class="icon-sm" aria-hidden="true"></i>' +
              '</button>' +
            '</div>' +
            '<div class="project-item-meta"><span>' + Storage.formatShortDate(p.updatedAt) + '</span></div>' +
          '</div>'
        );
      }).join('');

      savedListEl.querySelectorAll('[data-switch-brief]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const found = Storage.getProjectById(btn.getAttribute('data-switch-brief'));
          if (!found) return;
          project = found;
          Storage.setActiveProject(project);
          if (demoBanner) demoBanner.hidden = true;
          hydrateBrief();
          UI.showToast('Switched to "' + project.title + '"');
        });
      });

      savedListEl.querySelectorAll('[data-del-brief]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-del-brief');
          Storage.deleteProject(id);
          renderSavedProjects();
          UI.showToast('Saved brief removed');
        });
      });

      UI.refreshIcons();
    }

    /* ----------------------------------------------------------------------
       Mobile Pane Tabs & TOC Highlighting
       ---------------------------------------------------------------------- */

    const tabDoc = document.getElementById('brief-tab-doc');
    const tabSide = document.getElementById('brief-tab-side');
    const paneDoc = document.getElementById('brief-pane-doc');
    const paneSide = document.getElementById('brief-pane-sidebar');

    function setMobileBriefTab(which) {
      const isDoc = which === 'doc';
      tabDoc.classList.toggle('is-active', isDoc);
      tabDoc.setAttribute('aria-selected', isDoc ? 'true' : 'false');
      tabSide.classList.toggle('is-active', !isDoc);
      tabSide.setAttribute('aria-selected', !isDoc ? 'true' : 'false');

      if (global.innerWidth <= 767) {
        paneDoc.classList.toggle('mobile-hidden-pane', !isDoc);
        paneSide.classList.toggle('mobile-hidden-pane', isDoc);
      } else {
        paneDoc.classList.remove('mobile-hidden-pane');
        paneSide.classList.remove('mobile-hidden-pane');
      }
    }

    tabDoc.addEventListener('click', function () { setMobileBriefTab('doc'); });
    tabSide.addEventListener('click', function () { setMobileBriefTab('side'); });
    global.addEventListener('resize', function () {
      if (global.innerWidth > 767) {
        paneDoc.classList.remove('mobile-hidden-pane');
        paneSide.classList.remove('mobile-hidden-pane');
      }
    });

    // Active TOC link tracking
    const tocLinks = document.querySelectorAll('.brief-toc-link');
    tocLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        tocLinks.forEach(function (l) { l.classList.remove('is-active'); });
        link.classList.add('is-active');
      });
    });

    hydrateBrief();
    setMobileBriefTab('doc');
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (document.body.getAttribute('data-page') === 'brief') {
      initBriefPage();
    }
  });
})(window);
