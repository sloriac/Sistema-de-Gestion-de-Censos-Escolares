// RF-16: el Supervisor genera el reporte consolidado de su zona y lo exporta a PDF o Excel.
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

//  Elementos de la página

const formularioReporte = document.getElementById('formulario-reporte');
const selectZona = document.getElementById('zona');
const selectPeriodo = document.getElementById('periodo');
const botonGenerar = document.getElementById('btn-generar');
const avisoAcceso = document.getElementById('aviso-acceso');
const seccionResultados = document.getElementById('resultados');
const contenidoResultados = document.getElementById('contenido-resultados');
const avisoSinDatos = document.getElementById('sin-datos');
const tarjetaDetalle = document.getElementById('tarjeta-detalle');
const tbodyDetalle = document.getElementById('tbody-detalle');
const botonPdf = document.getElementById('btn-descargar-pdf');
const botonExcel = document.getElementById('btn-descargar-excel');

//  Cálculos del reporte

// Agrupa los estados en las 3 categorías de la ERS (igual que RF-07, RF-09 y RF-15)
function agruparEstado(estado) {
    if (estado === 'aprobado') {return 'completado';}
    if (estado === 'enviado' || estado === 'con_observaciones') {return 'en_proceso';}
    return 'pendiente'; // borrador, rechazado y sin_iniciar
}

// El backend envía la cantidad por cada estado: aquí se suman por categoría
function calcularResumen(periodo) {
    const resumen = { total: periodo.total, completado: 0, en_proceso: 0, pendiente: 0, porcentaje: 0 };
    periodo.estados.forEach(({ estado, cantidad }) => {
        resumen[agruparEstado(estado)] += cantidad;
    });
    if (resumen.total > 0) {
        resumen.porcentaje = Math.round((resumen.completado / resumen.total) * 100);
    }
    return resumen;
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

function mostrarToast(texto) {
    document.getElementById('toast-texto').textContent = texto;
    const toast = document.getElementById('toast-mensaje');
    toast.classList.add('text-bg-success');
    bootstrap.Toast.getOrCreateInstance(toast).show();
}

function mostrarError(texto) {
    avisoAcceso.textContent = texto;
    avisoAcceso.hidden = false;
}

// El error de un campo con id "x" va en "error-x"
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
    if (valor === '') {return 'Seleccione el período del censo.';}
    return '';
}

//  Filtros

// Los períodos vienen del más reciente al más antiguo
function cargarFiltroPeriodos(periodos) {
    const anterior = selectPeriodo.value;
    selectPeriodo.replaceChildren(
        new Option('Seleccione un período', ''),
        ...periodos.map(({ periodo }) => new Option(periodo, periodo))
    );
    if (periodos.some(({ periodo }) => periodo === anterior)) {selectPeriodo.value = anterior;}
}

// El nombre de la zona viene en los centros; la zona no se puede cambiar
function mostrarZona(centros) {
    const zona = centros[0]?.zonaId;
    const texto = zona ? `${zona.nombre} (${zona.region})` : 'Zona sin centros asignados';
    selectZona.replaceChildren(new Option(texto));
}

//  Dibujar el reporte

function dibujarReporte(periodo) {
    const resumen = calcularResumen(periodo);
    const hayDatos = resumen.total > 0;

    document.getElementById('datos-reporte').textContent =
        `Zona: ${selectZona.value} · Período: ${periodo.periodo} · Generado el ${FormularioCensal.formatearFecha(new Date())}`;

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
    periodo.centros.forEach((centro) => {
        const copia = document.getElementById('plantilla-fila-detalle').content.cloneNode(true);
        copia.querySelector('.fila-nombre').textContent = centro.centro;
        copia.querySelector('.fila-codigo').textContent = centro.codigo;
        copia.querySelector('.fila-categoria').textContent = NOMBRES_GRUPO[agruparEstado(centro.estado)];
        copia.querySelector('.fila-estado').appendChild(crearBadgeEstado(centro.estado));
        tbodyDetalle.appendChild(copia);
    });

    seccionResultados.hidden = false;
}

// Pide datos actualizados. No se envía zonaId: el backend usa la zona del usuario
async function generarReporte() {
    botonGenerar.disabled = true;
    avisoAcceso.hidden = true;
    try {
        const elegido = selectPeriodo.value;
        const reporte = await FormularioCensal.consultar('/reportes/zona');
        cargarFiltroPeriodos(reporte.periodos);

        const periodo = reporte.periodos.find((p) => p.periodo === elegido);
        if (!periodo) {
            seccionResultados.hidden = true;
            mostrarError('El período elegido ya no está disponible.');
            return;
        }
        dibujarReporte(periodo);
    } catch (error) {
        seccionResultados.hidden = true;
        mostrarError(error.message);
    } finally {
        botonGenerar.disabled = false;
    }
}

//  Exportar

// El backend genera el archivo; se pide con el token y se descarga como blob
async function descargarReporte(formato) {
    botonPdf.disabled = true;
    botonExcel.disabled = true;
    avisoAcceso.hidden = true;
    try {
        const respuesta = await Sesion.pedir(`/reportes/zona/exportar?formato=${formato}`);
        if (!respuesta.ok) {
            const error = await respuesta.json();
            mostrarError([error.message].flat().join('. '));
            return;
        }
        const url = URL.createObjectURL(await respuesta.blob());
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `reporte-de-zona.${formato}`;
        enlace.click();
        URL.revokeObjectURL(url);

        mostrarToast('Reporte descargado.');
    } catch (error) {
        mostrarError('No se pudo descargar el reporte. Intente de nuevo.');
    } finally {
        botonPdf.disabled = false;
        botonExcel.disabled = false;
    }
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
    generarReporte();
});

botonPdf.addEventListener('click', () => descargarReporte('pdf'));
botonExcel.addEventListener('click', () => descargarReporte('xlsx'));

//  Inicio
async function cargarDatos() {
    try {
        const [reporte, centros] = await Promise.all([
            FormularioCensal.consultar('/reportes/zona'),
            FormularioCensal.consultar('/supervisor/centros')
        ]);
        mostrarZona(centros);
        cargarFiltroPeriodos(reporte.periodos);
        botonGenerar.disabled = false;
        if (reporte.periodos.length === 0) {mostrarError('Todavía no hay períodos censales registrados.');}
    } catch (error) {
        // Ejemplo: 404 "No tiene una zona asignada"
        selectZona.replaceChildren(new Option('No disponible'));
        mostrarError(error.message);
    }
}

cargarDatos();
