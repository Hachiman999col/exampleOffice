# Plan de integración del frontend con los servicios del backend

Fecha de revisión: 2026-12-28

Alcance: solo `frontend/`. El backend ya implementa el flujo completo de 6 pasos
(ver `backend/test/phase7.e2e.test.js` y la tabla de rutas del `README.md`).
No se modifica el backend.

## 1. Flujo objetivo

| Paso | Quién | Acción |
| --- | --- | --- |
| 1 | `admin` (sistema) | Crea una compañía nueva. |
| 2 | `admin` (sistema) | Asigna 3 usuarios a la compañía: `Administrador`, `proveedor` y `cliente`. |
| 3 | `Administrador` | Rellena la información legal. Revisa la configuración de navegación y valida los permisos. |
| 4 | `proveedor` | Crea una invitación dirigida al cliente con el formulario ya precargado. |
| 5 | `cliente` | Diligencia el formulario público (OTP), sale al login e ingresa con su usuario y contraseña. |
| 6 | `proveedor` | Entra a la invitación y completa el análisis. |

## 2. Revisión del estado actual

### 2.1 Frontend existente

- Lit 3 + Tailwind 4 + Vite 8. Sin librería de router: router propio en
  `src/shared/context/router.ts` y `src/components/layouts/app-router/`.
- `src/shared/core/api/` tiene la configuración general de la API (Fase 0):
  `config.ts`, `types.ts`, módulos por rol y `general/` para llamadas
  compartidas.
- `vite.config.js` tiene proxy `/api` → `http://127.0.0.1:3000` y
  `frontend/.env.example` documenta las variables. El backend solo permite CORS
  desde `http://localhost:5173`.
- `src/shared/context/auth.ts` es un mock en memoria: solo guarda
  `{ authenticated, user: { email } }`. No hay token, rol, empresas,
  persistencia ni restauración de sesión.
- El router solo valida `authenticated`. No hay control por rol ni empresa
  activa (`x-company-id`).
- `private-layout` tiene 5 enlaces fijos: Inicio, Usuarios, Empresas, Estatus
  del servicio y Log de alertas. No usa `GET /navigation`.
- Páginas con mock:
  - `companies-page`: tabla estática. No crea ni edita empresas.
  - `users-page`: tabla y modal de creación estáticos (sin rol, empresa,
    documento ni contraseña).
  - `home-page`: dashboard de ejemplo.
  - `service-status-page` y `alert-log-page`: datos de ejemplo.
  - `login-page`: simula inicio de sesión con solo correo.
  - `form-otp-page`: acepta el código fijo `123456`.
  - `form-complete-page`: 8 pasos de ejemplo con campos fijos. No consume API,
    no sube archivos y no finaliza.
  - `recover-*`: mock de recuperación de contraseña (el backend no tiene rutas
    de recuperación).
- Componentes reutilizables disponibles: `form-template` (text, email,
  password, number, textarea, select, autocomplete, checkbox, file, list,
  title, separator), `data-table`, `modal-template`, `steps-nav`, `ui-icon`.
- `form-template` no tiene campo `date` ni muestra errores por campo venidos
  del servidor. El campo `file` entrega objetos `File`, pero el backend espera
  UUID de archivos ya subidos.

### 2.2 Backend disponible para el flujo

- Login: `POST /auth/login` → `{ token, user }`. El usuario trae `Rol` y
  `companies[]`. `GET /auth/me` devuelve el usuario con sus empresas.
- Empresas (`admin`): `GET/POST /companies`, `GET/PATCH /companies/:id`.
- Usuarios (`admin`): `GET/POST /users`, `GET/PATCH/DELETE /users/:id`.
- Archivos (empresa): `POST /files` (multipart, campo `file`),
  `GET /files/:id/download`, `DELETE /files/:id`.
- Información legal (`Administrador` escribe): `GET/POST/PATCH/DELETE /legal-info`.
- Navegación y permisos: `GET /navigation` (cualquier sesión), `GET /menu` y
  `GET /menu-permissions` (`admin` y `Administrador`; escritura solo `admin`).
- Parámetros: `GET /params` (miembro de empresa), CRUD `/company-params`
  (`Administrador`).
- Formularios: `GET /forms` y `GET /forms/:id` (`Administrador`, `proveedor`).
- Invitaciones: `POST /invitations` y `POST /invitations/:id/otp` (`proveedor`),
  `GET /invitations` y `GET /invitations/:id` (según rol; el `cliente` solo ve
  las suyas).
- Formulario público (sin sesión): `POST /public/form/:uuid/otp`,
  `POST /public/form/:uuid/verify-otp`, `GET /public/form/session`,
  `PATCH /public/form/:uuid/answers`, `POST /public/form/files`.
- Análisis: `GET /analysis`, `GET /analysis/:id`,
  `GET /analysis/invitation/:invitationId`, `PATCH /analysis/:id` (`proveedor`).
- Bitácora: `GET /logs` (`admin`). Salud: `GET /health`.
- Menú sembrado por rol (`backend/src/db/migrations/general/005_*.sql`):
  - `admin`: `/companies`, `/users`, `/logs`.
  - `Administrador`: `/legal-info`, `/navigation`, `/company-params`, `/forms`.
  - `proveedor`: `/invitations`, `/analysis`.
  - `cliente`: `/my-invitations`.
- Todas las rutas de empresa exigen `x-company-id`. El `admin` del sistema
  tiene bypass de rol y de empresa.

### 2.3 Reglas de acceso, empresa activa y autenticación (revisión back + front)

| Tema | Backend (revisado) | Frontend |
| --- | --- | --- |
| Cliente y usuarios | `GET/POST /users` y `/users/:id` exigen `admin` (`users.routes.js`). El cliente no puede listar ni ver usuarios. | El cliente no tiene ruta ni enlace a `/users`; su única página privada es `/my-invitations`. La API del cliente solo expone `listMyInvitations` y `getMyInvitation`. |
| Invitaciones del cliente | `listInvitations` reemplaza `userId` por el usuario de la sesión cuando el rol es `cliente`; el detalle responde 403 si la invitación es de otro (`invitations.service.js`). | El menú `cliente` solo trae `/my-invitations` (semilla `005`). No se envía `userId` en la consulta. |
| Varias empresas | `POST /auth/login` y `GET /auth/me` devuelven `companies[]` (id, nombre, slug, activa). `resolveCompany` exige `x-company-id`, valida la pertenencia en `userCompanies` y da bypass al `admin` del sistema. | La empresa se elige al inicio: si hay una activa se toma sola; si hay varias se muestra un selector después del login. El menú del perfil permite cambiarla. La empresa activa se guarda en `eo_active_company` y `config.ts` la envía como `x-company-id`. |
| Formulario público | `POST /public/form/:uuid/otp` y `POST /public/form/:uuid/verify-otp` son las únicas llamadas públicas. `verify-otp` exige el UUID del enlace y el OTP, y emite un JWT `formFill` (4 h) ligado a `invitationId` + `userId`. `GET /session`, `PATCH /answers` y `POST /files` exigen ese token (`getFillSession`); no son públicos. | `verifyFormOtp` guarda el token de llenado en `sessionStorage` (`eo_fill_token_<uuid>`), separado del token de sesión. Las demás llamadas usan `auth: 'fill'` y el UUID del enlace. Sin token o con un UUID distinto, el backend responde 401/403. |
| Recuperación de contraseña | No hay rutas en el backend; está pendiente. | Queda fuera de la integración y se mantiene el mock actual hasta que existan endpoints. |

No se requieren cambios de backend para estas reglas: ya están aplicadas y el
frontend se adapta a ellas.

### 2.4 Brechas y bloqueos detectados

| ID | Brecha | Impacto | Opción provisional solo-front |
| --- | --- | --- | --- |
| B1 | `GET /users` es solo `admin`. El `proveedor` no puede listar los usuarios con rol `cliente` de la empresa para crear la invitación (`POST /invitations` exige `userId`). | Fase 4 (paso 4). | Campo para pegar el UUID del cliente (dado por el administrador), detrás de un adaptador para cambiarlo por un selector cuando el back lo permita. |
| B2 | El formulario público no puede leer las opciones de los `select` con `optionParam` (por ejemplo `department` y `municipality`). `GET /params` exige sesión y empresa. | Fase 5 (paso 5). | Copiar el catálogo DIVIPOLA al front y filtrar municipios por departamento. No aplica overrides de empresa (`companyParams`). |
| B3 | No hay API de recuperación de contraseña, ni de estatus del servicio por servicio, ni de log de alertas. | Fuera del flujo. | Mantener recuperación como mock. Quitar estatus/alertas/dashboard demo de rutas y menú. |
| B4 | El router actual no maneja query string (`/users?company=...`). | Fase 2. | Extender el router para separar `pathname` y `search`, o usar un estado compartido para el filtro de empresa. |
| B5 | `form-template` no tiene campo `date`, no acepta valores de archivo ya subidos (UUID) y no pinta errores por campo. | Fases 5 y 7. | Extender `form-template`: tipo `date`, propiedad de errores por campo (`errors: Record<string, string>`), y adaptador de archivos en la página. |
| B6 | `data-table` filtra con igualdad estricta y las opciones de filtro son texto; los campos booleanos (`active`) no coinciden. | Fases 1 y 2. | Mapear el filtro a texto (`'true'`/`'false'`) en una columna auxiliar o extender el filtro de tabla. |

Nota sobre el paso 4: "formulario ya precargado" se interpreta como que la
invitación se crea con el formulario de la empresa preseleccionado y con vista
previa del formulario. `POST /invitations` solo recibe `userId` y `typeForm`;
si se requiere precargar respuestas, hace falta cambio de backend.

## 3. Decisiones técnicas base

1. **Configuración general de la API** (`src/shared/core/api/config.ts`):
   - `fetch` nativo. Base `import.meta.env.VITE_API_URL ?? '/api'`.
   - Busca tokens: sesión en `localStorage` (`eo_auth_token`) y llenado público
     en `sessionStorage` (`eo_fill_token_<uuid>`). La empresa activa se guarda en
     `eo_active_company`.
   - Valida antes de enviar: sesión presente, token de llenado en modo `fill` y
     empresa activa (`x-company-id`) cuando la ruta la exige. Normaliza errores
     del backend `{ statusCode, message, errors }` a `ApiError` (`status`,
     `message`, `errors[]`).
   - Exporta `get`, `post`, `put`, `patch`, `delete` (también `remove`, `del` y
     `request`). Soporta JSON, `FormData` para archivos, `blob` para descargas,
     query string y `AbortSignal`.
   - Archivos por rol con su `index.ts` que reexporta las llamadas generales
     que ese rol necesita y lo propio:
     - `general/index.ts` + `general/general.ts`: llamadas independientes del rol
       o compartidas (auth, salud, navegación, archivos, PDF, parámetros,
       formularios en lectura, invitaciones en lectura, análisis en lectura,
       menú en lectura y formulario público).
     - `admin/`: `index.ts`, `companies.ts`, `users.ts`, `logs.ts`, `menu.ts`.
     - `administrador/`: `index.ts`, `legal-info.ts`, `company-params.ts`,
       `forms.ts`.
     - `proveedor/`: `index.ts`, `invitations.ts`, `analysis.ts`.
     - `cliente/`: `index.ts`, `invitations.ts` (solo sus invitaciones).
   - Las páginas importan las llamadas desde el `index.ts` de su rol (o desde
     `general` si es una llamada compartida).
2. **Proxy de desarrollo** en `vite.config.js`: `/api` → `http://127.0.0.1:3000`
   (reescribiendo el prefijo). Evita CORS y funciona con `localhost` o
   `127.0.0.1`. `frontend/.env.example` documenta `VITE_API_URL` y el destino
   del proxy.
3. **Sesión** (`src/shared/context/auth.ts`):
   - Estado: `status: 'loading' | 'authenticated' | 'guest'`, `token`, `user`
     (`id`, `name`, `lastName`, `email`, `Rol`, `companies[]`),
     `companyId` (empresa activa; `null` para `admin`).
   - Persistir token y empresa en `localStorage`. Al arrancar, validar con
     `GET /auth/me`. Si hay una sola empresa activa, seleccionarla
     automáticamente. Si hay varias, mostrar selector de empresa al inicio
     (después del login) y la opción "Cambiar empresa" en el menú del perfil.
   - `signIn(token, user)`, `signOut()`, `selectCompany(id)`, `hasRole(...)`.
   - Un 401 de una ruta con token de sesión limpia la sesión y navega a
     `/login`.
4. **Token de llenado público**: `verifyFormOtp` lo guarda aparte, en
   `sessionStorage` con clave `eo_fill_token_<uuid>`, ligado al UUID del enlace
   y al OTP validado. No se mezcla con el token de sesión. Las rutas
   `/public/form/session`, `/answers` y `/files` usan ese token de llenado.
5. **Rutas por rol**: agregar `roles?: UserRole[]` a `RouteConfig`.
   - Portada por rol: `admin` → `/companies`, `Administrador` → `/legal-info`,
     `proveedor` → `/invitations`, `cliente` → `/my-invitations`.
   - La ruta índice `''` del layout privado redirige a la portada del rol.
   - Si un usuario entra a una ruta sin permiso, redirigir a su portada.
   - El backend sigue siendo la fuente de verdad de permisos.
6. **Menú dinámico**: `private-layout` pinta la barra con `GET /navigation`
   (soporta hijos). Mapa estático de iconos Heroicons por ruta; icono genérico
   si la ruta no está en el mapa. La cabecera muestra nombre, correo, rol,
   empresa activa (selector si hay varias) y cerrar sesión.
7. **Convenciones**: cada página en su carpeta con `index.ts`, `config.ts`,
   `constants.ts`, `methods.ts`, `types.ts`; registrar rutas en
   `src/shared/core/configs/routes.ts`; sin librerías nuevas.
8. **Nombres exactos del backend**: respetar `Rol` (mayúscula) y `requiered`
   (error de escritura del backend) en tipos y cargas útiles.

## 4. Fases

### Fase 0 — Configuración general de la API (completada)

Objetivo: dejar lista la comunicación con el backend y las llamadas organizadas
por rol. Habilita todas las fases siguientes.

Trabajo realizado:

- `vite.config.js`: proxy `/api` → `http://127.0.0.1:3000`.
  `frontend/.env.example` con `VITE_API_URL` y `VITE_API_PROXY_TARGET`.
- `src/shared/core/api/config.ts`: URL base, búsqueda y validación de tokens y
  empresa activa, normalización de errores a `ApiError` y exportación de `get`,
  `post`, `put`, `patch`, `delete` (además de `remove`, `del` y `request`).
- `src/shared/core/api/types.ts`: tipos de los contratos del backend.
- `src/shared/core/api/general/index.ts` y `general/general.ts`: llamadas
  independientes del rol o compartidas (auth, salud, navegación, archivos, PDF,
  parámetros, formularios en lectura, invitaciones en lectura, análisis en
  lectura, menú en lectura y formulario público con token de llenado).
- `src/shared/core/api/admin/`: `index.ts`, `companies.ts`, `users.ts`,
  `logs.ts`, `menu.ts`.
- `src/shared/core/api/administrador/`: `index.ts`, `legal-info.ts`,
  `company-params.ts`, `forms.ts`.
- `src/shared/core/api/proveedor/`: `index.ts`, `invitations.ts`, `analysis.ts`.
- `src/shared/core/api/cliente/`: `index.ts`, `invitations.ts` (solo
  `listMyInvitations` y `getMyInvitation`; sin acceso a usuarios).
- Cada `index.ts` de rol reexporta solo las llamadas generales que ese rol
  necesita y los archivos propios, para que las páginas importen todas las
  llamadas del rol desde un solo sitio. El índice de `cliente` solo expone
  `getMe`, `getNavigation`, `listMyInvitations` y `getMyInvitation`.

Criterios de aceptación:

- `npm run typecheck` pasa.
- Cada ruta del backend usada por el flujo tiene una función de API en el
  módulo del rol que la usa, o en `general` si es compartida o pública.

### Fase 0.1 — Sesión, roles, empresa activa y navegación (transversal)

Objetivo: usar la capa de API para iniciar sesión real, elegir o cambiar la
empresa activa y mostrar el menú del rol.

Trabajo:

- Reescribir `shared/context/auth.ts`: estado
  `loading | authenticated | guest`, token, usuario (`id`, `name`, `lastName`,
  `email`, `Rol`, `companies[]`), empresa activa (`null` para `admin`),
  persistencia con las funciones de almacenamiento de `config.ts` y
  restauración con `GET /auth/me`. Métodos `signIn`, `signOut`,
  `selectCompany`, `hasRole`.
- Al iniciar sesión: si el usuario tiene una empresa activa, seleccionarla; si
  tiene varias, mostrar el selector de empresa antes de entrar. El menú del
  perfil incluye "Cambiar empresa" cuando hay más de una empresa activa.
- Extender `shared/context/router.ts`, `shared/core/types/router.ts` y el guard
  de `app-router` con roles, query string y redirección a la portada del rol.
- Crear contexto de navegación con `GET /navigation` y usarlo en
  `private-layout`. La cabecera muestra nombre, correo, rol y empresa activa.
- Retirar los enlaces fijos y demo de la barra lateral. El cliente solo ve
  `/my-invitations`.
- `login-page`: usar `login()` de la API y mostrar los errores 401/403.
- Un 401 de sesión limpia la sesión y navega a `/login`.

Criterios de aceptación:

- Iniciar sesión con cada uno de los 4 roles contra el backend real y ver el
  menú que devuelve `GET /navigation`.
- Recargar la página y conservar la sesión.
- Un 401 de sesión devuelve a `/login`.
- Una ruta privada sin sesión redirige a `/login`; una ruta de otro rol
  redirige a la portada del rol.
- Con varias empresas, el usuario elige una al inicio y puede cambiarla desde
  el menú del perfil; las peticiones de empresa envían el nuevo
  `x-company-id`.
- `npm run typecheck` pasa.

### Fase 1 — Admin del sistema crea la compañía (paso 1)

Objetivo: alta real de empresas desde `/companies`.

Trabajo:

- `companies-page`: cargar `GET /companies` (límite 500), columnas
  Nombre, Identificador, Base de datos, Estado, Creada, Última actualización.
  Estados de carga, error y lista vacía.
- Botón "Crear empresa" → `modal-template` + `form-template` con `name`
  (obligatorio), `slug` (opcional; el backend lo deriva del nombre si falta),
  `legalName` y `nit`. `POST /companies`. Mostrar error 409 (duplicado) y 500.
- Acción de fila "Editar": modal con `name`, `legalName`, `nit`, `active`
  (`PATCH /companies/:id`).
- Quitar la acción "Eliminar": el backend no tiene `DELETE /companies`.
- Agregar acción "Usuarios" que lleva a `/users` con esa empresa preseleccionada
  (ver Fase 2).
- Ajustar filtros de la tabla a los datos reales (estado booleano).

Endpoints: `GET /companies`, `POST /companies`, `GET /companies/:id`,
`PATCH /companies/:id`.

Criterios de aceptación:

- Crear una empresa desde la UI y verla en la tabla.
- Editar sus datos y ver el cambio tras recargar.
- Errores del backend visibles en el modal.

### Fase 2 — Asignar los 3 usuarios a la compañía (paso 2)

Objetivo: crear y asignar `Administrador`, `proveedor` y `cliente` a la empresa
recién creada.

Trabajo:

- `users-page`: cargar `GET /users` y `GET /companies`. Columnas: Nombre,
  Apellido, Correo, Rol, Empresas, Estado, Acciones. Filtros por empresa,
  rol y estado.
- Modal "Crear usuario" con: `name`, `lastName`, `email`, `typeDocument`
  (`GET /params?type=documentType` con la empresa elegida; catálogo de respaldo
  CC, CE, NIT, TI, PA, RC), `document`, `password` (mínimo 8), `Rol`
  (`Administrador`, `proveedor`, `cliente`) y empresa (`companies: [id]`,
  preseleccionada si se llegó desde Empresas). `POST /users`.
- Modal "Editar" con `PATCH /users/:id`, incluye `active` y cambio opcional de
  contraseña. Eliminar con confirmación (`DELETE /users/:id`).
- Al crear un `Administrador` para una empresa sin `mainResponsible`, llamar
  `PATCH /companies/:id` con `{ mainResponsible: userId }` y avisar en pantalla.
- Soporte de `/users?company=<id>` (query en el router o estado compartido).
- Página `/logs` (solo `admin`): tabla desde `GET /logs` con filtros básicos
  (empresa, acción, entidad). Necesaria porque el menú del `admin` la incluye.

Endpoints: `GET/POST /users`, `PATCH/DELETE /users/:id`, `GET /companies`,
`GET /params?type=documentType`, `PATCH /companies/:id`, `GET /logs`.

Criterios de aceptación:

- Crear una empresa y luego sus 3 usuarios con el rol y la empresa correctos.
- La tabla muestra los 3 usuarios asociados a la compañía.
- El `Administrador` queda como `mainResponsible` de la compañía.
- Los 3 enlaces del menú `admin` (`/companies`, `/users`, `/logs`) funcionan.

### Fase 3 — Administrador: información legal, navegación y permisos (paso 3)

Objetivo: el `Administrador` completa la información legal y revisa la
navegación y los permisos de su rol.

Trabajo:

- `legal-info-page` (`/legal-info`):
  - Listar `GET /legal-info` con nombre, título, estado y acciones.
  - Crear/editar con `name`, `title`, `content` (textarea), `links` (campo
    lista `label`/`url`) y archivo opcional: subir con `POST /files`
    (multipart, campo `file`; encabezado de empresa) y guardar el `id` en
    `file`. Enviar `POST /legal-info` o `PATCH /legal-info/:id`.
  - Ver/descargar el archivo actual con `GET /files/:id/download` (fetch con
    token, descarga como blob). Borrar con confirmación (`DELETE /legal-info/:id`).
- `navigation-page` (`/navigation`): vista de solo lectura para el
  `Administrador`.
  - Cargar `GET /menu` y `GET /menu-permissions`.
  - Mostrar el árbol de menú (nombre, ruta, activo) y la matriz
    menú × rol con permisos activos.
  - Resaltar lo que corresponde al rol `Administrador` para que pueda validar
    sus permisos. La edición es solo `admin` y queda fuera de este plan.
- `company-params-page` (`/company-params`): CRUD mínimo de parámetros de la
  empresa (`GET/POST/PATCH/DELETE /company-params`) y lista efectiva
  (`GET /params`). Necesaria porque el menú la incluye.
- `forms-page` (`/forms`): lista `GET /forms` y vista de solo lectura del árbol
  `GET /forms/:id` (secciones e inputs). Necesaria porque el menú la incluye.

Endpoints: `/legal-info`, `/files`, `/menu`, `/menu-permissions`,
`/company-params`, `/params`, `/forms`.

Criterios de aceptación:

- El `Administrador` inicia sesión y entra a `/legal-info`.
- Crea un registro legal con enlace y archivo, lo edita y lo borra.
- `/navigation` muestra el menú y la matriz de permisos sin errores.
- Todos los enlaces del menú del `Administrador` abren una página real.

### Fase 4 — Proveedor: crear la invitación con formulario precargado (paso 4)

Objetivo: el `proveedor` crea la invitación para el cliente y obtiene el enlace
y el código OTP.

Trabajo:

- `invitations-page` (`/invitations`):
  - Listar `GET /invitations`: fecha, cliente (`user`), formulario (nombre
    desde `GET /forms`), `formStatus`, `analysisStatus`, acciones.
  - Botón "Crear invitación" → modal con:
    - Formulario: `GET /forms`, preseleccionar el de
      `logName === 'datos_empresa_cuenta_cobro'` (o el primero activo).
    - Vista previa del formulario seleccionado (`GET /forms/:id`): secciones
      y campos, para confirmar el "formulario precargado".
    - Cliente: selector de usuarios con rol `cliente` de la empresa.
      **Depende de B1.** Mientras el backend no exponga el listado, mostrar
      campo para pegar el UUID del cliente.
  - `POST /invitations` `{ userId, typeForm }`. Mostrar `url`
    (`/form/<uuid>`), `otp` y `otpExpiresAt` con botones de copiar.
  - Acción "Regenerar OTP" (`POST /invitations/:id/otp`) y "Ver invitación"
    (`/invitations/:id`, desarrollada en la Fase 7).
  - Manejar 400 (cliente no válido o formulario inactivo) y 403.

Endpoints: `GET/POST /invitations`, `POST /invitations/:id/otp`, `GET /forms`,
`GET /forms/:id`.

Criterios de aceptación:

- El `proveedor` crea una invitación con el formulario de ejemplo preseleccionado.
- La UI muestra el enlace público y el OTP, y permite copiarlos y regenerar el OTP.
- La invitación aparece en la lista con sus estados.

### Fase 5 — Cliente: formulario público con OTP (paso 5, parte A)

Objetivo: el cliente abre el enlace, valida el OTP, diligencia el formulario
real por secciones, sube archivos y lo finaliza.

Trabajo:

- `form-otp-page` (`/form/:uuid`):
  - Quitar el mock `123456`.
  - Al cargar o al pulsar "Enviar código": `POST /public/form/:uuid/otp`.
    Si la respuesta trae `otp` (modo desarrollo, `OTP_EXPOSE_CODE=true`),
    mostrarlo como ayuda. Mostrar vencimiento si viene.
  - Validar con `POST /public/form/:uuid/verify-otp` `{ otp }`. Guardar el
    `token` de llenado en `sessionStorage` y navegar a `/form/:uuid/complete`.
  - Mostrar mensajes del backend: enlace inválido (404), OTP incorrecto o
    vencido (401), máximo de intentos (429).
- `form-complete-page` (`/form/:uuid/complete`):
  - Leer el token de llenado. Si no existe, ir a `/form/:uuid`.
  - Restaurar sesión con `GET /public/form/session`. Si responde 401, borrar
    token y volver a `/form/:uuid`.
  - Construir los pasos con `form.sections` (orden) y `steps-nav`: etiqueta =
    `section.name`, ayuda = `description`.
  - Convertir `section.inputs` a campos de `form-template`:
    - `text`, `email`, `number`, `textarea`, `checkbox` directos.
    - `select`: opciones del parámetro `optionParam` (**depende de B2**;
      provisional con catálogo DIVIPOLA en el front; municipio filtrado por
      departamento).
    - `file`: subir con `POST /public/form/files` (Bearer de llenado) y
      guardar el `id` del archivo como valor; permitir reemplazar mientras
      sea borrador.
    - `date`: agregar el tipo a `form-template` (B5).
    - Aplicar reglas `requiered`, `minLength`, `maxLength`, `pattern`, `min`,
      `max` y mostrar errores del backend (422 `errors[]`: `input`, `message`)
      junto a cada campo; saltar a la sección del primer error.
  - Precargar valores desde `answers.values` (borrador guardado).
  - Guardar borrador por sección al navegar: convertir `File` a UUID subido y
    `PATCH /public/form/:uuid/answers` `{ values, formStatus: 'draft' }`.
  - "Enviar formulario": `PATCH /public/form/:uuid/answers`
    `{ values, formStatus: 'finish' }`. Éxito: pantalla de finalizado con
    estado del análisis (`pending`) y enlace "Ir a iniciar sesión" (`/login`).
    Si ya está finalizado (409) o `answers.formStatus === 'finish'`, mostrar
    modo lectura.
  - Manejar errores de red y de sesión de llenado vencida.

Endpoints: `POST /public/form/:uuid/otp`, `POST /public/form/:uuid/verify-otp`,
`GET /public/form/session`, `PATCH /public/form/:uuid/answers`,
`POST /public/form/files`.

Criterios de aceptación:

- Abrir `/form/<uuid>` real, solicitar OTP, validar y entrar al formulario.
- Rellenar las 2 secciones del formulario de ejemplo, adjuntar `soporte` y
  finalizar sin errores de validación.
- Si faltan obligatorios, el backend responde 422 y la UI marca los campos.
- Al finalizar, el análisis queda en `pending` y se ofrece el enlace al login.
- Recargar la página en medio del llenado conserva el borrador.

### Fase 6 — Cliente: login y "Mis invitaciones" (paso 5, parte B)

Objetivo: el cliente inicia sesión con correo y contraseña y consulta su
invitación diligenciada.

Trabajo:

- `login-page`: llamar `POST /auth/login` `{ email, password }`. Deshabilitar el
  botón mientras envía. Mostrar mensajes del backend (401 credenciales, 403
  usuario inactivo o sin empresa activa). Al éxito: `auth.signIn(token, user)`,
  seleccionar empresa si aplica y navegar a la portada del rol (o a la ruta
  guardada).
- `my-invitations-page` (`/my-invitations`, `cliente`):
  - Listar `GET /invitations` (el backend devuelve solo las del cliente):
    fecha, estado del formulario, estado del análisis, acción "Ver".
  - Detalle `/my-invitations/:id`: `GET /invitations/:id` (permitido al dueño).
    Mostrar nombre del formulario, respuestas organizadas por secciones con
    etiquetas de los inputs y estado del análisis (status, tema, observación,
    transporte pagado, fechas). Todo en solo lectura.
- Crear un componente compartido para mostrar respuestas de una invitación
  (`respuestas` por sección/campo, con etiquetas) que se reutilice en la
  Fase 7.

Endpoints: `POST /auth/login`, `GET /auth/me`, `GET /invitations`,
`GET /invitations/:id`.

Criterios de aceptación:

- El cliente inicia sesión en la app privada y ve su invitación finalizada.
- El detalle muestra sus respuestas y el análisis en `pending`.
- Tras cerrar el análisis (Fase 7), al refrescar ve `finish` y `dateEnd`.

### Fase 7 — Proveedor: análisis de la invitación (paso 6)

Objetivo: el `proveedor` entra a la invitación y completa el análisis.

Trabajo:

- Página `/invitations/:id` (proveedor):
  - Cargar `GET /invitations/:id`: cliente, formulario, `answers`, `analysis`.
  - Mostrar respuestas en solo lectura con el componente compartido.
    Los valores de tipo archivo se descargan con `GET /files/:id/download`
    (token de sesión + empresa).
  - Panel "Análisis":
    - Si existe `analysis`: formulario con `status` (`pending`,
      `in_progress`, `finish`), `theme`, `observation` (textarea) y
      `paidTransport` (checkbox). Mostrar `dateStart` y `dateEnd`.
    - Botones "Guardar avance" (`PATCH /analysis/:id` con los campos editados,
      sin cerrar) y "Cerrar análisis" (`PATCH /analysis/:id` con
      `status: 'finish'`). Después de cerrar, dejar el formulario en solo
      lectura.
    - Si no hay `analysis` o `answers.formStatus !== 'finish'`, mostrar aviso
      de que el formulario aún no está finalizado (el backend responde 409 al
      intentar cerrar).
  - Volver a la lista de invitaciones y enlace a `/analysis`.
- `analysis-page` (`/analysis`): listar `GET /analysis` con filtro por estado
  (`pending`, `in_progress`, `finish`). Columnas: fecha, invitación, estado,
  tema, `dateStart`, `dateEnd`, acción "Abrir" → `/invitations/:uuidInvitacion`.

Endpoints: `GET /invitations/:id`, `GET /analysis`, `GET /analysis/:id`,
`GET /analysis/invitation/:invitationId`, `PATCH /analysis/:id`,
`GET /files/:id/download`.

Criterios de aceptación:

- El proveedor entra a la invitación finalizada y guarda un avance
  (`in_progress`).
- Al cerrar, el estado queda `finish` con `dateEnd`.
- La lista `/analysis` refleja los cambios.
- El cliente ve el análisis cerrado en `/my-invitations/:id`.

### Fase 8 — Cierre del frontend

Objetivo: retirar mocks y dejar el front limpio y verificable.

Trabajo:

- Quitar el uso de mocks en las páginas integradas y borrar los mocks sin uso
  (`companies.ts`, `users.ts`, `public-forms.ts`, `service-status.ts`,
  `alert-log.ts`, `password-recovery.ts` solo si se retira el flujo de
  recuperación).
- Retirar de rutas y menú las páginas de estatus del servicio, log de alertas y
  dashboard demo (B3). Si se quiere estatus, usar `GET /health`.
- Mantener recuperar contraseña como mock o dejar sus rutas fuera de alcance
  hasta que existan endpoints en el backend.
- Revisar estados de carga, error, vacío y accesibilidad en las páginas nuevas.
- Actualizar el `README.md` con el proxy, variables de entorno y el flujo
  integrado.
- Verificación:
  - `cd frontend && npm run typecheck && npm run build`.
  - Prueba manual del flujo completo con backend real:
    1. `cd backend && npm run db:up && npm run dev`.
    2. `npm run create-admin -- --email ... --password ... --document ...`.
    3. `cd frontend && npm run dev`.
    4. Recorrer los 6 pasos con los 4 usuarios.
  - `backend/test/phase7.e2e.test.js` como referencia de contratos.

## 5. Mapa de rutas del frontend

| Ruta | Rol | Página nueva/actualizada | Endpoints principales |
| --- | --- | --- | --- |
| `/login` | público | login real | `POST /auth/login` |
| `/form/:uuid` | público | OTP real | `POST /public/form/:uuid/otp`, `verify-otp` |
| `/form/:uuid/complete` | público (token de llenado) | formulario dinámico | `session`, `answers`, `files` |
| `/` | sesión | redirección a portada por rol | `GET /navigation` |
| `/companies` | `admin` | lista + crear/editar | `/companies` |
| `/users` | `admin` | lista + crear/editar/eliminar | `/users`, `/companies`, `/params` |
| `/logs` | `admin` | nueva | `GET /logs` |
| `/legal-info` | `Administrador` | nueva | `/legal-info`, `/files` |
| `/navigation` | `Administrador` | nueva (solo lectura) | `/menu`, `/menu-permissions` |
| `/company-params` | `Administrador` | nueva (CRUD mínimo) | `/company-params`, `/params` |
| `/forms` | `Administrador` | nueva (solo lectura) | `/forms`, `/forms/:id` |
| `/invitations` | `proveedor` | nueva | `/invitations`, `/forms` |
| `/invitations/:id` | `proveedor` | nueva | `/invitations/:id`, `/analysis` |
| `/analysis` | `proveedor` | nueva | `/analysis`, `/files/:id/download` |
| `/my-invitations` | `cliente` | nueva | `GET /invitations` |
| `/my-invitations/:id` | `cliente` | nueva | `GET /invitations/:id` |

## 6. Dependencias del backend (fuera de "solo front")

Las reglas de cliente, cambio de empresa y autenticación del formulario
público ya existen en el backend (ver 2.3); no requieren cambios. La
recuperación de contraseña sigue pendiente y no se integra.

1. **B1** — Listar usuarios `cliente` de la empresa para el `proveedor`
   (por ejemplo `GET /company-users?role=cliente` o ampliar `GET /users`).
2. **B2** — Entregar opciones de parámetros al formulario público (por ejemplo
   incluir `options` en los inputs con `optionParam` en `verify-otp`/`session`,
   o un `GET /public/form/:uuid/params`).
3. Opcional: precargar respuestas al crear la invitación, si "formulario
   precargado" significa valores prellenados.
4. Opcional: descarga pública de archivos subidos en el formulario.

Mientras B1 y B2 no existan, las opciones provisionales de la tabla 2.4
permiten completar el flujo solo con cambios de frontend.

## 7. Orden de ejecución

`Fase 0 (completada) → Fase 0.1 → Fase 1 → Fase 2 → Fase 3 → Fase 4 → Fase 5 → Fase 6 → Fase 7 → Fase 8`

Cada fase cierra con `npm run typecheck` en `frontend/` y una prueba manual del
paso correspondiente contra el backend real.
