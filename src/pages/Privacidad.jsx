import { CLIENTE_GOOGLE } from '../lib/google';
import { useSeo, tituloDe } from '../lib/seo';

export default function Privacidad() {
  useSeo({ titulo: tituloDe('Tu privacidad'), descripcion: 'Qué pasa con tu contraseña y tus datos del campus cuando usás este sitio.' });
  return (
    <article className="contenedor pagina texto-largo" aria-labelledby="privacidad-titulo">
      <h1 id="privacidad-titulo">Tu privacidad</h1>
      <p>Actualizado el 12 de noviembre de 2026.</p>
      <p>Super CVG es una herramienta no oficial, sin relación con UTN. Tu navegador se conecta directo con el campus. Este sitio no tiene un servidor que reciba tu contraseña, tus materias ni tus notas, salvo lo que mandes a Consultron con Gemini o Groq, los archivos que mandes sin Google Drive y lo que lea una IA que conectes.</p>
      <h2>Tu contraseña</h2>
      <p>La escribís acá y tu navegador la manda directo al campus para entrar. No se guarda en ningún lado.</p>
      <h2>Tu sesión</h2>
      <p>El campus devuelve la misma clave que usa la app oficial de Moodle. Super CVG la usa para leer, y para inscribirte a una materia, entregar una tarea o mandar un mensaje cuando vos lo pedís. La clave puede hacer más cosas en tu cuenta.</p>
      <p>Queda solo en tu navegador, guardada con tu número de usuario del campus y los números de tus materias en curso. En una compu compartida tocá Salir, porque cerrar la pestaña no alcanza para borrarla del disco.</p>
      <p>Si elegís seguir conectado, queda en ese dispositivo hasta que toques Salir. Usá esa opción solo en un dispositivo tuyo.</p>
      <h2>Tus datos del campus</h2>
      <p>Tus materias, entregas, cuestionarios y notas quedan en la memoria de las pestañas de Super CVG que tengas abiertas, para no repetir pedidos al campus. Se borran al cerrarlas.</p>
      <p>Si elegís seguir conectado, también quedan en ese navegador, sin cifrar, junto con los archivos de tus materias que abriste. También lo que trajo Classroom y lo que abriste de El Santo Resumen. Así Super CVG anda sin internet o con el campus caído. Salir los borra.</p>
      <h2>Descargas inteligentes</h2>
      <p>Se prende en Configuración. Con Super CVG cerrado, el celu baja solo el material de las materias que cursás ese día según tu horario. De noche, las del día siguiente. Chrome elige el momento, más o menos una vez por día. Solo anda con Super CVG instalado en Android y con seguir conectado.</p>
      <p>Baja solo con wifi o cable. Con datos del celu, o si el navegador no dice qué conexión es, no baja nada. Respeta el ahorro de datos y para en 200 MB por día. Le pide al campus solo el contenido de esas materias y sus archivos. Nunca escribe nada en el campus.</p>
      <p>Lo que baja queda en ese navegador, junto con lo que abriste. Lo que guardaste vos no se toca ni se reemplaza. Las secciones que salteás quedan entre tus cosas, solo como números.</p>
      <p>Para bajar con Super CVG cerrado, la clave del campus queda también en una base de ese navegador. Va cifrada con una llave que no sale de él. Solo este sitio la lee. Se borra al apagar Descargas inteligentes, al tocar Salir y cuando entrás de nuevo.</p>
      <h2>Inscribirte a una materia</h2>
      <p>Si buscás una materia para inscribirte, tu navegador le pide al campus sus departamentos y áreas. También le pide las materias que coinciden con lo que escribiste y quiénes las dan. Lo que trae queda en la memoria de la pestaña, como el resto.</p>
      <p>Te inscribe solo cuando tocás Inscribirme y lo confirmás. Si la materia pide una clave de inscripción, va directo al campus y no se guarda.</p>
      <h2>Entregar una tarea</h2>
      <p>Cuando abrís una tarea, tu navegador le pide al campus la consigna, lo que entregaste y la devolución del docente. Queda en la memoria de la pestaña, como el resto.</p>
      <p>Si la entregás, tu navegador le manda al campus tu texto, tus archivos y, si la tarea lo pide, que aceptaste su declaración. Los archivos van directo al campus y a ningún otro lado.</p>
      <p>Si cambiás una entrega con archivos, tu navegador los baja del campus y los vuelve a subir con los nuevos.</p>
      <p>Lo hace solo cuando tocás Entregar, Guardar borrador o Enviar para calificar y lo confirmás. Lo que escribís queda solo en la página. No se guarda en ningún lado y se pierde si la recargás antes de entregarla.</p>
      <h2>Tus mensajes</h2>
      <p>En Mensajes, tu navegador le pide al campus tus conversaciones y sus fotos de perfil. Si buscás a alguien para escribirle, le pide las personas con ese nombre.</p>
      <p>Mientras tenés Super CVG abierto, cada dos minutos le pregunta cuántas conversaciones tenés sin leer. Todo queda en la memoria de la pestaña y, si elegiste seguir conectado, en ese navegador hasta que toques Salir.</p>
      <p>Manda un mensaje solo cuando lo escribís y tocás Mandar. Va directo al campus, como si lo mandaras desde ahí. Lo que escribiste y no mandaste se pierde si recargás la página.</p>
      <p>Si no hay señal, el mensaje espera y sale solo cuando vuelve. Mientras espera, el texto y a quién va quedan en la memoria de la pestaña o, si elegiste seguir conectado, en ese navegador. Salir los borra.</p>
      <p>Cuando abrís una conversación con mensajes nuevos, la marca como leída en el campus, igual que si la abrieras ahí.</p>
      {CLIENTE_GOOGLE ? (
        <p>Si mandás un archivo, va por tu Google Drive. Sin Drive, lo guarda El Santo Resumen 45 días. Más abajo está el detalle.</p>
      ) : (
        <p>Si mandás un archivo, lo guarda El Santo Resumen 45 días. Más abajo, en «Archivos sin Drive», está el detalle.</p>
      )}
      <h2>Tus notificaciones</h2>
      <p>Mientras tenés Super CVG abierto, cada dos minutos le pregunta al campus cuántas notificaciones tenés sin leer. Las últimas las trae cuando cambia ese número o cuando abrís la campana. Quedan en la memoria de la pestaña.</p>
      <p>No las marca como leídas en el campus. Para saber cuáles ya viste, ese navegador guarda para tu usuario solo la hora de la última. De las que sacás guarda solo su número. Las dos cosas quedan aunque toques Salir.</p>
      <p>Los tipos de aviso que elegís no ver se guardan con lo que agregás vos.</p>
      <h2>Los foros</h2>
      <p>Los foros de tus materias los trae del campus cuando abrís Foros o tocás Actualizar. Quedan en la memoria de la pestaña.</p>
      <p>Cuando respondés en un foro, Super CVG manda tu respuesta directo al campus, que la publica como si la escribieras ahí. Lo que escribís antes de publicar queda solo en la pestaña.</p>
      <p>Para marcarte lo nuevo, ese navegador guarda para tu usuario solo el número de cada discusión que abriste y hasta cuándo la viste. Queda aunque toques Salir.</p>
      <h2>Lo que agregás vos</h2>
      <p>Tus anotaciones, tareas, nombres nuevos, fechas que sumaste, lo que marcaste como visto, lo que ocultaste y tu horario (comisiones, aulas, materias que sumaste, horarios que cambiaste a mano y lo que elegiste al organizar comisiones, con las que sacaste y por qué) quedan en ese navegador, sin cifrar. No los recibimos.</p>
      <p>Lo mismo pasa con lo que resaltás o señalás en un PDF. Se guarda dónde está cada resaltado, su color, tu nota, qué páginas señalaste y la página donde lo dejaste, nunca el texto del archivo. Lo que escribís o dibujás encima se guarda igual. El archivo no cambia.</p>
      <p>De lo que marcás como hecho, a mano o al entregarlo, se guarda solo su número.</p>
      <p>De cómo armaste Hoy se guarda qué bloques ves y en qué orden. De las materias que sacaste de Hoy, el Calendario y la campana, solo su número.</p>
      <p>{CLIENTE_GOOGLE ? 'Pasan a otro dispositivo solo si los guardás en tu Google Drive.' : 'No pasan a otro dispositivo.'}</p>
      <p>Quedan aunque toques Salir, para que estén la próxima vez. En una compu compartida, borralos desde Configuración antes de irte.</p>
      <p>Para avisarte qué cambió en una materia guardamos solo números, nunca los nombres de los archivos.</p>
      <h2>Horarios y calendario de la facultad</h2>
      <p>Los horarios de cursada y el calendario académico vienen con el sitio, sacados de las páginas públicas de la facultad. Para mostrarlos no se le pide nada a nadie. Los enlaces a las páginas de los departamentos abren la página de la facultad en otra pestaña.</p>
      <h2>Cómo elegís que se vea</h2>
      <p>El tema, los colores, la letra y las vistas se guardan en ese navegador. Quedan para cualquiera que lo use y no dicen nada de tu cuenta.</p>
      <h2>Diseños</h2>
      <p>Un diseño es tu código de estilo. Lleva tema, colores, letra, vistas, menú y cómo ordenás Hoy. No lleva nada del campus ni datos tuyos. Tampoco daltonismo, movimiento ni Sensible a la luz.</p>
      <p>Para ver los diseños, tu navegador le pide la lista a El Santo Resumen. Si publicás uno, puntuás, comentás o denunciás, va con la llave de tu cuenta vinculada y sale con tu nombre de usuario de ahí. Lo que publicás lo ve cualquiera en Super CVG, y lo borrás cuando quieras.</p>
      <p>Para frenar abusos, el servicio guarda unos días una huella de tu conexión que no dice cuál es.</p>
      <p>Si usás uno, ese navegador guarda tu estilo de antes para volver a él.</p>
      <h2>Buscar en tus archivos y bajar una materia</h2>
      <p>Si buscás fechas en los documentos, buscás adentro de los PDF o bajás una materia en un ZIP, tu navegador baja esos archivos del campus. Se leen y se arman en tu dispositivo. No se mandan a nadie.</p>
      <p>De los PDF que se leen queda el texto en ese navegador, para tu usuario. Si elegiste seguir conectado, también los archivos que abriste. Salir los borra.</p>
      <h2>Carpetas de Drive</h2>
      <p>La pestaña Drive de Buscar lee carpetas compartidas con cualquiera que tenga el link, como el Drive de la carrera. Tu navegador se las pide directo a Google con una clave de Super CVG, sin tu cuenta. Lo mismo pasa al abrir un link a un archivo o a una carpeta de Drive, para mostrarlo acá. Lo de una carpeta queda en la memoria de la pestaña. Si Google frena las descargas, el archivo se ve con el visor de Google, que se carga desde Google.</p>
      <p>Las carpetas que sumás y lo que escondés quedan en ese navegador{CLIENTE_GOOGLE ? ', y en tu Google Drive si lo prendés' : ''}. El mapa de cada carpeta queda en ese navegador y Salir lo borra. No recibimos nada de eso.</p>
      <p>Consultron lee los archivos de Drive con tu computadora. Con «Usar Gemini», lo que hace falta de ellos para contestarte va a Google.</p>
      <h2>Leer en voz alta</h2>
      <p>El lector de PDF lee en voz alta solo con las voces que trae tu dispositivo, así el texto no sale de él. Se guarda solo la velocidad que elegís, en ese navegador.</p>
      <h2>Compartir el orden de una materia</h2>
      <p>Si pasás el link o el archivo, quien lo tenga puede leer los nombres y las fechas que pusiste, y lo que ocultaste. Tus anotaciones, tareas y lo que viste no van.</p>
      <p>Si recibís uno, lo revisás antes de aplicarlo y solo cambia tu vista de la materia, nunca el campus.</p>
      <h2>Compartir tu horario</h2>
      <p>Si pasás el link de tu horario, quien lo tenga ve tus materias con sus comisiones, tus aulas y los horarios que cambiaste a mano. Nada del campus va en el link.</p>
      <p>Si recibís uno, se ve solo en esa pestaña y no se guarda. Tu horario cambia solo si copiás una comisión, y antes te preguntamos.</p>
      <h2>Tus materias</h2>
      <p>Las materias que armás, con sus archivos, textos y enlaces, quedan en ese navegador{CLIENTE_GOOGLE ? ', y en tu Google Drive si lo prendés' : ''}. No las recibimos.</p>
      <p>Si pasás una, quien la tenga ve todo lo que tiene, archivos incluidos. Lo del campus va solo como referencia, y cada uno lo abre con su cuenta.</p>
      <p>Si recibís una, ves qué trae antes de guardarla. Los archivos los subió otro alumno y nadie los revisa.</p>
      <h2>Compartir desde otra app</h2>
      <p>Lo que compartís con Super CVG desde otra app del celu queda en ese navegador hasta que elegís dónde va. No nos llega. Se borra al guardarlo, al mandarlo a Consultron, al descartarlo, a la media hora o al tocar Salir.</p>
      <h2>Repaso</h2>
      <p>Las tarjetas que escribís o guardás de Consultron quedan en ese navegador{CLIENTE_GOOGLE ? ', y en tu Google Drive si lo prendés' : ''}, junto con cuándo te toca cada una, su código y su imagen. No las recibimos.</p>
      <p>De una tarjeta que sale de un apunte se guarda solo el número del archivo y la página, para abrirlo con «Ver en el apunte».</p>
      <h2>Laboratorio</h2>
      <p>El código que corrés en el Laboratorio se ejecuta en tu navegador, aparte de la página y sin conexión a internet. No lo mandamos a ningún lado, salvo lo que le pidas a Consultron en «Código». Python, SQL, C y JavaScript se bajan de este sitio la primera vez que los usás.</p>
      <p>Lo que traés de un PDF queda solo en la memoria de la pestaña hasta que lo guardás. Lo que guardás queda en ese navegador{CLIENTE_GOOGLE ? ', y en tu Google Drive si lo prendés' : ''}, junto con lo que agregás vos. Los archivos que escriben tus programas también, pero Salir los borra de ese navegador.</p>
      <p>Consultron en «Código» manda tu pedido, los archivos del proyecto abierto y lo último que dijo la consola a Groq. Si Groq no tiene lugar, van a Gemini, de Google, que con el plan gratis puede usarlos para mejorar sus productos.</p>
      <p>Pasan por un servicio de El Santo Resumen, que no los guarda. Para contar tus 10 pedidos por día guarda un número al azar de tu navegador, que no dice quién sos, durante 2 días. Nada del campus va ahí, tampoco tu clave, tus materias ni tus PDF.</p>
      <p>Los cambios que propone se ven antes de aplicarse, salvo que prendas «Aplicar solo». El programa lo corre en tu navegador, sin conexión.</p>
      <h2>Consultron</h2>
      <p>Consultron responde con un modelo de inteligencia artificial que corre en tu compu. Tus preguntas, lo que lee de tus PDF y lo que lee de tu pantalla en Tu carrera, Repaso, las calculadoras y el Laboratorio no salen del navegador, salvo lo que mandes a Gemini o a Groq. Las fotos y los archivos que le adjuntás se leen en tu navegador y quedan solo en la memoria de la pestaña.</p>
      <p>Para responder también con El Santo Resumen, tu navegador le pide el texto de los resúmenes publicados de tus materias. Le llega de qué materia, nunca tu pregunta.</p>
      <p>La primera vez que lo bajás, tu navegador le pide el modelo a Hugging Face (huggingface.co), un sitio que guarda modelos abiertos. Hugging Face recibe tu conexión, pero no tu cuenta del campus ni lo que preguntás. El modelo queda en ese navegador hasta que lo borrás desde Consultron.</p>
      <p>Podés prender «Usar Gemini» en «Ajustes» de Consultron o donde Consultron te lo ofrece. Con eso, todo lo que le preguntes lo contesta Gemini, de Google, aunque tu compu pueda correr Consultron. Le llegan tu pregunta, lo último que hablaron y lo que hace falta para contestarte. Eso puede salir de tus apuntes, tus PDF, lo que adjuntaste, Classroom, tus fechas, tu Sysacad (materias, notas y correlativas) o la pantalla donde preguntás. Las fotos que le adjuntás le llegan también, achicadas, para que las mire. Con el plan gratis que usamos, Google puede usarlos para mejorar sus productos. Si Gemini no puede contestar, van a Groq. Pasan por un servicio de El Santo Resumen, que no los guarda.</p>
      <p>En Escáner, las fotos se arreglan en tu navegador. Hasta que las guardás en tu materia, quedan en este navegador y Salir las borra. Con «Usar Gemini», «Pasar a texto» le manda a Google la foto del pizarrón, derecha y achicada. Al guardar, también van las que no pasaste a texto, si dejaste marcado «Leer el texto». Cada foto usa una de tus preguntas del día.</p>
      <p>En Repaso, con «Usar Gemini», «Corregir» le manda a Google la tarjeta y lo que escribiste. Si la tarjeta sale de un PDF que ya leíste en esta visita, también va el texto de esa página. Cada corrección usa una de tus preguntas del día.</p>
      <p>Cuando Consultron arma tarjetas en Repaso o en la charla, con «Usar Gemini» le manda a Google el texto de lo que elegís o de lo que encontró del tema. Usa hasta dos de tus preguntas del día.</p>
      <p>Si antes prendiste «Usar Gemini con los resúmenes» o «Usar Gemini con tu carrera», siguen valiendo para eso hasta que los apagues.</p>
      <p>Para contar tus 15 preguntas por día, ese servicio guarda un número al azar de tu navegador, que no dice quién sos, durante 2 días. Sin «Usar Gemini», los archivos del campus, tus PDF, Classroom y tus fechas no van a Gemini, salvo lo que esté en la mesa de una sesión en vivo.</p>
      <p>En una sesión en vivo, el Consultron de la mesa lee solo el texto de sus pestañas, nunca tus datos del campus ni tus charlas. Contesta el navegador de quien pregunta. Si elegiste que conteste Gemini, a Google le llegan tu pregunta y lo que hace falta de la mesa, aunque lo haya puesto otro. Usa tus preguntas del día. La pregunta y la respuesta las ven todos los de la sesión.</p>
            <p>Para tus fechas y tus clases usa lo que Super CVG ya trajo del campus y tu horario. No le pide nada nuevo a nadie.</p>
      <p>Escuchar una respuesta usa las voces de tu compu. El dictado aparece solo si tu navegador reconoce la voz en tu compu. La primera vez baja el idioma por su cuenta. Tu voz no sale de la compu.</p>
      <p>Tus charlas con Consultron quedan en ese navegador, para tu usuario. Guardan las preguntas, las respuestas y de qué archivo y página sale cada una, con el trozo de tus apuntes que usó. De lo que adjuntaste queda solo el nombre.</p>
      <p>Salir las borra. Cada una también se borra desde Consultron.</p>
      <h2>Estudiar en vivo</h2>
      <p>Una sesión en vivo pasa por el servicio de El Santo Resumen (Supabase), cifrada con una clave que sale del código de la sesión. Ese servicio ve tu conexión y datos que no puede leer. No guarda nada.</p>
      <p>Quienes están en la sesión ven tu nombre con la inicial del apellido, lo que escribís y lo que abrís en la mesa. Si llevás un apunte o una foto a la pizarra, les llega el archivo y queda solo en la memoria de su pestaña. Un apunte en HTML se abre sin sus programas ni nada de internet. Si llevás una materia, ven los nombres de sus secciones y de lo que tienen. Cuando alguien abre uno de sus PDF o fotos, tu navegador lo trae de tu campus y se lo pasa como un apunte.</p>
      <p>Para conectarse directo, cada navegador conoce la dirección de internet (IP) de los demás. Para averiguar la suya, tu navegador le pregunta a un servidor de Google (stun.l.google.com), que recibe tu conexión y nada más.</p>
      <p>Cada uno guarda en su navegador una copia de la mesa para volver con el mismo código. Tiene el chat, las pestañas de las herramientas y el código de la sesión. No tiene archivos ni nada del campus, como las materias que llevaron o lo que respondió el Consultron de la mesa.</p>
      <p>Si llevaste un apunte de tu campus, tu copia guarda también el número de la materia y del archivo, para volver a traerlo.{CLIENTE_GOOGLE ? ' Si guardás en tu Google Drive, la copia va a su carpeta oculta sin esos números, para volver desde otra compu.' : ''} Salir borra las copias de ese navegador. Cada una también se borra desde Estudiar en vivo.</p>
      <p>En la pestaña queda además el código, para volver si recargás. Salir lo borra.</p>
      <h2>Usar Super CVG desde una IA</h2>
      <p>Viene apagado. Si lo prendés en Configuración, la IA donde pegaste tu dirección (Claude, ChatGPT u otra) le pide cosas a Super CVG. Contesta tu navegador, mientras lo tengas abierto. Tu contraseña y tu clave del campus no salen de tu navegador.</p>
      <p>Lo que la IA pide te llega por el servicio de El Santo Resumen (Supabase), cifrado con una clave que sale de tu dirección. Ese servicio ve la conexión y datos que no puede leer. No guarda nada.</p>
      <p>Lo que lee (tus materias, entregas, clases, fechas y el contenido de una materia) le llega a la empresa de esa IA, con sus propias reglas de privacidad. Las fechas que agrega quedan marcadas en tu calendario y se borran como cualquier otra. Cambiar la dirección, apagarlo o salir de Super CVG corta a la IA.</p>
      <p>Lo público de El Santo Resumen (resúmenes oficiales y de alumnos, su texto, consejos, comentarios y exámenes) lo pide el servicio mismo, sin tu navegador y sin tu cuenta. Lo que la IA busca ahí no se guarda. Un resumen que abre en el chat no cuenta como lectura. Si la IA usa una calculadora con Super CVG cerrado, la cuenta la hace el servicio con los datos del ejercicio y no los guarda.</p>
      <p>Tu dirección y si está prendido quedan guardados en este navegador.</p>

      <h2>Vista previa de videos</h2>
      <p>Si abrís la vista previa de un video de YouTube, tu navegador le pide a YouTube el título y la miniatura. YouTube recibe tu conexión y qué video es. No recibe tu cuenta del campus.</p>
      <h2>Google Calendar</h2>
      {CLIENTE_GOOGLE && (
        <>
          <p>Si vinculás Google Calendar desde Calendario, Super CVG crea en tu Google un calendario «Super CVG». Los dos funcionan como uno. Le pasa las fechas del campus de los próximos 60 días, las del calendario académico de la facultad y las tuyas. De cada una va qué es, el día, la hora, la materia y el link al campus. De los finales en los que te anotaste en Sysacad van la materia, el día y la hora. Lo que escribís o cambiás en ese calendario vuelve a Super CVG como fecha tuya. Va y viene entre tu navegador y Google, sin pasar por nosotros.</p>
          <p>Super CVG ve solo los calendarios que creó, nunca los tuyos. Para que tus otros dispositivos lo encuentren, anota cuál es en la carpeta oculta de tu Google Drive.</p>
          <p>Mientras está vinculado, ese navegador guarda para tu usuario del campus el número de tu cuenta de Google. De cada fecha del calendario guarda su número y cuándo cambió. Así sabe de qué lado cambió algo. Queda aunque toques Salir. Desvincular lo borra, junto con el calendario «Super CVG» y todas sus fechas. Las fechas de Super CVG quedan.</p>
        </>
      )}
      <p>Si agregás una fecha tuya de a una, Google recibe qué es, el día y la materia.</p>
      <h2>Apuntes y consejos de El Santo Resumen</h2>
      <p>El Santo Resumen también es de Luta Studios. Si buscás sus apuntes o consejos desde acá, tu navegador le pide la lista. Le dice de qué materia y, si buscás en el banco, las palabras que escribiste. Cada resumen del banco se muestra con la foto de su primera página, que tu navegador baja de El Santo Resumen. No va tu cuenta ni nada del campus, y lo que buscás no se guarda.</p>
      <p>Si elegís seguir conectado, las listas que viste y los resúmenes que abriste quedan en ese navegador para verlos sin internet. Salir los borra.</p>
      <p>Lo que sumás queda como cualquier anotación o enlace tuyo, solo en ese navegador.</p>
      <h2>Tus resúmenes de El Santo Resumen</h2>
      <p>Si vinculás tu cuenta de El Santo Resumen, ese navegador guarda una llave de la cuenta y tu nombre de usuario. Con ella, Super CVG lee los resúmenes que subiste y los que mandaste desde el banco. Lo que trae queda en la memoria de la pestaña. Si elegís seguir conectado, esas listas también quedan en ese navegador, sin la llave. Desvincular y Salir las borran.</p>
      <p>Si le das me gusta a un resumen del banco, queda en tu cuenta de El Santo Resumen, como si lo hicieras ahí. Si quitás uno de los que mandaste, sale de esa lista y sigue en el banco.</p>
      <p>La llave queda aunque toques Salir, guardada para tu usuario del campus. Desvincular la borra de tu navegador y la anula en El Santo Resumen.</p>
      <p>Los resúmenes en HTML que traen sus propios scripts se abren dentro de Super CVG con el lector de El Santo Resumen, que llega de demo.lutastudios.com. Va en un marco aislado que no ve nada de Super CVG ni de tu sesión. En Estudiar en vivo recibe además dónde señala cada uno dentro del resumen, con un número en vez del nombre, y no lo puede mandar a ningún lado.</p>
      {CLIENTE_GOOGLE && (
        <>
          <h2>Classroom</h2>
          <p>Si conectás Classroom, Google te pregunta si Super CVG puede leer tus cursos, sus temas, materiales, tareas y avisos, y qué tareas entregaste. También tu dirección de mail, para mostrarte con qué cuenta entraste. Es solo lectura. No entrega, no publica y no ve tus mails ni tus archivos de Drive, salvo la carpeta oculta de la copia si la prendés y los archivos que mandás por Mensajes.</p>
          <p>Tu navegador le pide todo directo a Google, sin pasar por nosotros. El permiso dura una hora y se renueva solo mientras usás Super CVG. Queda en la pestaña, o en este navegador con «Seguir conectado», junto con tu dirección de mail y los números de los cursos que ves en Super CVG.</p>
          <p>Un archivo de Classroom compartido solo con el curso se ve con el visor de Google, que se carga desde Google con tu sesión de ese navegador. Le pasa tu mail para abrirlo con la cuenta conectada.</p>
          <p>Si elegiste seguir conectado, el permiso queda en ese navegador hasta que vence, así no se corta al cerrar la pestaña.</p>
          <p>Para renovarlo sin preguntarte, tu navegador guarda el número de tu cuenta de Google junto a tu sesión del campus. Salir borra el permiso y ese número, y Desconectar también. Si guardás en tu Drive, Desconectar deja el permiso y el número queda aunque salgas.</p>
          <p>Lo que trae Classroom queda en la memoria de la pestaña. Si elegís seguir conectado, también queda en ese navegador para verlo sin internet, solo con la misma cuenta de Google. Desconectar y Salir lo borran.</p>
          <p>Fuera de eso, en el navegador se guardan solo números. Dicen qué curso va con cada materia, cuándo revisaste cada curso y qué cosas de Classroom pasaste a otra sección u ocultaste.</p>
          <p>Si compartís una materia tuya unida a Classroom, viaja ese número y nada más. Cada uno ve el curso con su cuenta.</p>
          <p>El uso de la información que llega de las API de Google cumple con la <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Política de datos del usuario de los servicios de API de Google<span className="solo-lectores">, se abre en otra pestaña</span></a>, incluidos sus requisitos de uso limitado. Podés sacarle el permiso a Super CVG cuando quieras desde <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">tu cuenta de Google<span className="solo-lectores">, se abre en otra pestaña</span></a>.</p>
          <h2>Tu Google Drive</h2>
          <p>Si prendés «Guardar en tu Google Drive», Google te pregunta si Super CVG puede usar una carpeta oculta de tu Drive. Super CVG ve solo esa carpeta, nunca tus otros archivos.</p>
          <p>Ahí se guarda una copia de lo que agregás vos y de los archivos de tus materias. Así la ves en tus otros dispositivos con la misma cuenta de Google. Tu navegador la manda directo a Google y no pasa por Luta Studios.</p>
          <p>Mientras guardás en tu Drive, el número de tu cuenta de Google queda en ese navegador para tu usuario del campus, aunque toques Salir. Así, al volver a entrar, el permiso se renueva sin preguntarte. Dejar de guardar borra ese número.</p>
          <p>Va también tu configuración, como el tema, los colores, las vistas y el menú. El tamaño de los paneles queda en cada dispositivo. Con «Misma configuración en todos tus dispositivos» apagado, la de ese dispositivo no va.</p>
          <p>La copia se borra desde Configuración, con «Borrar la copia de tu Drive», o desde la configuración de Google Drive, en Administrar apps. Dejar de guardar deja la copia y lo de este navegador como estaban.</p>
          <h2>Entrar con Google</h2>
          <p>Si lo prendés en Configuración, tu sesión del campus queda en la carpeta oculta de tu Google Drive, junto con tu vínculo con El Santo Resumen y qué tenés conectado de Google. Así entrás en cualquier dispositivo con tu cuenta de Google, sin la contraseña del campus. Tu navegador lo manda directo a Google y no pasa por Luta Studios.</p>
          <p>Quien entre a tu cuenta de Google puede entrar a tu campus. Tu contraseña no se guarda en ningún lado.</p>
          <p>En cada dispositivo donde entrás con Google se prende «Guardar en tu Google Drive».</p>
          <p>Salir no la borra. Se borra al apagarlo en Configuración, o desde Google Drive, en Administrar apps.</p>
          <h2>Archivos en Mensajes</h2>
          <p>El campus no recibe archivos por mensaje. Si mandás uno, Google te pregunta si Super CVG puede crear archivos en tu Drive. Con ese permiso ve solo los archivos que creó, nunca los tuyos.</p>
          <p>Tu navegador sube el archivo directo a Google, a una carpeta «Super CVG» de tu Drive, sin pasar por nosotros. Lo comparte para que cualquiera con el link lo pueda ver. Al campus va tu mensaje con el nombre del archivo, cuánto pesa y el link.</p>
          <p>Quien tenga el link puede ver y bajar el archivo, también si se lo pasan a otro. El archivo queda en tu Drive hasta que lo borres, y desde ahí el link deja de andar.</p>
          <p>Ni el archivo ni el link se guardan en tu navegador. Si cancelás antes de que salga el mensaje, el archivo se borra de tu Drive.</p>
          <p>Si te llega un archivo así, Super CVG muestra el nombre que puso quien lo mandó y no le pide nada a Google. Se abre en Google Drive, en otra pestaña.</p>
        </>
      )}
      <h2>Archivos sin Drive</h2>
      <p>Si mandás un archivo sin Google Drive conectado, tu navegador lo cierra con una llave nueva antes de subirlo. Lo guarda El Santo Resumen, también de Luta Studios, durante 45 días. Después se borra.</p>
      <p>El Santo Resumen recibe solo el archivo cerrado y cuánto pesa. No lo puede abrir ni sabe cómo se llama, quién lo mandó ni a quién. Para poner un tope por día guarda una huella de tu conexión, nunca la dirección.</p>
      <p>La llave va solo en el link del mensaje, después del #, y los navegadores no la mandan a ningún servidor. Al campus va tu mensaje con el nombre del archivo, cuánto pesa y ese link.</p>
      <p>Quien tenga el link puede abrir el archivo en Super CVG, también si se lo pasan a otro. Se abre en la memoria de la pestaña y no se guarda en el disco.</p>
      <h2>Lo que llega de Sysacad</h2>
      <p>Sysacad Lindo es la extensión de Luta Studios para Sysacad. Si la tenés, Super CVG le pregunta si está vinculada. Le pide tus notas finales, los exámenes en los que te anotaste y la copia de cada pestaña que abriste. Se las pasa dentro de tu navegador, sin ningún servidor en el medio.</p>
      <p>Cada copia trae solo el texto de la pestaña y cuándo la viste. De cada examen llegan la materia, el día, las horas, el turno y el tribunal. El turno y el tribunal no se usan. Las copias y los exámenes vienen con el nombre que figura en Sysacad, para mostrarlos solo si es el de tu cuenta del campus.</p>
      <p>Lo que llega de Sysacad Lindo queda solo en la memoria de la pestaña, para mostrarlo en Sysacad, Tu carrera y Calendario. Si vinculaste Google Calendar, los exámenes van a tu calendario «Super CVG».</p>
      <p>Con «Guardar en tu Google Drive» prendido, Super CVG guarda una copia en la carpeta oculta de Super CVG en tu Drive. Solo si las copias tienen tu nombre del campus o dijiste que son tuyas. Nada pasa por Luta Studios.</p>
      <p>Desde ahí lo ves en el celu o en otra compu sin la extensión. Queda en la memoria de la pestaña y, con «Seguir conectado», también en el navegador para verlo sin internet, hasta que tocás Salir.</p>
      <p>La copia se borra de tu Drive si desvinculás Sysacad Lindo en la compu o con «Borrar la copia de tu Drive». Con «Guardar en tu Google Drive» apagado, lo de Sysacad no sale de tu navegador.</p>
      <p>Si tu nombre en Sysacad y en el campus no coinciden, te preguntamos si las copias son tuyas. Tu respuesta queda con tus cosas como una huella de los dos nombres, sin los nombres.</p>
      <p>Las copias las guarda Sysacad Lindo en tu navegador. Las borra cuando tocás Salir o cuando apagás el guardado en sus ajustes. Los exámenes, Sysacad Lindo los guarda hasta que la desvinculás.</p>
      <h2>Si opinás</h2>
      <p>Si mandás una opinión desde Opinar, le llega a Luta Studios lo que escribiste. Se guarda solo ese texto y el día. Se borra a los 12 meses.</p>
      <p>No va tu cuenta, ni nada del campus, ni cookies. Tu conexión se usa un momento para frenar envíos en cadena y no se guarda.</p>
      <p>Como no sabemos quién la mandó, no podemos contestarte. No pongas datos tuyos ni de otras personas.</p>
      <h2>Cuánta gente lo usa</h2>
      <p>Cada vez que abrís Super CVG en una pestaña, tu navegador le avisa a Luta Studios que hubo una visita. No va tu cuenta, ni nada del campus, ni cookies. Se guarda solo cuántas visitas hubo cada día.</p>
      <h2>Lo que hace el campus</h2>
      <p>El campus puede registrar estos accesos, como cualquier otro. Tocar Salir borra la clave de tu navegador, pero puede seguir vigente en el campus hasta que venza.</p>
      <h2>Lo que no hacemos</h2>
      <p>No guardamos tus datos, no los vendemos y no los compartimos. Este sitio no publica nada en tu cuenta. En el campus solo te inscribe a una materia, entrega una tarea o manda un mensaje, cuando lo pedís. Antes de inscribirte o entregar, te pregunta. Lo único que marca son los mensajes que abrís, como leídos.</p>
    </article>
  );
}
