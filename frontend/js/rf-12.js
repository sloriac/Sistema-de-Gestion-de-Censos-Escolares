// RF-12: guardar el formulario censal como borrador

const formulario = document.getElementById('formulario-censal');
const contenedorSecciones = document.getElementById('secciones');
const estadoPeriodo = document.getElementById('estado-periodo');
const estadoBorrador = document.getElementById('estado-borrador');
const botonBorrador = document.getElementById('btn-borrador');
const botonIrEnviar = document.getElementById('btn-ir-enviar');
const botonVolver = document.getElementById('btn-volver');

let registroId = null;

const MENSAJES_ESTADO = {
    enviado: 'El censo ya fue enviado y está en revisión. No se puede modificar el borrador.',
    con_observaciones: 'El censo tiene observaciones. Corríjalo en la opción "Corregir censo".',
    aprobado: 'El censo ya fue aprobado.',
    rechazado: 'El censo fue rechazado.'
};

function mostrarEstadoPeriodo(texto, tipo) {
    estadoPeriodo.textContent = texto;
    estadoPeriodo.className = 'alert alert-' + tipo;
}

function mostrarFechaBorrador(fecha) {
    estadoBorrador.textContent =
        'Borrador guardado el ' + FormularioCensal.formatearFecha(fecha);

    estadoBorrador.classList.remove('d-none');
}

function ocuparBotones(ocupado) {
    botonBorrador.disabled = ocupado;
    botonIrEnviar.disabled = ocupado;
}

async function cargarCenso() {
    try {
        const {
            censo,
            formulario: estructura,
            centro,
            censoCentro
        } = await FormularioCensal.consultar('/censos/vigente');

        registroId = censoCentro._id;

        FormularioCensal.mostrarCentro(centro);

        FormularioCensal.dibujar(
            contenedorSecciones,
            estructura.secciones,
            censoCentro.respuestas || []
        );

        if (censoCentro.estado !== 'borrador') {
            formulario.classList.add('d-none');

            mostrarEstadoPeriodo(
                MENSAJES_ESTADO[censoCentro.estado] ||
                'El censo no se encuentra disponible para editar.',
                'warning'
            );

            ocuparBotones(true);
            return;
        }

        formulario.classList.remove('d-none');

        mostrarEstadoPeriodo(
            `Período censal ${censo.periodo} activo. Cierra: ` +
            FormularioCensal.formatearFecha(censo.fechaCierre),
            'success'
        );

        if (censoCentro.respuestas && censoCentro.respuestas.length > 0) {
            mostrarFechaBorrador(censoCentro.ultimaModificacion);
        }

    } catch (error) {
        formulario.classList.add('d-none');

        mostrarEstadoPeriodo(
            error.message + '. No es posible modificar el borrador.',
            'danger'
        );
    }
}

// Guarda las respuestas del formulario
async function guardarBorrador() {
    if (!FormularioCensal.validar(false)) {
        FormularioCensal.mostrarMensaje(
            'Revise los campos marcados en rojo.',
            'danger'
        );
        return false;
    }

    ocuparBotones(true);

    try {
        const registro = await FormularioCensal.consultar(
            `/censos-centro/${registroId}/borrador`,
            {
                method: 'PUT',
                body: JSON.stringify({
                    respuestas: FormularioCensal.leerRespuestas()
                })
            }
        );

        mostrarFechaBorrador(registro.ultimaModificacion);

        FormularioCensal.mostrarMensaje(
            'El borrador se guardó correctamente. Puede continuar después.',
            'success'
        );

        return true;

    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
        return false;

    } finally {
        ocuparBotones(false);
    }
}

// Guardar borrador
formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    await guardarBorrador();
});

// Guarda primero y luego pasa a la pantalla de envío RF-11
botonIrEnviar.addEventListener('click', async () => {
    if (await guardarBorrador()) {
        location.href = 'rf-11.html';
    }
});

// Regresar al menú principal
botonVolver.addEventListener('click', () => {
    location.href = 'inicio.html';
});

// Inicializar pantalla
cargarCenso();
