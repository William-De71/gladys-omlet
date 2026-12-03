# Gladys Omlet

[English](README.md) · **Français** · [Deutsch](README.de.md) · [Español](README.es.md)

[![Licence : Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue.svg)](LICENSE)
[![Dernière version](https://img.shields.io/github/v/release/William-De71/gladys-omlet?sort=semver)](https://github.com/William-De71/gladys-omlet/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-omlet/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-omlet/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Omlet pour Gladys Assistant](cover.jpg)

Intégration externe [Gladys Assistant](https://gladysassistant.com) pour les appareils **Omlet Smart Coop** : la porte automatique de poulailler (trappe) et sa lampe, le ventilateur et la mangeoire. Elle utilise l'API officielle d'Omlet avec votre propre clé d'API, et ajoute des déclencheurs de scène (trappe ouverte ou fermée par ses horaires, défaut, batterie faible…), des actions de scène (dont les horaires de la trappe) et des widgets de tableau de bord.

Documentation utilisateur : [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

Sans lien avec Omlet. **Pas encore testée avec un vrai appareil Omlet** : les requêtes suivent la documentation développeur officielle d'Omlet et son document OpenAPI ; les champs qu'il ne décrit pas (ventilateur, mangeoire, numéro de série, connectivité) suivent l'intégration Home Assistant [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant).

## Fonctionnalités

- **Un appareil par appareil Omlet** : trappe (ouvrir / fermer / arrêter, ouverte ou fermée, état, défaut, luminosité), Coop Light, Smart Coop Fan (marche / arrêt, température et humidité du poulailler), Smart Feeder (ouvrir / fermer, niveau de nourriture, défaut), batterie.
- Tous les appareils relevés en **une requête** toutes les 1 à 15 minutes ; une commande est mise en file par le cloud Omlet, affichée « en cours », puis suivie de relevés 30 s, 2, 5 et 10 minutes après.
- **7 déclencheurs de scène**, **3 actions de scène** et **2 widgets** (ci-dessous), un bouton **Tester la connexion**.
- **Mises à jour instantanées** facultatives par un webhook Gladys Plus : un événement ne fait qu'avancer le relevé suivant, son contenu n'est jamais pris pour argent comptant.
- Quatre langues partout : anglais, français, allemand, espagnol.

## Fonctionnement

![Architecture : Gladys parle au conteneur de l'intégration, qui lit le cloud Omlet et y met les commandes en file ; les appareils les récupèrent à leur prochaine connexion (illustration)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[conteneur gladys-omlet]
  I -- "appareils, états modifiés, événements de scène, widgets" --> G
  I -- "GET /device toutes les 1-15 min (clé d'API Bearer)" --> O[API Omlet]
  I -- "POST /device/{id}/action/{action}, PATCH configuration" --> O
  O -- "en file jusqu'à la prochaine connexion (2-10 min)" --> H[Trappe, ventilateur, mangeoire]
  O -. "webhook facultatif via Gladys Plus" .-> G
  S[(/data/state.json)] -- "dernières valeurs comparées par les déclencheurs" --> I
```

D'une commande à une scène :

```mermaid
sequenceDiagram
  participant U as Utilisateur
  participant G as Gladys
  participant I as Intégration
  participant O as API Omlet
  participant D as Trappe
  I->>O: GET /device (tous les appareils)
  O-->>I: trappe ouverte, batterie 83 %, horaires lumière 15 / 17:45
  I->>G: appareils découverts
  U->>G: Découverte, ajoute « Coop door »
  G->>I: appareil créé
  I->>G: trappe ouverte, luminosité 42, batterie 83…
  U->>G: fermer la trappe
  G->>I: setValue
  I->>O: POST /device/…/action/close (en file)
  I->>G: pastille du widget « en cours »
  D->>O: connexion (2 à 10 min plus tard), se ferme
  I->>O: relevé de suivi
  I->>G: trappe fermée (pas de déclencheur : Gladys l'a demandé)
  Note over D: le soir, la trappe se ferme selon ses propres horaires
  I->>O: GET /device
  I->>G: événement de scène door_closed
  G->>G: la scène envoie « Les poules sont rentrées »
```

### Transport

`transports: ["cloud"]` : chaque requête part vers `x107.omlet.co.uk` avec votre clé d'API. Omlet ne publie aucune API locale. `/data` garde les dernières valeurs comparées par les déclencheurs. Avec Gladys Plus, l'URL de webhook construite par Gladys se colle dans la console développeur Omlet pour des mises à jour instantanées.

## Appareils et fonctionnalités

| Fonctionnalité                    | Catégorie / type                        | Unité           | Pilotable |
| --------------------------------- | --------------------------------------- | --------------- | --------- |
| Trappe                            | `shutter` / `state`                     | ouvrir/fermer   | oui       |
| Trappe fermée                     | `opening-sensor` / `binary`             | 1 fermée        | non       |
| État de la trappe                 | `text` / `text`                         | —               | non       |
| Défaut de la trappe               | `text` / `text`                         | —               | non       |
| Luminosité                        | `light-sensor` / `integer`              | 0–100           | non       |
| Lampe                             | `light` / `binary`                      | allumée/éteinte | oui       |
| Mangeoire                         | `shutter` / `state`                     | ouvrir/fermer   | oui       |
| Mangeoire fermée                  | `opening-sensor` / `binary`             | 1 fermée        | non       |
| Niveau de nourriture              | `level-sensor` / `liquid-level-percent` | %               | non       |
| Défaut de la mangeoire            | `text` / `text`                         | —               | non       |
| Ventilateur                       | `switch` / `binary`                     | marche/arrêt    | oui       |
| Température / humidité poulailler | `temperature-sensor`, `humidity-sensor` | °C, %           | non       |
| Batterie                          | `battery` / `integer`                   | %               | non       |

Une trappe avec sa lampe a 7 fonctionnalités, un ventilateur 4, une mangeoire 5. L'identifiant externe vient du numéro de série de l'appareil (`deviceSerial`, sinon `deviceId`), jamais de son nom. La luminosité est l'échelle 0–100 d'Omlet : Gladys n'accepte que des lux pour un capteur de lumière, elle n'a donc pas d'unité.

## Déclencheurs, actions de scène et widgets

![Illustration générée des deux widgets : le poulailler avec ses pastilles et les boutons Ouvrir / Fermer, et la connexion à l'API Omlet — pas une capture d'écran](docs/assets/widgets.fr.png)

Widgets :

- **Poulailler** : une pastille par appareil (ouverte, fermée, en cours, défaut, hors ligne) et depuis quand la trappe est ouverte ou fermée, détails au toucher (horaires, luminosité, batterie, Wi-Fi, veille de nuit), **Ouvrir** / **Fermer** pour toutes les trappes du widget après confirmation, **Actualiser**. Réglages : les appareils à afficher (8 au maximum).
- **Omlet** : trappes ouvertes, batterie la plus basse, connexion, dernier relevé, événements Gladys Plus, **Actualiser**.

Déclencheurs (filtrés par appareil, ceux de la trappe aussi par élément) : une trappe s'ouvre, se ferme (par ses horaires, l'application Omlet ou le boîtier, jamais par Gladys elle-même), signale un défaut ; une batterie est faible ; la nourriture est faible ; un appareil se déconnecte, se reconnecte.

Actions : lancer une action Omlet (ouvrir, fermer, arrêter, lampe ou ventilateur, boost, calibrer, redémarrer… ; jamais la réinitialisation d'usine), modifier les horaires de la trappe (enregistrés dans la trappe), relever les appareils.

Exemples :

- Quand une trappe se ferme → notifier « Les poules sont rentrées ».
- Chaque jour à 21:00, si « Trappe fermée » est encore à ouvert → alerte et « Fermer la trappe ».
- Le 1er novembre → fermeture à 17:30 ; le 1er avril → 21:00.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (les instances plus anciennes ne peuvent pas l'installer).
- Des appareils Omlet installés dans l'application Omlet.
- Une clé d'API de la [console développeur Omlet](https://smart.omlet.com/developers) (connexion avec le compte de l'application Omlet, API Keys → Generate Key).

## Installation

- **Depuis le store** : Intégrations → Omlet → Installer.
- **Depuis l'URL du dépôt** : Intégrations → intégration externe → `https://github.com/William-De71/gladys-omlet`.
- **Mode développeur** : lancez `npm start` avec les variables données par Gladys (voir Développement).

## Configuration

| Champ ou bouton                 | Défaut      | Rôle                                                            |
| ------------------------------- | ----------- | --------------------------------------------------------------- |
| Clé d'API                       | —           | Obligatoire, secrète : jamais réaffichée, jamais journalisée    |
| Intervalle de relevé            | 5 min       | 1, 2, 5, 10 ou 15 minutes ; une requête pour tous les appareils |
| Seuil de batterie faible (%)    | 20          | Le déclencheur « batterie faible »                              |
| Seuil de nourriture faible (%)  | 20          | Le déclencheur « nourriture faible »                            |
| Langue des textes des appareils | automatique | Noms des fonctionnalités et états de la trappe                  |
| Webhooks Gladys Plus            | —           | Facultatif : l'URL à coller dans Omlet → Manage Webhooks        |
| Tester la connexion             | —           | Vérifie la clé, relève les appareils et les liste               |

## Utilisation

1. Collez la clé d'API, puis cliquez sur **Tester la connexion** (Intégrations → Omlet → Configuration).
2. **Découverte**, puis ajoutez les appareils voulus.
3. Ajoutez les widgets **Poulailler** et **Omlet** à un tableau de bord.
4. Construisez vos scènes avec les fonctionnalités, les déclencheurs et les actions.

## Développement

```bash
npm install
npm test                       # node --test, ne touche jamais au réseau
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg depuis docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<langue>.png
```

En local, le SDK lit `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` et `GLADYS_INTEGRATION_SELECTOR` (donnés par Gladys en mode développeur), et l'intégration lit `TZ` (la trappe donne ses heures sans fuseau). `DEBUG=gladys-integration-sdk` affiche les journaux du SDK.

Les tests couvrent le client d'API (clé Bearer, 401 / 429 / 5xx, API injoignable, URL d'action limitées à l'API Omlet, espacement), le modèle de données (états de la trappe, dates autour du changement d'heure, ventilateur, mangeoire, valeurs bizarres), les appareils (champs exigés par la Découverte, couples catégorie / type, unités), les déclencheurs, les widgets (`validateWidgetContent`), le manifeste, les quatre langues, le script de release, et toute l'intégration face au faux Gladys du SDK et à une fausse API (commandes, relevés de suivi, déclencheurs, webhook, clé refusée, ralentissement, redémarrage). `test/structure.test.js` fige toutes les clés stockées par les utilisateurs.

## Processus de release

![Pipeline de release (illustration)](docs/assets/release-pipeline.svg)

Chaque fusion sur `main` lance la CI, puis calcule la version depuis les [Conventional Commits](https://www.conventionalcommits.org/) depuis le dernier tag : `feat` → mineure, `fix` / `perf` → correctif, `!` ou `BREAKING CHANGE` → majeure (mineure avant 1.0.0) ; `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` seuls ne publient rien. La section du changelog est générée, le tag poussé, l'image multi-architecture construite, puis `main` reçoit le commit de release, la GitHub Release est créée et un dernier job vérifie l'image publique, le validateur du store et le topic.

- Le titre de la pull request devient le commit squash, puis la ligne du changelog : écrivez-le en anglais, pour l'utilisateur (`pr-title.yml` le vérifie). Ne modifiez jamais `CHANGELOG.md` à la main.
- La 1.0.0 est une décision : Actions → Release → Run workflow avec `release-as: 1.0.0`. `dry-run` montre la version et les notes sans rien publier.
- **Branche protégée** : des rulesets imposent une pull request sur `main` et verrouillent les tags `v*` ; seuls le mainteneur et les deploy keys passent. La release pousse avec la deploy key de l'environnement `release` (secret `RELEASE_DEPLOY_KEY`, `main` seulement) : un run lancé depuis une autre branche ne l'obtient jamais. `build.yml` et `github-release.yml` ne démarrent pas sur un tag : la release les appelle, ou lancez-les à la main (Actions → Run workflow, avec `version` pour l'image) pour terminer une release.
- Après la première release, rendez le paquet `ghcr.io` public (Package settings → Change visibility), sinon Gladys ne peut pas le télécharger.

## Dépannage

Voir [docs/fr.md](docs/fr.md#dépannage). Signalez un problème avec les versions de Gladys et de l'intégration, vos appareils Omlet, le résultat de « Tester la connexion » et les journaux de l'intégration. Ne collez jamais votre clé d'API.

## Contribuer

Issues et pull requests bienvenues. Lancez `npm run format:check && npm run lint && npm test` avant d'ouvrir une pull request, et gardez inchangés tous les identifiants externes et clés stockées (voir [CLAUDE.md](CLAUDE.md)).

## Sécurité

Voir [SECURITY.md](SECURITY.md) : signalez les vulnérabilités en privé. La clé d'API est un champ `secret` : jamais journalisée, jamais écrite dans `/data`, envoyée seulement à `x107.omlet.co.uk` en HTTPS ; une URL d'action annoncée par un appareil n'est suivie que sur cet hôte. Les envois du webhook ne sont pas authentifiés : ils ne changent jamais un état, ils ne font qu'avancer un relevé. Supprimez la clé dans la console développeur Omlet pour couper l'accès à tout moment.

## Captures à venir

Les images ci-dessus sont des illustrations, pas des captures d'écran. Les vraies captures iront dans `docs/assets/screenshots/` (PNG, 1280 × 800) : `configuration.png` (clé d'API et « Tester la connexion »), `discovery.png`, `device.png` (la trappe), `scene.png`.

## Licence

[Apache License 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). Omlet est une marque d'Omlet Ltd. Les faits sur l'API viennent de la documentation développeur officielle d'Omlet ; les champs qu'elle ne décrit pas de [s31teg/Omlet-Home-Assitant](https://github.com/s31teg/Omlet-Home-Assitant) (MIT), crédité dans NOTICE ; aucun code n'a été copié. Merci à la documentation et au SDK de Gladys.
