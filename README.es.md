# Gladys Omlet

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-omlet?sort=semver)](https://github.com/William-De71/gladys-omlet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-omlet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-omlet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Omlet para Gladys Assistant](cover.jpg)

Integración externa de [Gladys Assistant](https://gladysassistant.com) para los dispositivos **Omlet Smart Coop**: la puerta automática del gallinero y su luz, el ventilador y el comedero. Usa la API oficial de Omlet con su propia clave de API y añade disparadores de escena (puerta abierta o cerrada por su horario, fallo, batería baja…), acciones de escena (incluido el horario de la puerta) y widgets del panel.

Documentación de usuario: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Sin relación con Omlet. **Aún no probada con un dispositivo Omlet real**: las peticiones siguen la documentación oficial para desarrolladores de Omlet y su documento OpenAPI; los campos que no describe (ventilador, comedero, número de serie, conectividad) siguen la integración de Home Assistant [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant).

## Funciones

- **Un dispositivo por dispositivo Omlet**: puerta (abrir / cerrar / detener, abierta o cerrada, estado, fallo, luminosidad), Coop Light, Smart Coop Fan (encendido / apagado, temperatura y humedad del gallinero), Smart Feeder (abrir / cerrar, nivel de pienso, fallo), batería.
- Todos los dispositivos leídos en **una petición** cada 1 a 15 minutos; un comando se pone en cola en la nube de Omlet, se muestra «en curso» y va seguido de lecturas a los 30 s, 2, 5 y 10 minutos.
- **7 disparadores de escena**, **3 acciones de escena** y **2 widgets del panel** (abajo), un botón **Probar la conexión**.
- **Actualizaciones al instante** opcionales con un webhook de Gladys Plus: un evento solo adelanta la siguiente lectura, nunca se confía en su contenido.
- Cuatro idiomas en todas partes: inglés, francés, alemán, español.

## Cómo funciona

![Arquitectura: Gladys habla con el contenedor de la integración, que lee la nube de Omlet y pone allí los comandos en cola; los dispositivos los recogen en su próxima conexión (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[contenedor gladys-omlet]
  I -- "dispositivos, estados cambiados, eventos de escena, widgets" --> G
  I -- "GET /device cada 1-15 min (clave de API Bearer)" --> O[API Omlet]
  I -- "POST /device/{id}/action/{action}, PATCH configuration" --> O
  O -- "en cola hasta la próxima conexión (2-10 min)" --> H[Puerta, ventilador, comedero]
  O -. "webhook opcional a través de Gladys Plus" .-> G
  S[(/data/state.json)] -- "últimos valores que comparan los disparadores" --> I
```

De un comando a una escena:

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant O as API Omlet
  participant D as Puerta
  I->>O: GET /device (todos los dispositivos)
  O-->>I: puerta abierta, batería 83 %, horario luz 15 / 17:45
  I->>G: dispositivos descubiertos
  U->>G: Descubrir, añade «Coop door»
  G->>I: dispositivo creado
  I->>G: puerta abierta, luminosidad 42, batería 83…
  U->>G: cerrar la puerta
  G->>I: setValue
  I->>O: POST /device/…/action/close (en cola)
  I->>G: insignia del widget «en curso»
  D->>O: conexión (2 a 10 min después), se cierra
  I->>O: lectura de seguimiento
  I->>G: puerta cerrada (sin disparador: lo pidió Gladys)
  Note over D: por la tarde, la puerta se cierra según su propio horario
  I->>O: GET /device
  I->>G: evento de escena door_closed
  G->>G: la escena envía «Las gallinas están dentro»
```

### Transporte

`transports: ["cloud"]`: cada petición va a `x107.omlet.co.uk` con su clave de API. Omlet no publica ninguna API local. `/data` guarda los últimos valores que comparan los disparadores de escena. Con Gladys Plus, la URL de webhook que construye Gladys se pega en la consola de desarrolladores de Omlet para recibir actualizaciones al instante.

## Dispositivos y funciones

| Función                             | Categoría / tipo                        | Unidad            | Controlable |
| ----------------------------------- | --------------------------------------- | ----------------- | ----------- |
| Puerta                              | `shutter` / `state`                     | abrir/cerrar      | sí          |
| Puerta cerrada                      | `opening-sensor` / `binary`             | 1 cerrada         | no          |
| Estado de la puerta                 | `text` / `text`                         | —                 | no          |
| Fallo de la puerta                  | `text` / `text`                         | —                 | no          |
| Luminosidad                         | `light-sensor` / `integer`              | 0–100             | no          |
| Luz                                 | `light` / `binary`                      | encendida/apagada | sí          |
| Comedero                            | `shutter` / `state`                     | abrir/cerrar      | sí          |
| Comedero cerrado                    | `opening-sensor` / `binary`             | 1 cerrado         | no          |
| Nivel de pienso                     | `level-sensor` / `liquid-level-percent` | %                 | no          |
| Fallo del comedero                  | `text` / `text`                         | —                 | no          |
| Ventilador                          | `switch` / `binary`                     | encendido/apagado | sí          |
| Temperatura / humedad del gallinero | `temperature-sensor`, `humidity-sensor` | °C, %             | no          |
| Batería                             | `battery` / `integer`                   | %                 | no          |

Una puerta con su luz tiene 7 funciones, un ventilador 4, un comedero 5. El id externo viene del número de serie del dispositivo (`deviceSerial`, si no `deviceId`), nunca de su nombre. La luminosidad es la escala propia de Omlet de 0 a 100: Gladys solo acepta lux para un sensor de luz, por eso no tiene unidad.

## Disparadores, acciones de escena y widgets

![Ilustración generada de los dos widgets: el gallinero con sus insignias y los botones Abrir / Cerrar, y la conexión a la API Omlet — no es una captura de pantalla](docs/assets/widgets.es.png)

Widgets:

- **Gallinero**: una insignia por dispositivo (abierta, cerrada, en curso, fallo, sin conexión) y desde cuándo la puerta está abierta o cerrada, detalles al tocar (horario, luminosidad, batería, Wi-Fi, reposo nocturno), **Abrir** / **Cerrar** para todas las puertas del widget tras confirmar, **Actualizar**. Ajustes: los dispositivos que mostrar (8 como máximo).
- **Omlet**: puertas abiertas, batería más baja, conexión, última lectura, eventos de Gladys Plus, **Actualizar**.

Disparadores (filtrados por dispositivo, los de la puerta también por elemento): una puerta del gallinero se abre, se cierra (por su horario, la app Omlet o el panel, nunca por Gladys), indica un fallo; una batería está baja; queda poco pienso; un dispositivo se desconecta, vuelve a conectarse.

Acciones: ejecutar una acción Omlet (abrir, cerrar, detener, luz o ventilador, impulso, calibrar, reiniciar…; nunca el restablecimiento de fábrica), cambiar el horario de la puerta (guardado en la puerta), leer los dispositivos ahora.

Ejemplos:

- Cuando se cierra una puerta del gallinero → notificar «Las gallinas están dentro».
- Cada día a las 21:00, si «Puerta cerrada» sigue en abierta → alerta y «Cerrar la puerta».
- El 1 de noviembre → cierre a las 17:30; el 1 de abril → 21:00.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (las instancias anteriores no pueden instalarla).
- Dispositivos Omlet configurados en la app Omlet.
- Una clave de API de la [consola de desarrolladores de Omlet](https://smart.omlet.com/developers) (acceso con la cuenta de la app Omlet, API Keys → Generate Key).

## Instalación

- **Desde la tienda**: Integraciones → Omlet → Instalar.
- **Desde la URL del repositorio**: Integraciones → integración externa → `https://github.com/William-De71/gladys-omlet`.
- **Modo desarrollador**: ejecute `npm start` con las variables que da Gladys (ver Desarrollo).

## Configuración

| Campo o botón                            | Por defecto | Función                                                        |
| ---------------------------------------- | ----------- | -------------------------------------------------------------- |
| Clave de API                             | —           | Obligatoria, secreta: nunca se vuelve a mostrar ni se registra |
| Intervalo de lectura                     | 5 min       | 1, 2, 5, 10 o 15 minutos; una petición para todos              |
| Umbral de batería baja (%)               | 20          | El disparador «batería baja»                                   |
| Umbral de pienso bajo (%)                | 20          | El disparador «pienso bajo»                                    |
| Idioma de los textos de los dispositivos | automático  | Nombres de las funciones y estados de la puerta                |
| Webhooks de Gladys Plus                  | —           | Opcional: la URL que pegar en Omlet → Manage Webhooks          |
| Probar la conexión                       | —           | Comprueba la clave, lee los dispositivos y los lista           |

## Uso

1. Pegue la clave de API y pulse **Probar la conexión** (Integraciones → Omlet → Configuración).
2. **Descubrir** y añada los dispositivos que quiera.
3. Añada los widgets **Gallinero** y **Omlet** a un panel.
4. Cree escenas con las funciones de los dispositivos, los disparadores y las acciones.

## Desarrollo

```bash
npm install
npm test                       # node --test, nunca toca la red
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg desde docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<idioma>.png
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR` (los da Gladys en modo desarrollador), y la integración lee `TZ` (la puerta indica sus horas sin zona). `DEBUG=gladys-integration-sdk` muestra los registros del SDK.

Las pruebas cubren el cliente de la API (clave Bearer, 401 / 429 / 5xx, API inaccesible, URL de acción limitadas a la API de Omlet, espaciado), el modelo de datos (estados de la puerta, fechas con cambio de hora, ventilador, comedero, valores raros), los dispositivos (campos que exige el descubrimiento, pares categoría / tipo, unidades), los disparadores, los widgets (`validateWidgetContent`), el manifiesto, los cuatro idiomas, el script de release y toda la integración frente al Gladys falso del SDK y una API falsa (comandos, lecturas de seguimiento, disparadores, webhook, clave rechazada, ralentización, reinicio). `test/structure.test.js` congela todas las claves que guardan los usuarios.

## Proceso de release

![Pipeline de release (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` lanza la CI y luego calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (menor antes de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de release, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título de la pull request se convierte en el commit squash y luego en la línea del changelog: escríbalo en inglés, para el usuario (`pr-title.yml` lo comprueba). Nunca edite `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar.
- **Rama protegida**: los rulesets exigen una pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La release sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la release los llama, o láncelos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una release.
- Tras la primera release, haga público el paquete de `ghcr.io` (Package settings → Change visibility); si no, Gladys no puede descargarlo.

## Solución de problemas

Vea [docs/es.md](docs/es.md#solución-de-problemas). Informe de los problemas con las versiones de Gladys y de la integración, sus dispositivos Omlet, el resultado de «Probar la conexión» y los registros de la integración. Nunca pegue su clave de API.

## Contribuir

Las issues y pull requests son bienvenidas. Ejecute `npm run format:check && npm run lint && npm test` antes de abrir una pull request y mantenga sin cambios todos los ids externos y claves guardadas (ver [CLAUDE.md](CLAUDE.md)).

## Seguridad

Vea [SECURITY.md](SECURITY.md): informe de las vulnerabilidades en privado. La clave de API es un campo `secret`: nunca se registra, nunca se escribe en `/data`, solo se envía a `x107.omlet.co.uk` por HTTPS; una URL de acción anunciada por un dispositivo solo se sigue en ese host. Los envíos del webhook no están autenticados: nunca cambian un estado, solo adelantan una lectura. Elimine la clave en la consola de desarrolladores de Omlet para retirar el acceso en cualquier momento.

## Capturas por venir

Las imágenes de arriba son ilustraciones, no capturas de pantalla. Las capturas reales irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (clave de API y «Probar la conexión»), `discovery.png`, `device.png` (la puerta), `scene.png`.

## Licencia

[Apache License 2.0](LICENSE) — vea también [NOTICE](NOTICE). Omlet es una marca de Omlet Ltd. Los datos de la API vienen de la documentación oficial para desarrolladores de Omlet; los campos que no describe, de [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant) (MIT), citado en NOTICE; no se copió ningún código. Gracias a la documentación y al SDK de Gladys.
