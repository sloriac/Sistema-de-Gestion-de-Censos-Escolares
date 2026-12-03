# SICEN – Sistema de Gestión de Censos Escolares

Aplicación web para que el Ministerio de Educación Pública (MEP) cree formularios censales, abra períodos de censo, y que los centros educativos los completen mientras la DAE los revisa y obtiene reportes.

Roles del sistema: **Jefatura DAE**, **Técnico DAE**, **Director** de centro educativo y **Supervisor** de zona.

---

## 1. Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Node.js, NestJS, TypeScript |
| Base de datos | MongoDB (Atlas) con Mongoose |
| Seguridad | JWT (sesión de 8 horas), contraseñas cifradas con bcrypt, validación de datos con `class-validator` |
| Reportes | Archivos PDF y Excel generados en el backend (`pdfmake` y `exceljs`) |
| Frontend | HTML, CSS y JavaScript sin framework, con Bootstrap 5.3.8 |

## 2. Estructura del proyecto

```
Sistema-de-Gestion-de-Censos-Escolares/
├── backend/            API REST (NestJS)
│   └── src/            un módulo por colección: usuarios, zonas, centros-educativos,
│                       formularios-censales, censos, censos-centro, inconsistencias,
│                       más auth, reportes, tecnico, supervisor y common
├── frontend/           pantallas (rf-01.html ... rf-17.html, inicio.html)
│   ├── css/            un archivo por pantalla y estilos-generales.css
│   └── js/             un archivo por pantalla, sesion.js y formulario-censal.js
└── docs/               ERS, EDS, matriz de trazabilidad, diagramas y prototipos
```

## 3. Requisitos previos

- **Node.js** (versión LTS reciente) y **npm**.
- **Git**.
- Un navegador moderno (Chrome, Edge o Firefox).
- Acceso a una base de datos **MongoDB** (la del proyecto usa MongoDB Atlas).
- Una forma de servir el frontend: la extensión **Live Server** de VS Code, o cualquier servidor de archivos estáticos.

### 3.1 Dependencias del proyecto

El frontend no necesita instalar nada: Bootstrap 5.3.8 se carga desde un CDN, por eso se requiere internet. Las dependencias del backend están declaradas en `backend/package.json` y **se instalan todas con un solo comando** (`npm install`, dentro de la carpeta `backend/`):

| Dependencia | Para qué se usa |
|---|---|
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` | Framework del servidor (NestJS sobre Express) |
| `@nestjs/config` | Lee las variables del archivo `.env` |
| `@nestjs/mongoose` y `mongoose` | Conexión y esquemas de MongoDB |
| `@nestjs/jwt` | Creación y verificación de los tokens de sesión |
| `@nestjs/mapped-types` | Reutilización de las clases que validan los datos (DTO) |
| `bcrypt` | Cifrado de contraseñas |
| `class-validator` y `class-transformer` | Validación de los datos que recibe el servidor |
| `exceljs` y `pdfmake` | Generación de reportes en Excel y PDF |
| `reflect-metadata` y `rxjs` | Requeridas por NestJS |

Herramientas de desarrollo (también las instala `npm install`): TypeScript, `ts-node` (ejecuta los programas de datos iniciales), Jest y Supertest (pruebas), Prettier y oxlint.

## 4. Instalación y ejecución

### 4.1 Clonar el repositorio

```bash
git clone https://github.com/<usuario>/Sistema-de-Gestion-de-Censos-Escolares.git
cd Sistema-de-Gestion-de-Censos-Escolares
```

### 4.2 Backend

```bash
cd backend
npm install
```

Cree el archivo `backend/.env` (no se sube al repositorio, está en `.gitignore`). Para hacerlo, copie el archivo de ejemplo `.env.example` desde la carpeta `backend/`:

```bash
cp .env.example .env
```

Luego abra `backend/.env` y reemplace los valores de ejemplo. Debe quedar con estas tres variables:

```env
MONGODB_URI="<cadena de conexión de MongoDB, incluye el nombre de la base de datos>"
PORT=3000
JWT_SECRET="<una clave larga y secreta>"
```

> Las credenciales reales de la base de datos se comparten entre el equipo por un canal privado. **Nunca** se escriben en el repositorio ni en este archivo.

**Cómo generar `JWT_SECRET`.** No se obtiene de ningún servicio: es una cadena aleatoria que el backend usa para firmar los tokens de sesión. Se genera con Node.js (el mismo que ya se instaló) ejecutando este comando en cualquier terminal:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Copie la cadena de 128 caracteres que imprime y péguela como valor de `JWT_SECRET` en `backend/.env`. Cambiar el valor solo invalida las sesiones abiertas (hay que iniciar sesión de nuevo); no afecta las contraseñas guardadas en la base de datos.

Inicie el servidor:

```bash
npm run start:dev
```

Cuando todo va bien, la consola muestra `Servidor corriendo en http://localhost:3000`. Todas las rutas de la API cuelgan de `http://localhost:3000/api`.

### 4.3 Datos iniciales

El sistema no trae usuarios. La primera cuenta (Jefatura DAE) y los centros educativos se cargan con dos programas que se ejecutan una vez. Se configuran con variables en el mismo `backend/.env`.

**Paso 1. Cuenta de la Jefatura DAE.** Agregue al `.env`:

```env
SEED_NOMBRE="Nombre Apellido"
SEED_CORREO="correo@mep.go.cr"
SEED_CONTRASENA="una contraseña de al menos 8 caracteres"
```

y ejecute, desde `backend/`:

```bash
npx ts-node src/seed-jefatura-dae.ts
```

**Paso 2. Zonas y centros educativos de ejemplo** (este paso también crea las zonas que se usan al registrar Supervisores; se puede repetir sin duplicar datos):

```bash
npx ts-node src/seed-centros-educativos.ts
```

Carga nueve centros de ejemplo en tres zonas: *Guápiles* (Limón), *Heredia Centro* (Heredia) y *Cartago Centro* (Cartago).

**Paso 3. Registrar el resto de los usuarios** desde la pantalla *Usuarios* de la Jefatura (ver sección 5.1): un Técnico DAE, un Director y un Supervisor.

**Paso 4. Asignar Director y Técnico a un centro.** En el sistema la asignación de centros viene precargada (no hay pantalla para hacerla). Para el centro de ejemplo *CTP Guápiles*, agregue al `.env` los correos de las cuentas creadas en el paso 3:

```env
SEED_DIRECTOR_CORREO="director@mep.go.cr"
SEED_TECNICO_CORREO="tecnico@mep.go.cr"
```

y vuelva a ejecutar `npx ts-node src/seed-centros-educativos.ts`. El **Supervisor** no necesita este paso: su zona se elige al registrarlo.

### 4.4 Frontend

1. Abra la carpeta `frontend/` en VS Code.
2. Haga clic derecho en `rf-17.html` y elija **Open with Live Server**.
3. El navegador abre la pantalla de inicio de sesión.

El frontend se comunica con el backend en `http://localhost:3000/api`. Esa dirección está en la constante `API_URL` de `frontend/js/sesion.js`. Si el backend corre en otro puerto, cámbiela ahí.

### 4.5 Comandos disponibles

Se ejecutan dentro de la carpeta `backend/`.

| Comando | Qué hace |
|---|---|
| `npm install` | Instala todas las dependencias |
| `npm run start:dev` | Inicia el servidor en modo desarrollo (se reinicia al guardar cambios) |
| `npm run start` | Inicia el servidor una vez |
| `npm run build` | Compila el proyecto a la carpeta `dist/` |
| `npm run start:prod` | Inicia el servidor compilado (ejecute antes `npm run build`) |
| `npx ts-node src/seed-jefatura-dae.ts` | Crea la cuenta inicial de la Jefatura DAE |
| `npx ts-node src/seed-centros-educativos.ts` | Carga zonas y centros de ejemplo y asigna Director y Técnico |
| `npm run test` | Ejecuta las pruebas automatizadas del backend |

El frontend se abre con Live Server (o un servidor de archivos estáticos) sobre `frontend/rf-17.html`.

---

## 5. Manual de usuario

### 5.1 Iniciar sesión

1. Abra `rf-17.html`.
2. Escriba el **correo institucional** (formato `nombre@mep.go.cr`) y la **contraseña**.
3. Presione **Iniciar Sesión**.
4. El sistema abre la pantalla de **Inicio**, que muestra solo las opciones del rol de la persona.

Mensajes posibles: "Correo electrónico no registrado", "Contraseña incorrecta" y "La cuenta está inactiva". La sesión dura 8 horas; después hay que ingresar de nuevo. Para salir, use **Cerrar Sesión**. No existe recuperación de contraseña: la define la Jefatura al registrar a la persona.

### 5.2 Jefatura DAE

| Opción | Qué se hace |
|---|---|
| **Formularios** (RF-01) | Crear el formulario: nombre, secciones y campos (texto, número, fecha o selección; obligatorio u opcional). **Guardar Borrador** lo guarda para seguir después; **Continuar** valida todo y lo envía a aprobación. Los formularios guardados se abren desde la lista "Formularios guardados"; uno rechazado muestra el motivo para corregirlo. |
| **Aprobar formularios** (RF-02) | Lista los formularios pendientes. **Revisar** muestra su estructura y permite **Aprobar** o **Rechazar** (el motivo debe tener al menos 10 caracteres). Los aprobados sin censo aparecen para **Habilitar**, que lleva a Períodos. |
| **Periodos censales** (RF-03) | Elegir un formulario aprobado, escribir el nombre del período (por ejemplo *Primer semestre 2027*) y las fechas de apertura y cierre. El calendario muestra los períodos y avisa cuando uno cierra en 3 días o menos. |
| **Usuarios** (RF-04) | Registrar Técnicos, Directores o Supervisores (el Supervisor requiere zona) y activarlos o desactivarlos. No se puede desactivar la propia cuenta ni a otra Jefatura. |
| **Avance global** (RF-05) | Estado del censo más reciente: centros, completados, pendientes, porcentaje de avance, con filtros por región y centro. Se actualiza solo cada minuto. |
| **Reportes** (RF-06) | Reporte estadístico de los últimos N períodos, filtrable por región y estado del período, con aviso de si los datos están completos. Se descarga en **Excel** o **PDF**. |

### 5.3 Técnico DAE

| Opción | Qué se hace |
|---|---|
| **Censos** (RF-07) | Ver los censos de los centros asignados, abrir el detalle y **Aprobar** o **Rechazar** (con motivo de al menos 10 caracteres). Solo se pueden revisar censos enviados y dentro del período censal. |
| **Inconsistencias** (RF-08) | Registrar el campo afectado y la descripción (mínimo 10 caracteres) de cada inconsistencia y **Devolver con observaciones** al Director. No se puede aprobar un censo con inconsistencias pendientes. |
| **Reportes de avance** (RF-09) | Avance por centro asignado, con filtros y barra de progreso. |

### 5.4 Director de centro educativo

| Opción | Qué se hace |
|---|---|
| **Mi centro educativo** (RF-10) | Ver el nombre, código y oferta educativa del centro (solo lectura) y continuar al censo. |
| **Completar censo** (RF-11) | Llenar el formulario del período vigente y **Enviar**. Al enviar, el sistema pide confirmación y revisa los campos obligatorios. |
| **Borrador del censo** (RF-12) | **Guardar borrador** para continuar después. |
| **Estado de mi censo** (RF-13) | Historial de censos enviados con su estado y, en el detalle, las observaciones del Técnico. |
| **Corregir censo** (RF-14) | Si el censo tiene observaciones, corregir las respuestas y **Reenviar**. |

Mientras no haya un período activo, el sistema avisa "No hay un periodo censal activo" y no permite completar ni enviar.

### 5.5 Supervisor

| Opción | Qué se hace |
|---|---|
| **Avance de la zona** (RF-15) | Ver el estado de los censos de los centros de su zona, con filtros. |
| **Reporte consolidado** (RF-16) | Generar el reporte de su zona y descargarlo en PDF o Excel. Solo puede ver su propia zona. |

---

## 6. Flujo completo del sistema

1. **Jefatura** crea el formulario (RF-01) y lo envía a aprobación.
2. **Jefatura** lo aprueba (RF-02) y crea el período con fechas (RF-03).
3. **Director** revisa su centro (RF-10), completa el censo y lo guarda como borrador (RF-11, RF-12) y lo envía.
4. **Técnico** revisa el censo enviado (RF-07). Puede registrar inconsistencias y devolverlo (RF-08), o aprobarlo o rechazarlo.
5. Si el censo se devolvió, **Director** consulta las observaciones (RF-13), corrige y reenvía (RF-14).
6. **Técnico** aprueba el censo corregido.
7. **Jefatura** consulta el avance (RF-05) y genera reportes (RF-06). **Supervisor** consulta su zona (RF-15, RF-16).
8. Al llegar la fecha de cierre, el sistema cierra el período automáticamente. Los censos que quedaron **con observaciones** pasan a **rechazados**.

### Estados

| Formulario | Significado |
|---|---|
| `borrador` | En construcción; se puede editar |
| `pendiente` | Enviado, espera aprobación de la Jefatura |
| `aprobado` | Listo para habilitarse; ya no se edita |
| `rechazado` | Devuelto con motivo; se puede corregir |

| Censo de un centro | Se muestra como |
|---|---|
| `sin_iniciar` | Pendiente |
| `borrador`, `enviado`, `con_observaciones` | En proceso (el Director ve `enviado` como "Recibido") |
| `aprobado` | Aprobado / Completado |
| `rechazado` | Rechazado (se muestra aparte) |

| Período | Significado |
|---|---|
| `programado` | Todavía no abre |
| `abierto` | Entre la fecha de apertura y la de cierre |
| `cerrado` | Ya pasó la fecha de cierre |

---

## 7. Solución de problemas

| Síntoma | Causa probable y solución |
|---|---|
| "No se pudo conectar con el servidor" | El backend no está corriendo o `API_URL` en `sesion.js` apunta a otro puerto. Inicie `npm run start:dev` y revise el puerto. |
| El backend no arranca por `querySrv ECONNREFUSED` | Problema de DNS con MongoDB Atlas. El código ya fuerza servidores DNS en `main.ts`; revise la conexión a internet y que `MONGODB_URI` sea correcta. |
| Al iniciar el backend dice que faltan variables | Falta algún valor en `backend/.env`. |
| Vuelve al inicio de sesión sin motivo | La sesión expiró (8 horas) o la cuenta fue desactivada. Ingrese de nuevo. |
| "No tiene un centro educativo asignado" | El Director no está asignado a un centro. Repita el paso 4 de la sección 4.3. |
| "No hay un periodo censal activo" | La fecha actual no está entre la apertura y el cierre de ningún período. Cree uno en *Periodos censales*. |
| "No se puede revisar fuera del periodo censal" | El Técnico solo puede revisar mientras el período esté abierto. |
| El selector de formularios de *Periodos* está vacío | Solo aparecen los formularios **aprobados**. |
| La lista de zonas está vacía al registrar un Supervisor | Falta ejecutar el paso 2 de la sección 4.3. |

## 8. Documentación del proyecto

Los documentos de análisis y diseño están en la carpeta [`docs/`](docs/):

| Documento | Archivo |
|---|---|
| Especificación de requisitos de software (ERS) | [`docs/especificacion-de-requisitos-de-software.pdf`](docs/especificacion-de-requisitos-de-software.pdf) |
| Especificación de diseño de software (EDS) | [`docs/especificacion-de-diseno-de-software.pdf`](docs/especificacion-de-diseno-de-software.pdf) |
| Matriz de trazabilidad | [`docs/matriz-de-trazabilidad.pdf`](docs/matriz-de-trazabilidad.pdf) |
| Diagrama de casos de uso | [`docs/diagramas/`](docs/diagramas/) |
| Mapas de sitio por rol | [`docs/mapas-de-sitio/`](docs/mapas-de-sitio/) |
| Prototipos | [`docs/prototipos/`](docs/prototipos/) |
| Plan de pruebas | [`docs/plan-de-pruebas.pdf`](docs/plan-de-pruebas.pdf) |

## 9. Equipo

| Integrante | Rol que desarrolló | Pantallas |
|---|---|---|
| Santiago | Jefatura DAE | RF-01, RF-02, RF-03, RF-04, RF-05, RF-06 |
| Sebastián | Director de centro educativo y autenticación | RF-10, RF-11, RF-12, RF-13, RF-14, RF-17 |
| Juan Carlos | Técnico DAE y Supervisor | RF-07, RF-08, RF-09, RF-15, RF-16 |

