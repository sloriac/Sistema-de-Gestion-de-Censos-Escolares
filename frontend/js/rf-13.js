// RF-13: consultar el estado de los censos enviados
const listaCensos = document.getElementById('lista-censos');
const notificacion = document.getElementById('notificacion');

const detalleCenso = document.getElementById('detalle-censo');
const detallePeriodo = document.getElementById('detalle-periodo');
const detalleEstado = document.getElementById('detalle-estado');

const detalleObservaciones = document.getElementById('detalle-observaciones');
const listaObservaciones = document.getElementById('lista-observaciones');
const listaInconsistencias = document.getElementById('lista-inconsistencias');

const mensajeDetalle = document.getElementById('mensaje-detalle');

const botonVolver = document.getElementById('btn-volver');
const botonCerrarDetalle = document.getElementById('btn-cerrar-detalle');
const botonCorregir = document.getElementById('btn-corregir');

const nombresEstados = {
    enviado: 'Recibido',
    con_observaciones: 'Con observaciones',
    aprobado: 'Aprobado',
    rechazado: 'Rechazado'
};

function obtenerClaseEstado(estado) {
    if (estado === 'enviado') {
        return 'estado-recibido';
    }

    if (estado === 'con_observaciones') {
        return 'estado-observaciones';
    }

    if (estado === 'aprobado') {
        return 'estado-aprobado';
    }

    return 'estado-rechazado';
}

function formatearFecha(fecha) {
    if (!fecha) {
        return 'No disponible';
    }

    const fechaConvertida = new Date(fecha);

    if (isNaN(fechaConvertida.getTime())) {
        return 'No disponible';
    }

    return fechaConvertida.toLocaleDateString('es-CR');
}

function mostrarMensaje(texto, tipo) {
    notificacion.textContent = texto;
    notificacion.className = 'alert alert-' + tipo;
}

function limpiarNotificacion() {
    notificacion.textContent = '';
    notificacion.className = 'alert d-none';
}

function agregarElemento(lista, texto) {
    const elemento = document.createElement('li');
    elemento.className = 'list-group-item';
    elemento.textContent = texto;
    lista.appendChild(elemento);
}

// Consulta los censos enviados del centro educativo
async function cargarCensos() {
    listaCensos.replaceChildren();
    limpiarNotificacion();

    try {
        const respuesta = await Sesion.pedir('/censos-centro/mis-censos');

        if (!respuesta.ok) {
            const error = await respuesta.json();
            throw new Error(error.message || 'No se pudieron consultar los censos.');
        }

        const censos = await respuesta.json();

        if (!Array.isArray(censos) || censos.length === 0) {
            mostrarMensaje('No hay censos enviados para consultar.', 'info');
            return;
        }

        let cantidadObservaciones = 0;

        censos.forEach(censo => {
            const periodo = censo.censoId?.periodo || 'No disponible';

            if (censo.estado === 'con_observaciones') {
                cantidadObservaciones++;
            }

            const fila = document.createElement('tr');

            const columnaPeriodo = document.createElement('td');
            columnaPeriodo.textContent = periodo;

            const columnaFecha = document.createElement('td');
            columnaFecha.textContent = formatearFecha(censo.fechaEnvio);

            const columnaEstado = document.createElement('td');

            const etiquetaEstado = document.createElement('span');
            etiquetaEstado.className =
                'estado-etiqueta ' + obtenerClaseEstado(censo.estado);

            etiquetaEstado.textContent =
                nombresEstados[censo.estado] || censo.estado;

            columnaEstado.appendChild(etiquetaEstado);

            const columnaAccion = document.createElement('td');

            const botonDetalle = document.createElement('button');
            botonDetalle.type = 'button';
            botonDetalle.className = 'btn btn-primary btn-sm';
            botonDetalle.textContent = 'Ver detalle';

            botonDetalle.addEventListener('click', () => {
                mostrarDetalle(censo);
            });

            columnaAccion.appendChild(botonDetalle);

            fila.appendChild(columnaPeriodo);
            fila.appendChild(columnaFecha);
            fila.appendChild(columnaEstado);
            fila.appendChild(columnaAccion);

            listaCensos.appendChild(fila);
        });

        if (cantidadObservaciones > 0) {
            mostrarMensaje(
                'Tiene ' + cantidadObservaciones +
                ' censo(s) con observaciones pendientes de revisar.',
                'warning'
            );
        }

    } catch (error) {
        mostrarMensaje(error.message, 'danger');
    }
}

// Consulta el detalle de observaciones e inconsistencias de un censo
async function mostrarDetalle(censo) {
    detallePeriodo.textContent =
        'Período censal ' + (censo.censoId?.periodo || 'No disponible');

    detalleEstado.textContent =
        nombresEstados[censo.estado] || censo.estado;

    listaObservaciones.replaceChildren();
    listaInconsistencias.replaceChildren();

    detalleObservaciones.classList.add('d-none');
    botonCorregir.classList.add('d-none');
    mensajeDetalle.textContent = 'Cargando detalle...';

    detalleCenso.classList.remove('d-none');

    try {
        const respuesta = await Sesion.pedir(
            '/censos-centro/' + encodeURIComponent(censo._id) + '/observaciones'
        );

        if (!respuesta.ok) {
            const error = await respuesta.json();
            throw new Error(error.message || 'No se pudo consultar el detalle.');
        }

        const detalle = await respuesta.json();

        mensajeDetalle.textContent = '';

        const observaciones = Array.isArray(detalle.observaciones)
            ? detalle.observaciones
            : [];

        const inconsistencias = Array.isArray(detalle.inconsistencias)
            ? detalle.inconsistencias
            : [];

        if (observaciones.length > 0 || inconsistencias.length > 0) {
            detalleObservaciones.classList.remove('d-none');
        }

        observaciones.forEach(observacion => {
            const fecha = formatearFecha(observacion.fecha);
            agregarElemento(
                listaObservaciones,
                fecha + ': ' + (observacion.mensaje || 'Sin descripción')
            );
        });

        inconsistencias.forEach(inconsistencia => {
            const texto =
                (inconsistencia.campoAfectado || 'Campo no especificado') +
                ': ' +
                (inconsistencia.descripcion || 'Sin descripción') +
                ' - Estado: ' +
                (inconsistencia.estado || 'No disponible');

            agregarElemento(listaInconsistencias, texto);
        });

        if (censo.estado === 'con_observaciones') {
            const fechaCierre = censo.censoId?.fechaCierre;
            const periodoAbierto =
                fechaCierre && new Date(fechaCierre).getTime() >= Date.now();

            if (periodoAbierto) {
                botonCorregir.classList.remove('d-none');
            }

            if (!periodoAbierto) {
                mensajeDetalle.textContent =
                    'El período censal ya cerró. No es posible corregir este censo.';
            }
        } else if (censo.estado === 'rechazado') {
            mensajeDetalle.textContent =
                'El censo fue rechazado. Revise el motivo indicado en las observaciones.';
        } else if (censo.estado === 'aprobado') {
            mensajeDetalle.textContent =
                'El censo fue aprobado correctamente.';
        } else if (censo.estado === 'enviado') {
            mensajeDetalle.textContent =
                'El censo fue recibido y está pendiente de revisión.';
        }

    } catch (error) {
        mensajeDetalle.textContent = error.message;
    }

    detalleCenso.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

botonCerrarDetalle.addEventListener('click', () => {
    detalleCenso.classList.add('d-none');
});

botonCorregir.addEventListener('click', () => {
    location.href = 'rf-14.html';
});

botonVolver.addEventListener('click', () => {
    location.href = 'inicio.html';
});

// Cargar los censos al abrir la pantalla
cargarCensos();
