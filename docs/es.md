# Omlet

## Presentación

Esta integración lleva sus dispositivos **Omlet Smart Coop** a Gladys: la **puerta automática de gallinero** (Smart Automatic Chicken Coop Door) con su **luz** (Coop Light), el **ventilador** (Smart Coop Fan) y el **comedero** (Smart Feeder). Usa la **API oficial de Omlet**, con una clave de API que usted genera en la consola de desarrolladores de Omlet.

- Un dispositivo de Gladys por dispositivo Omlet: abrir, cerrar o detener la puerta, puerta abierta o cerrada, estado y fallo de la puerta, luminosidad, la luz, el ventilador con la temperatura y la humedad del gallinero, el comedero y su nivel de pienso, la batería.
- Disparadores de escena (puerta abierta o cerrada por su horario o la app Omlet, fallo de la puerta, batería baja, pienso bajo, dispositivo desconectado o conectado de nuevo) y acciones de escena (ejecutar una acción, cambiar el horario de la puerta, leer ahora).
- Dos widgets del panel: el gallinero, con los botones «Abrir» y «Cerrar», y la conexión.

**Transporte: nube.** Gladys nunca habla directamente con sus dispositivos: lee y escribe la nube de Omlet. Los dispositivos funcionan con batería y duermen la mayor parte del tiempo: un comando se **pone en cola** en la nube y el dispositivo lo aplica en su **próxima conexión, en 2 a 10 minutos** (por la mañana si su reposo nocturno está activo). El horario de la puerta se guarda en la propia puerta y funciona sin Internet. Los datos de su gallinero salen de su casa (ya lo hacen con la app Omlet).

Sin relación con Omlet. Aún no probada con un dispositivo Omlet real: indique lo que funciona y lo que no.

![Ilustración generada de los dos widgets: el gallinero (puerta abierta desde las 08:02, ventilador, comedero, Abrir / Cerrar / Actualizar) y la conexión a la API Omlet (puertas abiertas, batería más baja, eventos) — no es una captura de pantalla](https://raw.githubusercontent.com/William-De71/gladys-omlet/main/docs/assets/widgets.es.png)

## Requisitos previos

- Gladys Assistant **5.3.0** o posterior.
- Sus dispositivos Omlet configurados en la **app Omlet**, conectados al Wi-Fi.
- Una **clave de API**: abra la [consola de desarrolladores de Omlet](https://smart.omlet.com/developers), inicie sesión con el **correo y la contraseña de la app Omlet**, abra **API Keys** y pulse **Generate Key**. Quien tenga esta clave puede abrir su puerta: guárdela para usted; puede eliminarla allí en cualquier momento para retirar el acceso de Gladys.

## Configuración

En Gladys, abra **Integraciones → Omlet**:

| Campo                                    | Descripción                                                                              |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| Clave de API                             | La clave de la consola: solo se envía a Omlet, nunca se vuelve a mostrar ni se registra. |
| Intervalo de lectura                     | Cada 1, 2, 5, 10 o 15 minutos (5 por defecto). Una petición lee todos los dispositivos.  |
| Umbral de batería baja (%)               | El disparador «batería baja» se activa por debajo (20 por defecto).                      |
| Umbral de pienso bajo (%)                | El disparador «pienso bajo» del comedero se activa por debajo (20 por defecto).          |
| Idioma de los textos de los dispositivos | Nombres de las funciones y estados de la puerta; automático por defecto.                 |

Pulse **Probar la conexión**: la integración comprueba la clave, lee sus dispositivos y los lista. Después abra la pestaña **Descubrir** y añada los dispositivos que quiera: nada se crea sin usted.

**Actualizaciones al instante (opcional, requiere Gladys Plus)**: sin ellas, Gladys ve un cambio en la siguiente lectura. Con Gladys Plus, guarde su clave Open API de Gladys Plus en el bloque **Webhooks de Gladys Plus** de la configuración, copie la URL que aparece allí y, en la consola de desarrolladores, abra **Manage Webhooks → Create**, pegue la URL, elija los eventos (estado de la puerta, fallo…) y escriba un token cualquiera. Un evento solo adelanta la lectura: la integración nunca se fía de su contenido. Omlet desactiva un webhook tras 5 envíos fallidos: vuelva a activarlo en la consola si hace falta.

## Uso

### Dispositivos

| Función                            | Tipo en Gladys                    | Notas                                                                        |
| ---------------------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| Puerta / Comedero                  | Persiana: abrir, detener, cerrar  | Puesto en cola por la nube, aplicado en la próxima conexión del dispositivo. |
| Puerta cerrada / Comedero cerrado  | Sensor de apertura                | Cerrado o abierto una vez terminado el movimiento.                           |
| Estado de la puerta                | Texto                             | Abierta, cerrada, abriéndose, cierre pendiente, detenida al cerrar…          |
| Fallo de la puerta / del comedero  | Texto                             | Ninguno, bloqueada, obstáculo detectado, cableado.                           |
| Luminosidad                        | Sensor de luz, 0 a 100            | El sensor de luz diurna de la puerta, en la escala propia de Omlet (no lux). |
| Luz                                | Luz, encendida o apagada          | Solo con una Coop Light conectada. La puerta la apaga tras su tiempo máximo. |
| Ventilador                         | Interruptor, encendido o apagado  | Smart Coop Fan; impulso con una acción de escena.                            |
| Temperatura, humedad del gallinero | Sensores de temperatura y humedad | Medidas por el Smart Coop Fan.                                               |
| Nivel de pienso                    | Sensor de nivel (%)               | Smart Feeder.                                                                |
| Batería                            | Batería (%)                       | Cuando el dispositivo la indica.                                             |

La puerta y el comedero muestran su movimiento: «apertura pendiente» mientras la nube no ha entregado el comando, luego «abriéndose» y luego «abierta».

### Widgets del panel

- **Gallinero**: cada dispositivo con una insignia (abierta, cerrada, en curso, fallo, sin conexión) y desde cuándo la puerta está abierta o cerrada. Toque un dispositivo para ver sus detalles: horario (apertura con luminosidad 15 a más tardar 08:30, cierre a las 17:45…), luminosidad, batería, alimentación, Wi-Fi, reposo nocturno, firmware. **Abrir** y **Cerrar** actúan sobre todas las puertas del widget tras una confirmación; **Actualizar** lee ahora. Elija los dispositivos en los ajustes del widget (8 como máximo).
- **Omlet**: las puertas abiertas, la batería más baja, el estado de la conexión a la API, la última lectura, los eventos recibidos por Gladys Plus, un botón **Actualizar**.

### Escenas

Disparadores (cada uno puede limitarse a un dispositivo, los de la puerta a la puerta o al comedero):

- **Se abre una puerta del gallinero** / **Se cierra**: por su horario (luz u hora), en la app Omlet o en el panel, nunca por Gladys. Variables: dispositivo, batería, elemento, luminosidad.
- **Una puerta del gallinero indica un fallo**: bloqueada, obstáculo al cerrar, cableado. La puerta puede haber quedado abierta.
- **Una batería Omlet está baja**, **El comedero está casi vacío**: una vez, al cruzar el umbral de la configuración.
- **Un dispositivo Omlet se desconecta** / **vuelve a conectarse**.

Acciones:

- **Ejecutar una acción Omlet**: abrir, cerrar o detener la puerta, encender o apagar la luz o el ventilador, impulso del ventilador, calibrar, reiniciar, detectar la luz, buscar una actualización (salidas: nombre del dispositivo, acción).
- **Cambiar el horario de la puerta**: modo de apertura y de cierre (sensor de luz, hora fija, manual) y horas (HH:MM); los campos vacíos no cambian. El horario se guarda en la puerta y funciona sin Internet.
- **Leer los dispositivos Omlet ahora**: salidas: dispositivos, puertas abiertas, batería más baja.

Ejemplos:

- Cuando se cierra una puerta del gallinero → enviar una notificación «Las gallinas están dentro ({{triggerEvent.data.device_name}})».
- Cada día a las 21:00, si la función «Puerta cerrada» sigue en abierta → enviar una alerta y ejecutar «Cerrar la puerta».
- El 1 de noviembre (escena programada) → cambiar el horario de la puerta: cierre a las 17:30; el 1 de abril → 21:00. La puerta lo conserva incluso sin Internet.
- Cuando el comedero está casi vacío → añadir «pienso para gallinas» a la lista de la compra.

### Transporte

El catálogo muestra la insignia **nube**: cada petición va a `x107.omlet.co.uk` con su clave de API. Omlet no publica ninguna API local (el Bluetooth del panel solo lo usa la app Omlet).

## Solución de problemas

- **«Omlet rechaza la clave de API»**: la clave está mal copiada o se eliminó; genere una nueva en la consola de desarrolladores.
- **Conectada, pero ningún dispositivo**: configure primero sus dispositivos en la app Omlet, con la misma cuenta que la consola de desarrolladores.
- **Un comando tarda varios minutos**: es normal, el dispositivo lo aplica en su próxima conexión (2 a 10 minutos según su modo de energía en la app Omlet), y solo por la mañana durante su reposo nocturno.
- **«Sin conexión»**: el dispositivo ya no se conecta (Wi-Fi fuera de alcance, batería vacía, reposo nocturno).
- **Sin actualizaciones al instante**: compruebe que Gladys Plus está vinculado, que la URL pegada en Omlet es la del bloque «Webhooks de Gladys Plus» y que el webhook está activado en la consola.
- Informe de un problema en [GitHub](https://github.com/William-De71/gladys-omlet/issues) con su versión de Gladys, la versión de la integración y el resultado de «Probar la conexión».
