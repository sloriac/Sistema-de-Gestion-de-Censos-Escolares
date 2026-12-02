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

const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+( [A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/;
const REGEX_CORREO = /^[a-z0-9._-]+@mep\.go\.cr$/i;
const ROLES_PERMITIDOS = ['Tecnico DAE', 'Director', 'Supervisor'];
const ESTADOS_PERMITIDOS = ['false', 'true'];

//Guardar los colaboradores registrados, para la validacion del correo
let colaboradores = [];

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
    [inputNombre, inputCorreo, inputRol, inputEstado, inputContrasena, inputZona].forEach(campo => {
        campo.classList.remove('is-valid', 'is-invalid');
        const error = document.getElementById('error-' + campo.id);
        if (error) {error.textContent = '';}
    });
    grupoZona.classList.add('d-none');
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

//Mostrar el campo para agregar zona si se selecciona como rol supervisor
inputRol.addEventListener('change', () => {
    const esSupervisor = inputRol.value === 'Supervisor';
    grupoZona.classList.toggle('d-none', !esSupervisor);
    inputZona.value = esSupervisor ? inputZona.value : '';
})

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
    
    // 2. Llamar validadores
    const errorNombre = validarNombre(nombre);
    const errorCorreo = validarCorreo(correo);
    const errorRol = validarRol(rol);
    const errorEstado = validarEstado(estado);
    const errorContrasena = validarContrasena(contrasena);
    const errorZona = validarZona(rol, zona);

    // 3. Resaltar cada campo según corresponda
    if (errorNombre) { resaltarError(inputNombre, errorNombre); } else { resaltarExito(inputNombre); }
    if (errorCorreo) { resaltarError(inputCorreo, errorCorreo); } else { resaltarExito(inputCorreo); }
    if (errorRol) { resaltarError(inputRol, errorRol); } else { resaltarExito(inputRol); }
    if (errorEstado) { resaltarError(inputEstado, errorEstado); } else { resaltarExito(inputEstado); }
    if (errorContrasena) { resaltarError(inputContrasena, errorContrasena); } else { resaltarExito(inputContrasena); }
    if (rol === 'Supervisor') {
        if (errorZona) { resaltarError(inputZona, errorZona); } else { resaltarExito(inputZona); }
    }

    // Si hay algún error, detenemos el proceso
    if (errorNombre || errorCorreo || errorRol || errorEstado || errorContrasena || errorZona) {return;}

    //Armar lo que se va al backend
    const nuevoColaborador = {
        nombre,
        correoInstitucional : correo,
        contrasena,
        rol,
        estado : estado === 'true',
        ...(rol === 'Supervisor' && {zonaId: zona})
    };

    btnRegistrar.disabled = true;

    try {
        await FormularioCensal.consultar('/usuarios', {method: 'POST', body: JSON.stringify(nuevoColaborador)});
        FormularioCensal.mostrarMensaje('Colaborador agregado exitosamente', 'success');
         // 5. Limpiar el formulario y las clases de validación (is-valid)
        formulario.reset();
        limpiarFormulario();
        await cargarColaboradores();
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
cargarColaboradores();