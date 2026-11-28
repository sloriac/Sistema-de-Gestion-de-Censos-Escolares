// RF-16: el Supervisor genera el reporte consolidado de su zona y lo exporta a PDF o Excel.
const NOMBRES_ESTADO = {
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

//  Datos simulados 

// La zona que tiene asignada el Supervisor que inició sesión
const ZONA_SUPERVISOR = 'Limón';

// Una zona que NO es del Supervisor (sirve para ver el 403 en el botón de demostración)
const ZONA_AJENA = 'San José';

function crearCenso(numero, nombre, estado) {
    return {
        nombre,
        codigo: 'CE-' + String(numero).padStart(3, '0'),
        estado
    };
}

// Los mismos 13 centros de la zona que usa RF-15, así los números coinciden entre pantallas
const PERIODOS = {
    'censo-2026': {
        nombre: 'Censo Educativo 2026',
        censos: [
            crearCenso(1, 'CTP Guápiles', 'enviado'),
            crearCenso(2, 'Liceo de Siquirres', 'aprobado'),
            crearCenso(3, 'Escuela Central de Limón', 'borrador'),
            crearCenso(4, 'Liceo de Guácimo', 'con_observaciones'),
            crearCenso(5, 'Colegio Técnico de Talamanca', 'aprobado'),
            crearCenso(6, 'Escuela Cieneguita', 'enviado'),
            crearCenso(7, 'Liceo de Cariari', 'rechazado'),
            crearCenso(8, 'Escuela Matina', 'borrador'),
            crearCenso(9, 'Escuela Valle La Estrella', 'aprobado'),
            crearCenso(10, 'Liceo de Bribrí', 'enviado'),
            crearCenso(11, 'Colegio Nuestra Señora de Limón', 'aprobado'),
            crearCenso(12, 'CTP de Pococí', 'enviado'),
            crearCenso(13, 'Escuela Bataan', 'borrador')
        ]
    },
    // Período sin censos: sirve para ver el mensaje de "sin datos"
    'censo-2025': {
        nombre: 'Censo Educativo 2025',
        censos: []
    }
};

//  Elementos de la página 

const formularioReporte = document.getElementById('formulario-reporte');
const selectZona = document.getElementById('zona');
const selectPeriodo = document.getElementById('periodo');
const avisoAcceso = document.getElementById('aviso-acceso');
const seccionResultados = document.getElementById('resultados');
const contenidoResultados = document.getElementById('contenido-resultados');
const avisoSinDatos = document.getElementById('sin-datos');
const tarjetaDetalle = document.getElementById('tarjeta-detalle');
const tbodyDetalle = document.getElementById('tbody-detalle');
const botonPdf = document.getElementById('btn-descargar-pdf');
const botonExcel = document.getElementById('btn-descargar-excel');

// El último reporte generado: es el que se exporta
let reporteActual = null;

//  Cálculos del reporte 

// Agrupa los 5 estados de la base de datos en las 3 categorías de los prototipos.
// OJO: este mapeo debe coincidir con el de RF-07, RF-09 y RF-15.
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

//  Utilidades de presentación 

function formatearFechaHora(fecha) {
    return fecha.toLocaleString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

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

function mostrarToast(texto) {
    document.getElementById('toast-texto').textContent = texto;
    const toast = document.getElementById('toast-mensaje');
    toast.classList.add('text-bg-success');
    bootstrap.Toast.getOrCreateInstance(toast).show();
}

// Misma convención que rf-01.js: el error de un campo con id "x" va en "error-x"
function resaltarError(campo, mensaje) {
    campo.classList.remove('is-valid');
    campo.classList.add('is-invalid');
    document.getElementById('error-' + campo.id).textContent = mensaje;
}

function resaltarExito(campo) {
    campo.classList.remove('is-invalid');
    campo.classList.add('is-valid');
    document.getElementById('error-' + campo.id).textContent = '';
}

//  Validación (devuelve '' si todo está bien) 

function validarPeriodo(valor) {
    if (valor === '') {return 'Seleccione el período del censo. Ejemplo: Censo Educativo 2026';}
    return '';
}

//  Dibujar el reporte 

function ocultarResultados() {
    seccionResultados.hidden = true;
    reporteActual = null;
}

function dibujarReporte(reporte) {
    const resumen = reporte.resumen;
    const hayDatos = resumen.total > 0;

    document.getElementById('datos-reporte').textContent =
        `Zona: ${reporte.zona} · Período: ${reporte.periodo} · Generado el ${formatearFechaHora(reporte.fecha)}`;

    avisoSinDatos.hidden = hayDatos;
    contenidoResultados.hidden = !hayDatos;
    tarjetaDetalle.hidden = !hayDatos;
    botonPdf.disabled = !hayDatos;
    botonExcel.disabled = !hayDatos;

    document.getElementById('resumen-total').textContent = resumen.total;
    document.getElementById('resumen-completado').textContent = resumen.completado;
    document.getElementById('resumen-en-proceso').textContent = resumen.en_proceso;
    document.getElementById('resumen-pendiente').textContent = resumen.pendiente;
    document.getElementById('porcentaje-avance').textContent = resumen.porcentaje + '%';
    actualizarBarraProgreso(document.getElementById('progreso-reporte'), document.getElementById('barra-reporte'), resumen.porcentaje);

    tbodyDetalle.replaceChildren();
    reporte.censos.forEach((censo) => {
        const copia = document.getElementById('plantilla-fila-detalle').content.cloneNode(true);
        copia.querySelector('.fila-nombre').textContent = censo.nombre;
        copia.querySelector('.fila-codigo').textContent = censo.codigo;
        copia.querySelector('.fila-estado').appendChild(crearBadgeEstado(censo.estado));
        tbodyDetalle.appendChild(copia);
    });

    seccionResultados.hidden = false;
}

function generarReporte(zona, periodoId) {
    avisoAcceso.hidden = true;

    // 403: el Supervisor pidió una zona que no es la suya. No se muestra ningún dato.
    if (zona !== ZONA_SUPERVISOR) {
        ocultarResultados();
        avisoAcceso.textContent = 'Acceso no permitido (403). Solo puede generar reportes de la zona que tiene asignada.';
        avisoAcceso.hidden = false;
        return;
    }

    const periodo = PERIODOS[periodoId];
    reporteActual = {
        zona,
        periodo: periodo.nombre,
        fecha: new Date(),
        resumen: calcularResumen(periodo.censos),
        censos: periodo.censos
    };
    dibujarReporte(reporteActual);
}

//  Exportar 

// Un campo de CSV se encierra entre comillas si trae ; comillas o saltos de línea
function campoCsv(valor) {
    const texto = String(valor);
    if (/[;"\n]/.test(texto)) {return '"' + texto.replace(/"/g, '""') + '"';}
    return texto;
}

function construirCsv(reporte) {
    const r = reporte.resumen;
    const filas = [
        ['Reporte consolidado por zona'],
        ['Zona', reporte.zona],
        ['Período', reporte.periodo],
        ['Generado', formatearFechaHora(reporte.fecha)],
        [],
        ['Centros', r.total],
        ['Completados', r.completado],
        ['En proceso', r.en_proceso],
        ['Pendientes', r.pendiente],
        ['Avance', r.porcentaje + '%'],
        [],
        ['Centro', 'Código', 'Estado', 'Categoría']
    ];
    reporte.censos.forEach((c) => {
        filas.push([c.nombre, c.codigo, NOMBRES_ESTADO[c.estado], NOMBRES_GRUPO[agruparEstado(c.estado)]]);
    });
    return filas.map((fila) => fila.map(campoCsv).join(';')).join('\r\n');
}

// "Limón" -> "limon" para usarlo en el nombre del archivo
function simplificarTexto(texto) {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function descargarExcel() {
    if (reporteActual === null) {return;}

    // El BOM hace que Excel lea bien las tildes
    const blob = new Blob(['﻿' + construirCsv(reporteActual)], { type: 'text/csv;charset=utf-8' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `reporte-zona-${simplificarTexto(reporteActual.zona)}-${reporteActual.fecha.toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(enlace.href);

    mostrarToast('Reporte descargado.');
}

//  Eventos 

formularioReporte.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const errorPeriodo = validarPeriodo(selectPeriodo.value);
    if (errorPeriodo !== '') {
        resaltarError(selectPeriodo, errorPeriodo);
        return;
    }
    resaltarExito(selectPeriodo);
    generarReporte(selectZona.value, selectPeriodo.value);
});

document.getElementById('btn-demo-otra-zona').addEventListener('click', () => {
    generarReporte(ZONA_AJENA, selectPeriodo.value);
});

// Mientras no exista la exportación del backend, el PDF usa la impresión del navegador
botonPdf.addEventListener('click', () => {
    window.print();
});

botonExcel.addEventListener('click', descargarExcel);
