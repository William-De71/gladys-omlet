# Omlet

## Présentation

Cette intégration amène vos appareils **Omlet Smart Coop** dans Gladys : la **porte automatique de poulailler** (trappe) et sa **lampe** (Coop Light), le **ventilateur** (Smart Coop Fan) et la **mangeoire** (Smart Feeder). Elle utilise l'**API officielle d'Omlet**, avec une clé d'API que vous générez dans la console développeur Omlet.

- Un appareil Gladys par appareil Omlet : ouvrir, fermer ou arrêter la trappe, trappe ouverte ou fermée, état et défaut de la trappe, luminosité, la lampe, le ventilateur avec la température et l'humidité du poulailler, la mangeoire et son niveau de nourriture, la batterie.
- Des déclencheurs de scène (trappe ouverte ou fermée par ses horaires ou l'application Omlet, défaut de la trappe, batterie faible, nourriture faible, appareil hors ligne ou de retour) et des actions de scène (lancer une action, modifier les horaires de la trappe, relever maintenant).
- Deux widgets de tableau de bord : le poulailler, avec les boutons « Ouvrir » et « Fermer », et la connexion.

**Transport : cloud.** Gladys ne parle jamais directement à vos appareils : elle lit et écrit le cloud Omlet. Les appareils fonctionnent sur batterie et dorment la plupart du temps : une commande est **mise en file d'attente** par le cloud et l'appareil l'applique à sa **prochaine connexion, sous 2 à 10 minutes** (le matin si sa veille de nuit est active). Les horaires de la trappe sont enregistrés dans la trappe elle-même et fonctionnent sans Internet. Les données de votre poulailler quittent votre maison (c'est déjà le cas avec l'application Omlet).

Sans lien avec Omlet. Pas encore testée avec un vrai appareil Omlet : merci de signaler ce qui marche et ce qui ne marche pas.

![Illustration générée des deux widgets : le poulailler (trappe ouverte depuis 08:02, ventilateur, mangeoire, Ouvrir / Fermer / Actualiser) et la connexion à l'API Omlet (trappes ouvertes, batterie la plus basse, événements) — pas une capture d'écran](https://raw.githubusercontent.com/William-De71/gladys-omlet/main/docs/assets/widgets.fr.png)

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent.
- Vos appareils Omlet installés dans l'**application Omlet**, connectés au Wi-Fi.
- Une **clé d'API** : ouvrez la [console développeur Omlet](https://smart.omlet.com/developers), connectez-vous avec l'**e-mail et le mot de passe de l'application Omlet**, ouvrez **API Keys** et cliquez sur **Generate Key**. Quiconque détient cette clé peut ouvrir votre trappe : gardez-la pour vous ; vous pouvez la supprimer à tout moment dans la console pour couper l'accès de Gladys.

## Configuration

Dans Gladys, ouvrez **Intégrations → Omlet** :

| Champ                           | Description                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| Clé d'API                       | La clé de la console développeur : envoyée à Omlet seulement, jamais réaffichée ni journalisée. |
| Intervalle de relevé            | Toutes les 1, 2, 5, 10 ou 15 minutes (5 par défaut). Une requête relève tous les appareils.     |
| Seuil de batterie faible (%)    | Le déclencheur « batterie faible » se déclenche en dessous (20 par défaut).                     |
| Seuil de nourriture faible (%)  | Le déclencheur « nourriture faible » de la mangeoire se déclenche en dessous (20 par défaut).   |
| Langue des textes des appareils | Noms des fonctionnalités et états de la trappe ; automatique par défaut.                        |

Cliquez sur **Tester la connexion** : l'intégration vérifie la clé, relève vos appareils et les liste. Ouvrez ensuite l'onglet **Découverte** et ajoutez les appareils voulus : rien n'est créé sans vous.

**Mises à jour instantanées (facultatif, nécessite Gladys Plus)** : sans elles, Gladys voit un changement au relevé suivant. Avec Gladys Plus, enregistrez votre clé Open API Gladys Plus dans le bloc **Webhooks Gladys Plus** de la configuration, copiez l'URL qui y est affichée, puis dans la console développeur ouvrez **Manage Webhooks → Create**, collez l'URL, choisissez les événements (état de la trappe, défaut…) et saisissez un jeton quelconque. Un événement ne fait qu'avancer le relevé : l'intégration ne se fie jamais à son contenu. Omlet désactive un webhook après 5 envois ratés : réactivez-le dans la console au besoin.

## Utilisation

### Appareils

| Fonctionnalité                        | Type Gladys                           | Remarques                                                                             |
| ------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------- |
| Trappe / Mangeoire                    | Volet : ouvrir, arrêter, fermer       | Mis en file par le cloud, appliqué à la prochaine connexion de l'appareil.            |
| Trappe fermée / Mangeoire fermée      | Détecteur d'ouverture                 | Fermée ou ouverte une fois le mouvement terminé.                                      |
| État de la trappe                     | Texte                                 | Ouverte, fermée, ouverture, fermeture en attente, arrêtée en fermeture…               |
| Défaut de la trappe / de la mangeoire | Texte                                 | Aucun, bloquée, obstacle détecté, câblage.                                            |
| Luminosité                            | Capteur de lumière, 0 à 100           | Le capteur de jour de la trappe, sur l'échelle d'Omlet (pas des lux).                 |
| Lampe                                 | Lumière, allumée ou éteinte           | Seulement si une Coop Light est branchée. La trappe l'éteint après sa durée maximale. |
| Ventilateur                           | Interrupteur, marche ou arrêt         | Smart Coop Fan ; boost par une action de scène.                                       |
| Température, humidité du poulailler   | Capteurs de température et d'humidité | Mesurées par le Smart Coop Fan.                                                       |
| Niveau de nourriture                  | Capteur de niveau (%)                 | Smart Feeder.                                                                         |
| Batterie                              | Batterie (%)                          | Quand l'appareil la donne.                                                            |

La trappe et la mangeoire montrent leur mouvement : « ouverture en attente » tant que le cloud n'a pas transmis la commande, puis « ouverture », puis « ouverte ».

### Widgets du tableau de bord

- **Poulailler** : chaque appareil avec une pastille (ouverte, fermée, en cours, défaut, hors ligne) et depuis quand la trappe est ouverte ou fermée. Touchez un appareil pour ses détails : horaires (ouverture à la luminosité 15 au plus tard 08:30, fermeture à 17:45…), luminosité, batterie, alimentation, Wi-Fi, veille de nuit, micrologiciel. **Ouvrir** et **Fermer** agissent sur toutes les trappes du widget après confirmation ; **Actualiser** relève maintenant. Choisissez les appareils dans les réglages du widget (8 au maximum).
- **Omlet** : les trappes ouvertes, la batterie la plus basse, l'état de la connexion à l'API, le dernier relevé, les événements reçus par Gladys Plus, un bouton **Actualiser**.

### Scènes

Déclencheurs (chacun peut être limité à un appareil, ceux de la trappe à la trappe ou à la mangeoire) :

- **Une trappe s'ouvre** / **se ferme** : par ses horaires (lumière ou heure), dans l'application Omlet ou sur le boîtier, jamais par Gladys elle-même. Variables : appareil, batterie, élément, luminosité.
- **Une trappe signale un défaut** : bloquée, obstacle à la fermeture, câblage. La trappe est peut-être restée ouverte.
- **Une batterie Omlet est faible**, **La mangeoire est presque vide** : une fois, quand le seuil de la configuration est franchi.
- **Un appareil Omlet se déconnecte** / **se reconnecte**.

Actions :

- **Lancer une action Omlet** : ouvrir, fermer ou arrêter la trappe, allumer ou éteindre la lampe ou le ventilateur, boost du ventilateur, calibrer, redémarrer, détecter la lampe, chercher une mise à jour (sorties : nom de l'appareil, action).
- **Modifier les horaires de la trappe** : mode d'ouverture et de fermeture (capteur de lumière, heure fixe, manuel) et heures (HH:MM) ; les champs vides restent inchangés. Les horaires sont enregistrés dans la trappe et fonctionnent sans Internet.
- **Relever les appareils Omlet** : sorties : appareils, trappes ouvertes, batterie la plus basse.

Exemples :

- Quand une trappe se ferme → envoyer une notification « Les poules sont rentrées ({{triggerEvent.data.device_name}}) ».
- Chaque jour à 21:00, si la fonctionnalité « Trappe fermée » est encore à ouvert → envoyer une alerte et lancer « Fermer la trappe ».
- Le 1er novembre (scène planifiée) → modifier les horaires de la trappe : fermeture à 17:30 ; le 1er avril → 21:00. La trappe les garde même sans Internet.
- Quand la mangeoire est presque vide → ajouter « graines pour poules » à la liste de courses.

### Transport

Le catalogue affiche le badge **cloud** : chaque requête part vers `x107.omlet.co.uk` avec votre clé d'API. Omlet ne publie aucune API locale (le Bluetooth du boîtier ne sert qu'à l'application Omlet).

## Dépannage

- **« Omlet refuse la clé d'API »** : la clé est mal recopiée ou a été supprimée ; générez-en une nouvelle dans la console développeur.
- **Connectée, mais aucun appareil** : installez d'abord vos appareils dans l'application Omlet, avec le même compte que la console développeur.
- **Une commande prend plusieurs minutes** : c'est normal, l'appareil l'applique à sa prochaine connexion (2 à 10 minutes selon son mode d'alimentation dans l'application Omlet), et seulement le matin pendant sa veille de nuit.
- **« Hors ligne »** : l'appareil ne se connecte plus (Wi-Fi hors de portée, batterie vide, veille de nuit).
- **Pas de mises à jour instantanées** : vérifiez que Gladys Plus est lié, que l'URL collée chez Omlet est celle du bloc « Webhooks Gladys Plus », et que le webhook est activé dans la console.
- Signalez un problème sur [GitHub](https://github.com/William-De71/gladys-omlet/issues) avec votre version de Gladys, la version de l'intégration et le résultat de « Tester la connexion ».
