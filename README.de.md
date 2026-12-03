# Gladys Omlet

[English](README.md) · [Français](README.fr.md) · **Deutsch** · [Español](README.es.md)

[![Lizenz: Apache-2.0](https://img.shields.io/badge/Lizenz-Apache--2.0-blue.svg)](LICENSE)
[![Neueste Version](https://img.shields.io/github/v/release/William-De71/gladys-omlet?sort=semver)](https://github.com/William-De71/gladys-omlet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-omlet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-omlet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Omlet für Gladys Assistant](cover.jpg)

Externe Integration für [Gladys Assistant](https://gladysassistant.com) für **Omlet-Smart-Coop**-Geräte: die automatische Hühnerklappe mit ihrem Licht, den Stalllüfter und den Futterautomaten. Sie nutzt die offizielle Omlet-API mit Ihrem eigenen API-Schlüssel und ergänzt Szenenauslöser (Klappe durch ihren Zeitplan geöffnet oder geschlossen, Fehler, Batterie niedrig…), Szenenaktionen (auch den Zeitplan der Klappe) und Dashboard-Widgets.

Benutzerdokumentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Nicht mit Omlet verbunden. **Noch nicht mit einem echten Omlet-Gerät getestet**: Die Anfragen folgen der offiziellen Entwicklerdokumentation von Omlet und ihrem OpenAPI-Dokument; die dort nicht beschriebenen Felder (Lüfter, Futterautomat, Seriennummer, Verbindung) folgen der Home-Assistant-Integration [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant).

## Funktionen

- **Ein Gerät je Omlet-Gerät**: Hühnerklappe (öffnen / schließen / stoppen, offen oder geschlossen, Status, Fehler, Helligkeit), Coop Light, Smart Coop Fan (an / aus, Stalltemperatur und -feuchte), Smart Feeder (öffnen / schließen, Futterstand, Fehler), Batterie.
- Alle Geräte mit **einer Anfrage** alle 1 bis 15 Minuten gelesen; ein Befehl wird von der Omlet-Cloud eingereiht, als „läuft“ angezeigt und von Abfragen nach 30 s, 2, 5 und 10 Minuten gefolgt.
- **7 Szenenauslöser**, **3 Szenenaktionen** und **2 Dashboard-Widgets** (unten), eine Schaltfläche **Verbindung testen**.
- Optionale **Sofort-Updates** über einen Gladys-Plus-Webhook: Ein Ereignis zieht nur die nächste Abfrage vor, seinem Inhalt wird nie vertraut.
- Vier Sprachen überall: Englisch, Französisch, Deutsch, Spanisch.

## Funktionsweise

![Architektur: Gladys spricht mit dem Container der Integration, der die Omlet-Cloud liest und dort Befehle einreiht; die Geräte holen sie bei ihrer nächsten Verbindung ab (Illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[Container gladys-omlet]
  I -- "Geräte, geänderte Zustände, Szenenereignisse, Widgets" --> G
  I -- "GET /device alle 1-15 Min. (API-Schlüssel als Bearer)" --> O[Omlet-API]
  I -- "POST /device/{id}/action/{action}, PATCH configuration" --> O
  O -- "eingereiht bis zur nächsten Verbindung (2-10 Min.)" --> H[Klappe, Lüfter, Futterautomat]
  O -. "optionaler Webhook über Gladys Plus" .-> G
  S[(/data/state.json)] -- "letzte von den Auslösern verglichene Werte" --> I
```

Von einem Befehl zu einer Szene:

```mermaid
sequenceDiagram
  participant U as Benutzer
  participant G as Gladys
  participant I as Integration
  participant O as Omlet-API
  participant D as Hühnerklappe
  I->>O: GET /device (alle Geräte)
  O-->>I: Klappe offen, Batterie 83 %, Zeitplan Licht 15 / 17:45
  I->>G: gefundene Geräte
  U->>G: Entdecken, „Coop door“ hinzufügen
  G->>I: Gerät angelegt
  I->>G: Klappe offen, Helligkeit 42, Batterie 83…
  U->>G: Klappe schließen
  G->>I: setValue
  I->>O: POST /device/…/action/close (eingereiht)
  I->>G: Widget-Badge „läuft“
  D->>O: Verbindung (2 bis 10 Min. später), schließt
  I->>O: Folgeabfrage
  I->>G: Klappe geschlossen (kein Auslöser: Gladys hat es verlangt)
  Note over D: abends schließt die Klappe nach ihrem eigenen Zeitplan
  I->>O: GET /device
  I->>G: Szenenereignis door_closed
  G->>G: die Szene sendet „Die Hühner sind drin“
```

### Transport

`transports: ["cloud"]`: Jede Anfrage geht mit Ihrem API-Schlüssel an `x107.omlet.co.uk`. Omlet veröffentlicht keine lokale API. `/data` behält die letzten von den Szenenauslösern verglichenen Werte. Mit Gladys Plus lässt sich die von Gladys gebildete Webhook-URL für Sofort-Updates in der Omlet-Entwicklerkonsole einfügen.

## Geräte und Funktionen

| Funktion                       | Kategorie / Typ                         | Einheit          | Steuerbar |
| ------------------------------ | --------------------------------------- | ---------------- | --------- |
| Hühnerklappe                   | `shutter` / `state`                     | öffnen/schließen | ja        |
| Klappe geschlossen             | `opening-sensor` / `binary`             | 1 geschlossen    | nein      |
| Klappenstatus                  | `text` / `text`                         | —                | nein      |
| Klappenfehler                  | `text` / `text`                         | —                | nein      |
| Helligkeit                     | `light-sensor` / `integer`              | 0–100            | nein      |
| Stalllicht                     | `light` / `binary`                      | an / aus         | ja        |
| Futterautomat                  | `shutter` / `state`                     | öffnen/schließen | ja        |
| Futterautomat geschlossen      | `opening-sensor` / `binary`             | 1 geschlossen    | nein      |
| Futterstand                    | `level-sensor` / `liquid-level-percent` | %                | nein      |
| Fehler Futterautomat           | `text` / `text`                         | —                | nein      |
| Lüfter                         | `switch` / `binary`                     | an / aus         | ja        |
| Stalltemperatur / Stallfeuchte | `temperature-sensor`, `humidity-sensor` | °C, %            | nein      |
| Batterie                       | `battery` / `integer`                   | %                | nein      |

Eine Klappe mit Licht hat 7 Funktionen, ein Lüfter 4, ein Futterautomat 5. Die externe ID stammt aus der Seriennummer des Geräts (`deviceSerial`, sonst `deviceId`), nie aus seinem Namen. Die Helligkeit ist Omlets eigene Skala 0–100: Gladys nimmt für einen Lichtsensor nur Lux an, daher hat sie keine Einheit.

## Szenenauslöser, -aktionen und Widgets

![Generierte Illustration der zwei Widgets: der Hühnerstall mit seinen Badges und den Schaltflächen Öffnen / Schließen, und die Verbindung zur Omlet-API — kein Screenshot](docs/assets/widgets.de.png)

Widgets:

- **Hühnerstall**: ein Badge je Gerät (offen, zu, läuft, Fehler, offline) und seit wann die Klappe offen oder geschlossen ist, Details beim Antippen (Zeitplan, Helligkeit, Batterie, WLAN, Nachtruhe), **Öffnen** / **Schließen** für alle Klappen des Widgets nach Bestätigung, **Aktualisieren**. Einstellungen: die anzuzeigenden Geräte (höchstens 8).
- **Omlet**: offene Klappen, niedrigste Batterie, Verbindung, letzte Abfrage, Ereignisse von Gladys Plus, **Aktualisieren**.

Szenenauslöser (nach Gerät gefiltert, die der Klappe auch nach Teil): Eine Hühnerklappe öffnet sich, schließt sich (durch ihren Zeitplan, die Omlet-App oder das Bedienteil, nie durch Gladys selbst), meldet einen Fehler; eine Batterie ist schwach; das Futter ist knapp; ein Gerät geht offline, ist wieder online.

Szenenaktionen: Omlet-Aktion ausführen (öffnen, schließen, stoppen, Licht oder Lüfter an / aus, Boost, kalibrieren, neu starten…; nie das Zurücksetzen auf Werkseinstellungen), Zeitplan der Klappe ändern (in der Klappe gespeichert), Geräte jetzt abfragen.

Beispiele:

- Wenn sich eine Hühnerklappe schließt → „Die Hühner sind drin“ melden.
- Jeden Tag um 21:00, wenn „Klappe geschlossen“ noch auf offen steht → Warnung und „Klappe schließen“.
- Am 1. November → Schließen um 17:30; am 1. April → 21:00.

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer (ältere Instanzen können sie nicht installieren).
- In der Omlet-App eingerichtete Omlet-Geräte.
- Ein API-Schlüssel der [Omlet-Entwicklerkonsole](https://smart.omlet.com/developers) (Anmeldung mit dem Konto der Omlet-App, API Keys → Generate Key).

## Installation

- **Aus dem Store**: Integrationen → Omlet → Installieren.
- **Über die URL des Repositorys**: Integrationen → externe Integration → `https://github.com/William-De71/gladys-omlet`.
- **Entwicklermodus**: `npm start` mit den von Gladys gegebenen Variablen starten (siehe Entwicklung).

## Konfiguration

| Feld oder Schaltfläche             | Standard    | Bedeutung                                                  |
| ---------------------------------- | ----------- | ---------------------------------------------------------- |
| API-Schlüssel                      | —           | Pflicht, geheim: nie wieder angezeigt, nie geloggt         |
| Abfrageintervall                   | 5 Min.      | 1, 2, 5, 10 oder 15 Minuten; eine Anfrage für alle Geräte  |
| Schwelle niedrige Batterie (%)     | 20          | Der Auslöser „Batterie niedrig“                            |
| Schwelle niedriger Futterstand (%) | 20          | Der Auslöser „Futter niedrig“                              |
| Sprache der Gerätetexte            | automatisch | Funktionsnamen und Klappenstatus                           |
| Gladys-Plus-Webhooks               | —           | Optional: die URL für Omlet → Manage Webhooks              |
| Verbindung testen                  | —           | Prüft den Schlüssel, liest die Geräte jetzt und listet sie |

## Verwendung

1. API-Schlüssel einfügen, dann **Verbindung testen** drücken (Integrationen → Omlet → Konfiguration).
2. **Entdecken**, dann die gewünschten Geräte hinzufügen.
3. Die Widgets **Hühnerstall** und **Omlet** einem Dashboard hinzufügen.
4. Szenen mit den Gerätefunktionen, den Auslösern und den Aktionen bauen.

## Entwicklung

```bash
npm install
npm test                       # node --test, nie mit Netzwerk
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg aus docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<Sprache>.png
```

Lokal liest das SDK `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` und `GLADYS_INTEGRATION_SELECTOR` (von Gladys im Entwicklermodus gegeben), und die Integration liest `TZ` (die Klappe meldet ihre Uhrzeiten ohne Zeitzone). `DEBUG=gladys-integration-sdk` zeigt die Logs des SDK.

Die Tests decken den API-Client (Bearer-Schlüssel, 401 / 429 / 5xx, nicht erreichbare API, auf die Omlet-API beschränkte Aktions-URLs, Abstand), das Datenmodell (Klappenstatus, Daten über die Zeitumstellung, Lüfter, Futterautomat, seltsame Werte), die Geräte (von der Entdeckung verlangte Felder, Kategorie-/Typ-Paare, Einheiten), die Szenenauslöser, die Widgets (`validateWidgetContent`), das Manifest, die vier Sprachen, das Release-Skript und die ganze Integration gegen das falsche Gladys des SDK und eine falsche API ab (Befehle, Folgeabfragen, Auslöser, Webhook, abgelehnter Schlüssel, Drosselung, Neustart). `test/structure.test.js` friert alle von Benutzern gespeicherten Schlüssel ein.

## Release-Prozess

![Release-Pipeline (Illustration)](docs/assets/release-pipeline.svg)

Jeder Merge auf `main` startet die CI und berechnet dann die Version aus den [Conventional Commits](https://www.conventionalcommits.org/) seit dem letzten Tag: `feat` → Minor, `fix` / `perf` → Patch, `!` oder `BREAKING CHANGE` → Major (Minor vor 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` allein veröffentlichen nichts. Der Changelog-Abschnitt wird erzeugt, der Tag gepusht, das Multi-Architektur-Image gebaut, dann erhält `main` den Release-Commit, das GitHub-Release wird erstellt und ein letzter Job prüft das öffentliche Image, den Store-Validator und das Topic.

- Der Titel der Pull-Request wird zum Squash-Commit, dann zur Changelog-Zeile: auf Englisch und für den Benutzer schreiben (`pr-title.yml` prüft ihn). `CHANGELOG.md` nie von Hand bearbeiten.
- 1.0.0 ist eine Entscheidung: Actions → Release → Run workflow mit `release-as: 1.0.0`. `dry-run` zeigt Version und Notizen, ohne zu veröffentlichen.
- **Geschützter Branch**: Rulesets verlangen eine Pull-Request auf `main` und sperren die Tags `v*`; nur der Maintainer und Deploy-Keys kommen durch. Das Release pusht mit dem Deploy-Key der Umgebung `release` (Secret `RELEASE_DEPLOY_KEY`, nur `main`): Ein Lauf aus einem anderen Branch erhält ihn nie. `build.yml` und `github-release.yml` starten nicht bei einem Tag: Das Release ruft sie auf, oder starten Sie sie von Hand (Actions → Run workflow, mit `version` für das Image), um ein Release abzuschließen.
- Nach dem ersten Release das `ghcr.io`-Paket öffentlich machen (Package settings → Change visibility), sonst kann Gladys es nicht laden.

## Fehlerbehebung

Siehe [docs/de.md](docs/de.md#fehlerbehebung). Melden Sie Probleme mit den Versionen von Gladys und der Integration, Ihren Omlet-Geräten, dem Ergebnis von „Verbindung testen“ und den Logs der Integration. Fügen Sie nie Ihren API-Schlüssel ein.

## Mitwirken

Issues und Pull-Requests sind willkommen. Führen Sie vor einer Pull-Request `npm run format:check && npm run lint && npm test` aus und lassen Sie jede externe ID und jeden gespeicherten Schlüssel unverändert (siehe [CLAUDE.md](CLAUDE.md)).

## Sicherheit

Siehe [SECURITY.md](SECURITY.md): Schwachstellen bitte vertraulich melden. Der API-Schlüssel ist ein `secret`-Feld: nie geloggt, nie in `/data` geschrieben, nur per HTTPS an `x107.omlet.co.uk` gesendet; eine von einem Gerät angekündigte Aktions-URL wird nur auf diesem Host verfolgt. Die Webhook-Sendungen sind nicht authentifiziert: Sie ändern nie einen Zustand, sie ziehen nur eine Abfrage vor. Löschen Sie den Schlüssel in der Omlet-Entwicklerkonsole, um den Zugriff jederzeit zu entziehen.

## Kommende Screenshots

Die Bilder oben sind Illustrationen, keine Screenshots. Echte Screenshots kommen nach `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (API-Schlüssel und „Verbindung testen“), `discovery.png`, `device.png` (die Klappe), `scene.png`.

## Lizenz

[Apache License 2.0](LICENSE) — siehe auch [NOTICE](NOTICE). Omlet ist eine Marke von Omlet Ltd. Die API-Fakten stammen aus der offiziellen Entwicklerdokumentation von Omlet; die dort nicht beschriebenen Felder aus [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant) (MIT), in NOTICE genannt; kein Code wurde kopiert. Danke an die Dokumentation und das SDK von Gladys.
