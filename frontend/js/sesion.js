// Sesión compartida: todas las páginas lo cargan en el <head>
const Sesion = (() => {
    const API_URL = 'http://localhost:3000/api';
    const CLAVE_TOKEN = 'sicen-token';
    const CLAVE_USUARIO = 'sicen-usuario';
    const PAGINA_LOGIN = 'rf-17.html';
    const PAGINA_INICIO = 'inicio.html';

    // Las llaves deben ser iguales a los roles del backend
    const MENUS = {
        'Jefatura DAE': [
            { pagina: 'rf-01.html', nombre: 'Formularios', descripcion: 'Crear y configurar formularios censales.' },
            { pagina: 'rf-02.html', nombre: 'Aprobar formularios', descripcion: 'Revisar la estructura antes de habilitarla.' },
            { pagina: 'rf-03.html', nombre: 'Periodos censales', descripcion: 'Definir fechas de apertura y cierre.' },
            { pagina: 'rf-04.html', nombre: 'Usuarios', descripcion: 'Registrar colaboradores.' },
            { pagina: 'rf-05.html', nombre: 'Avance global', descripcion: 'Consultar el estado de los censos.' },
            { pagina: 'rf-06.html', nombre: 'Reportes', descripcion: 'Generar reportes estadísticos.' }
        ],
        'Tecnico DAE': [
            { pagina: 'rf-07.html', nombre: 'Censos', descripcion: 'Aprobar, rechazar y dar seguimiento.' },
            { pagina: 'rf-08.html', nombre: 'Inconsistencias', descripcion: 'Registrar observaciones de un censo.' },
            { pagina: 'rf-09.html', nombre: 'Reportes de avance', descripcion: 'Avance por centro educativo asignado.' }
        ],
        'Director': [
            { pagina: 'rf-10.html', nombre: 'Mi centro educativo', descripcion: 'Ver la información precargada.' },
            { pagina: 'rf-11.html', nombre: 'Completar censo', descripcion: 'Llenar y enviar el formulario.' },
            { pagina: 'rf-12.html', nombre: 'Borrador del censo', descripcion: 'Guardar el avance antes de enviar.' },
            { pagina: 'rf-13.html', nombre: 'Estado de mi censo', descripcion: 'Consultar el estado y las observaciones.' },
            { pagina: 'rf-14.html', nombre: 'Corregir censo', descripcion: 'Corregir y reenviar un censo con observaciones.' }
        ],
        'Supervisor': [
            { pagina: 'rf-15.html', nombre: 'Avance de la zona', descripcion: 'Censos de los centros asignados.' },
            { pagina: 'rf-16.html', nombre: 'Reporte consolidado', descripcion: 'Reporte por zona en PDF o Excel.' }
        ]
    };

    function guardar(token, usuario) {
        localStorage.setItem(CLAVE_TOKEN, token);
        localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    }

    function obtenerToken() {
        return localStorage.getItem(CLAVE_TOKEN);
    }

    function obtenerUsuario() {
        try {
            return JSON.parse(localStorage.getItem(CLAVE_USUARIO));
        } catch (error) {
            return null;
        }
    }

    function obtenerMenu(rol) {
        return MENUS[rol] || [];
    }

    function haySesion() {
        return Boolean(obtenerToken() && obtenerUsuario());
    }

    // Borra solo los datos de la sesión y vuelve al login
    function irAlLogin() {
        localStorage.removeItem(CLAVE_TOKEN);
        localStorage.removeItem(CLAVE_USUARIO);
        location.replace(PAGINA_LOGIN);
    }

    // fetch que agrega el token. Se usa para conectar las demás pantallas
    async function pedir(ruta, opciones = {}) {
        const respuesta = await fetch(API_URL + ruta, {
            ...opciones,
            headers: {
                'Content-Type': 'application/json',
                ...opciones.headers,
                Authorization: 'Bearer ' + obtenerToken()
            }
        });
        // 401: el token venció o la cuenta se desactivó
        if (respuesta.status === 401) irAlLogin();
        return respuesta;
    }

    async function cerrarSesion() {
        try {
            await pedir('/auth/logout', { method: 'POST' });
        } catch (error) {
            // Aunque el servidor no responda, la sesión se borra del navegador
        }
        irAlLogin();
    }

    function puedeVer(pagina, rol) {
        if (pagina === PAGINA_INICIO) return true;
        return obtenerMenu(rol).some(opcion => opcion.pagina === pagina);
    }

    // Confirma con el backend que la sesión sigue activa y que el rol no cambió
    async function verificarConServidor() {
        try {
            const respuesta = await pedir('/auth/me');
            if (!respuesta.ok) return;

            const usuario = await respuesta.json();
            const rolAnterior = obtenerUsuario()?.rol;
            guardar(obtenerToken(), usuario);

            if (usuario.rol !== rolAnterior) location.replace(PAGINA_INICIO);
        } catch (error) {
            console.warn('No se pudo verificar la sesión con el servidor');
        }
    }

    function protegerPagina() {
        const pagina = location.pathname.split('/').pop();
        if (pagina === PAGINA_LOGIN) return;

        if (!haySesion()) {
            irAlLogin();
            return;
        }
        if (!puedeVer(pagina, obtenerUsuario().rol)) {
            location.replace(PAGINA_INICIO);
            return;
        }
        verificarConServidor();
    }

    protegerPagina();

    // Cualquier elemento con id="btn-cerrar-sesion" cierra la sesión
    document.addEventListener('DOMContentLoaded', () => {
        document.getElementById('btn-cerrar-sesion')?.addEventListener('click', evento => {
            evento.preventDefault();
            cerrarSesion();
        });
    });

    return { API_URL, PAGINA_INICIO, guardar, obtenerUsuario, obtenerMenu, haySesion, pedir, cerrarSesion };
})();