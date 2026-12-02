const formularioReportes = document.getElementById('formulario-reportes');
const selectPeriodo = document.getElementById('periodo');
const selectRegion = document.getElementById('region');
const selectEstado = document.getElementById('estado');
const mensajeResultado = document.getElementById('mensaje-resultado');

const seccionResultados = document.getElementById('seccion-resultados');
const estadoDatos = document.getElementById('estado-datos');
const fechaGenerado = document.getElementById('fecha-generado');
const tablaReporte = document.getElementById('tabla-reporte');
const spanCentros = document.getElementById('centros-registrados');
const spanAprobados = document.getElementById('censos-completados');
const spanEnProceso = document.getElementById('censos-en-proceso');
const spanPendientes = document.getElementById('censos-pendientes');
const spanRechazados = document.getElementById('censos-rechazados');
const spanObservaciones = document.getElementById('censos-observaciones');

const botonExcel = document.getElementById('btn-descargar-excel');
const botonPdf = document.getElementById('btn-descargar-pdf');
const botonVolver = document.getElementById('btn-volver');

const ESTADOS_PERIODO = { activo: 'En curso', cerrado: 'Cerrado' };

let reporteActual = null;

//Utilidades
function mostrarMensaje(texto, tipo) {
    mensajeResultado.textContent = texto;
    mensajeResultado.className = 'alert alert-' + tipo;
}

function agregarOpcion(select, valor, texto) {
    const opcion = document.createElement('option');
    opcion.value = valor;
    opcion.textContent = texto;
    select.appendChild(opcion);
}

//filtro por número de períodos
async function llenarFiltros() {
    try {
        const censos = await FormularioCensal.consultar('/censos');
        for (let cantidad = 1; cantidad <= censos.length; cantidad++) {
            const texto = cantidad === 1
                ? 'Último período'
                : `Últimos ${cantidad} períodos`;
            agregarOpcion(selectPeriodo, cantidad, texto);
        }

        const zonas = await FormularioCensal.consultar('/zonas');
        const regiones = new Set(zonas.map(z => z.region));
        [...regiones]
            .sort((a, b) => a.localeCompare(b, 'es'))
            .forEach(region => {
                agregarOpcion(selectRegion, region, region);
            });

        Object.entries(ESTADOS_PERIODO).forEach(([valor, texto]) => {
            agregarOpcion(selectEstado, valor, texto);
        });
    } catch (error) {
        mostrarMensaje(error.message, 'danger');
    }
}

//indicar si los datos están completos
function textoEstadoDatos(reporte) {
    if (reporte.enCurso.length > 0) {
        return `Datos incompletos: ${reporte.enCurso.join(', ')} sigue en curso, los números pueden cambiar.`;
    }
    return 'Datos completos: todos los períodos incluidos ya cerraron.';
}

// "12 (40%)": la cantidad y su porcentaje respecto al total de centros
function conPorcentaje(cantidad, centros) {
    const porcentaje = centros ? Math.round(cantidad / centros * 1000) / 10 : 0;
    return `${cantidad} (${porcentaje}%)`;
}

function filaATexto(fila) {
    const c = fila.centros;
    return [fila.periodo, fila.completo ? ESTADOS_PERIODO.cerrado : ESTADOS_PERIODO.activo, c,
        conPorcentaje(fila.aprobados, c), conPorcentaje(fila.enProceso, c),
        conPorcentaje(fila.pendientes, c), conPorcentaje(fila.rechazados, c), fila.observaciones];
}

function filasParaExportar(reporte) {
    const t = reporte.totales;
    return [
        ...reporte.filas.map(filaATexto),
        ['Total', '', t.centros, conPorcentaje(t.aprobados, t.centros), conPorcentaje(t.enProceso, t.centros),
            conPorcentaje(t.pendientes, t.centros), conPorcentaje(t.rechazados, t.centros), t.observaciones]
    ];
}

function mostrarReporte(reporte) {
    spanCentros.textContent = reporte.totales.centros;
    spanAprobados.textContent = reporte.totales.aprobados;
    spanEnProceso.textContent = reporte.totales.enProceso;
    spanPendientes.textContent = reporte.totales.pendientes;
    spanRechazados.textContent = reporte.totales.rechazados;
    spanObservaciones.textContent = reporte.totales.observaciones;

    estadoDatos.textContent = textoEstadoDatos(reporte);
    estadoDatos.className = reporte.enCurso.length > 0 ? 'alert alert-warning' : 'alert alert-success';
    fechaGenerado.textContent = reporte.generado.toLocaleString('es-CR');

    tablaReporte.replaceChildren();
    filasParaExportar(reporte).forEach(valores => {
        const fila = tablaReporte.insertRow();
        valores.forEach(valor => {
            fila.insertCell().textContent = valor;
        });
    });

    seccionResultados.classList.remove('d-none');
}

//exportar
// El backend genera el archivo (PDF o Excel). Se pide con el token y se descarga como blob
async function descargarReporte(formato) {
    if (!reporteActual) {return;}

    botonExcel.disabled = true;
    botonPdf.disabled = true;
    try {
        const respuesta = await Sesion.pedir(`/reportes/estadisticos/exportar?formato=${formato}&periodos=${reporteActual.cantidad}`);
        if (!respuesta.ok) {
            const error = await respuesta.json();
            mostrarMensaje([error.message].flat().join('. '), 'danger');
            return;
        }
        const url = URL.createObjectURL(await respuesta.blob());
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `reporte-estadistico.${formato}`;
        enlace.click();
        URL.revokeObjectURL(url);

        mostrarMensaje('Reporte descargado.', 'success');
    } catch (error) {
        mostrarMensaje('No se pudo descargar el reporte. Intente de nuevo.', 'danger');
    } finally {
        botonExcel.disabled = false;
        botonPdf.disabled = false;
    }
}

//generar el reporte en cualquier momento
const btnGenerarReporte = document.getElementById('btn-generar-reporte');

function cantidadDe(grupo, estado) {
    return grupo?.estados?.find(e => e.estado === estado)?.cantidad ?? 0;
}

function resumenDe(grupo) {
    const aprobados = cantidadDe(grupo, 'aprobado');
    const borrador = cantidadDe(grupo, 'borrador');
    const enviado = cantidadDe(grupo, 'enviado');
    const observaciones = cantidadDe(grupo, 'con_observaciones');
    const pendientes = cantidadDe(grupo, 'sin_iniciar');
    const rechazados = cantidadDe(grupo, 'rechazado');

    return {
        centros: grupo?.total ?? 0,
        aprobados,
        enProceso: borrador + enviado + observaciones,
        pendientes,
        rechazados,
        observaciones
    };
}

formularioReportes.addEventListener('submit', async evento => {
    evento.preventDefault();

    const cantidad = Number(selectPeriodo.value);
    if (!cantidad) {
        selectPeriodo.classList.add('is-invalid');
        mostrarMensaje('Seleccione cuántos períodos desea incluir en el reporte.', 'danger');
        return;
    }
    selectPeriodo.classList.remove('is-invalid');

    const region = selectRegion.value;
    const estado = selectEstado.value;

    btnGenerarReporte.disabled = true;

    try {
        const datos = await FormularioCensal.consultar('/reportes/estadisticos?periodos=' + cantidad);
        const periodos = datos.periodos ?? [];

        let filas = periodos
            .map(item => {
                const grupo = region === ''
                    ? item.nacional
                    : item.regiones?.find(r => r.region === region);

                if (!grupo) {
                    return null;
                }

                const resumen = resumenDe(grupo);
                return {
                    periodo: item.periodo,
                    completo: item.completo,
                    aviso: item.aviso,
                    region,
                    ...resumen
                };
            })
            .filter(Boolean);

        if (estado === 'activo') {
            filas = filas.filter(fila => fila.completo === false);
        } else if (estado === 'cerrado') {
            filas = filas.filter(fila => fila.completo === true);
        }

        const clavesTotales = [
            'centros',
            'aprobados',
            'enProceso',
            'pendientes',
            'rechazados',
            'observaciones'
        ];

        const totales = {};
        clavesTotales.forEach(clave => {
            totales[clave] = filas.reduce((acum, fila) => acum + (fila[clave] ?? 0), 0);
        });

        const enCurso = filas
            .filter(fila => fila.completo === false)
            .map(fila => fila.periodo);

        const reporte = {
            cantidad,
            region: region === '' ? 'Todas las regiones' : region,
            estado,
            filas,
            totales,
            enCurso,
            generado: new Date()
        };

        if (reporte.filas.length === 0) {
            reporteActual = null;
            seccionResultados.classList.add('d-none');
            mostrarMensaje('Ningún período coincide con los filtros elegidos.', 'warning');
            return;
        }

        reporteActual = reporte;
        mostrarReporte(reporte);
        mostrarMensaje('Reporte generado correctamente.', 'success');
    } catch (error) {
        mostrarMensaje(error.message, 'danger');
    } finally {
        btnGenerarReporte.disabled = false;
    }
});

botonExcel.addEventListener('click', () => descargarReporte('xlsx'));
botonPdf.addEventListener('click', () => descargarReporte('pdf'));
botonVolver.addEventListener('click', () => {
    window.location.href = 'inicio.html';
});

//inicio
llenarFiltros();