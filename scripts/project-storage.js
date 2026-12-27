/* ==========================================================================
   BriefReady — Project Storage (LocalStorage Persistence)
   Handles saving, loading, deleting, and syncing projects across pages
   ========================================================================== */

(function (global) {
  'use strict';

  const BR = (global.BriefReady = global.BriefReady || {});

  const STORAGE_KEYS = {
    PROJECTS: 'briefready_projects_v2',
    ACTIVE: 'briefready_active_project_v2'
  };

  // Clear any legacy v1 demo cache (including earlier bakery sample)
  try {
    global.localStorage.removeItem('briefready_projects_v1');
    global.localStorage.removeItem('briefready_active_project_v1');
    global.sessionStorage.removeItem('briefready_message');
    global.sessionStorage.removeItem('briefready_answers');
  } catch (err) {}

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function safeGet(key, fallback) {
    try {
      return safeParse(global.localStorage.getItem(key), fallback);
    } catch (err) {
      return fallback;
    }
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return (prefix || 'proj') + '_' + Date.now().toString(36) + '_' + rand;
  }

  function getProjects() {
    const list = safeGet(STORAGE_KEYS.PROJECTS, []);
    return Array.isArray(list) ? list : [];
  }

  function getProjectById(id) {
    return getProjects().find(function (p) { return p.id === id; }) || null;
  }

  function saveProject(project) {
    if (!project) return null;
    const now = new Date().toISOString();
    const copy = JSON.parse(JSON.stringify(project));
    if (!copy.id) copy.id = generateId('proj');
    if (!copy.createdAt) copy.createdAt = now;
    copy.updatedAt = now;
    copy.saved = true;

    const list = getProjects();
    const idx = list.findIndex(function (p) { return p.id === copy.id; });
    if (idx >= 0) {
      list[idx] = copy;
    } else {
      list.unshift(copy);
    }

    safeSet(STORAGE_KEYS.PROJECTS, list);
    safeSet(STORAGE_KEYS.ACTIVE, copy);
    return copy;
  }

  function deleteProject(id) {
    const list = getProjects().filter(function (p) { return p.id !== id; });
    safeSet(STORAGE_KEYS.PROJECTS, list);

    const active = getActiveProject();
    if (active && active.id === id) {
      if (list.length > 0) {
        safeSet(STORAGE_KEYS.ACTIVE, list[0]);
      } else {
        clearActiveProject();
      }
    }
    return list;
  }

  function getActiveProject() {
    return safeGet(STORAGE_KEYS.ACTIVE, null);
  }

  function setActiveProject(project) {
    if (!project) return null;
    const copy = JSON.parse(JSON.stringify(project));
    copy.updatedAt = new Date().toISOString();
    safeSet(STORAGE_KEYS.ACTIVE, copy);

    // If this project already exists in saved list, keep saved copy in sync
    const list = getProjects();
    const idx = list.findIndex(function (p) { return p.id === copy.id; });
    if (idx >= 0) {
      copy.saved = true;
      list[idx] = copy;
      safeSet(STORAGE_KEYS.PROJECTS, list);
    }
    return copy;
  }

  function clearActiveProject() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.ACTIVE);
    } catch (err) {}
  }

  function formatShortDate(iso) {
    if (!iso) return 'Just now';
    try {
      const date = new Date(iso);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (err) {
      return 'Recently';
    }
  }

  BR.Storage = {
    generateId: generateId,
    getProjects: getProjects,
    getProjectById: getProjectById,
    saveProject: saveProject,
    deleteProject: deleteProject,
    getActiveProject: getActiveProject,
    setActiveProject: setActiveProject,
    clearActiveProject: clearActiveProject,
    formatShortDate: formatShortDate
  };
})(window);
