// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, door state texts, widget contents, toasts, messages
// of the Configuration screen. Vocabulary of the Gladys interface: appareil /
// Gerät / dispositivo, scène / Szene / escena; the coop door is "trappe" in
// French (as in the Omlet app), "Klappe" in German, "puerta" in Spanish.
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  // feature names (Discovery, device page)
  feature_door: { en: 'Coop door', fr: 'Trappe', de: 'Hühnerklappe', es: 'Puerta' },
  feature_door_closed: {
    en: 'Door closed',
    fr: 'Trappe fermée',
    de: 'Klappe geschlossen',
    es: 'Puerta cerrada',
  },
  feature_door_state: {
    en: 'Door state',
    fr: 'État de la trappe',
    de: 'Klappenstatus',
    es: 'Estado de la puerta',
  },
  feature_door_fault: {
    en: 'Door fault',
    fr: 'Défaut de la trappe',
    de: 'Klappenfehler',
    es: 'Fallo de la puerta',
  },
  feature_light_level: {
    en: 'Light level',
    fr: 'Luminosité',
    de: 'Helligkeit',
    es: 'Luminosidad',
  },
  feature_light: { en: 'Coop light', fr: 'Lampe', de: 'Stalllicht', es: 'Luz' },
  feature_feeder: { en: 'Feeder', fr: 'Mangeoire', de: 'Futterautomat', es: 'Comedero' },
  feature_feeder_closed: {
    en: 'Feeder closed',
    fr: 'Mangeoire fermée',
    de: 'Futterautomat geschlossen',
    es: 'Comedero cerrado',
  },
  feature_feed_level: {
    en: 'Feed level',
    fr: 'Niveau de nourriture',
    de: 'Futterstand',
    es: 'Nivel de pienso',
  },
  feature_feeder_fault: {
    en: 'Feeder fault',
    fr: 'Défaut de la mangeoire',
    de: 'Fehler Futterautomat',
    es: 'Fallo del comedero',
  },
  feature_fan: { en: 'Fan', fr: 'Ventilateur', de: 'Lüfter', es: 'Ventilador' },
  feature_temperature: {
    en: 'Coop temperature',
    fr: 'Température du poulailler',
    de: 'Stalltemperatur',
    es: 'Temperatura del gallinero',
  },
  feature_humidity: {
    en: 'Coop humidity',
    fr: 'Humidité du poulailler',
    de: 'Stallfeuchte',
    es: 'Humedad del gallinero',
  },
  feature_battery: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },

  // door states (text feature, widget)
  door_unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
  door_open: { en: 'Open', fr: 'Ouverte', de: 'Offen', es: 'Abierta' },
  door_closed: { en: 'Closed', fr: 'Fermée', de: 'Geschlossen', es: 'Cerrada' },
  door_opening: { en: 'Opening', fr: 'Ouverture', de: 'Öffnet', es: 'Abriéndose' },
  door_closing: { en: 'Closing', fr: 'Fermeture', de: 'Schließt', es: 'Cerrándose' },
  door_calibrating: { en: 'Calibrating', fr: 'Calibrage', de: 'Kalibriert', es: 'Calibrando' },
  door_openstopped: {
    en: 'Stopped while opening',
    fr: 'Arrêtée en ouverture',
    de: 'Beim Öffnen gestoppt',
    es: 'Detenida al abrir',
  },
  door_closestopped: {
    en: 'Stopped while closing',
    fr: 'Arrêtée en fermeture',
    de: 'Beim Schließen gestoppt',
    es: 'Detenida al cerrar',
  },
  door_stopping: { en: 'Stopping', fr: 'Arrêt', de: 'Stoppt', es: 'Deteniéndose' },
  door_openpending: {
    en: 'Waiting to open',
    fr: 'Ouverture en attente',
    de: 'Öffnen ausstehend',
    es: 'Apertura pendiente',
  },
  door_closepending: {
    en: 'Waiting to close',
    fr: 'Fermeture en attente',
    de: 'Schließen ausstehend',
    es: 'Cierre pendiente',
  },
  fault_none: { en: 'None', fr: 'Aucun', de: 'Keiner', es: 'Ninguno' },
  fault_blocked: { en: 'Blocked', fr: 'Bloquée', de: 'Blockiert', es: 'Bloqueada' },
  fault_crush: {
    en: 'Obstacle detected',
    fr: 'Obstacle détecté',
    de: 'Hindernis erkannt',
    es: 'Obstáculo detectado',
  },
  fault_wiring: { en: 'Wiring', fr: 'Câblage', de: 'Verkabelung', es: 'Cableado' },
  fault_general: { en: 'Fault', fr: 'Défaut', de: 'Fehler', es: 'Fallo' },
  stateOn: { en: 'on', fr: 'allumé', de: 'an', es: 'encendido' },
  stateOff: { en: 'off', fr: 'éteint', de: 'aus', es: 'apagado' },
  power_internal: { en: 'battery', fr: 'batterie', de: 'Batterie', es: 'batería' },
  power_external: {
    en: 'mains adapter',
    fr: 'adaptateur secteur',
    de: 'Netzteil',
    es: 'adaptador de red',
  },

  // widget: coop
  badgeOpen: { en: 'Open', fr: 'Ouverte', de: 'Offen', es: 'Abierta' },
  badgeClosed: { en: 'Closed', fr: 'Fermée', de: 'Zu', es: 'Cerrada' },
  badgeWaiting: { en: 'On its way', fr: 'En cours', de: 'Läuft', es: 'En curso' },
  badgeFault: { en: 'Fault', fr: 'Défaut', de: 'Fehler', es: 'Fallo' },
  badgeOffline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  badgeOn: { en: 'On', fr: 'Marche', de: 'An', es: 'Encendido' },
  badgeOff: { en: 'Off', fr: 'Arrêt', de: 'Aus', es: 'Apagado' },
  since: { en: 'since {when}', fr: 'depuis {when}', de: 'seit {when}', es: 'desde {when}' },
  feedShort: {
    en: 'feed {n} %',
    fr: 'nourriture {n} %',
    de: 'Futter {n} %',
    es: 'pienso {n} %',
  },
  modeTime: { en: 'at a set time', fr: 'à heure fixe', de: 'zur festen Zeit', es: 'a hora fija' },
  modeManual: { en: 'manual', fr: 'manuelle', de: 'manuell', es: 'manual' },
  modeLight: {
    en: 'light level {level}',
    fr: 'luminosité {level}',
    de: 'Helligkeit {level}',
    es: 'luminosidad {level}',
  },
  modeLatest: {
    en: 'at the latest {time}',
    fr: 'au plus tard {time}',
    de: 'spätestens {time}',
    es: 'a más tardar {time}',
  },
  detailDoor: { en: 'Door', fr: 'Trappe', de: 'Klappe', es: 'Puerta' },
  detailFeeder: { en: 'Feeder', fr: 'Mangeoire', de: 'Futterautomat', es: 'Comedero' },
  detailFault: { en: 'Fault', fr: 'Défaut', de: 'Fehler', es: 'Fallo' },
  detailLastOpen: {
    en: 'Last opened',
    fr: 'Dernière ouverture',
    de: 'Zuletzt geöffnet',
    es: 'Última apertura',
  },
  detailLastClose: {
    en: 'Last closed',
    fr: 'Dernière fermeture',
    de: 'Zuletzt geschlossen',
    es: 'Último cierre',
  },
  detailFeed: { en: 'Feed', fr: 'Nourriture', de: 'Futter', es: 'Pienso' },
  detailOpens: { en: 'Opens', fr: 'Ouverture', de: 'Öffnet', es: 'Abre' },
  detailCloses: { en: 'Closes', fr: 'Fermeture', de: 'Schließt', es: 'Cierra' },
  detailLight: {
    en: 'Light level',
    fr: 'Luminosité',
    de: 'Helligkeit',
    es: 'Luminosidad',
  },
  detailCoopLight: { en: 'Coop light', fr: 'Lampe', de: 'Stalllicht', es: 'Luz' },
  detailFan: { en: 'Fan', fr: 'Ventilateur', de: 'Lüfter', es: 'Ventilador' },
  detailTemperature: {
    en: 'Temperature',
    fr: 'Température',
    de: 'Temperatur',
    es: 'Temperatura',
  },
  detailHumidity: { en: 'Humidity', fr: 'Humidité', de: 'Feuchte', es: 'Humedad' },
  detailBattery: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
  detailPower: { en: 'Power', fr: 'Alimentation', de: 'Stromversorgung', es: 'Alimentación' },
  detailWifi: { en: 'Wi-Fi', fr: 'Wi-Fi', de: 'WLAN', es: 'Wi-Fi' },
  detailSleep: {
    en: 'Overnight sleep',
    fr: 'Veille de nuit',
    de: 'Nachtruhe',
    es: 'Reposo nocturno',
  },
  detailFirmware: { en: 'Firmware', fr: 'Micrologiciel', de: 'Firmware', es: 'Firmware' },
  captionUpdated: {
    en: 'Updated {ago}',
    fr: 'Mis à jour {ago}',
    de: 'Aktualisiert {ago}',
    es: 'Actualizado {ago}',
  },
  captionUpdatedHidden: {
    en: 'Updated {ago} · {n} more not shown',
    fr: 'Mis à jour {ago} · {n} autre(s) non affiché(s)',
    de: 'Aktualisiert {ago} · {n} weitere ausgeblendet',
    es: 'Actualizado {ago} · {n} más sin mostrar',
  },
  emptyDevices: {
    en: 'Omlet lists no device on this account yet: set up your coop door in the Omlet app.',
    fr: 'Omlet ne liste encore aucun appareil sur ce compte : installez votre trappe dans l’application Omlet.',
    de: 'Omlet listet für dieses Konto noch kein Gerät: Richten Sie Ihre Klappe in der Omlet-App ein.',
    es: 'Omlet aún no lista ningún dispositivo en esta cuenta: configure su puerta en la app Omlet.',
  },
  buttonOpen: { en: 'Open', fr: 'Ouvrir', de: 'Öffnen', es: 'Abrir' },
  buttonClose: { en: 'Close', fr: 'Fermer', de: 'Schließen', es: 'Cerrar' },
  buttonRefresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },

  // widget: status
  tileOpen: {
    en: 'Doors open',
    fr: 'Trappes ouvertes',
    de: 'Klappen offen',
    es: 'Puertas abiertas',
  },
  tileBattery: {
    en: 'Lowest battery',
    fr: 'Batterie la plus basse',
    de: 'Niedrigste Batterie',
    es: 'Batería más baja',
  },
  rowConnection: { en: 'Omlet API', fr: 'API Omlet', de: 'Omlet-API', es: 'API Omlet' },
  rowLastReading: {
    en: 'Last reading',
    fr: 'Dernier relevé',
    de: 'Letzte Abfrage',
    es: 'Última lectura',
  },
  rowInterval: { en: 'Reading', fr: 'Relevé', de: 'Abfrage', es: 'Lectura' },
  rowWebhook: { en: 'Live events', fr: 'Événements', de: 'Ereignisse', es: 'Eventos' },
  rowPaused: { en: 'Paused', fr: 'En pause', de: 'Pausiert', es: 'En pausa' },
  webhookOff: {
    en: 'no Gladys Plus',
    fr: 'sans Gladys Plus',
    de: 'ohne Gladys Plus',
    es: 'sin Gladys Plus',
  },
  webhookWaiting: { en: 'waiting', fr: 'en attente', de: 'wartet', es: 'en espera' },
  webhookLast: { en: '{ago}', fr: '{ago}', de: '{ago}', es: '{ago}' },
  everyMinutes: {
    en: 'every {n} min',
    fr: 'toutes les {n} min',
    de: 'alle {n} Min.',
    es: 'cada {n} min',
  },
  inMinutes: { en: 'in {n} min', fr: 'dans {n} min', de: 'in {n} Min.', es: 'en {n} min' },
  connection_ok: { en: 'Connected', fr: 'Connectée', de: 'Verbunden', es: 'Conectada' },
  connection_unknown: { en: 'Starting', fr: 'Démarrage', de: 'Startet', es: 'Iniciando' },
  connection_unconfigured: {
    en: 'Not configured',
    fr: 'Non configurée',
    de: 'Nicht eingerichtet',
    es: 'Sin configurar',
  },
  connection_refused: {
    en: 'API key refused',
    fr: 'Clé d’API refusée',
    de: 'API-Schlüssel abgelehnt',
    es: 'Clave de API rechazada',
  },
  connection_rate_limited: {
    en: 'Too many requests',
    fr: 'Trop de requêtes',
    de: 'Zu viele Anfragen',
    es: 'Demasiadas peticiones',
  },
  connection_error: {
    en: 'Unreachable',
    fr: 'Injoignable',
    de: 'Nicht erreichbar',
    es: 'Inaccesible',
  },
  connection_unknown_hint: {
    en: 'Waiting for the first reading of Omlet.',
    fr: 'En attente du premier relevé Omlet.',
    de: 'Warten auf die erste Abfrage von Omlet.',
    es: 'Esperando la primera lectura de Omlet.',
  },
  connection_unconfigured_hint: {
    en: 'Enter an API key of the Omlet developer console (smart.omlet.com/developers, same login as the Omlet app) in the configuration of the integration.',
    fr: 'Saisissez une clé d’API de la console développeur Omlet (smart.omlet.com/developers, mêmes identifiants que l’application Omlet) dans la configuration de l’intégration.',
    de: 'Geben Sie einen API-Schlüssel aus der Omlet-Entwicklerkonsole (smart.omlet.com/developers, gleiche Anmeldung wie in der Omlet-App) in der Konfiguration der Integration ein.',
    es: 'Introduzca una clave de API de la consola de desarrolladores de Omlet (smart.omlet.com/developers, mismo acceso que la app Omlet) en la configuración de la integración.',
  },
  connection_refused_hint: {
    en: 'Omlet refuses the API key: it was mistyped or deleted. Generate a new one in the Omlet developer console.',
    fr: 'Omlet refuse la clé d’API : elle est mal recopiée ou a été supprimée. Générez-en une nouvelle dans la console développeur Omlet.',
    de: 'Omlet lehnt den API-Schlüssel ab: Er ist falsch kopiert oder wurde gelöscht. Erzeugen Sie in der Omlet-Entwicklerkonsole einen neuen.',
    es: 'Omlet rechaza la clave de API: está mal copiada o se eliminó. Genere una nueva en la consola de desarrolladores de Omlet.',
  },
  connection_rate_limited_hint: {
    en: 'Omlet asks to slow down: the integration waits longer between two readings, then goes back to normal by itself.',
    fr: 'Omlet demande de ralentir : l’intégration espace ses relevés, puis revient d’elle-même au rythme normal.',
    de: 'Omlet bittet um weniger Anfragen: Die Integration fragt seltener ab und kehrt dann von selbst zum normalen Takt zurück.',
    es: 'Omlet pide reducir el ritmo: la integración espacia sus lecturas y vuelve sola al ritmo normal.',
  },
  connection_error_hint: {
    en: 'The Omlet API does not answer. Check the Internet connection of Gladys; the integration tries again at every reading.',
    fr: 'L’API Omlet ne répond pas. Vérifiez la connexion Internet de Gladys ; l’intégration réessaie à chaque relevé.',
    de: 'Die Omlet-API antwortet nicht. Prüfen Sie die Internetverbindung von Gladys; die Integration versucht es bei jeder Abfrage erneut.',
    es: 'La API Omlet no responde. Compruebe la conexión a Internet de Gladys; la integración lo reintenta en cada lectura.',
  },

  // relative times
  never: { en: 'never', fr: 'jamais', de: 'nie', es: 'nunca' },
  justNow: { en: 'just now', fr: 'à l’instant', de: 'gerade eben', es: 'ahora mismo' },
  minutesAgo: { en: '{n} min ago', fr: 'il y a {n} min', de: 'vor {n} Min.', es: 'hace {n} min' },
  hoursAgo: { en: '{n} h ago', fr: 'il y a {n} h', de: 'vor {n} Std.', es: 'hace {n} h' },
  daysAgo: { en: '{n} days ago', fr: 'il y a {n} jours', de: 'vor {n} Tagen', es: 'hace {n} días' },

  // Configuration screen (setConnectionStatus)
  statusUnconfigured: {
    en: 'Enter an API key generated in the Omlet developer console (smart.omlet.com/developers).',
    fr: 'Saisissez une clé d’API générée dans la console développeur Omlet (smart.omlet.com/developers).',
    de: 'Geben Sie einen in der Omlet-Entwicklerkonsole erzeugten API-Schlüssel ein (smart.omlet.com/developers).',
    es: 'Introduzca una clave de API generada en la consola de desarrolladores de Omlet (smart.omlet.com/developers).',
  },
  statusRefused: {
    en: 'Omlet refuses the API key: generate a new one in the developer console.',
    fr: 'Omlet refuse la clé d’API : générez-en une nouvelle dans la console développeur.',
    de: 'Omlet lehnt den API-Schlüssel ab: Erzeugen Sie in der Entwicklerkonsole einen neuen.',
    es: 'Omlet rechaza la clave de API: genere una nueva en la consola de desarrolladores.',
  },
  statusRateLimited: {
    en: 'Omlet asks to slow down: next reading in {n} min.',
    fr: 'Omlet demande de ralentir : prochain relevé dans {n} min.',
    de: 'Omlet bittet um weniger Anfragen: nächste Abfrage in {n} Min.',
    es: 'Omlet pide reducir el ritmo: próxima lectura en {n} min.',
  },
  statusError: {
    en: 'The Omlet API does not answer ({error}); next try at the next reading.',
    fr: 'L’API Omlet ne répond pas ({error}) ; nouvel essai au prochain relevé.',
    de: 'Die Omlet-API antwortet nicht ({error}); neuer Versuch bei der nächsten Abfrage.',
    es: 'La API Omlet no responde ({error}); nuevo intento en la próxima lectura.',
  },
  statusOk: {
    en: '{count} Omlet device(s), {open} door(s) open, read every {minutes} min.',
    fr: '{count} appareil(s) Omlet, {open} trappe(s) ouverte(s), relevé toutes les {minutes} min.',
    de: '{count} Omlet-Gerät(e), {open} Klappe(n) offen, Abfrage alle {minutes} Min.',
    es: '{count} dispositivo(s) Omlet, {open} puerta(s) abierta(s), lectura cada {minutes} min.',
  },
  statusNoDevice: {
    en: 'Connected, but Omlet lists no device on this account: set up your coop door in the Omlet app first.',
    fr: 'Connectée, mais Omlet ne liste aucun appareil sur ce compte : installez d’abord votre trappe dans l’application Omlet.',
    de: 'Verbunden, aber Omlet listet für dieses Konto kein Gerät: Richten Sie zuerst Ihre Klappe in der Omlet-App ein.',
    es: 'Conectada, pero Omlet no lista ningún dispositivo en esta cuenta: configure primero su puerta en la app Omlet.',
  },

  // toasts of the widget buttons
  toastNoDoor: {
    en: 'No door to move here.',
    fr: 'Aucune trappe à manœuvrer ici.',
    de: 'Hier gibt es keine Klappe zu bewegen.',
    es: 'No hay ninguna puerta que mover aquí.',
  },
  toastOpen: {
    en: 'Opening sent to {n} door(s): it happens at their next check-in (2 to 10 min).',
    fr: 'Ouverture envoyée à {n} trappe(s) : elle a lieu à leur prochaine connexion (2 à 10 min).',
    de: 'Öffnen an {n} Klappe(n) gesendet: Es geschieht bei der nächsten Verbindung (2 bis 10 Min.).',
    es: 'Apertura enviada a {n} puerta(s): ocurre en su próxima conexión (2 a 10 min).',
  },
  toastClose: {
    en: 'Closing sent to {n} door(s): it happens at their next check-in (2 to 10 min).',
    fr: 'Fermeture envoyée à {n} trappe(s) : elle a lieu à leur prochaine connexion (2 à 10 min).',
    de: 'Schließen an {n} Klappe(n) gesendet: Es geschieht bei der nächsten Verbindung (2 bis 10 Min.).',
    es: 'Cierre enviado a {n} puerta(s): ocurre en su próxima conexión (2 a 10 min).',
  },
  toastPartial: {
    en: 'Sent to {n} door(s), {failed} refused: see the integration status.',
    fr: 'Envoyé à {n} trappe(s), {failed} refusé(s) : voir l’état de l’intégration.',
    de: 'An {n} Klappe(n) gesendet, {failed} abgelehnt: siehe Status der Integration.',
    es: 'Enviado a {n} puerta(s), {failed} rechazado(s): vea el estado de la integración.',
  },
  toastRefreshed: {
    en: '{n} device(s) read.',
    fr: '{n} appareil(s) relevé(s).',
    de: '{n} Gerät(e) abgefragt.',
    es: '{n} dispositivo(s) leído(s).',
  },
  toastFailed: {
    en: 'Omlet: {error}',
    fr: 'Omlet : {error}',
    de: 'Omlet: {error}',
    es: 'Omlet: {error}',
  },

  // "Test the connection" button
  testOk: {
    en: 'Connected as {account}. {count} device(s): {list}',
    fr: 'Connexion réussie ({account}). {count} appareil(s) : {list}',
    de: 'Verbunden als {account}. {count} Gerät(e): {list}',
    es: 'Conexión correcta ({account}). {count} dispositivo(s): {list}',
  },
  testDevice: {
    en: '{name} ({state}, {features} features)',
    fr: '{name} ({state}, {features} fonctionnalités)',
    de: '{name} ({state}, {features} Funktionen)',
    es: '{name} ({state}, {features} funciones)',
  },
};

/**
 * @description Whether a value is one of the languages of the integration.
 * @param {unknown} language - The value.
 * @returns {boolean} A language.
 */
const isLanguage = (language) => LANGUAGES.includes(language);

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('minutesAgo', 'fr', { n: 3 }); // -> 'il y a 3 min'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) return key;
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A number written in a language ("20,5", "20.5").
 * @param {number} n - The number.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
const formatNumber = (n, language) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: 1 }).format(n);

/**
 * @description How long ago an instant was: "just now", "12 min ago".
 * @param {number} at - The instant, in ms (0: never).
 * @param {number} now - Now, in ms.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function ago(at, now, language) {
  if (!at) return t('never', language);
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return t('justNow', language);
  if (minutes < 60) return t('minutesAgo', language, { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t('hoursAgo', language, { n: hours });
  return t('daysAgo', language, { n: Math.floor(hours / 24) });
}

export { LANGUAGES, TEXTS, isLanguage, t, all, formatNumber, ago };
