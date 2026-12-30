# Proyecto

Primera versión: plantilla de frontend y backend.

## Estructura

```
frontend/              Lit + Tailwind (solo Web Components)
  src/
    components/
      ui/              Componentes básicos
        answers/       Respuestas legibles por secciones (invitation-answers)
        cards/         Tarjetas (form-card, index)
        icons/         Iconos (ui-icon, index)
        maps/          Mapas (colombia-map y osm-map, con index)
      forms/           Formularios (form-template, otp-input)
      layouts/         Estructuras de página
        app-router/    Router (index), outlet y miga de pan (breadcrumb)
        steps/         Navegación por pasos (index y types)
      table/           Tabla de datos reutilizable (data-table)
      modals/          Modal reutilizable (modal-template)
    shared/            Código compartido
      mocks/           Mock de recuperación de contraseña (pendiente en backend)
      validations/     Reglas de validación
      methods/         Funciones de utilidad
      context/         Estado compartido (signal, auth, router)
      core/
        configs/       Configuración (tema, rutas)
        api/           Llamadas al backend
        types/         Tipos (JSDoc / TS)
        enums/         Enumeraciones
        constants/     Constantes
    pages/             Una carpeta por página: index.ts (componente), config.ts (ruta),
                       types.ts, methods.ts y constants.ts
      public/          Páginas sin sesión (login-page, recover-password-page,
                       recover-otp-page, recover-new-password-page,
                       form-otp-page, form-complete-page)
      private/         Páginas con sesión (private-layout, select-company-page, companies-page,
                       users-page, logs-page, legal-info-page, navigation-page,
                       company-params-page, forms-page, invitations-page,
                       invitation-detail-page, analysis-page, my-invitations-page,
                       my-invitation-detail-page)
    styles/            CSS con Tailwind y temas
    app-root.js        Componente raíz
    main.js            Entrada

backend/               Fastify + PostgreSQL (Podman)
  compose.yaml         PostgreSQL 17 en Podman
  src/
    config/            Configuración (puerto, host, BD, archivos, cron)
    plugins/           Plugins de Fastify (conexiones a BD, multipart)
    db/                Migraciones y creación de bases por empresa
    modules/           Módulos por función (auth, companies, users, logs, files, pdf, menu,
                       company-params, legal-info, forms, invitations, public-forms, analysis,
                       form-params, form-sections, form-inputs, system-events, health)
    db/seeds/          Semillas: parámetros globales (DIVIPOLA) y formulario de ejemplo
    background/        Planificador cron de eventos del sistema
    app.js             Crea la app Fastify
    server.js          Arranca el servidor
```

## Rutas

La tabla de rutas está en `frontend/src/shared/core/configs/routes.ts`. Cada ruta se define en el `config.ts` de su carpeta de página y `routes.ts` solo las agrupa.

- `path`: URL de la ruta. Las rutas hijas son relativas al padre. `''` o `'/'` es la ruta índice (misma URL del padre).
- `access`: `'public'` o `'private'`. Los hijos heredan el acceso del padre. Si no se indica, es `'private'`.
- `tag` y `load`: elemento y módulo de la página. Una ruta sin `tag` sirve solo como padre.
- `children`: rutas hijas. Se montan dentro de un `<router-outlet>` de la página padre.
- `label`: texto de la ruta en la miga de pan. Los tokens `:param` se reemplazan por el valor del parámetro; si el valor es un UUID se muestran solo sus 10 primeros caracteres.
- `:param`: captura un segmento de la URL. La página lo lee en `this.routeParams`.
- `redirect`: ruta a la que se navega en lugar de mostrar la página. Absoluta (`'/x'`) o relativa al padre.
- `redirectIfAuthenticated`: ruta a la que se navega si el usuario ya tiene sesión (ej. en `/login`).

Las rutas con `:param` ganan a las rutas literales del mismo nivel, así que declara primero las literales (ej. `new` antes de `:id`).

### Layout privado

Todas las rutas privadas son hijas de `PRIVATE_LAYOUT_ROUTE` (`/`, `frontend/src/pages/private/private-layout`). El layout pinta la barra lateral, la cabecera y un `<router-outlet>` dentro de `<main>`. La página no hace scroll: la barra y la cabecera quedan fijas y solo se desplaza el contenido de `<main>`. Para agregar una página privada, añádela a `children` de esa ruta en `routes.ts`. El enlace del menú se marca activo cuando la ruta actual coincide con su `href` o es una ruta hija (`isNavActive`). El menú viene de `GET /navigation` según el rol; `/` redirige a la portada de cada rol. El admin del sistema no elige empresa; los demás roles usan la empresa activa (guardada en `eo_active_company`) y pueden cambiarla desde el selector inicial o el menú del perfil.

En pantallas menores que `md` (768 px) la barra lateral se oculta. El botón de menú de la cabecera la abre como un panel fijo con fondo oscuro. La barra se cierra al pulsar un enlace, el fondo, el botón de cerrar o la tecla Escape. En escritorio, el botón de la barra la colapsa a solo iconos.

El layout muestra la miga de pan (`route-breadcrumb`, en `components/layouts/app-router/breadcrumb.ts`) arriba del `<router-outlet>`. Se arma con el `label` de cada ruta coincidente; en rutas privadas empieza con "Inicio". Cada ruta con parámetros `:param` agrega un elemento con el valor del parámetro (los UUID se recortan a 10 caracteres).

Al cambiar de ruta, `app-router` conserva montados los elementos comunes (por ejemplo, el layout privado) y solo sustituye la página hija dentro de su `<router-outlet>`. No recarga el documento ni muestra un mensaje de carga intermedio: la página nueva entra con una animación suave (`route-enter`, 180 ms, desactivada si el usuario prefiere menos movimiento). El scroll de `<main>` vuelve arriba al cambiar de página.

### Recuperar contraseña (mock)

El backend aún no expone rutas de recuperación de contraseña; el flujo sigue usando el mock `frontend/src/shared/mocks/password-recovery.ts` (pendiente de integración):

1. `/recoverPassword`: pide el correo y navega a `/recoverPassword/<uuid>` con un uuid generado.
2. `/recoverPassword/<uuid>`: pide un código OTP de 6 dígitos, con una casilla por dígito (`otp-input`). Solo acepta números, al rellenar una casilla pasa a la siguiente, al borrar en una casilla vacía vuelve a la izquierda y la borra, y al pegar un código se reparten los dígitos en todas las casillas. El código de prueba es `123456`. Si es válido, va a `/recoverPassword/<uuid>/newPassword`.
3. `/recoverPassword/<uuid>/newPassword`: pide la contraseña dos veces y muestra un medidor de fuerza con 4 barras de colores (rojo, naranja, amarillo, verde). Exige una contraseña de fuerza mínima "Débil" y que ambas coincidan. Al guardar, muestra la confirmación con enlace a `/login`.

### Formularios públicos (integrados)

1. `/form/<uuid>`: al cargar solicita un OTP con `POST /public/form/<uuid>/otp` y lo valida con `POST /public/form/<uuid>/verify-otp` (UUID + código de 6 dígitos). El backend devuelve un token de llenado (`formFill`) que se guarda en `sessionStorage` como `eo_fill_token_<uuid>`; no se mezcla con el token de sesión. Si el backend expone el código (`OTP_EXPOSE_CODE`, activo por defecto en desarrollo), la pantalla muestra "Código de desarrollo". Un uuid inválido muestra "Enlace no válido".
2. `/form/<uuid>/complete`: carga el formulario real con el token de llenado (`GET /public/form/session`). Cada sección activa es un paso de `steps-nav`; `form-template` pinta los campos de la sección (incluye `date`, errores por campo y archivos). Al cambiar de sección o pulsar "Guardar borrador" se suben los archivos (`POST /public/form/files`) y se guarda el avance (`PATCH /public/form/<uuid>/answers` con `formStatus: 'draft'`). Al enviar se valida en el backend; los errores 422 se muestran por campo y en su sección. Si el formulario ya está finalizado se muestra en modo lectura con `invitation-answers` y un enlace a `/login`. Los departamentos y municipios usan el catálogo DIVIPOLA copiado en `frontend/src/shared/core/constants/colombia-divipola.ts` porque `GET /params` exige sesión y empresa.

El componente `frontend/src/components/layouts/steps/index.ts` recibe `steps` (cada paso tiene `label`, `tooltip` opcional y `onClick` opcional para clic en el número):

- Muestra todos los pasos si son 5 o menos. Con más de 5, muestra el primero, los 3 alrededor del paso actual y el último, con "…" en los huecos.
- El paso actual se mueve con la propiedad `current` (empieza en 0), con una señal opcional pasada en `signal` (`createSignal`), o con los métodos `goTo`, `next` y `prev`.

## Iconos (Heroicons)

Los iconos son de [Heroicons](https://heroicons.com/), instalados con el paquete `heroicons`. Trae los SVG originales en `24/outline`, `24/solid`, `20/solid` y `16/solid`.

El componente `frontend/src/components/ui/icons/index.ts` (`ui-icon`) pinta un SVG inline:

```ts
import exitOutline from 'heroicons/24/outline/arrow-right-start-on-rectangle.svg?raw';
import '../../../components/ui/icons/index';

html`<ui-icon .svg=${exitOutline} size="sm" label="Salir"></ui-icon>`
```

- `svg`: markup SVG, importado con `?raw`. Así solo se incluye en el build el icono que se usa.
- `size`: `sm` (1rem), `md` (1.25rem, por defecto) o `lg` (1.5rem).
- `label`: nombre accesible opcional. Sin `label`, el icono es decorativo.
- El color sale de `currentColor`: se hereda del texto del contenedor (`text-accent`, `text-muted`, etc.).

## Mapa de Colombia (componente)

El componente `frontend/src/components/ui/maps/colombia-map.ts` (`colombia-map`) es un mapa Leaflet sin capa de tiles con los 33 departamentos de Colombia. Al hacer clic en un departamento (o pulsar Enter/Espacio con el teclado) se marca y se muestran su nombre, capital, región y área. No está montado en una página del flujo actual.

- Límites: `frontend/public/data/colombia-departments.geojson`, derivado del Marco Geoestadístico Nacional 2025 del DANE (repositorio `ytolosa/mapas-colombia`, licencia MIT). Incluye San Andrés en la variante `inset`.
- Datos básicos (nombre, capital y región): `frontend/src/shared/core/constants/colombia-departments.ts`, indexados por código DIVIPOLA.
- Los estilos de Leaflet usan la clase `leaflet-map` y los tokens del tema.

## Tabla de datos y usuarios

La sección de usuarios está en `/users` (`frontend/src/pages/private/users-page`), en el menú del `admin`. Carga los usuarios y las empresas reales, permite filtrar por empresa, crear (con tipo de documento, rol, empresa y contraseña), editar y eliminar con confirmación. Al crear un `Administrador` actualiza `mainResponsible` de la empresa. El admin también tiene `/companies` (crear, editar y abrir usuarios) y `/logs` (bitácora).

El componente `frontend/src/components/modals/modal-template.ts` (`modal-template`) es un modal reutilizable con el estilo de las tarjetas del sistema:

- `open`: muestra u oculta el modal. El padre controla este valor desde `onSubmit` y `onCancel`.
- `title`: título de la cabecera.
- `content`: contenido del cuerpo (un template de Lit). Se usa una propiedad porque el componente está en light DOM y los slots no funcionan.
- Acciones como propiedades del modal: `submitLabel`, `cancelLabel`, `submitDisabled`, `onSubmit` y `onCancel`. El modal pinta los botones de cancelar y enviar y llama a los callbacks.
- Escape, el botón de cerrar, Cancelar y un clic en el fondo llaman a `onCancel`. El foco vuelve al elemento anterior al cerrar.

Secciones privadas integradas por rol (el menú real de cada rol viene de `GET /navigation`):

- `Administrador`: `/legal-info` (información legal y archivos), `/navigation` (árbol de menú y matriz de permisos, solo lectura), `/company-params` (parámetros de empresa y lista efectiva) y `/forms` (formularios con vista previa del árbol).
- `proveedor`: `/invitations` (crear invitación con formulario precargado, enlace público + OTP y regenerar OTP), `/invitations/:id` (respuestas + panel de análisis: guardar avance o cerrar cuando el formulario está finalizado) y `/analysis` (lista de análisis con filtros).
- `cliente`: solo `/my-invitations` (sus propias invitaciones) y `/my-invitations/:id` (detalle de solo lectura con sus respuestas). El índice API del cliente no expone usuarios ni otras listas; el backend responde 403 en invitaciones ajenas.

El componente `frontend/src/components/table/index.ts` (`data-table`) es reutilizable:

- `columns`: array de `{ key, label, cell, stylecell, sticky, direccionSticky }`. `cell` reemplaza el texto de la celda (por ejemplo, botones de acción o texto formateado). `stylecell` agrega clases a las celdas de la columna. `sticky` fija la columna a un lado (`direccionSticky`: `'left'` o `'right'`) mientras la tabla se desplaza en horizontal; si hay varias columnas fijas en el mismo lado, se apilan sin superponerse.
- `rows`: datos de la tabla. `pageSize`: filas por página (5 por defecto).
- `filters`: configuración de formulario (`TableFilterField[]`, el mismo formato `FieldDef` de `form-template`) que se pinta dentro del menú desplegable de filtros de la cabecera. El menú muestra el contador de filtros activos y el botón "Limpiar". Los tipos admitidos son `text` y `email` (el valor contiene el texto, sin distinguir mayúsculas), `select` y `autocomplete` (valor igual al de la opción), `checkbox` (solo filas con valor verdadero) y `number` (valor igual al número). Un campo vacío no filtra.
- Cabecera con nombre y acciones (botón de filtros con menú), cuerpo con desplazamiento horizontal cuando la tabla no cabe en el ancho disponible, y pie con paginación (anterior/siguiente y rango visible).
- El contenido de la tabla tiene un ancho mínimo (`min-width`, 44rem por defecto); si el espacio es menor, el scroll horizontal queda dentro de la tabla y no en la página.

## Cómo ejecutar

Backend (requiere Podman con `podman compose` y Node 22+):

```bash
cd backend
cp .env.example .env
# Edita .env y define JWT_SECRET (por ejemplo: openssl rand -hex 32)
npm install
npm run db:up                                # PostgreSQL en 127.0.0.1:5432 (Podman)
npm run dev                                  # http://127.0.0.1:3000/health
npm test                                     # pruebas por fase (requiere npm run db:up)
```

Frontend (Vite en `http://localhost:5173`; llama a `/api` y Vite lo reenvía a `http://127.0.0.1:3000`):

```bash
cd frontend
cp .env.example .env                         # VITE_API_URL=/api, VITE_API_PROXY_TARGET=http://127.0.0.1:3000
npm install
npm run dev                                  # http://localhost:5173
npm run typecheck                            # tsc --noEmit
npm test                                     # node --test (no necesita backend)
npm run build                                # dist/
```

Variables del frontend (`frontend/.env.example`):

- `VITE_API_URL`: URL base de la API (por defecto `/api`). Si se usa el proxy de Vite, debe ser `/api`.
- `VITE_API_PROXY_TARGET`: destino del proxy de desarrollo (por defecto `http://127.0.0.1:3000`). El backend solo permite CORS desde `http://localhost:5173`.

### Integración del frontend con la API

- Cliente HTTP en `frontend/src/shared/core/api/config.ts`: resuelve la URL base, busca y valida tokens, agrega `Authorization: Bearer` y `x-company-id` de la empresa activa (salvo que la llamada pida `company: 'none'` o no la necesite), normaliza errores a `ApiError` y exporta `get`, `post`, `put`, `patch`, `delete` (alias `remove`/`del`).
- Claves de almacenamiento: `eo_auth_token` (sesión), `eo_active_company` (empresa activa) y `eo_fill_token_<uuid>` (llenado público en `sessionStorage`).
- Índices por rol en `frontend/src/shared/core/api/`: `admin/` (empresas, usuarios, logs, menú), `administrador/` (información legal, parámetros de empresa, formularios), `proveedor/` (invitaciones, análisis), `cliente/` (solo sesión, navegación y sus invitaciones). Las llamadas repetidas están en `general/`.
- Login real con `POST /auth/login` y restauración con `GET /auth/me`. Si el usuario tiene varias empresas debe elegir una al inicio (`/select-company`); el admin del sistema no elige empresa.
- Flujo completo: `admin` crea empresa y 3 usuarios (`Administrador`, `proveedor`, `cliente`) → `Administrador` llena información legal y revisa navegación/permisos → `proveedor` crea la invitación para el cliente y comparte enlace + OTP → `cliente` diligencia el formulario público (enlace + OTP), sale a `/login` e ingresa → `cliente` ve sus invitaciones en `/my-invitations` → `proveedor` completa el análisis en `/invitations/:id`.
- Limitación conocida: `GET /users` es solo para `admin`, así que el `proveedor` no puede listar clientes; al crear la invitación escribe el UUID del cliente. La recuperación de contraseña sigue con mock porque el backend no tiene esas rutas.

## Backend: empresas, roles y bases de datos

- **Base general** (`DB_GENERAL_NAME`, por defecto `gestion_general`): `companies`, `users`, `userCompanies`, `logs`, `menu`, `menuPermissions`, `params`, `invitationDirectory`, `systemEvents`.
- **Base por empresa** (una base repartida por empresa): cada empresa tiene su base PostgreSQL (`empresa_<slug>`). Se crea al registrar la empresa con `POST /companies` y aplica todos los SQL de `src/db/migrations/company`. No hay relaciones entre bases de empresa; las referencias a usuarios o empresas se validan en el servicio.
- **Roles** (un solo rol por usuario, en `users."Rol"`): `admin` (administrador del sistema, sin empresa), `Administrador`, `proveedor` y `cliente` (usuarios de empresa).
- **Multiempresa**: la relación usuario-empresa vive en `userCompanies` (`userId`, `companyId`, `dateCreated`). Un usuario distinto de `admin` debe tener al menos una empresa.
- **Cabecera `x-company-id`**: obligatoria en todas las rutas de empresa. Se valida que sea un UUID (400 si falta o es inválido), que la empresa exista y esté activa, y que el usuario pertenezca a ella (403 si no). El `admin` del sistema puede entrar a cualquier empresa. El middleware es `app.resolveCompany`; la autorización por rol es `app.requireRole(...)`. El `admin` del sistema tiene bypass de rol, pero su navegación muestra solo `companies`, `users` y `logs`.
- **Archivos**: viven en `FILES_DIR` (por defecto `./files/` relativo a `backend/`), con subcarpetas `uploaded/` (subidos) y `generate/` (generados), creadas al arrancar. `FILE_MAX_SIZE_MB` por defecto 10. Se permiten `pdf, doc, docx, xml, csv, ods, odt, jpeg, jpg, png, tif, tiff, webp`; se valida extensión, contenido real (firma del archivo) y tamaño, y se borra el archivo si algo falla. El nombre guardado es un hash aleatorio más la extensión (`uploaded/<hash>.<ext>` o `generate/<hash>.pdf`). Los archivos antiguos en `backend/storage/` siguen siendo descargables mediante búsqueda de respaldo.
- **PDF**: `POST /pdf/generate` arma un PDF con plantilla general (logo de la empresa si `companies.logoFileId` apunta a un PNG/JPG de la empresa, nombre, razón social, NIT, título, subtítulo, cuerpo, secciones con párrafos, viñetas y tablas, pie y numeración de páginas), lo guarda en `generate/` y lo registra en `files`. Se descarga por `GET /files/:id/download`.
- **Navegación**: `menu` y `menuPermissions` en la base general. El `admin` del sistema edita el menú y los permisos por rol; el `Administrador` de empresa puede leer ambos. `GET /navigation` devuelve el menú activo permitido para el rol del usuario, armado como árbol padre → hijos.
- **Parámetros**: `params` global en la base general, sembrado al arrancar con tipos de documento y departamentos/municipios de Colombia (DANE/DIVIPOLA, 33 departamentos y 1122 municipios). `companyParams` en la base de cada empresa guarda overrides (`globalParamId`) o parámetros propios. `GET /params` devuelve la lista efectiva (global activo + override/empresa activo); un override inactivo oculta el global.
- **Información legal**: `legalInfo` en la base de cada empresa, con enlaces (`links` jsonb `[{label,url}]`) y archivo opcional (`file` uuid de `files`, se pone nulo si se borra el archivo).
- **Formularios de ejemplo**: al crear una empresa se siembra, de forma idempotente, el formulario `Datos empresa y cuenta de cobro` (`logName` `datos_empresa_cuenta_cobro`) con dos secciones: `Datos básicos de la empresa` y `Cuenta de cobro` (valor, concepto, justificación y campo de archivo `soporte`). La semilla también se aplica al arrancar a empresas existentes.
- **Invitaciones y OTP**: `invitations` vive en la base de la empresa y `invitationDirectory` en la general para resolver la URL pública `/form/<uuid>`. El OTP es de 6 dígitos, se guarda con hash scrypt, vence a los `OTP_EXPIRES_MINUTES` (15), admite `OTP_MAX_ATTEMPTS` (5) intentos y se invalida al usarse o al pedir uno nuevo. Sin servicio de correo configurado, el código se devuelve al proveedor y a la solicitud pública cuando `OTP_EXPOSE_CODE=true` (por defecto). Al validar el OTP se emite un token temporal de llenado (`FORM_FILL_TOKEN_EXPIRES_IN`, 4h) distinto del token de sesión.
- **Respuestas y análisis**: `formAnswers` guarda las respuestas en JSON (`values`) con `formStatus` `draft`/`finish`. El `PATCH` público permite guardar por secciones sin exigir obligatorios; con `formStatus: "finish"` valida todo contra la configuración (obligatorios, tipos, opciones contra parámetros, reglas `minLength`/`maxLength`/`pattern`/`min`/`max` y archivos existentes). Si hay errores responde 422 con `errors`; si pasa, bloquea el formulario y crea `analysis` con `dateStart` (día en que la invitación pasa a `finish`). En `analysis`, `dateEnd` se fija al pasar `status` a `finish` (no se permite cerrar si el formulario no está finalizado).
- **Bitácora**: tabla `logs` en la base general (`companyId`, `userId`, `action`, `entity`, `entityId`, `detail`, `dateCreated`). Registra creación/edición de empresas y usuarios, información legal, parámetros de empresa, menú, invitaciones, formulario finalizado y análisis actualizado/cerrado. Solo el `admin` del sistema la consulta.

### Rutas

Rutas públicas: `/health`, `POST /auth/login` y `/public/form/...`. Todas las demás requieren `Authorization: Bearer <token>`. Las marcadas **empresa** requieren además `x-company-id` y pertenencia a la empresa.

| Método | Ruta | Rol / acceso | Descripción |
| --- | --- | --- | --- |
| GET | `/health` | Público | Estado del servidor |
| POST | `/auth/login` | Público | Iniciar sesión; devuelve `{ token, user }` con `companies` |
| GET | `/auth/me` | Autenticado | Usuario del token con sus empresas |
| GET, POST | `/companies` | `admin` | Listar (filtros `active`, `limit`, `offset`) y crear empresa (datos legales, base y semilla de formularios) |
| GET, PATCH | `/companies/:id` | `admin` | Ver y actualizar empresa (`name`, `legalName`, `nit`, `active`, `mainResponsible`, `logoFileId`) |
| GET, POST | `/users` | `admin` | Listar (filtros `company`, `role`, `active`, `limit`, `offset`) y crear usuario (`companies` o `company`) |
| GET, PATCH, DELETE | `/users/:id` | `admin` | Ver, actualizar (campos, rol y empresas) y borrar usuario |
| GET | `/logs` | `admin` | Bitácora con filtros `companyId`, `userId`, `action`, `entity`, `from`, `to`, `limit`, `offset` |
| GET | `/logs/:id` | `admin` | Ver un registro de bitácora |
| GET, POST | `/files` | Autenticado empresa / `Administrador` o `proveedor` para subir | Listar (filtros `kind`, `extension`) y subir archivo (`multipart/form-data`, campo `file`) |
| GET | `/files/:id/download` | Autenticado empresa | Descargar archivo |
| DELETE | `/files/:id` | `Administrador` o `proveedor` | Borrar archivo y su fichero |
| POST | `/pdf/generate` | `Administrador` o `proveedor` | Generar PDF con plantilla general (`title`, `subtitle`, `body`, `sections`, `footer`, `fileName`) |
| GET, POST | `/menu` | `admin` (lectura también `Administrador`) | Listar y crear elementos de menú |
| GET, PATCH, DELETE | `/menu/:id` | `admin` | Ver, actualizar y borrar elemento de menú |
| GET, POST | `/menu-permissions` | `admin` (lectura también `Administrador`) | Listar y asignar permiso por rol (`menuId`, `role`, `active`) |
| PATCH, DELETE | `/menu-permissions/:id` | `admin` | Activar/desactivar y quitar permiso |
| GET | `/navigation` | Autenticado | Menú activo permitido para el rol del usuario |
| GET | `/params` | Autenticado empresa | Lista efectiva de parámetros (filtros `type`, `parentCode`) |
| GET, POST | `/company-params` | `Administrador` | Listar y crear parámetros de la empresa |
| GET, PATCH, DELETE | `/company-params/:id` | `Administrador` | Ver, actualizar y borrar parámetro de la empresa |
| GET, POST | `/legal-info` | Autenticado empresa / `Administrador` para crear | Listar y crear información legal |
| GET | `/legal-info/:id` | Autenticado empresa | Ver información legal |
| PATCH, DELETE | `/legal-info/:id` | `Administrador` | Actualizar y borrar información legal |
| GET | `/forms`, `/forms/:id` | `Administrador` o `proveedor` | Listar formularios y ver árbol completo formulario → secciones → inputs |
| GET, POST | `/form-params` | `Administrador` | Listar y crear formularios |
| GET, PATCH, DELETE | `/form-params/:id` | `Administrador` | Ver, actualizar y borrar formulario (borrado en cascada de secciones e inputs) |
| GET, POST | `/form-sections` | `Administrador` | Listar (filtro `formId`) y crear sección (`formId`, `order`) |
| GET, PATCH, DELETE | `/form-sections/:id` | `Administrador` | Ver, actualizar y borrar sección |
| GET, POST | `/form-inputs` | `Administrador` | Listar (filtro `sectionId`) y crear input (`sectionId`, `order`) |
| GET, PATCH, DELETE | `/form-inputs/:id` | `Administrador` | Ver, actualizar y borrar input |
| POST | `/invitations` | `proveedor` | Crear invitación (`userId` cliente de la empresa, `typeForm`); devuelve `url` y `otp` |
| POST | `/invitations/:id/otp` | `proveedor` | Generar nuevo OTP y devolver `otp` y `url` |
| GET | `/invitations` | `Administrador`, `proveedor`, `cliente` (solo las suyas) | Listar invitaciones con `formStatus` y `analysisStatus` |
| GET | `/invitations/:id` | `Administrador`, `proveedor`, `cliente` (solo la suya) | Detalle con formulario, respuestas y análisis |
| GET | `/analysis` | `Administrador`, `proveedor` | Listar análisis (filtros `status`, `uuidInvitacion`, `paidTransport`) |
| GET | `/analysis/:id`, `/analysis/invitation/:invitationId` | `Administrador`, `proveedor` | Ver análisis |
| PATCH | `/analysis/:id` | `proveedor` | Actualizar `status`, `theme`, `observation`, `paidTransport`; al pasar a `finish` fija `dateEnd` |
| POST | `/public/form/:uuid/otp` | Público | Solicitar/regenerar OTP de la invitación |
| POST | `/public/form/:uuid/verify-otp` | Público | Validar `otp`; devuelve `token` de llenado, usuario asignado, formulario y respuestas |
| GET | `/public/form/session` | Token de llenado | Recuperar usuario, formulario y respuestas actuales |
| PATCH | `/public/form/:uuid/answers` | Token de llenado | Guardar avance parcial o finalizar (`formStatus: "finish"`) |
| POST | `/public/form/files` | Token de llenado | Subir archivo del formulario público |

### Tablas principales

**Base general**

- `companies`: `id`, `name`, `slug`, `dbName`, `legalName`, `nit`, `logoFileId`, `mainResponsible`, `active`, `lastUpdate`, `dateCreated`.
- `users`: `id`, `name`, `lastName`, `Rol`, `units`, `notifications`, `email`, `typeDocument`, `document`, `addres`, `lastUpdate`, `dateCreated`, `active`, `password` (scrypt). Ya no tiene `company`; la relación está en `userCompanies`.
- `userCompanies`: `userId`, `companyId`, `dateCreated` (clave primaria compuesta).
- `logs`: `id`, `companyId`, `userId`, `action`, `entity`, `entityId`, `detail`, `dateCreated`.
- `menu`: `id`, `name`, `iconName`, `route`, `icon`, `isChild`, `fatherName`, `uuidFather`, `active`, `lastUpdate`, `dateCreated` (trigger `lastUpdate`).
- `menuPermissions`: `id`, `menuId`, `role`, `active`, `lastUpdate`, `dateCreated`; único por `(menuId, role)`.
- `params`: `id`, `type`, `name`, `label`, `value`, `code`, `parentCode`, `lastUpdate`, `dateCreated`, `active` (semilla idempotente).
- `invitationDirectory`: `invitationId`, `companyId`, `userId`, `dateCreated`.

**Base de cada empresa**

- `files`: `id`, `name`, `kind` (`uploaded`/`generate`), `extension`, `storageKey`, `mimeType`, `size`, `dateCreated`, `lastUpdate`.
- `form`: `id`, `name`, `logName`, `userId`, `lastUpdate`, `active`, `expirationDate`, `status`, `dateCreated`.
- `formSections`: `id`, `name`, `logName`, `codeSection`, `description`, `formId`, `order`, `lastUpdate`, `active`, `dateCreated`.
- `formInputs`: `id`, `name`, `label`, `description`, `type`, `optionParam`, `active`, `requiered` (nombre exacto), `hiddenValidationName`, `nameValidations`, `sectionId`, `order`, `lastUpdate`, `dateCreated`.
- `companyParams`: `id`, `type`, `name`, `label`, `value`, `code`, `parentCode`, `globalParamId`, `active`, `lastUpdate`, `dateCreated`.
- `legalInfo`: `id`, `name`, `title`, `content`, `links`, `file`, `active`, `lastUpdate`, `dateCreated`.
- `invitations`: `id`, `userId`, `typeForm`, `createdBy`, `active`, `lastUpdate`, `dateCreated`.
- `invitationOtp`: `id`, `invitationId`, `codeHash`, `expiresAt`, `attempts`, `consumedAt`, `dateCreated`.
- `formAnswers`: `invitationId`, `values`, `formStatus`, `finishedAt`, `lastUpdate`, `dateCreated`.
- `analysis`: `id`, `uuidInvitacion`, `status` (`pending`/`in_progress`/`finish`), `dateStart`, `dateEnd`, `theme`, `observation`, `paidTransport`, `lastUpdate`, `dateCreated`.

`lastUpdate` se actualiza solo mediante los triggers `setLastUpdate()` en las tablas que lo incluyen. Las migraciones nuevas son `general/004`–`006` y `company/007`–`011`; al arrancar se aplican a bases existentes sin borrar datos (probado en `test/phase7.migrations.test.js`).

## Primer acceso: administrador del sistema

El primer usuario se crea con el comando local, que crea un `admin` del sistema **sin empresa**:

```bash
cd backend
npm run create-admin -- --email "admin@exampleoffice.com" --password "unaClaveSegura123" --document "12345678A"
```

Opcionales: `--name` (por defecto `Admin`), `--lastName` (`Principal`), `--typeDocument` (`DNI`), `--addres`. Después inicia sesión con `POST /auth/login`; con ese token crea la empresa (`POST /companies`) y los usuarios `Administrador`, `proveedor` y `cliente` (`POST /users`, indicando `companies`).

## Pruebas

Las pruebas usan `node:test` y `app.inject()` contra PostgreSQL real. Cada archivo crea y elimina su propia base general temporal, las bases de empresa y una carpeta temporal de archivos. Requieren PostgreSQL arriba (`npm run db:up`).

```bash
cd backend
npm test                      # todas las fases
node --test test/phase1.test.js
```

- `phase1.test.js`: roles, multiempresa, `x-company-id`, `create-admin`, bitácora.
- `phase2.test.js`: validación de archivos, límite 10 MB, descarga/borrado y PDF en `generate/`.
- `phase3.test.js`: navegación/permisos, semilla DIVIPOLA, parámetros globales/empresa e información legal.
- `phase4.test.js`: relaciones formulario → secciones → inputs y semilla idempotente.
- `phase5.test.js`: invitaciones, OTP, formulario público, guardado parcial, finalización 422 y archivos públicos.
- `phase6.test.js`: análisis, cierre con `dateEnd` y cliente en solo lectura.
- `phase7.e2e.test.js`: flujo completo de 6 pasos por HTTP.
- `phase7.migrations.test.js`: arranque sobre una base con esquema y datos anteriores.

## Eventos del sistema (cron)

`src/background/scheduler.js` usa `node-cron` y procesa los eventos pendientes de `"systemEvents"` según `SYSTEM_EVENTS_CRON` (por defecto cada minuto, zona `SCHEDULER_TIMEZONE`). Para programar un evento desde otro módulo: `scheduleSystemEvent(app, { type, payload, scheduledAt })`. Los manejadores se registran con `registerSystemEventHandler(type, handler)`; incluye de ejemplo `system.log`. Los fallos se reintentan hasta `SYSTEM_EVENTS_MAX_ATTEMPTS` y luego quedan en `failed`.
