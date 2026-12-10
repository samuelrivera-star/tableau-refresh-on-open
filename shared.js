'use strict';

(function (global) {
  const DEFAULT_CONFIG = Object.freeze({
    delaySeconds: 0,
    onlyOncePerSession: true,
    compactMode: false,
    selectedDataSourceIds: []
  });

  function parseBoolean(value, fallback) {
    if (value === undefined || value === null || value === '') {
      return fallback;
    }
    if (typeof value === 'boolean') {
      return value;
    }
    return String(value).toLowerCase() === 'true';
  }

  function parseJsonArray(value) {
    if (!value) {
      return [];
    }
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  /**
   * Lee y normaliza la configuración guardada en tableau.extensions.settings.
   */
  function getSettingsConfig(settings) {
    if (!settings) {
      return Object.assign({}, DEFAULT_CONFIG);
    }

    const rawDelay = parseInt(settings.get('delaySeconds'), 10);
    const delaySeconds = Number.isFinite(rawDelay) && rawDelay >= 0 ? rawDelay : DEFAULT_CONFIG.delaySeconds;

    return {
      delaySeconds: delaySeconds,
      onlyOncePerSession: parseBoolean(settings.get('onlyOncePerSession'), DEFAULT_CONFIG.onlyOncePerSession),
      compactMode: parseBoolean(settings.get('compactMode'), DEFAULT_CONFIG.compactMode),
      selectedDataSourceIds: parseJsonArray(settings.get('selectedDataSourceIds'))
    };
  }

  /**
   * Obtiene todas las fuentes de datos únicas de las hojas del dashboard actual.
   */
  async function getUniqueDashboardDataSources() {
    const dashboard = tableau.extensions.dashboardContent.dashboard;
    const worksheets = dashboard.worksheets || [];
    const results = await Promise.all(worksheets.map(function (ws) {
      return ws.getDataSourcesAsync();
    }));

    const byId = {};
    results.forEach(function (dsList) {
      dsList.forEach(function (ds) {
        if (!byId[ds.id]) {
          byId[ds.id] = ds;
        }
      });
    });

    return Object.keys(byId).map(function (id) {
      return byId[id];
    });
  }

  /**
   * Genera la clave de sesión para evitar múltiples ejecuciones al cambiar de pestañas.
   */
  function getSessionKey() {
    const dashboardName = (tableau.extensions.dashboardContent && tableau.extensions.dashboardContent.dashboard)
      ? tableau.extensions.dashboardContent.dashboard.name
      : 'default';
    return 'tableau_refresh_on_open_executed::' + dashboardName;
  }

  function safeStorageGet(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function safeStorageRemove(key) {
    try {
      window.sessionStorage.removeItem(key);
      return true;
    } catch (err) {
      return false;
    }
  }

  global.RefreshOnOpenShared = {
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    getSettingsConfig: getSettingsConfig,
    getUniqueDashboardDataSources: getUniqueDashboardDataSources,
    getSessionKey: getSessionKey,
    safeStorageGet: safeStorageGet,
    safeStorageSet: safeStorageSet,
    safeStorageRemove: safeStorageRemove
  };
})(window);
