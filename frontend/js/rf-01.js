// RF-01: la Jefatura DAE crea y configura la estructura de un formulario censal.
// Flujo: se arma en pantalla -> "Guardar Borrador" (POST o PUT) -> "Continuar" (guarda y lo envía a aprobación).

const inputNombreFormulario = document.getElementById("nombre-formulario");
const inputNombreCampo = document.getElementById("nombre-campo");
const inputTipoCampo = document.getElementById("tipo-campo");
const inputObligatorioCampoSi = document.getElementById("obligatorio-si");
const inputObligatorioCampoNo = document.getElementById("obligatorio-no");
const inputEsPlantilla = document.getElementById("guardar-plantilla");
const inputAgregarCampo = document.getElementById("btn-confirmar-campo");
const inputAgregarSeccion = document.getElementById("btn-confirmar-seccion");
const inputNombreSeccion = document.getElementById("nombre-seccion");
const botonAgregarSeccion = document.getElementById("btn-agregar-seccion");

const elementoFormulario = document.querySelector('form');
const acordionSecciones = document.getElementById('acordion-secciones');
const selectExistente = document.getElementById('formulario-existente');
const botonAbrir = document.getElementById('btn-abrir-formulario');
const botonNuevo = document.getElementById('btn-nuevo-formulario');
const botonGuardarBorrador = document.getElementById('btn-guardar-borrador');
const botonContinuar = document.getElementById('btn-continuar');
const botonVolver = document.getElementById('btn-volver');
const avisoRechazo = document.getElementById('aviso-rechazo');
const mensajeExito = document.getElementById('mensaje-exito');
const mensajeServidor = document.getElementById('mensaje');

const NOMBRES_TIPO = {texto: 'Texto', numero: 'Número', fecha: 'Fecha', seleccion: 'Selección'};
const NOMBRES_ESTADO = {borrador: 'Borrador', pendiente: 'Pendiente de aprobación', aprobado: 'Aprobado', rechazado: 'Rechazado'};
// Solo estos estados se pueden seguir editando (lo mismo que permite el backend)
const ESTADOS_EDITABLES = ['borrador', 'rechazado'];

// Lo que se está armando en pantalla.
// id: _id del formulario en el backend (null mientras no se haya guardado)
// Los campos usan los mismos nombres que el backend: nombreCampo, tipoDato y obligatorio
let formulario = null;
let siguienteIdSeccion = 1;
// Respuesta de GET /formularios: sirve para llenar la lista de "Formularios guardados"
let formulariosGuardados = [];
let seccionActivaId = null;

const modalCampo = new bootstrap.Modal(document.getElementById('modal-campo'));
const modalSeccion = new bootstrap.Modal(document.getElementById('modal-seccion'));

// ---------- Estado del formulario en pantalla ----------

// El id de la sección es solo local: sirve para identificar su panel en el acordeón
function crearSeccion(nombre, campos = []) {
    return {id: siguienteIdSeccion++, nombre, campos};
}

// Formulario nuevo: las dos secciones del prototipo
function crearFormularioVacio() {
    return {
        id: null,
        secciones: [crearSeccion('Información del centro'), crearSeccion('Matrícula')]
    };
}

function buscarSeccion(idSeccion) {
    return formulario.secciones.find((s) => s.id === idSeccion);
}

//Crea los campos de una seccion usando el template
function crearCampos(seccion) {
    const lista = document.getElementById('lista-campos-' + seccion.id);
    lista.replaceChildren();
    seccion.campos.forEach((campo, indice) => {
        const copia = document.getElementById('plantilla-campo').content.cloneNode(true);
        copia.querySelector('.nombre-campo').textContent = campo.nombreCampo;
        copia.querySelector('.tipo-campo').textContent = NOMBRES_TIPO[campo.tipoDato];
        copia.querySelector('.obligatorio-campo').textContent = campo.obligatorio ? 'Obligatorio' : 'Opcional';

        const botonQuitar = copia.querySelector('.btn-quitar-campo');
        botonQuitar.dataset.seccionId = seccion.id;
        botonQuitar.dataset.indice = indice;
        botonQuitar.setAttribute('aria-label', `Quitar el campo ${campo.nombreCampo}`);

        lista.appendChild(copia);
    });
}

// posicion: lugar de la sección en el formulario (empieza en 0). abierta: si se muestra desplegada
function dibujarSeccion(seccion, posicion, abierta) {
    const copia = document.getElementById('plantilla-seccion').content.cloneNode(true);

    const boton = copia.querySelector('.boton-seccion');
    const panel = copia.querySelector('.panel-seccion');

    panel.id = 'seccion' + seccion.id;
    boton.dataset.bsTarget = '#seccion' + seccion.id;
    boton.setAttribute('aria-controls', 'seccion' + seccion.id);
    boton.textContent = `${posicion + 1}. ${seccion.nombre}`;
    if (abierta) {
        boton.classList.remove('collapsed');
        boton.setAttribute('aria-expanded', 'true');
        panel.classList.add('show');
    }

    copia.querySelector('.leyenda-seccion').textContent = seccion.nombre;
    copia.querySelector('.lista-campos').id = 'lista-campos-' + seccion.id;
    copia.querySelector('.btn-agregar-campo').dataset.seccionId = seccion.id;
    copia.querySelector('.btn-quitar-seccion').dataset.seccionId = seccion.id;

    acordionSecciones.appendChild(copia);
    crearCampos(seccion);
}

// Vuelve a dibujar todas las secciones (al abrir un formulario o quitar una sección)
function dibujarSecciones() {
    acordionSecciones.replaceChildren();
    formulario.secciones.forEach((seccion, posicion) => dibujarSeccion(seccion, posicion, posicion === 0));
}

//Funciones de validacion
function validarNombreFormulario(nombreFormulario) {
    if (nombreFormulario === '') {return 'El nombre del formulario no puede estar vacio';}
    if (nombreFormulario.length < 5) {return 'El nombre del formulario debe tener al menos 5 caracteres';}
    return '';
}

function validarNombreCampo(nombre, seccion) {
    if (nombre === '') {return 'Escriba el nombre del campo. Ejemplo: Cantidad de estudiantes';}
    if (nombre.length < 3) {return 'El nombre debe tener al menos 3 caracteres';}
    const repetido = seccion.campos.some((c) => c.nombreCampo.toLowerCase() === nombre.toLowerCase());
    if (repetido) {return 'Ya existe un campo con ese nombre en la seccion.';}
    return '';
}

function validarTipoCampo(tipo) {
    if (tipo === '') {return 'Seleccione un tipo de dato. Ejemplo: Texto';}
    return '';
}

function validarObligatorio(marcado) {
    if (marcado === null) {return 'Seleccione una de las 2 opciones, Si o No'}
    return '';
}

function validarNombreSeccion(nombreSeccion, formulario) {
    if (nombreSeccion === '') {return 'Escriba el nombre de la seccion. Ejemplo: Oferta Educativa';}
    if (nombreSeccion.length < 5) {return 'El nombre debe tener al menos 5 caracteres';}
    const repetido = formulario.secciones.some((s) => s.nombre.toLowerCase() === nombreSeccion.toLowerCase());
    if (repetido) {return 'Ya existe una seccion con ese nombre en el formulario.';}
    return '';
}

function validarSecciones(secciones) {
    if (secciones.length === 0) {return 'Debe haber al menos una seccion';}
    return '';
}

function validarCampos(campos) {
    if (campos.length === 0) {
        return 'Una seccion no puede estar vacia, llenela con al menos un campo';
    }

    //Recorrer el arreglo campos
    for (const campo of campos) {
        if (!campo.nombreCampo || campo.nombreCampo.trim() === '') {
            return 'El nombre del campo tiene que tener al menos un caracter';
        }
        if (!Object.keys(NOMBRES_TIPO).includes(campo.tipoDato)) {
            return 'El tipo de campo no es valido, seleccione uno de los brindados';
        }
        if (typeof campo.obligatorio !== 'boolean') {
            return 'La propiedad obligatorio debe ser binaria';
        }
    }

    //Si no hay errores
    return '';
}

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

function limpiarValidacionNombre() {
    inputNombreFormulario.classList.remove('is-valid', 'is-invalid');
    document.getElementById('error-nombre-formulario').textContent = '';
}

// Valida todo el formulario para "Continuar". Devuelve la lista de errores
function validarFormulario() {
    const errores = [];

    const errorNombreFormulario = validarNombreFormulario(inputNombreFormulario.value.trim());
    if (errorNombreFormulario !== '') {
        resaltarError(inputNombreFormulario, errorNombreFormulario);
        errores.push(errorNombreFormulario);
    } else {resaltarExito(inputNombreFormulario);}

    const errorSecciones = validarSecciones(formulario.secciones);
    if (errorSecciones !== '') {errores.push(errorSecciones);}

    for (const seccion of formulario.secciones) {
        const errorCampos = validarCampos(seccion.campos);
        if (errorCampos !== '') {errores.push(`Seccion "${seccion.nombre}": ${errorCampos}`);}
    }
    return errores;
}

function mostrarErrores(errores) {
    const lista = document.getElementById('total-errores');
    lista.replaceChildren();
    errores.forEach((mensaje) => {
        const item = document.createElement('li');
        item.textContent = mensaje;
        lista.appendChild(item);
    });
}

// Oculta los mensajes de la acción anterior
function ocultarMensajes() {
    mensajeExito.classList.add('d-none');
    mensajeServidor.classList.add('d-none');
    mostrarErrores([]);
}

function mostrarExito(texto) {
    mensajeExito.textContent = texto;
    mensajeExito.classList.remove('d-none');
    mensajeExito.scrollIntoView({behavior: 'smooth', block: 'nearest'});
}

// Mientras se espera al servidor no se puede volver a presionar
function ocuparBotones(ocupado) {
    botonGuardarBorrador.disabled = ocupado;
    botonContinuar.disabled = ocupado;
}

// ---------- Formularios guardados (borradores, rechazados y plantillas) ----------

function crearGrupo(titulo, lista) {
    const grupo = document.createElement('optgroup');
    grupo.label = titulo;
    lista.forEach((f) => {
        grupo.appendChild(new Option(`${f.nombre} (${NOMBRES_ESTADO[f.estado]})`, f._id));
    });
    return grupo;
}

// Llena el selector. conservar: id que debe quedar seleccionado (el que se acaba de guardar)
async function cargarFormulariosGuardados(conservar = '') {
    try {
        formulariosGuardados = await FormularioCensal.consultar('/formularios');
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
        return;
    }

    const editables = formulariosGuardados.filter((f) => ESTADOS_EDITABLES.includes(f.estado));
    // Una plantilla aprobada no se edita: se abre una copia
    const plantillas = formulariosGuardados.filter((f) => f.esPlantilla && !ESTADOS_EDITABLES.includes(f.estado));

    selectExistente.replaceChildren(new Option('Seleccione un formulario', ''));
    if (editables.length > 0) {selectExistente.appendChild(crearGrupo('Continuar editando', editables));}
    if (plantillas.length > 0) {selectExistente.appendChild(crearGrupo('Plantillas (se abre una copia)', plantillas));}
    selectExistente.value = conservar;
}

// Pone un formulario del backend en pantalla
function mostrarFormularioGuardado(guardado) {
    const editable = ESTADOS_EDITABLES.includes(guardado.estado);

    // Si se puede editar se conserva su id (se actualiza con PUT). Si no, es una copia nueva
    formulario = {
        id: editable ? guardado._id : null,
        secciones: guardado.secciones.map((s) => crearSeccion(
            s.nombre,
            s.campos.map((c) => ({nombreCampo: c.nombreCampo, tipoDato: c.tipoDato, obligatorio: c.obligatorio}))
        ))
    };
    inputNombreFormulario.value = editable ? guardado.nombre : `${guardado.nombre} (copia)`;
    inputEsPlantilla.checked = editable ? guardado.esPlantilla : false;
    limpiarValidacionNombre();
    dibujarSecciones();

    avisoRechazo.classList.add('d-none');
    if (guardado.estado === 'rechazado') {
        avisoRechazo.textContent = `La Jefatura rechazó este formulario. Motivo: ${guardado.motivoRechazo}`;
        avisoRechazo.classList.remove('d-none');
    }
}

function empezarFormularioNuevo() {
    siguienteIdSeccion = 1;
    formulario = crearFormularioVacio();
    inputNombreFormulario.value = '';
    inputEsPlantilla.checked = false;
    limpiarValidacionNombre();
    avisoRechazo.classList.add('d-none');
    selectExistente.value = '';
    dibujarSecciones();
}

// ---------- Guardar en el backend ----------

//Estructura del formulario que se envia al backend (solo los datos que acepta su DTO)
function obtenerEstructura() {
    return {
        nombre: inputNombreFormulario.value.trim(),
        esPlantilla: inputEsPlantilla.checked,
        secciones: formulario.secciones.map((s) => ({
            nombre: s.nombre,
            campos: s.campos.map((c) => ({
                nombreCampo: c.nombreCampo,
                tipoDato: c.tipoDato,
                obligatorio: c.obligatorio
            }))
        }))
    };
}

// Crea el formulario (POST) o lo actualiza (PUT) si ya se había guardado. Devuelve lo guardado
async function guardarFormulario() {
    const existe = formulario.id !== null;
    const guardado = await FormularioCensal.consultar(existe ? `/formularios/${formulario.id}` : '/formularios', {
        method: existe ? 'PUT' : 'POST',
        body: JSON.stringify(obtenerEstructura())
    });
    formulario.id = guardado._id;
    return guardado;
}

async function guardarBorrador() {
    ocultarMensajes();

    // Un borrador puede estar incompleto, pero necesita nombre
    const errorNombre = validarNombreFormulario(inputNombreFormulario.value.trim());
    if (errorNombre !== '') {
        resaltarError(inputNombreFormulario, errorNombre);
        return;
    }
    resaltarExito(inputNombreFormulario);

    ocuparBotones(true);
    try {
        const guardado = await guardarFormulario();
        await cargarFormulariosGuardados(guardado._id);
        mostrarExito('El borrador se guardó correctamente. Puede continuar después.');
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    } finally {
        ocuparBotones(false);
    }
}

// "Continuar": valida, guarda y envía el formulario a aprobación
async function enviarAAprobacion(evento) {
    evento.preventDefault();
    ocultarMensajes();

    const errores = validarFormulario();
    mostrarErrores(errores);
    if (errores.length > 0) {return;}

    ocuparBotones(true);
    try {
        const guardado = await guardarFormulario();
        // El backend vuelve a revisar la estructura y lo pasa a "pendiente"
        await FormularioCensal.consultar(`/formularios/${guardado._id}/validar`, {method: 'POST'});

        empezarFormularioNuevo();
        await cargarFormulariosGuardados();
        mostrarExito(`El formulario "${guardado.nombre}" quedó pendiente de aprobación. Puede revisarlo en "Aprobar formularios".`);
    } catch (error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
        await cargarFormulariosGuardados(formulario.id ?? '');
    } finally {
        ocuparBotones(false);
    }
}

// ---------- Eventos ----------

//Escuchadores de los botones de las secciones y de los campos
document.addEventListener('click', (evento) => {

    //Cuando se presiona "Agregar Campo"
    const botonCampo = evento.target.closest('.btn-agregar-campo');
    if (botonCampo) {
        seccionActivaId = Number(botonCampo.dataset.seccionId);

        //Limpiar el formulario
        inputNombreCampo.value = '';
        inputTipoCampo.value = '';
        inputObligatorioCampoSi.checked = false;
        inputObligatorioCampoNo.checked = false;

        //Limpia los campos del modal y los errores
        inputNombreCampo.classList.remove('is-valid');
        inputNombreCampo.classList.remove('is-invalid');
        inputTipoCampo.classList.remove('is-valid');
        inputTipoCampo.classList.remove('is-invalid');
        document.getElementById('error-obligatorio').textContent = '';
        document.getElementById('error-nombre-campo').textContent = '';
        document.getElementById('error-tipo-campo').textContent = '';

        modalCampo.show();
        return;
    }

    //Cuando se presiona "Quitar" en un campo
    const botonQuitarCampo = evento.target.closest('.btn-quitar-campo');
    if (botonQuitarCampo) {
        const seccion = buscarSeccion(Number(botonQuitarCampo.dataset.seccionId));
        seccion.campos.splice(Number(botonQuitarCampo.dataset.indice), 1);
        crearCampos(seccion);
        return;
    }

    //Cuando se presiona "Quitar sección"
    const botonQuitarSeccion = evento.target.closest('.btn-quitar-seccion');
    if (botonQuitarSeccion) {
        const idSeccion = Number(botonQuitarSeccion.dataset.seccionId);
        formulario.secciones = formulario.secciones.filter((s) => s.id !== idSeccion);
        dibujarSecciones();
    }
});

//Cuando se presiona agregar en el modal de campo
inputAgregarCampo.addEventListener('click', () => {
    const seccion = buscarSeccion(seccionActivaId);

    const nombre = inputNombreCampo.value.trim();
    const tipo = inputTipoCampo.value;
    const marcado = document.querySelector('input[name="obligatorio"]:checked');

    const errorNombre = validarNombreCampo(nombre, seccion);
    const errorTipo = validarTipoCampo(tipo);
    const errorObligatorio = validarObligatorio(marcado);

    if (errorNombre !== '') {resaltarError(inputNombreCampo, errorNombre);}
    else {resaltarExito(inputNombreCampo);}

    if (errorTipo !== '') {resaltarError(inputTipoCampo, errorTipo);}
    else {resaltarExito(inputTipoCampo);}

    document.getElementById('error-obligatorio').textContent = errorObligatorio;

    if (errorNombre !== '' || errorTipo !== '' || errorObligatorio !== '') return;

    seccion.campos.push({nombreCampo: nombre, tipoDato: tipo, obligatorio: marcado.value === 'si'});
    crearCampos(seccion);
    modalCampo.hide();
});

botonAgregarSeccion.addEventListener('click', () => {

    //Limpiar el formulario
    inputNombreSeccion.value = '';

    //Limpia los campos del modal y los errores
    inputNombreSeccion.classList.remove('is-valid');
    inputNombreSeccion.classList.remove('is-invalid');
    document.getElementById('error-nombre-seccion').textContent = '';

    modalSeccion.show();
});

//Cuando se presiona agregar en el modal de seccion
inputAgregarSeccion.addEventListener('click', () => {

    const nombre = inputNombreSeccion.value.trim();
    const errorNombre = validarNombreSeccion(nombre, formulario);

    if (errorNombre !== '') {
        resaltarError(inputNombreSeccion, errorNombre);
        return;
    }
    resaltarExito(inputNombreSeccion);

    const nuevaSeccion = crearSeccion(nombre);
    formulario.secciones.push(nuevaSeccion);
    // La sección nueva se muestra desplegada
    dibujarSeccion(nuevaSeccion, formulario.secciones.length - 1, true);

    modalSeccion.hide();
});

botonGuardarBorrador.addEventListener('click', guardarBorrador);
elementoFormulario.addEventListener('submit', enviarAAprobacion);

botonAbrir.addEventListener('click', () => {
    ocultarMensajes();
    const guardado = formulariosGuardados.find((f) => f._id === selectExistente.value);
    if (!guardado) {
        FormularioCensal.mostrarMensaje('Seleccione un formulario de la lista.', 'warning');
        return;
    }
    mostrarFormularioGuardado(guardado);
});

botonNuevo.addEventListener('click', () => {
    ocultarMensajes();
    empezarFormularioNuevo();
});

botonVolver.addEventListener('click', () => {
    window.location.href = 'inicio.html';
});

// ---------- Inicio ----------
empezarFormularioNuevo();
cargarFormulariosGuardados();
