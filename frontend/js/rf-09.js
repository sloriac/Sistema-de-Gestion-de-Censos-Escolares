// RF-09: el Técnico DAE genera un reporte de avance de los centros que tiene a cargo.


const NOMBRES_ESTADO = {
    borrador: 'Borrador',
    enviado: 'Enviado',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

//  Datos simulados 

function crearCenso(numero, nombre, estado, observaciones) {
    return {
        id: 'ce-' + numero,
        nombre,
        codigo: 'CE-' + String(numero).padStart(3, '0'),
        estado,
        observaciones: observaciones || []
    };
}

// Centros asignados al Técnico
const centrosAsignados = [
    crearCenso(1, 'CTP Guápiles', 'enviado'),
    crearCenso(2, 'Liceo de Siquirres', 'aprobado'),
    crearCenso(3, 'Escuela Central de Limón', 'borrador'),
    crearCenso(4, 'Liceo de Guácimo', 'con_observaciones', ['Favor verificar la cantidad reportada.']),
    crearCenso(5, 'Colegio Técnico de Talamanca', 'aprobado'),
    crearCenso(6, 'Escuela Cieneguita', 'enviado'),
    crearCenso(7, 'Liceo de Cariari', 'rechazado', ['Falta agregar la información de matrícula.']),
    crearCenso(8, 'Escuela Matina', 'borrador'),
    crearCenso(9, 'Escuela Valle La Estrella', 'aprobado'),
    crearCenso(10, 'Liceo de Bribrí', 'enviado')
];

// Un centro que NO es de este Técnico (sirve para ver el 403 en el botón de demostración)
const CENTRO_NO_ASIGNADO = 'ce-12';

//  Elementos de la página 

const formularioFiltros = document.getElementById('formulario-filtros');
const selectCentro = document.getElementById('filtro-centro');
const selectEstado = document.getElementById('filtro-estado');
const avisoAcceso = document.getElementById('aviso-acceso');
const seccionResultados = document.getElementById('resultados');
const tbodyReporte = document.getElementById('tbody-reporte');

//  Cálculos del reporte 

// Agrupa los 5 estados de la base de datos en las 3 categorías de los prototipos.
// OJO: este mapeo debe coincidir con el de RF-07.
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

// Utilidades de presentación 

function formatearFechaHora(iso) {
    return new Date(iso).toLocaleString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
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

// Última observación del Técnico sobre el censo
function textoUltimaObservacion(censo) {
    if (censo.observaciones.length === 0) {return 'Sin observaciones';}
    return censo.observaciones[censo.observaciones.length - 1];
}

//  Dibujar el reporte 

// El selector se llena solo con los centros asignados al Técnico
function cargarFiltroCentros() {
    centrosAsignados.forEach((censo) => {
        selectCentro.appendChild(crearOpcion(censo.id, `${censo.nombre} (${censo.codigo})`));
    });
}

function dibujarReporte(resumen, centros) {
    document.getElementById('resumen-total').textContent = resumen.total;
    document.getElementById('resumen-completado').textContent = resumen.completado;
    document.getElementById('resumen-en-proceso').textContent = resumen.en_proceso;
    document.getElementById('resumen-pendiente').textContent = resumen.pendiente;
    actualizarBarraProgreso(document.getElementById('progreso-reporte'), document.getElementById('barra-reporte'), resumen.porcentaje);

    tbodyReporte.replaceChildren();
    document.getElementById('sin-resultados').hidden = centros.length > 0;

    centros.forEach((censo) => {
        const copia = document.getElementById('plantilla-fila-reporte').content.cloneNode(true);
        copia.querySelector('.fila-nombre').textContent = censo.nombre;
        copia.querySelector('.fila-codigo').textContent = censo.codigo;
        copia.querySelector('.fila-estado').appendChild(crearBadgeEstado(censo.estado));
        copia.querySelector('.fila-observacion').textContent = textoUltimaObservacion(censo);
        tbodyReporte.appendChild(copia);
    });

    document.getElementById('fecha-generacion').textContent = 'Reporte generado el ' + formatearFechaHora(new Date().toISOString());
    seccionResultados.hidden = false;
}

// El resumen cuenta los centros elegidos; la tabla además respeta el filtro de estado
function generarReporte(centroId, estado) {
    avisoAcceso.hidden = true;

    let censos = centrosAsignados;
    if (centroId !== 'todos') {
        censos = centrosAsignados.filter((c) => c.id === centroId);

        // 403: el centro no es de este Técnico. No se muestra ningún dato del reporte.
        if (censos.length === 0) {
            seccionResultados.hidden = true;
            avisoAcceso.textContent = 'Acceso no permitido (403). El centro educativo solicitado no existe o no está asignado a usted.';
            avisoAcceso.hidden = false;
            return;
        }
    }
    dibujarReporte(calcularResumen(censos), filtrarPorGrupo(censos, estado));
}

//  Eventos 

formularioFiltros.addEventListener('submit', (evento) => {
    evento.preventDefault();
    generarReporte(selectCentro.value, selectEstado.value);
});

document.getElementById('btn-demo-no-asignado').addEventListener('click', () => {
    generarReporte(CENTRO_NO_ASIGNADO, 'todos');
});

// Mientras no exista la exportación del backend se usa la impresión del navegador
document.getElementById('btn-descargar-pdf').addEventListener('click', () => {
    window.print();
});

//  Inicio 
cargarFiltroCentros();
generarReporte('todos', 'todos');