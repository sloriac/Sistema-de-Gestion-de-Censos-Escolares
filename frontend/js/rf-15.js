// RF-15: el Supervisor consulta el avance de los censos de los centros de su zona.

const NOMBRES_ESTADO = {
    sin_iniciar: 'Sin iniciar',
    borrador: 'Borrador',
    enviado: 'Enviado',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

const NOMBRES_GRUPO = {
    completado: 'Completado',
    en_proceso: 'En proceso',
    pendiente: 'Pendiente'
};

const VISTAS = ['inicio', 'centros'];

let avanceZona = [];       // avance de todos los centros (resumen de la zona)
let avanceTabla = [];      // avance que muestra la tabla (toda la zona o un centro)
let datosCargados = false;
let ultimaConsulta = 0;    // para ignorar respuestas viejas del filtro por centro

//  Elementos de la página

const selectPeriodo = document.getElementById('filtro-periodo');
const selectCentro = document.getElementById('filtro-centro');
const selectEstado = document.getElementById('filtro-estado');
const tbodyCentros = document.getElementById('tbody-centros');
const avisoAcceso = document.getElementById('aviso-acceso');
const avisoCarga = document.getElementById('aviso-carga');
const grupoPeriodo = document.getElementById('grupo-periodo');

//  Cálculos

// Agrupa los estados en las 3 categorías de la ERS (igual que RF-07, RF-09 y RF-16)
function agruparEstado(estado) {
    if (estado === 'aprobado') {return 'completado';}
    if (estado === 'enviado' || estado === 'con_observaciones') {return 'en_proceso';}
    return 'pendiente'; // borrador, rechazado y sin_iniciar
}

function calcularResumen(filas) {
    const resumen = { total: filas.length, completado: 0, en_proceso: 0, pendiente: 0, porcentaje: 0 };
    filas.forEach((fila) => {
        resumen[agruparEstado(fila.estado)] += 1;
    });
    if (resumen.total > 0) {
        resumen.porcentaje = Math.round((resumen.completado / resumen.total) * 100);
    }
    return resumen;
}

function filtrarPorGrupo(filas, grupo) {
    if (grupo === 'todos') {return filas;}
    return filas.filter((fila) => agruparEstado(fila.estado) === grupo);
}

// Filtrar por período evita mezclar o contar dos veces un centro
function delPeriodo(filas) {
    return filas.filter((fila) => fila.periodo === selectPeriodo.value);
}

//  Utilidades de presentación

function crearBadgeEstado(estado) {
    const badge = document.createElement('span');
    badge.className = 'badge badge-estado badge-estado-' + estado.replace(/_/g, '-');
    badge.textContent = NOMBRES_ESTADO[estado];
    return badge;
}

function actualizarBarraProgreso(contenedor, barra, porcentaje) {
    barra.style.width = porcentaje + '%';
    barra.textContent = porcentaje + '%';
    contenedor.setAttribute('aria-valuenow', String(porcentaje));
}

function mostrarError(texto) {
    avisoAcceso.textContent = texto;
    avisoAcceso.hidden = false;
}

// Navegación entre vistas

function mostrarVistaActual() {
    // "rf-15.html#/centros" -> "centros"
    const pedida = window.location.hash.replace('#/', '');
    const vista = VISTAS.includes(pedida) ? pedida : 'inicio';

    VISTAS.forEach((nombre) => {
        document.getElementById('vista-' + nombre).hidden = !(datosCargados && nombre === vista);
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
    const resumen = calcularResumen(delPeriodo(avanceZona));

    document.getElementById('resumen-total').textContent = resumen.total;
    document.getElementById('resumen-completado').textContent = resumen.completado;
    document.getElementById('resumen-en-proceso').textContent = resumen.en_proceso;
    document.getElementById('resumen-pendiente').textContent = resumen.pendiente;
    actualizarBarraProgreso(document.getElementById('progreso-zona'), document.getElementById('barra-zona'), resumen.porcentaje);
}

//  Vista Centros: tabla con filtros

// El selector se llena solo con los centros de la zona del Supervisor
function cargarFiltroCentros(centros) {
    centros.forEach((centro) => {
        selectCentro.appendChild(new Option(`${centro.nombre} (${centro.codigo})`, centro._id));
    });
}

// Los períodos vienen del más reciente al más antiguo
function cargarFiltroPeriodos() {
    const periodos = [...new Set(avanceZona.map((fila) => fila.periodo))];
    selectPeriodo.replaceChildren(...periodos.map((periodo) => new Option(periodo, periodo)));
}

function dibujarTablaCentros() {
    const filas = filtrarPorGrupo(delPeriodo(avanceTabla), selectEstado.value);

    tbodyCentros.replaceChildren();
    document.getElementById('sin-resultados').hidden = filas.length > 0;
    document.getElementById('contador-resultados').textContent = `Mostrando ${filas.length} centro(s).`;

    filas.forEach((fila) => {
        const copia = document.getElementById('plantilla-centro-zona').content.cloneNode(true);
        copia.querySelector('.centro-nombre').textContent = fila.centro;
        copia.querySelector('.centro-codigo').textContent = fila.codigo;
        copia.querySelector('.centro-categoria').textContent = NOMBRES_GRUPO[agruparEstado(fila.estado)];
        copia.querySelector('.centro-estado').appendChild(crearBadgeEstado(fila.estado));
        tbodyCentros.appendChild(copia);
    });
}

// Filtro por centro: lo resuelve el backend, que responde 403 si no es de la zona
async function consultarCentro() {
    const consulta = ++ultimaConsulta;
    const centroId = selectCentro.value;
    avisoAcceso.hidden = true;

    // Mientras llega la respuesta no se dejan datos del filtro anterior
    avanceTabla = [];
    dibujarTablaCentros();

    try {
        const ruta = centroId === 'todos'
            ? '/supervisor/avance'
            : `/supervisor/avance?centroId=${encodeURIComponent(centroId)}`;
        const filas = await FormularioCensal.consultar(ruta);
        if (consulta !== ultimaConsulta) {return;} // el usuario ya eligió otro centro

        avanceTabla = filas;
        dibujarTablaCentros();
    } catch (error) {
        if (consulta === ultimaConsulta) {mostrarError(error.message);}
    }
}

//  Carga inicial

async function cargarDatos() {
    try {
        const [centros, avance] = await Promise.all([
            FormularioCensal.consultar('/supervisor/centros'),
            FormularioCensal.consultar('/supervisor/avance')
        ]);
        avanceZona = avance;
        avanceTabla = avance;

        document.getElementById('zona-nombre').textContent = centros[0]?.zonaId?.region ?? 'Sin información';
        cargarFiltroCentros(centros);
        cargarFiltroPeriodos();

        datosCargados = true;
        grupoPeriodo.hidden = false;
        avisoCarga.hidden = avance.length > 0;
        avisoCarga.textContent = 'Su zona no tiene centros asignados o no hay períodos censales.';

        dibujarResumenZona();
        dibujarTablaCentros();
        mostrarVistaActual();
    } catch (error) {
        // Ejemplo: 404 "No tiene una zona asignada"
        avisoCarga.hidden = true;
        mostrarError(error.message);
    }
}

//  Eventos

window.addEventListener('hashchange', mostrarVistaActual);

selectPeriodo.addEventListener('change', () => {
    dibujarResumenZona();
    dibujarTablaCentros();
});
selectCentro.addEventListener('change', consultarCentro);
selectEstado.addEventListener('change', dibujarTablaCentros);

document.getElementById('btn-limpiar-filtros').addEventListener('click', () => {
    selectCentro.value = 'todos';
    selectEstado.value = 'todos';
    consultarCentro();
});

//  Inicio
mostrarVistaActual();
cargarDatos();
