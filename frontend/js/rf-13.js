// RF-13: el Director consulta el estado de los censos que ya envió y sus observaciones
const listaCensos = document.getElementById('lista-censos');
const notificacion = document.getElementById('notificacion');

const detalleCenso = document.getElementById('detalle-censo');
const detallePeriodo = document.getElementById('detalle-periodo');
const detalleEstado = document.getElementById('detalle-estado');
const detalleObservaciones = document.getElementById('detalle-observaciones');
const listaObservaciones = document.getElementById('lista-observaciones');
const bloqueInconsistencias = document.getElementById('bloque-inconsistencias');
const listaInconsistencias = document.getElementById('lista-inconsistencias');
const mensajeDetalle = document.getElementById('mensaje-detalle');

const botonVolver = document.getElementById('btn-volver');
const botonCerrarDetalle = document.getElementById('btn-cerrar-detalle');

// Estados del backend con el nombre que ve el Director (decisión del cliente: recibido = enviado)
const ESTADOS = {
    enviado: { texto: 'Recibido', clase: 'estado-recibido', mensaje: 'El censo fue recibido y está pendiente de revisión.' },
    con_observaciones: { texto: 'Con observaciones', clase: 'estado-observaciones', mensaje: '' },
    aprobado: { texto: 'Aprobado', clase: 'estado-aprobado', mensaje: 'El censo fue aprobado correctamente.' },
    rechazado: { texto: 'Rechazado', clase: 'estado-rechazado', mensaje: 'El censo fue rechazado.' }
};

// Registros del centro (uno por período), con el censo del período ya incluido en censoId
let censos = [];

function mostrarNotificacion() {
    const pendientes = censos.filter((censo) => censo.estado === 'con_observaciones').length;
    notificacion.classList.toggle('d-none', pendientes === 0);
    if (pendientes > 0) {
        notificacion.textContent = `Tiene ${pendientes} censo(s) con observaciones pendientes de revisar.`;
    }
}

function mostrarCensos() {
    listaCensos.replaceChildren();

    if (censos.length === 0) {
        const fila = listaCensos.insertRow();
        const celda = fila.insertCell();
        celda.colSpan = 4;
        celda.textContent = 'Todavía no ha enviado ningún censo.';
        return;
    }

    censos.forEach((censo) => {
        const fila = listaCensos.insertRow();
        const estado = ESTADOS[censo.estado];

        fila.insertCell().textContent = censo.censoId.periodo;
        fila.insertCell().textContent = censo.fechaEnvio ? FormularioCensal.formatearFecha(censo.fechaEnvio) : '-';

        const etiqueta = document.createElement('span');
        etiqueta.className = 'estado-etiqueta ' + estado.clase;
        etiqueta.textContent = estado.texto;
        fila.insertCell().appendChild(etiqueta);

        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'btn btn-primary btn-sm btn-detalle';
        boton.textContent = 'Ver detalle';
        boton.dataset.id = censo._id;
        fila.insertCell().appendChild(boton);
    });
}

function agregarItem(lista, texto) {
    const item = document.createElement('li');
    item.textContent = texto;
    lista.appendChild(item);
}

async function mostrarDetalle(censo) {
    const estado = ESTADOS[censo.estado];
    detallePeriodo.textContent = 'Período censal ' + censo.censoId.periodo;
    detalleEstado.textContent = estado.texto;
    detalleObservaciones.classList.add('d-none');
    mensajeDetalle.textContent = estado.mensaje;
    listaObservaciones.replaceChildren();
    listaInconsistencias.replaceChildren();

    try {
        const datos = await FormularioCensal.consultar(`/censos-centro/${censo._id}/observaciones`);

        datos.observaciones.forEach((o) => agregarItem(listaObservaciones, `${o.mensaje} (${FormularioCensal.formatearFecha(o.fecha)})`));
        datos.inconsistencias.forEach((i) => agregarItem(listaInconsistencias, `${i.campoAfectado}: ${i.descripcion}`));

        bloqueInconsistencias.classList.toggle('d-none', datos.inconsistencias.length === 0);
        // Se muestran las observaciones del Técnico si las hay, sin importar el estado
        if (datos.observaciones.length > 0 || datos.inconsistencias.length > 0) {
            detalleObservaciones.classList.remove('d-none');
        }
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }

    detalleCenso.classList.remove('d-none');
    detalleCenso.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function cargarCensos() {
    try {
        censos = await FormularioCensal.consultar('/censos-centro/mis-censos');
        mostrarCensos();
        mostrarNotificacion();
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

// Un solo listener para todos los botones "Ver detalle"
listaCensos.addEventListener('click', (evento) => {
    const boton = evento.target.closest('.btn-detalle');
    if (!boton) {return;}
    mostrarDetalle(censos.find((censo) => censo._id === boton.dataset.id));
});

botonCerrarDetalle.addEventListener('click', () => {
    detalleCenso.classList.add('d-none');
});

botonVolver.addEventListener('click', () => {
    window.location.href = 'inicio.html';
});

cargarCensos();
