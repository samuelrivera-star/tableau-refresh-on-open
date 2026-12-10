'use strict';

(function () {
  const shared = window.RefreshOnOpenShared;
  let availableDataSources = [];

  document.addEventListener('DOMContentLoaded', function () {
    const onlyOnceEl = document.getElementById('onlyOncePerSession');
    const delayEl = document.getElementById('delaySeconds');
    const compactEl = document.getElementById('compactMode');
    const dsListEl = document.getElementById('dsList');
    const msgEl = document.getElementById('msg');

    document.getElementById('cancelBtn').addEventListener('click', function () {
      tableau.extensions.ui.closeDialog('cancelled');
    });

    document.getElementById('resetSessionBtn').addEventListener('click', function () {
      shared.safeStorageRemove(shared.getSessionKey());
      msgEl.style.color = '#16a34a';
      msgEl.textContent = 'Marca de sesión reiniciada. Al recargar el dashboard volverá a ejecutarse.';
    });

    document.getElementById('saveBtn').addEventListener('click', function () {
      const parsedDelay = parseInt(delayEl.value, 10);
      const safeDelay = Number.isFinite(parsedDelay) && parsedDelay >= 0 ? parsedDelay : 0;

      const checkboxes = Array.from(dsListEl.querySelectorAll('input[type="checkbox"][data-ds-id]'));
      const checkedIds = checkboxes.filter(function (cb) { return cb.checked; }).map(function (cb) {
        return cb.getAttribute('data-ds-id');
      });

      // Si todas están marcadas, guardamos [] para incluir automáticamente futuras fuentes.
      const selectedIds = checkedIds.length === availableDataSources.length ? [] : checkedIds;

      tableau.extensions.settings.set('onlyOncePerSession', String(onlyOnceEl.checked));
      tableau.extensions.settings.set('delaySeconds', String(safeDelay));
      tableau.extensions.settings.set('compactMode', String(compactEl.checked));
      tableau.extensions.settings.set('selectedDataSourceIds', JSON.stringify(selectedIds));

      tableau.extensions.settings.saveAsync().then(function () {
        tableau.extensions.ui.closeDialog('saved');
      }).catch(function (err) {
        msgEl.style.color = '#dc2626';
        msgEl.textContent = 'Error al guardar: ' + (err && err.message ? err.message : String(err));
      });
    });

    tableau.extensions.initializeDialogAsync().then(async function () {
      const config = shared.getSettingsConfig(tableau.extensions.settings);
      onlyOnceEl.checked = config.onlyOncePerSession;
      delayEl.value = String(config.delaySeconds);
      compactEl.checked = config.compactMode;

      try {
        availableDataSources = await shared.getUniqueDashboardDataSources();
        renderDataSourceList(dsListEl, availableDataSources, config.selectedDataSourceIds);
      } catch (err) {
        dsListEl.textContent = 'No se pudieron cargar las fuentes de datos.';
      }
    }).catch(function (err) {
      msgEl.style.color = '#dc2626';
      msgEl.textContent = 'Error inicializando diálogo: ' + (err && err.message ? err.message : String(err));
    });
  });

  function renderDataSourceList(container, dataSources, selectedIds) {
    container.innerHTML = '';

    if (dataSources.length === 0) {
      container.textContent = 'No hay fuentes de datos en este dashboard.';
      return;
    }

    const selectAllByDefault = selectedIds.length === 0;

    dataSources.forEach(function (ds) {
      const label = document.createElement('label');
      label.className = 'ds-item';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('data-ds-id', ds.id);
      checkbox.checked = selectAllByDefault || selectedIds.indexOf(ds.id) !== -1;

      const nameSpan = document.createElement('span');
      nameSpan.textContent = ds.name + ' ';

      const metaSpan = document.createElement('span');
      metaSpan.className = 'ds-meta';
      metaSpan.textContent = ds.isExtract ? '(Extracto)' : '(En vivo)';

      nameSpan.appendChild(metaSpan);
      label.appendChild(checkbox);
      label.appendChild(nameSpan);
      container.appendChild(label);
    });
  }
})();
