// RF-15: el Supervisor consulta el avance de los censos de los centros de su zona.

const NOMBRES_ESTADO = {
    borrador: 'Borrador',
    enviado: 'Enviado',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

const VISTAS = ['inicio', 'centros'];

//  Datos simulados 

const ZONA = 'Limón';

function crearCenso(numero, nombre, estado, ultimaModificacion) {
    return {
        id: 'ce-' + numero,
        nombre,
        codigo: 'CE-' + String(numero).padStart(3, '0'),
        estado,
        ultimaModificacion
    };
}

// Centros de la zona del Supervisor
const centrosZona = [
    crearCenso(1, 'CTP Guápiles', 'enviado', '2026-11-24T09:30:00'),
    crearCenso(2, 'Liceo de Siquirres', 'aprobado', '2026-11-20T15:10:00'),
    crearCenso(3, 'Escuela Central de Limón', 'borrador', '2026-11-18T08:45:00'),
    crearCenso(4, 'Liceo de Guácimo', 'con_observaciones', '2026-11-22T13:20:00'),
    crearCenso(5, 'Colegio Técnico de Talamanca', 'aprobado', '2026-11-19T10:05:00'),
    crearCenso(6, 'Escuela Cieneguita', 'enviado', '2026-11-25T11:40:00'),
    crearCenso(7, 'Liceo de Cariari', 'rechazado', '2026-11-21T16:30:00'),
    crearCenso(8, 'Escuela Matina', 'borrador', '2026-11-17T09:00:00'),
    crearCenso(9, 'Escuela Valle La Estrella', 'aprobado', '2026-11-18T12:15:00'),
    crearCenso(10, 'Liceo de Bribrí', 'enviado', '2026-11-25T08:20:00'),
    crearCenso(11, 'Colegio Nuestra Señora de Limón', 'aprobado', '2026-11-19T09:50:00'),
    crearCenso(12, 'CTP de Pococí', 'enviado', '2026-11-24T14:25:00'),
    crearCenso(13, 'Escuela Bataan', 'borrador', '2026-11-16T10:30:00')
];

// Un centro de OTRA zona (sirve para ver el 403 en el botón de demostración)
const CENTRO_OTRA_ZONA = 'ce-14';

//  Elementos de la página 

const selectCentro = document.getElementById('filtro-centro');
const selectEstado = document.getElementById('filtro-estado');
const tbodyCentros = document.getElementById('tbody-centros');
const avisoAcceso = document.getElementById('aviso-acceso');

//  Cálculos 

// Agrupa los 5 estados de la base de datos en las 3 categorías de los prototipos.
function agruparEstado(estado) {
    if (estado === 'aprobado') {return 'completado';}
    if (estado === 'enviado' || estado === 'con_observaciones') {return 'en_proceso';}
    return 'pendiente'; // borrador y rechazado
}

function calcularResumen(censos) {
    const resumen = { total: censos.length, completado: 0, en_proceso: 0, pendiente: 0, porcentaje: 0 };
    censos.forEach((censo) => {
        resumen[agruparEstado(censo.estado)] += 1;
    });
    if (resumen.total > 0) {
        resumen.porcentaje = Math.round((resumen.completado / resumen.total) * 100);
    }
    return resumen;
}

function filtrarPorGrupo(censos, estado) {
    if (estado === 'todos') {return censos;}
    return censos.filter((c) => agruparEstado(c.estado) === estado);
}

//  Utilidades de presentación 

function formatearFecha(iso) {
    return new Date(iso).toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function crearBadgeEstado(estado) {
    const badge = document.createElement('span');
    badge.className = 'badge badge-estado badge-estado-' + estado.replace(/_/g, '-');
    badge.textContent = NOMBRES_ESTADO[estado];
    return badge;
}

function crearOpcion(valor, texto) {
    const opcion = document.createElement('option');
    opcion.value = valor;
    opcion.textContent = texto;
    return opcion;
}

function actualizarBarraProgreso(contenedor, barra, porcentaje) {
    barra.style.width = porcentaje + '%';
    barra.textContent = porcentaje + '%';
    contenedor.setAttribute('aria-valuenow', String(porcentaje));
}

function mostrarToast(texto) {
    document.getElementById('toast-texto').textContent = texto;
    const toast = document.getElementById('toast-mensaje');
    toast.classList.add('text-bg-success');
    bootstrap.Toast.getOrCreateInstance(toast).show();
}

// Navegación entre vistas 

function mostrarVistaActual() {
    // "rf-15.html#/centros" -> "centros"
    const pedida = window.location.hash.replace('#/', '');
    const vista = VISTAS.includes(pedida) ? pedida : 'inicio';

    VISTAS.forEach((nombre) => {
        document.getElementById('vista-' + nombre).hidden = nombre !== vista;
    });

    document.querySelectorAll('.menu-lateral [data-vista]').forEach((enlace) => {
        const activa = enlace.dataset.vista === vista;
        enlace.classList.toggle('active', activa);
        if (activa) {enlace.setAttribute('aria-current', 'page');}
        else {enlace.removeAttribute('aria-current');}
    });
}

// Vista Inicio: resumen de toda la zona 

function dibujarResumenZona() {
    const resumen = calcularResumen(centrosZona);

    document.getElementById('zona-nombre').textContent = ZONA;
    document.getElementById('resumen-total').textContent = resumen.total;
    document.getElementById('resumen-completado').textContent = resumen.completado;
    document.getElementById('resumen-en-proceso').textContent = resumen.en_proceso;
    document.getElementById('resumen-pendiente').textContent = resumen.pendiente;
    actualizarBarraProgreso(document.getElementById('progreso-zona'), document.getElementById('barra-zona'), resumen.porcentaje);
}

//  Vista Centros: tabla con filtros 

// El selector se llena solo con los centros de la zona del Supervisor
function cargarFiltroCentros() {
    centrosZona.forEach((censo) => {
        selectCentro.appendChild(crearOpcion(censo.id, `${censo.nombre} (${censo.codigo})`));
    });
}

function dibujarTablaCentros(centros) {
    tbodyCentros.replaceChildren();
    document.getElementById('sin-resultados').hidden = centros.length > 0;
    document.getElementById('contador-resultados').textContent = `Mostrando ${centros.length} centro(s).`;

    centros.forEach((censo) => {
        const copia = document.getElementById('plantilla-centro-zona').content.cloneNode(true);
        copia.querySelector('.centro-nombre').textContent = censo.nombre;
        copia.querySelector('.centro-codigo').textContent = censo.codigo;
        copia.querySelector('.centro-estado').appendChild(crearBadgeEstado(censo.estado));
        copia.querySelector('.centro-fecha').textContent = formatearFecha(censo.ultimaModificacion);
        tbodyCentros.appendChild(copia);
    });
}

function cargarTablaCentros(centroId, estado) {
    avisoAcceso.hidden = true;

    let censos = centrosZona;
    if (centroId !== 'todos') {
        censos = centrosZona.filter((c) => c.id === centroId);

        // 403: el centro no pertenece a la zona del Supervisor
        if (censos.length === 0) {
            dibujarTablaCentros([]);
            avisoAcceso.textContent = 'Acceso no permitido (403). El centro educativo solicitado no pertenece a su zona.';
            avisoAcceso.hidden = false;
            return;
        }
    }
    dibujarTablaCentros(filtrarPorGrupo(censos, estado));
}

//  Eventos 

window.addEventListener('hashchange', mostrarVistaActual);

// Cada vez que cambia un filtro se vuelve a dibujar la lista
selectCentro.addEventListener('change', () => cargarTablaCentros(selectCentro.value, selectEstado.value));
selectEstado.addEventListener('change', () => cargarTablaCentros(selectCentro.value, selectEstado.value));

document.getElementById('btn-limpiar-filtros').addEventListener('click', () => {
    selectCentro.value = 'todos';
    selectEstado.value = 'todos';
    cargarTablaCentros('todos', 'todos');
});

document.getElementById('btn-demo-otra-zona').addEventListener('click', () => {
    cargarTablaCentros(CENTRO_OTRA_ZONA, 'todos');
});

document.getElementById('btn-cerrar-sesion').addEventListener('click', () => {
    // TODO: cuando exista el login (RF-17), cerrar la sesión y volver a la pantalla de inicio de sesión
    mostrarToast('Sesión cerrada (simulado).');
});

//  Inicio 
mostrarVistaActual();
dibujarResumenZona();
cargarFiltroCentros();
cargarTablaCentros('todos', 'todos');
