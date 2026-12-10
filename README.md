# Tableau Extension: Refresh on Open (Una sola vez)

Extensión de Dashboard para Tableau equivalente al concepto de `auto-refresh`, pero diseñada para ejecutar `dataSource.refreshAsync()` **una sola vez al iniciar el libro/dashboard**, sin bucle ni temporizador repetitivo.

## Archivos incluidos

- `refresh-on-open.trex`: Manifiesto de la extensión para cargar en Tableau.
- `index.html` / `app.js`: Punto de entrada y lógica de actualización única al iniciar.
- `configure.html` / `configure.js`: Ventana de configuración (accesible desde el menú de la extensión → **Configurar** o el ícono `⚙`).
- `shared.js`: Utilidades compartidas de configuración y almacenamiento de sesión.
- `lib/tableau.extensions.1.latest.min.js`: Copia local oficial de la librería Tableau Extensions API (sin dependencia de CDN externo).

## Cómo probarlo en local (Tableau Desktop)

1. Abre una terminal en esta carpeta y levanta un servidor web local en el puerto `8765`:
   ```powershell
   python -m http.server 8765
   ```
   *(Tableau permite `http://localhost` para pruebas locales).*

2. Abre tu libro en **Tableau Desktop** y ve al dashboard principal (el primero que se abre al iniciar el libro).
3. En el panel **Objetos**, arrastra **Extensión** al dashboard (puedes ponerla como objeto flotante pequeño en una esquina y activar el **Modo discreto**).
4. Haz clic en **Acceder a una extensión local** y selecciona `refresh-on-open.trex`.
5. Guarda el libro. Al abrirlo, la extensión ejecutará la actualización de datos **una sola vez**.

## Cómo desplegarlo para Tableau Server / Tableau Cloud

1. Sube los archivos (`index.html`, `app.js`, `configure.html`, `configure.js`, `shared.js`, `lib/`) a un servidor web con **HTTPS** (por ejemplo, GitHub Pages, IIS, Nginx, S3+CloudFront, o un servidor interno de tu empresa).
2. Edita `refresh-on-open.trex` y cambia `<url>http://localhost:8765/index.html</url>` por tu URL HTTPS real:
   ```xml
   <source-location>
     <url>https://tu-dominio.com/tableau-refresh-on-open/index.html</url>
   </source-location>
   ```
3. En **Tableau Server** o **Tableau Cloud** (Configuración → Extensiones), agrega esa URL a la lista de extensiones permitidas (**Safelist**) con permiso de **Full data**.
4. Vuelve a cargar el nuevo `.trex` en tu libro y publícalo.

## Notas importantes sobre Tableau

- **Solo se ejecuta en el dashboard donde está insertada**: Si quieres que ocurra al abrir el libro, colócala en la pestaña/dashboard inicial que abre el usuario.
- **Protección de sesión ("Solo una vez por sesión")**: Activada por defecto. Usa `sessionStorage` para evitar que vuelva a refrescar si el usuario cambia entre pestañas del mismo libro y regresa al dashboard inicial.
- **Conexiones Live vs. Extractos**: `refreshAsync()` refresca la caché de consultas en conexiones en vivo (Live) y recarga extractos actualizados en el servidor, pero **no** dispara un trabajo de regeneración de extracto en Tableau Server.
