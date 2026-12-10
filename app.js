'use strict';

(function () {
  const shared = window.RefreshOnOpenShared;
  let hasExecutedInMemory = false;
  let isRefreshing = false;
  let pendingTimerId = null;

  const elements = {
    widget: null,
    statusDot: null,
    statusText: null,
    refreshBtn: null,
    configBtn: null
  };

  document.addEventListener('DOMContentLoaded', function () {
    elements.widget = document.getElementById('widget');
    elements.statusDot = document.getElementById('statusDot');
    elements.statusText = document.getElementById('statusText');
    elements.refreshBtn = document.getElementById('refreshBtn');
    elements.configBtn = document.getElementById('configBtn');

    elements.refreshBtn.addEventListener('click', function () {
      runRefresh('manual');
    });

    elements.configBtn.addEventListener('click', openConfigureDialog);

    initializeExtension();
  });

  function setStatus(state, text, title) {
    elements.widget.dataset.state = state;
    elements.statusText.textContent = text;
    elements.widget.title = title || text;
  }

  function applyCompactMode(compactMode) {
    elements.widget.classList.toggle('is-compact', Boolean(compactMode));
  }

  function initializeExtension() {
    setStatus('loading', 'Iniciando...', 'Inicializando extensión de Tableau');

    tableau.extensions.initializeAsync({ configure: openConfigureDialog }).then(function () {
      const config = shared.getSettingsConfig(tableau.extensions.settings);
      applyCompactMode(config.compactMode);

      if (hasExecutedInMemory) {
        setStatus('done', 'Actualizado al iniciar', 'Ya se ejecutó en esta carga.');
        return;
      }

      const sessionKey = shared.getSessionKey();
      if (config.onlyOncePerSession && shared.safeStorageGet(sessionKey) === '1') {
        hasExecutedInMemory = true;
        setStatus('done', 'Actualizado en sesión', 'Ya se actualizó al iniciar el libro en esta sesión.');
        return;
      }

      hasExecutedInMemory = true;
      if (config.onlyOncePerSession) {
        shared.safeStorageSet(sessionKey, '1');
      }

      if (config.delaySeconds > 0) {
        setStatus(
          'waiting',
          'Actualizando en ' + config.delaySeconds + 's...',
          'Esperando ' + config.delaySeconds + ' segundos antes de actualizar.'
        );
        pendingTimerId = window.setTimeout(function () {
          pendingTimerId = null;
          runRefresh('startup');
        }, config.delaySeconds * 1000);
      } else {
        runRefresh('startup');
      }
    }).catch(function (err) {
      console.error('Error al inicializar la extensión:', err);
      setStatus('error', 'Error al iniciar', err && err.message ? err.message : String(err));
    });
  }

  async function runRefresh(triggerSource) {
    if (isRefreshing) {
      return;
    }

    if (pendingTimerId !== null) {
      window.clearTimeout(pendingTimerId);
      pendingTimerId = null;
    }

    isRefreshing = true;
    elements.refreshBtn.disabled = true;
    setStatus('refreshing', 'Actualizando...', 'Refrescando fuentes de datos...');

    try {
      const config = shared.getSettingsConfig(tableau.extensions.settings);
      const allDataSources = await shared.getUniqueDashboardDataSources();

      const targetDataSources = config.selectedDataSourceIds.length > 0
        ? allDataSources.filter(function (ds) {
            return config.selectedDataSourceIds.indexOf(ds.id) !== -1;
          })
        : allDataSources;

      if (targetDataSources.length === 0) {
        setStatus('done', 'Sin fuentes', 'No se encontraron fuentes de datos para actualizar.');
        return;
      }

      const outcomes = await Promise.all(targetDataSources.map(function (ds) {
        return ds.refreshAsync()
          .then(function () {
            return { ok: true, name: ds.name };
          })
          .catch(function (err) {
            console.error('Error actualizando fuente "' + ds.name + '":', err);
            return { ok: false, name: ds.name, error: err };
          });
      }));

      const okCount = outcomes.filter(function (item) { return item.ok; }).length;
      const failCount = outcomes.length - okCount;
      const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      if (failCount === 0) {
        const prefix = triggerSource === 'manual' ? 'Actualizado' : 'Actualizado al iniciar';
        setStatus(
          'done',
          prefix + ' (' + timeLabel + ')',
          okCount + ' fuente(s) de datos actualizada(s) a las ' + timeLabel
        );
      } else {
        setStatus(
          'error',
          'Parcial (' + okCount + '/' + outcomes.length + ')',
          failCount + ' fuente(s) fallaron al actualizar. Revisa la consola para más detalles.'
        );
      }
    } catch (err) {
      console.error('Error al actualizar fuentes de datos:', err);
      setStatus('error', 'Error al actualizar', err && err.message ? err.message : String(err));
    } finally {
      isRefreshing = false;
      elements.refreshBtn.disabled = false;
    }
  }

  function openConfigureDialog() {
    const popupUrl = new URL('configure.html', window.location.href).href;
    const dialogOpts = {
      height: 460,
      width: 500
    };

    tableau.extensions.ui.displayDialogAsync(popupUrl, '', dialogOpts)
      .then(function () {
        const config = shared.getSettingsConfig(tableau.extensions.settings);
        applyCompactMode(config.compactMode);
      })
      .catch(function (err) {
        if (err && err.errorCode === tableau.ErrorCodes.DialogClosedByUser) {
          return;
        }
        console.error('Error en el diálogo de configuración:', err);
      });
  }
})();
