// RF-11: completar el formulario censal. RF-12: guardarlo como borrador
const formulario = document.getElementById('formulario-censal');
const contenedorSecciones = document.getElementById('secciones');
const estadoPeriodo = document.getElementById('estado-periodo');
const estadoBorrador = document.getElementById('estado-borrador');
const botonBorrador = document.getElementById('btn-borrador');
const botonEnviar = document.getElementById('btn-enviar');
const botonConfirmar = document.getElementById('btn-confirmar');
const botonVolver = document.getElementById('btn-volver');

// Registro del censo de este centro (censoCentro en el backend)
let registroId = null;

const MENSAJES_ESTADO = {
    enviado: 'El censo ya fue enviado y está en revisión.',
    con_observaciones: 'El censo tiene observaciones. Corríjalo en la opción "Corregir censo".',
    aprobado: 'El censo ya fue aprobado.',
    rechazado: 'El censo fue rechazado.'
};

function mostrarEstadoPeriodo(texto, tipo) {
    estadoPeriodo.textContent = texto;
    estadoPeriodo.className = 'alert alert-' + tipo;
}

function mostrarFechaBorrador(fecha) {
    estadoBorrador.textContent = 'Borrador guardado el ' + FormularioCensal.formatearFecha(fecha);
    estadoBorrador.classList.remove('d-none');
}

function bloquearEdicion(bloqueado) {
    FormularioCensal.bloquear(bloqueado);
    botonBorrador.disabled = bloqueado;
    botonEnviar.disabled = bloqueado;
}

function ocuparBotones(ocupado) {
    botonBorrador.disabled = ocupado;
    botonEnviar.disabled = ocupado;
}

async function cargarCenso() {
    try {
        const { censo, formulario: estructura, centro, censoCentro } = await FormularioCensal.consultar('/censos/vigente');
        registroId = censoCentro._id;

        FormularioCensal.mostrarCentro(centro);
        FormularioCensal.dibujar(contenedorSecciones, estructura.secciones, censoCentro.respuestas);
        formulario.classList.remove('d-none');

        if (censoCentro.estado !== 'borrador') {
            mostrarEstadoPeriodo(MENSAJES_ESTADO[censoCentro.estado], 'warning');
            bloquearEdicion(true);
            return;
        }

        mostrarEstadoPeriodo(
            `Período censal ${censo.periodo} activo. Cierra: ${FormularioCensal.formatearFecha(censo.fechaCierre)}`,
            'success'
        );
        if (censoCentro.respuestas.length > 0) mostrarFechaBorrador(censoCentro.ultimaModificacion);
    } catch (error) {
        // Sin periodo activo el backend no entrega el formulario, así que no se puede modificar
        mostrarEstadoPeriodo(error.message + '. No es posible modificar el censo.', 'danger');
    }
}

// Devuelve true si se guardó
async function guardarBorrador() {
    if (!FormularioCensal.validar(false)) {
        FormularioCensal.mostrarMensaje('Revise los campos marcados en rojo.', 'danger');
        return false;
    }

    ocuparBotones(true);
    try {
        const registro = await FormularioCensal.consultar(`/censos-centro/${registroId}/borrador`, {
            method: 'PUT',
            body: JSON.stringify({ respuestas: FormularioCensal.leerRespuestas() })
        });
        mostrarFechaBorrador(registro.ultimaModificacion);
        FormularioCensal.mostrarMensaje('El borrador se guardó correctamente. Puede continuar después.', 'success');
        return true;
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
        return false;
    } finally {
        ocuparBotones(false);
    }
}

async function enviarCenso() {
    // El backend envía lo guardado, por eso primero se guarda
    if (!await guardarBorrador()) return;

    ocuparBotones(true);
    try {
        await FormularioCensal.consultar(`/censos-centro/${registroId}/enviar`, { method: 'POST' });
        bloquearEdicion(true);
        estadoBorrador.classList.add('d-none');
        mostrarEstadoPeriodo(MENSAJES_ESTADO.enviado, 'warning');
        FormularioCensal.mostrarMensaje('El censo se envió correctamente.', 'success');
    } catch (error) {
        ocuparBotones(false);
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

botonBorrador.addEventListener('click', guardarBorrador);

formulario.addEventListener('submit', evento => {
    evento.preventDefault();

    if (!FormularioCensal.validar(true)) {
        FormularioCensal.mostrarMensaje('Complete los campos obligatorios antes de enviar.', 'danger');
        return;
    }
    bootstrap.Modal.getOrCreateInstance('#modal-confirmacion').show();
});

botonConfirmar.addEventListener('click', () => {
    bootstrap.Modal.getOrCreateInstance('#modal-confirmacion').hide();
    enviarCenso();
});

botonVolver.addEventListener('click', () => location.href = 'inicio.html');

cargarCenso();
