// RF-14: corregir y reenviar un censo con observaciones

const formulario = document.getElementById('formulario-censal');
const contenedorSecciones = document.getElementById('secciones');
const estadoPeriodo = document.getElementById('estado-periodo');
const estadoBorrador = document.getElementById('estado-borrador');
const panelObservaciones = document.getElementById('panel-observaciones');
const listaObservaciones = document.getElementById('lista-observaciones');
const botonGuardar = document.getElementById('btn-borrador');
const botonReenviar = document.getElementById('btn-enviar');
const botonConfirmar = document.getElementById('btn-confirmar');
const botonVolver = document.getElementById('btn-volver');

let registroId = null;

function mostrarEstadoPeriodo(texto, tipo) {
    estadoPeriodo.textContent = texto;
    estadoPeriodo.className = 'alert alert-' + tipo;
}

function ocuparBotones(ocupado) {
    botonGuardar.disabled = ocupado;
    botonReenviar.disabled = ocupado;
}

function agregarObservacion(texto) {
    const elemento = document.createElement('li');
    elemento.className = 'list-group-item';
    elemento.textContent = texto;
    listaObservaciones.appendChild(elemento);
}

// Muestra las observaciones generales y las inconsistencias pendientes
function mostrarObservaciones({ observaciones, inconsistencias }) {
    listaObservaciones.replaceChildren();

    observaciones.forEach(({ mensaje, fecha }) => {
        agregarObservacion(
            `${FormularioCensal.formatearFecha(fecha)}: ${mensaje}`
        );
    });

    inconsistencias
        .filter(inconsistencia => inconsistencia.estado === 'pendiente')
        .forEach(({ campoAfectado, descripcion }) => {
            agregarObservacion(`${campoAfectado}: ${descripcion}`);
            FormularioCensal.marcarCampo(campoAfectado, descripcion);
        });

    panelObservaciones.classList.remove('d-none');
}

// Carga el censo que necesita correcciones
async function cargarCenso() {
    try {
        const {
            censo,
            formulario: estructura,
            centro,
            censoCentro
        } = await FormularioCensal.consultar('/censos/vigente');

        registroId = censoCentro._id;

        if (censoCentro.estado !== 'con_observaciones') {
            mostrarEstadoPeriodo(
                'No tiene un censo con observaciones por corregir en este período.',
                'info'
            );
            return;
        }

        FormularioCensal.mostrarCentro(centro);

        FormularioCensal.dibujar(
            contenedorSecciones,
            estructura.secciones,
            censoCentro.respuestas
        );

        const datosObservaciones = await FormularioCensal.consultar(
            `/censos-centro/${registroId}/observaciones`
        );

        mostrarObservaciones(datosObservaciones);

        formulario.classList.remove('d-none');

        mostrarEstadoPeriodo(
            'Corrija y reenvíe el censo. Si no lo hace a tiempo quedará invalidado. ' +
            `Cierra: ${FormularioCensal.formatearFecha(censo.fechaCierre)}`,
            'warning'
        );

    } catch (error) {
        mostrarEstadoPeriodo(
            error.message +
            '. Solo se puede corregir durante un período activo; ' +
            'los censos que no se corrigieron a tiempo quedan invalidados.',
            'danger'
        );
    }
}

// Guarda los cambios realizados en el formulario
async function guardarCambios() {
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
            `/censos-centro/${registroId}/corregir`,
            {
                method: 'PUT',
                body: JSON.stringify({
                    respuestas: FormularioCensal.leerRespuestas()
                })
            }
        );

        estadoBorrador.textContent =
            'Cambios guardados el ' +
            FormularioCensal.formatearFecha(registro.ultimaModificacion) +
            '. Falta reenviar el censo.';

        estadoBorrador.classList.remove('d-none');

        FormularioCensal.mostrarMensaje(
            'Los cambios se guardaron correctamente.',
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

// Reenvía el censo al Técnico de la DAE
async function reenviarCenso() {
    if (!await guardarCambios()) {
        return;
    }

    ocuparBotones(true);

    try {
        await FormularioCensal.consultar(
            `/censos-centro/${registroId}/reenviar`,
            { method: 'POST' }
        );

        FormularioCensal.bloquear(true);

        estadoBorrador.classList.add('d-none');

        mostrarEstadoPeriodo(
            'El censo fue reenviado y está nuevamente en revisión.',
            'success'
        );

        FormularioCensal.mostrarMensaje(
            'Censo reenviado al Técnico de la DAE.',
            'success'
        );

    } catch (error) {
        ocuparBotones(false);
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

// Guardar cambios
botonGuardar.addEventListener('click', guardarCambios);

// Validar y mostrar la confirmación antes de reenviar
formulario.addEventListener('submit', evento => {
    evento.preventDefault();

    if (!FormularioCensal.validar(true)) {
        FormularioCensal.mostrarMensaje(
            'Complete los campos obligatorios antes de reenviar.',
            'danger'
        );
        return;
    }

    const modal = document.getElementById('modal-confirmacion');
    bootstrap.Modal.getOrCreateInstance(modal).show();
});

// Confirmar el reenvío
botonConfirmar.addEventListener('click', () => {
    const modal = document.getElementById('modal-confirmacion');
    bootstrap.Modal.getOrCreateInstance(modal).hide();

    reenviarCenso();
});

// Volver al menú principal
botonVolver.addEventListener('click', () => {
    location.href = 'inicio.html';
});

// Inicializar pantalla
cargarCenso();