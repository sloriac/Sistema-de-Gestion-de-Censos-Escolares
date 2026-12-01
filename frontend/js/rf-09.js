// RF-09: el Técnico DAE genera un reporte de avance de los centros que tiene a cargo.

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

// Última respuesta de GET /reportes/avance
let filasReporte = [];

//  Elementos de la página

const formularioFiltros = document.getElementById('formulario-filtros');
const selectPeriodo = document.getElementById('filtro-periodo');
const selectCentro = document.getElementById('filtro-centro');
const selectEstado = document.getElementById('filtro-estado');
const botonGenerar = document.getElementById('btn-generar');
const avisoAcceso = document.getElementById('aviso-acceso');
const seccionResultados = document.getElementById('resultados');
const tbodyReporte = document.getElementById('tbody-reporte');

//  Cálculos del reporte

// Agrupa los estados en las 3 categorías de la ERS (igual que RF-07, RF-15 y RF-16)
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

// Utilidades de presentación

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

// Última observación del Técnico: el último elemento de la lista
function textoUltimaObservacion(fila) {
    return fila.observaciones.at(-1) ?? 'Sin observaciones';
}

// Inconsistencias que el Director aún no tiene corregidas (RF-08)
function crearListaInconsistencias(fila) {
    const pendientes = fila.inconsistencias.filter((i) => i.estado === 'pendiente');
    if (pendientes.length === 0) {return document.createTextNode('Ninguna');}

    const lista = document.createElement('ul');
    lista.className = 'ps-3 mb-0';
    pendientes.forEach(({ campo, descripcion }) => {
        const elemento = document.createElement('li');
        elemento.textContent = `${campo}: ${descripcion}`;
        lista.appendChild(elemento);
    });
    return lista;
}

function mostrarError(texto) {
    seccionResultados.hidden = true;
    avisoAcceso.textContent = texto;
    avisoAcceso.hidden = false;
}

//  Filtros

// Llena un selector conservando la opción elegida
function llenarSelector(selector, opciones) {
    const anterior = selector.value;
    selector.replaceChildren(...opciones);
    if (opciones.some((opcion) => opcion.value === anterior)) {selector.value = anterior;}
}

// Las opciones salen del reporte: solo trae los centros asignados al Técnico
function cargarFiltros() {
    // Vienen del período más reciente al más antiguo
    const periodos = [...new Set(filasReporte.map((fila) => fila.periodo))];
    llenarSelector(selectPeriodo, periodos.map((periodo) => new Option(periodo, periodo)));

    // El reporte no trae el id del centro: se identifica por su código
    const centros = new Map(filasReporte.map((fila) => [fila.codigo, fila.centro]));
    llenarSelector(selectCentro, [
        new Option('Todos mis centros', 'todos'),
        ...[...centros].map(([codigo, nombre]) => new Option(`${nombre} (${codigo})`, codigo))
    ]);
}

//  Dibujar el reporte

function dibujarReporte(resumen, filas) {
    document.getElementById('resumen-total').textContent = resumen.total;
    document.getElementById('resumen-completado').textContent = resumen.completado;
    document.getElementById('resumen-en-proceso').textContent = resumen.en_proceso;
    document.getElementById('resumen-pendiente').textContent = resumen.pendiente;
    actualizarBarraProgreso(document.getElementById('progreso-reporte'), document.getElementById('barra-reporte'), resumen.porcentaje);

    tbodyReporte.replaceChildren();
    document.getElementById('sin-resultados').hidden = filas.length > 0;

    filas.forEach((fila) => {
        const copia = document.getElementById('plantilla-fila-reporte').content.cloneNode(true);
        copia.querySelector('.fila-nombre').textContent = fila.centro;
        copia.querySelector('.fila-codigo').textContent = fila.codigo;
        copia.querySelector('.fila-categoria').textContent = NOMBRES_GRUPO[agruparEstado(fila.estado)];
        copia.querySelector('.fila-estado').appendChild(crearBadgeEstado(fila.estado));
        copia.querySelector('.fila-observacion').textContent = textoUltimaObservacion(fila);
        copia.querySelector('.fila-inconsistencias').appendChild(crearListaInconsistencias(fila));
        tbodyReporte.appendChild(copia);
    });

    // Se imprime en el PDF, donde los filtros no aparecen
    document.getElementById('datos-reporte').textContent =
        `Período: ${selectPeriodo.value} · Centro: ${selectCentro.selectedOptions[0].text} · ` +
        `Estado: ${selectEstado.selectedOptions[0].text} · Generado el ${FormularioCensal.formatearFecha(new Date())}`;
    seccionResultados.hidden = false;
}

// El resumen cuenta los centros elegidos; la tabla además respeta el filtro de estado
function mostrarReporteFiltrado() {
    if (selectPeriodo.value === '') {
        mostrarError('No tiene centros asignados o no hay períodos censales.');
        return;
    }

    // Filtrar por período evita mezclar o contar dos veces un centro
    let filas = filasReporte.filter((fila) => fila.periodo === selectPeriodo.value);
    if (selectCentro.value !== 'todos') {
        filas = filas.filter((fila) => fila.codigo === selectCentro.value);
    }

    // Un centro que no viene en el reporte no está asignado: no se muestra nada
    if (filas.length === 0) {
        mostrarError('El centro educativo solicitado no está asignado a usted.');
        return;
    }
    dibujarReporte(calcularResumen(filas), filtrarPorGrupo(filas, selectEstado.value));
}

// Pide datos actualizados y genera el reporte
async function generarReporte() {
    botonGenerar.disabled = true;
    avisoAcceso.hidden = true;
    try {
        const centroElegido = selectCentro.value;
        filasReporte = await FormularioCensal.consultar('/reportes/avance');
        cargarFiltros();

        // Si el centro elegido ya no viene, no se cambia en silencio a "Todos"
        if (centroElegido && centroElegido !== selectCentro.value) {
            mostrarError('El centro educativo solicitado ya no está asignado a usted.');
            return;
        }
        mostrarReporteFiltrado();
    } catch (error) {
        mostrarError(error.message);
    } finally {
        botonGenerar.disabled = false;
    }
}

//  Eventos

formularioFiltros.addEventListener('submit', (evento) => {
    evento.preventDefault();
    generarReporte();
});

// El RF-09 no tiene exportación en el backend: se usa la impresión del navegador
document.getElementById('btn-descargar-pdf').addEventListener('click', () => {
    window.print();
});

//  Inicio
generarReporte();
