// ===== CONFIGURACIÓN DEL FORMULARIO ATS =====
// Puede editar este archivo con el Bloc de notas.

window.ATS_CONFIG = {
  // Empresa que aparece por defecto (se puede cambiar en el formulario)
  empresa: "M & M TORRES",

  // Correo principal que recibe los ATS
  correoDestino: "auxingenieria@mymtorres.com",

  // Correos que reciben el ATS. En la lista "Enviar a" sale escogida por
  // defecto la opción "Todos los correos del ATS", que envía a todos estos.
  // También se puede escoger uno solo, escribir otro correo o agregar copias
  // (máximo 5 destinatarios en total por envío).
  correosDestino: [
    "auxingenieria@mymtorres.com",
    "auxingenieria2@mymtorres.com",
    "dirproyectos@mymtorres.com",
    "auxsst@mymtorres.com",
    "coordinacion.hse@mymtorres.com"
  ],

  // Por dónde sale el correo cuando no hay envío automático:
  //   "gmail"  -> abre Gmail (mail.google.com) con destinatario, asunto y texto listos
  //   "mailto" -> abre la aplicación de correo predeterminada del equipo
  salidaCorreo: "gmail",

  // URL del Google Apps Script que envía el correo con el PDF adjunto
  // (ver LEEME.txt, paso "Envío automático"). Si se deja vacío, el botón
  // "Enviar correo" abre la aplicación de correo / compartir del equipo.
  urlEnvioCorreo: "https://script.google.com/macros/s/AKfycbzid5D-JI2zKVMvJZJIRcdUEkxt4M8dNkGI6s20i3WnJ2ifBHz-TpFt18s5CStL3JrS/exec",

  // Ciudades de la lista desplegable ("Otra" permite escribir una nueva)
  ciudades: [
    "Bogotá D.C.", "Medellín", "Cali", "Barranquilla", "Cartagena", "Bucaramanga",
    "Cúcuta", "Pereira", "Manizales", "Armenia", "Ibagué", "Villavicencio",
    "Santa Marta", "Neiva", "Pasto", "Tunja", "Montería", "Valledupar",
    "Popayán", "Sincelejo", "Yopal", "Riohacha", "Quibdó", "Florencia",
    "Girardot", "Fusagasugá", "Zipaquirá", "Soacha", "Chía", "Facatativá"
  ],

  // Respaldo del listado de personal. La página lee primero el archivo
  // LISTADO_PERSONAL.xlsx (columnas NOMBRE COMPLETO y CC). Esta lista solo
  // se usa si ese archivo no se puede leer.
  personal: [
    { nombre: "JHON FABER CASTRO RODRIGUEZ", cc: "89006736" },
    { nombre: "CESAR AUGUSTO SALAZAR CARDONA", cc: "98595781" },
    { nombre: "CRISTIAN GALEANO BUITRAGO", cc: "1152200344" },
    { nombre: "SERGIO ALVAREZ", cc: "70754769" },
    { nombre: "YEISON PEÑALOZA", cc: "1147935221" },
    { nombre: "YORNIS ZALCEDO", cc: "1044989757" },
    { nombre: "DUBAN ALEXIS ARIAS BERRIO", cc: "1001242751" },
    { nombre: "ELKIN ARZUZA", cc: "1002295383" }
  ]
};
