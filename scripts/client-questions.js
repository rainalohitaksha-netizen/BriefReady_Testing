/* ==========================================================================
   BriefReady — Prioritised Client Questions Module
   Generates ranked clarification questions, live client message drafts,
   and individual / bulk clipboard formatting.
   ========================================================================== */

(function (global) {
  'use strict';

  const BR = (global.BriefReady = global.BriefReady || {});

  const PRIORITY_RANK = {
    High: 1,
    Medium: 2,
    Low: 3
  };

  function generateFromAnalysis(analysis) {
    const questions = [];

    (analysis.missing || []).forEach(function (item) {
      questions.push({
        id: 'q_' + item.id,
        itemId: item.id,
        category: item.category || 'Scope',
        title: item.title,
        question: item.question,
        whyItMatters: item.explanation,
        priority: item.priority || 'Medium',
        sourceStatus: 'missing',
        sourceTerm: null,
        selected: item.priority !== 'Low'
      });
    });

    (analysis.unclear || []).forEach(function (item) {
      questions.push({
        id: 'q_' + item.id,
        itemId: item.id,
        category: item.category || 'Clarity',
        title: item.title,
        question: item.question,
        whyItMatters: item.whyUnclear,
        priority: item.priority || 'Medium',
        sourceStatus: 'unclear',
        sourceTerm: item.quote || item.term,
        selected: true
      });
    });

    questions.sort(function (a, b) {
      return (PRIORITY_RANK[a.priority] || 9) - (PRIORITY_RANK[b.priority] || 9);
    });

    return questions;
  }

  function composeClientMessage(projectTitle, questions) {
    const selected = (questions || []).filter(function (q) { return q.selected !== false; });
    if (selected.length === 0) {
      return 'Select one or more questions above to build a ready-to-send client message.';
    }

    const topic = projectTitle && projectTitle !== 'Untitled Project'
      ? 'your ' + projectTitle
      : 'your project';

    const lines = selected.map(function (q, i) {
      return (i + 1) + '. ' + q.question;
    });

    return [
      'Hi there,',
      '',
      'Thanks for sending over the details for ' + topic + '! Before I put together an accurate scope, timeline, and estimate, could you help clarify a few quick points?',
      '',
      lines.join('\n'),
      '',
      'Once we confirm these details, I will update the project brief and share clear next steps.',
      '',
      'Best regards,'
    ].join('\n');
  }

  function formatAllQuestionsList(questions) {
    const list = questions || [];
    if (list.length === 0) return 'No open client questions.';
    return list.map(function (q, i) {
      return (i + 1) + '. [' + q.priority + ' · ' + q.category + '] ' + q.question;
    }).join('\n');
  }

  BR.Questions = {
    generateFromAnalysis: generateFromAnalysis,
    composeClientMessage: composeClientMessage,
    formatAllQuestionsList: formatAllQuestionsList
  };
})(window);
