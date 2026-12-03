const inputNombre = document.getElementById('nombre-colaborador');
const inputCorreo = document.getElementById('correo');
const inputRol = document.getElementById('rol');
const inputEstado = document.getElementById('estado');
const formulario = document.querySelector('form');
const tablaColaboradores = document.getElementById('tabla-colaboradores');
const plantillaFila = document.getElementById('plantilla-fila');
const inputContrasena = document.getElementById('contrasena');
const inputZona = document.getElementById('zona');
const grupoZona = document.getElementById('grupo-zona');
const botonVolver = document.getElementById('btn-volver');
const inputCentro = document.getElementById('centro');
const grupoCentro = document.getElementById('grupo-centro');
const inputCentros = document.getElementById('centros');
const grupoCentros = document.getElementById('grupo-centros');

const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+( [A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/;
const REGEX_CORREO = /^[a-z0-9._-]+@mep\.go\.cr$/i;
const ROLES_PERMITIDOS = ['Tecnico DAE', 'Director', 'Supervisor'];
const ESTADOS_PERMITIDOS = ['false', 'true'];

//Guardar los colaboradores registrados, para la validacion del correo
let colaboradores = [];
//Centros educativos precargados, para elegir el del Director o los del Tecnico
let centros = [];

function validarNombre(nombre) {
    if (nombre === '') {return 'Escriba el nombre del colaborador a registrar. Ej: Sebastian Bocan';}
    if (!REGEX_NOMBRE.test(nombre)) {return 'El nombre solo puede tener letras y espacios';}
    if (nombre.split(' ').length < 2) {return 'Escriba al menos un nombre y apellido';}
    return '';
}

function validarCorreo(correo) {
    if (correo === '') {return 'Escriba el correo del colaborador. Ej: sbocann@mep.go.cr';}
    if (!REGEX_CORREO.test(correo)) {return 'El correo debe seguir el formato name@mep.go.cr';}
    if (colaboradores.some(c => c.correoInstitucional.toLowerCase() === correo.toLowerCase())) {return 'Este correo ya se encuentra registrado';}
    return '';
}

function validarRol(rol) {
    if (ROLES_PERMITIDOS.includes(rol)) {return '';}
    else {return 'El rol unicamente puede ser Tecnico DAE, Director o Supervisor'}

}

function validarEstado(estado) {
    if (ESTADOS_PERMITIDOS.includes(estado)) {return '';}
    else {return 'El estado unicamente puede ser Activo o Inactivo'}
}

function validarContrasena(contrasena) {
    if (contrasena === '') {return 'La contrasena no puede estar vacia';}
    if (contrasena.length < 8) {return 'Escriba al menos 8 caracteres';}
    return '';
}

function validarZona(rol, zona) {
    if (rol === 'Supervisor') {
        if (zona === '') {return 'Seleccione una zona, el campo no puede quedar vacio';}
        return '';
    } else {
        return '';
    }
}

function validarCentro(rol, centro) {
    if (rol === 'Director' && centro === '') {return 'Seleccione el centro educativo del Director';}
    return '';
}

function validarCentros(rol, centrosElegidos) {
    if (rol === 'Tecnico DAE' && centrosElegidos.length === 0) {return 'Seleccione al menos un centro educativo';}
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

function limpiarFormulario() {
    [inputNombre, inputCorreo, inputRol, inputEstado, inputContrasena, inputZona, inputCentro, inputCentros].forEach(campo => {
        campo.classList.remove('is-valid', 'is-invalid');
        const error = document.getElementById('error-' + campo.id);
        if (error) {error.textContent = '';}
    });
    grupoZona.classList.add('d-none');
    grupoCentro.classList.add('d-none');
    grupoCentros.classList.add('d-none');
}

function dibujarTabla() {
    tablaColaboradores.replaceChildren();
    const miId = Sesion.obtenerUsuario().id;

    colaboradores.forEach(colaborador => {
        const copia = plantillaFila.content.cloneNode(true);
        copia.querySelector('.col-nombre').textContent = colaborador.nombre;
        copia.querySelector('.col-correo').textContent = colaborador.correoInstitucional;
        const spanRol = copia.querySelector('.badge-rol');
        spanRol.textContent = colaborador.rol;
        const estadoFormateado = colaborador.estado === true ? "Activo" : "Inactivo"; 
        copia.querySelector('.col-estado').textContent = estadoFormateado;
        const celdaAcciones = copia.querySelector('.col-acciones');
        const botonEstado = copia.querySelector('.btn-estado');

        const esProtegida = colaborador._id === miId || colaborador.rol === 'Jefatura DAE';
        if (esProtegida) {
            celdaAcciones.textContent = '-';
        } else {
            botonEstado.textContent = (colaborador.estado === true ? "Desactivar" : "Activar");
            botonEstado.dataset.id = colaborador._id;
        }


        tablaColaboradores.appendChild(copia);
    })
}

async function cargarZonas() {
    try {    
        const zonas = await FormularioCensal.consultar('/zonas');
        zonas.forEach(zona => {
            const texto = `${zona.nombre} (${zona.region})`;
            //Id
            const valor = zona._id;
            //nueva opcion
            const opcion = new Option(texto, valor);
            //agregar al select
            inputZona.appendChild(opcion);
        });
    } catch(error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

async function cargarColaboradores() {
    try {
        colaboradores = await FormularioCensal.consultar('/usuarios');
        dibujarTabla();
    } catch(error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

//Activar o desactivar un colaborador
tablaColaboradores.addEventListener('click', async (evento) => {
     //ocultar alerta anterior
    document.getElementById('mensaje').classList.add('d-none');
    
    const boton = evento.target.closest('.btn-estado');
    if (!boton) {return;}
    const usuario = colaboradores.find(c => c._id === boton.dataset.id);
    const nuevoEstado = !usuario.estado;
    boton.disabled = true;
    try {
        await FormularioCensal.consultar('/usuarios/' + boton.dataset.id, {method: 'PUT', body: JSON.stringify({ estado: nuevoEstado})});
        FormularioCensal.mostrarMensaje('Estado de usuario cambiado exitosamente', 'success');
        await cargarColaboradores();
    } catch(error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    } finally {
        boton.disabled = false;
    }
});

//Mostrar zona y centros segun el rol: Supervisor (zona), Director (zona y un centro), Tecnico (zona y varios centros)
function actualizarCamposPorRol() {
    const rol = inputRol.value;
    const hayRolConZona = ['Supervisor', 'Director', 'Tecnico DAE'].includes(rol);
    grupoZona.classList.toggle('d-none', !hayRolConZona);
    grupoCentro.classList.toggle('d-none', rol !== 'Director');
    grupoCentros.classList.toggle('d-none', rol !== 'Tecnico DAE');
    if (!hayRolConZona) {inputZona.value = '';}
    dibujarCentros();
}

//Llenar los selectores con los centros de la zona elegida que aun no tienen responsable
function dibujarCentros() {
    inputCentro.replaceChildren(new Option('Seleccione un centro', ''));
    inputCentros.replaceChildren();
    if (inputZona.value === '') {return;}
    const delaZona = centros.filter(c => c.zonaId && c.zonaId._id === inputZona.value);
    delaZona.filter(c => !c.directorId).forEach(c => inputCentro.appendChild(new Option(`${c.nombre} (${c.codigo})`, c._id)));
    delaZona.filter(c => !c.tecnicoId).forEach(c => inputCentros.appendChild(new Option(`${c.nombre} (${c.codigo})`, c._id)));
}

async function cargarCentros() {
    try {
        centros = await FormularioCensal.consultar('/centros-educativos');
        dibujarCentros();
    } catch(error) {
        FormularioCensal.mostrarMensaje(error.message, 'danger');
    }
}

inputRol.addEventListener('change', actualizarCamposPorRol);
inputZona.addEventListener('change', dibujarCentros);

const btnRegistrar = document.querySelector('#btn-registrar');

formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    //ocultar alerta anterior
    document.getElementById('mensaje').classList.add('d-none');

    // 1. Leer valores aplicando .trim()
    const nombre = inputNombre.value.trim();
    const correo = inputCorreo.value.trim();
    const rol = inputRol.value.trim();
    const estado = inputEstado.value.trim();
    const contrasena = inputContrasena.value;
    const zona = inputZona.value.trim();
    const centro = inputCentro.value;
    const centrosElegidos = Array.from(inputCentros.selectedOptions).map(opcion => opcion.value);
    
    // 2. Llamar validadores
    const errorNombre = validarNombre(nombre);
    const errorCorreo = validarCorreo(correo);
    const errorRol = validarRol(rol);
    const errorEstado = validarEstado(estado);
    const errorContrasena = validarContrasena(contrasena);
    const errorZona = validarZona(rol, zona);
    const errorCentro = validarCentro(rol, centro);
    const errorCentros = validarCentros(rol, centrosElegidos);

    // 3. Resaltar cada campo según corresponda
    if (errorNombre) { resaltarError(inputNombre, errorNombre); } else { resaltarExito(inputNombre); }
    if (errorCorreo) { resaltarError(inputCorreo, errorCorreo); } else { resaltarExito(inputCorreo); }
    if (errorRol) { resaltarError(inputRol, errorRol); } else { resaltarExito(inputRol); }
    if (errorEstado) { resaltarError(inputEstado, errorEstado); } else { resaltarExito(inputEstado); }
    if (errorContrasena) { resaltarError(inputContrasena, errorContrasena); } else { resaltarExito(inputContrasena); }
    if (rol === 'Supervisor') {
        if (errorZona) { resaltarError(inputZona, errorZona); } else { resaltarExito(inputZona); }
    }

    if (rol === 'Director') {
        if (errorCentro) { resaltarError(inputCentro, errorCentro); } else { resaltarExito(inputCentro); }
    }
    if (rol === 'Tecnico DAE') {
        if (errorCentros) { resaltarError(inputCentros, errorCentros); } else { resaltarExito(inputCentros); }
    }

    // Si hay algún error, detenemos el proceso
    if (errorNombre || errorCorreo || errorRol || errorEstado || errorContrasena || errorZona || errorCentro || errorCentros) {return;}

    //Armar lo que se va al backend
    const nuevoColaborador = {
        nombre,
        correoInstitucional : correo,
        contrasena,
        rol,
        estado : estado === 'true',
        ...(rol === 'Supervisor' && {zonaId: zona}),
        ...(rol === 'Director' && {centroId: centro}),
        ...(rol === 'Tecnico DAE' && {centrosIds: centrosElegidos})
    };

    btnRegistrar.disabled = true;

    try {
        await FormularioCensal.consultar('/usuarios', {method: 'POST', body: JSON.stringify(nuevoColaborador)});
        FormularioCensal.mostrarMensaje('Colaborador agregado exitosamente', 'success');
         // 5. Limpiar el formulario y las clases de validación (is-valid)
        formulario.reset();
        limpiarFormulario();
        await cargarColaboradores();
        //Recargar centros para ocultar los que acaban de quedar asignados
        await cargarCentros();
    } catch(error) {
        const esErrorCorreo = error.message.toLowerCase().includes('correo');
        if (esErrorCorreo) {resaltarError(inputCorreo, error.message)}
        else {FormularioCensal.mostrarMensaje(error.message, 'danger');}
    } finally {
        btnRegistrar.disabled = false;
    }
});

botonVolver.addEventListener('click', () => {
    window.location.href = 'inicio.html';
});

cargarZonas();
cargarCentros();
cargarColaboradores();