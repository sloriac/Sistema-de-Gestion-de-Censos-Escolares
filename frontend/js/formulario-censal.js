// Funciones que comparten el llenado (RF-11 y RF-12) y la corrección (RF-14)
const FormularioCensal = (() => {
    const TIPOS_INPUT = { texto: 'text', numero: 'number', fecha: 'date', seleccion: 'text' };
    // Un elemento por cada campo dibujado: sus datos y su input
    let campos = [];

    // fetch con token. Si el backend responde con error, lanza su mensaje
    async function consultar(ruta, opciones) {
        let respuesta;
        try {
            respuesta = await Sesion.pedir(ruta, opciones);
        } catch (error) {
            throw new Error('No se pudo conectar con el servidor. Intente de nuevo.');
        }
        const datos = await respuesta.json();
        if (!respuesta.ok) {
            throw new Error(Array.isArray(datos.message) ? datos.message.join('. ') : datos.message);
        }
        return datos;
    }

    function mostrarMensaje(texto, tipo) {
        const mensaje = document.getElementById('mensaje');
        mensaje.textContent = texto;
        mensaje.className = 'alert alert-' + tipo;
        mensaje.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function formatearFecha(fecha) {
        return new Date(fecha).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' });
    }

    // Información precargada del centro (solo lectura)
    function mostrarCentro(centro) {
        document.getElementById('nombre-centro').value = centro.nombre;
        document.getElementById('codigo-centro').value = centro.codigo;
        document.getElementById('oferta-educativa').value = centro.ofertaEducativa.join(', ');
    }

    function crearCampo(seccion, campo, valor, id) {
        const grupo = document.createElement('div');
        grupo.className = 'mb-3';

        const etiqueta = document.createElement('label');
        etiqueta.className = 'form-label';
        etiqueta.htmlFor = id;
        etiqueta.textContent = campo.nombreCampo + (campo.obligatorio ? ' *' : '');

        const input = document.createElement('input');
        input.className = 'form-control';
        input.id = id;
        input.type = TIPOS_INPUT[campo.tipoDato] || 'text';
        if (campo.tipoDato === 'numero') input.step = 'any';
        input.value = valor ?? '';
        input.setAttribute('aria-describedby', 'error-' + id);

        const error = document.createElement('div');
        error.className = 'invalid-feedback';
        error.id = 'error-' + id;

        input.addEventListener('input', () => input.classList.remove('is-invalid'));

        grupo.append(etiqueta, input, error);
        campos.push({ seccion, nombreCampo: campo.nombreCampo, obligatorio: campo.obligatorio, input, error });
        return grupo;
    }

    // Dibuja las secciones del formulario aprobado y llena lo que ya estaba guardado
    function dibujar(contenedor, secciones, respuestas) {
        campos = [];
        contenedor.replaceChildren();

        secciones.forEach((seccion, i) => {
            const tarjeta = document.createElement('div');
            tarjeta.className = 'card mb-4';

            const titulo = document.createElement('div');
            titulo.className = 'card-header';
            titulo.textContent = seccion.nombre;

            const cuerpo = document.createElement('div');
            cuerpo.className = 'card-body';

            seccion.campos.forEach((campo, j) => {
                const guardada = respuestas.find(r => r.seccion === seccion.nombre && r.nombreCampo === campo.nombreCampo);
                cuerpo.appendChild(crearCampo(seccion.nombre, campo, guardada?.valor, `campo-${i}-${j}`));
            });

            tarjeta.append(titulo, cuerpo);
            contenedor.appendChild(tarjeta);
        });
    }

    // Solo se envían los campos llenos: un borrador puede estar incompleto
    function leerRespuestas() {
        return campos
            .filter(({ input }) => input.value.trim() !== '')
            .map(({ seccion, nombreCampo, input }) => ({
                seccion,
                nombreCampo,
                valor: input.type === 'number' ? Number(input.value) : input.value.trim()
            }));
    }

    // Los obligatorios solo se exigen al enviar
    function validar(exigirObligatorios) {
        let esValido = true;

        campos.forEach(({ obligatorio, input, error }) => {
            let mensaje = '';
            // badInput: se escribió algo que no es un número o una fecha
            if (input.validity.badInput) mensaje = 'El valor no es válido';
            else if (exigirObligatorios && obligatorio && input.value.trim() === '') mensaje = 'Este campo es obligatorio';

            input.classList.toggle('is-invalid', mensaje !== '');
            error.textContent = mensaje;
            if (mensaje) esValido = false;
        });
        return esValido;
    }

    function bloquear(bloqueado) {
        campos.forEach(({ input }) => input.disabled = bloqueado);
    }

    // Agrega una nota en los campos que el Técnico marcó
    function marcarCampo(nombreCampo, nota) {
        campos
            .filter(campo => campo.nombreCampo.toLowerCase() === nombreCampo.toLowerCase())
            .forEach(campo => {
                const aviso = document.createElement('p');
                aviso.className = 'texto-ayuda text-danger mb-0';
                aviso.textContent = 'Observación: ' + nota;
                campo.input.parentElement.appendChild(aviso);
            });
    }

    return { consultar, mostrarMensaje, formatearFecha, mostrarCentro, dibujar, leerRespuestas, validar, bloquear, marcarCampo };
})();
