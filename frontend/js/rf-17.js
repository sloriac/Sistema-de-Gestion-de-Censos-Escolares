const formulario = document.getElementById('formulario-login');
const inputCorreo = document.getElementById('correo');
const inputContrasena = document.getElementById('contrasena');
const botonIngresar = document.getElementById('btn-ingresar');
const alerta = document.getElementById('alerta-login');

// La misma regla que usa el backend en login.dto.ts
const REGEX_CORREO = /^[a-z0-9._-]+@mep\.go\.cr$/i;

// Si ya hay una sesión abierta no tiene sentido volver a pedir los datos
if (Sesion.haySesion()) {
    location.replace(Sesion.PAGINA_INICIO);
}

function marcarError(campo, mensaje) {
    campo.classList.add('is-invalid');
    campo.setAttribute('aria-invalid', 'true');
    document.getElementById('error-' + campo.id).textContent = mensaje;
}

function limpiarError(campo) {
    campo.classList.remove('is-invalid');
    campo.removeAttribute('aria-invalid');
    document.getElementById('error-' + campo.id).textContent = '';
}

function mostrarAlerta(mensaje) {
    alerta.textContent = mensaje;
    alerta.classList.remove('d-none');
}

function validarCampos(correo, contrasena) {
    let esValido = true;

    if (!REGEX_CORREO.test(correo)) {
        marcarError(inputCorreo, 'Correo electrónico inválido. Use el formato name@mep.go.cr');
        esValido = false;
    }
    if (contrasena === '') {
        marcarError(inputContrasena, 'Escriba su contraseña');
        esValido = false;
    }
    return esValido;
}

// Coloca cada mensaje del backend debajo del campo que corresponde
function mostrarErrorServidor(estado, mensaje) {
    // Con 400 el ValidationPipe manda una lista; en los demás casos es un texto
    const mensajes = Array.isArray(mensaje) ? mensaje : [mensaje];

    mensajes.forEach(texto => {
        if (estado !== 400 && estado !== 401) mostrarAlerta(texto);
        else if (texto.startsWith('Correo')) marcarError(inputCorreo, texto);
        else marcarError(inputContrasena, texto);
    });
}

function cambiarCargando(cargando) {
    botonIngresar.disabled = cargando;
    botonIngresar.textContent = cargando ? 'Ingresando...' : 'Iniciar Sesión';
}

async function iniciarSesion(correoInstitucional, contrasena) {
    cambiarCargando(true);
    try {
        const respuesta = await fetch(Sesion.API_URL + '/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ correoInstitucional, contrasena })
        });
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            mostrarErrorServidor(respuesta.status, datos.message);
            return;
        }

        Sesion.guardar(datos.token, datos.usuario);
        location.replace(Sesion.PAGINA_INICIO);
    } catch (error) {
        mostrarAlerta('No se pudo conectar con el servidor. Intente de nuevo.');
    } finally {
        cambiarCargando(false);
    }
}

formulario.addEventListener('submit', evento => {
    evento.preventDefault();

    const correo = inputCorreo.value.trim().toLowerCase();
    // La contraseña no se recorta: los espacios pueden ser parte de ella
    const contrasena = inputContrasena.value;

    alerta.classList.add('d-none');
    limpiarError(inputCorreo);
    limpiarError(inputContrasena);

    if (validarCampos(correo, contrasena)) {
        iniciarSesion(correo, contrasena);
    }
});

// El error desaparece cuando el usuario corrige el campo
[inputCorreo, inputContrasena].forEach(campo => {
    campo.addEventListener('input', () => limpiarError(campo));
});
