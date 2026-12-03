# MetService

La météo officielle de la **Nouvelle-Zélande** dans Gladys : les prévisions horaires de
**MetService** pour les villes que vous suivez, lues par l’**API MetService Point Forecast**
(exploitée par MetOcean Solutions, filiale de MetService). Pour qui a une maison, un bach ou de la
famille en Nouvelle-Zélande.

> **Développée sans compte ni clé d’API : retours bienvenus.** L’intégration suit la documentation
> de l’API et a été testée contre le service réel pour ce qui ne demande pas de clé (l’adresse, la
> clé refusée), pas avec une vraie prévision. Dites ce qui marche et ce qui ne marche pas dans les
> [issues](https://github.com/guim31/gladys-metservice/issues).

Cette intégration est sans lien avec MetService et avec MetOcean.

## Présentation

- **Un appareil par ville** : jusqu’à cinq des 43 villes pour lesquelles MetService publie des
  prévisions locales, de Kaitaia à Invercargill.
- Chaque appareil affiche, pour l’**heure en cours** : température, température ressentie,
  humidité, pression atmosphérique, vitesse, rafales et direction du vent, précipitations (mm/h) et
  conditions (beau temps, partiellement nuageux, pluie…) ; et les **minimales et maximales du jour
  et du lendemain**.
- Un **déclencheur de scène** _Pluie attendue_ : de la pluie est prévue dans les 3 prochaines
  heures.
- Une **action de scène** _Obtenir les prévisions MetService_ : les prévisions du jour ou du
  lendemain en variables de scène, prêtes pour un message.
- Un **widget** _Prévisions MetService_ : valeurs actuelles, heures à venir, aujourd’hui et demain.
- Lecture seule : rien n’est pilotable.

## Prérequis

- Gladys Assistant **5.3.0** ou plus récent (pays du catalogue ; widgets et cartes de scène depuis
  la 5.1.0).
- Une **clé de l’API MetService Point Forecast** : créez un compte sur
  [console.metoceanapi.com](https://console.metoceanapi.com/), puis copiez la clé depuis _Usage &
  keys_. L’offre gratuite est réservée à un **usage non commercial** et inclut un volume mensuel
  d’unités d’API ; vérifiez-le dans la console, et fixez-y une limite d’usage pour que rien ne soit
  jamais facturé.
- Un accès à Internet pour Gladys (l’intégration appelle `forecast-v2.metoceanapi.com`).

Pourquoi pas les prévisions du site metservice.com ? Leurs données indiquent qu’elles ne peuvent
être utilisées « qu’avec l’autorisation explicite de MetService » : l’intégration utilise l’API
officielle à la place.

## Configuration

Ouvrez **Intégrations → MetService → Configuration**.

### Clé d’API

Collez la clé de la console. Elle reste dans la configuration de Gladys : elle n’est jamais écrite
dans les logs ni sous `/data`.

### Villes

Choisissez les villes à suivre, cinq au plus : chacune devient un appareil dans **Découverte**. Les
prévisions sont demandées pour le centre de la ville (arrondi à 1 km environ).

### Rafraîchissement et unités d’API

Chaque requête coûte **8 unités d’API par ville** (8 variables météo), quel que soit le nombre
d’heures renvoyées. Une requête rapporte les prévisions horaires de minuit aujourd’hui à minuit
après-demain (heure de Nouvelle-Zélande) ; entre deux requêtes, les valeurs avancent d’elles-mêmes
chaque heure. Un intervalle long coûte donc peu et perd peu :

| Intervalle | Unités par mois, par ville |
| ---------- | -------------------------- |
| 15 min     | 23 040                     |
| 30 min     | 11 520                     |
| 1 heure    | 5 760                      |
| 2 heures   | 2 880 (par défaut)         |
| 3 heures   | 1 920                      |
| 6 heures   | 960                        |

Le bouton _Tester la connexion_ affiche l’estimation pour votre configuration. Les modèles de
prévision derrière l’API sont mis à jour quelques fois par jour : sous une heure, le gain est
faible.

### Langue

La langue des noms des fonctionnalités des nouveaux appareils (figés à leur création), des
conditions et des textes de l’action de scène. Français par défaut.

## Appareils

| Fonctionnalité                            | Type                   | Unité |
| ----------------------------------------- | ---------------------- | ----- |
| Température                               | température            | °C    |
| Température ressentie                     | température            | °C    |
| Humidité                                  | humidité               | %     |
| Pression atmosphérique (niveau de la mer) | pression               | hPa   |
| Vitesse du vent, rafales                  | vitesse                | km/h  |
| Direction du vent (d’où il vient)         | angle                  | °     |
| Précipitations                            | précipitations         | mm/h  |
| Conditions                                | texte                  |       |
| Minimale / maximale du jour               | température (min, max) | °C    |
| Minimale / maximale de demain             | température (min, max) | °C    |

Toutes les valeurs sont des prévisions du modèle pour l’heure en cours, pas des relevés de
station. La température ressentie est la température apparente (Steadman), calculée à partir de
la température, de l’humidité et du vent. Les conditions viennent de l’intensité des
précipitations et de la couverture nuageuse.

## Widget

Ajoutez le widget **Prévisions MetService** à un tableau de bord et choisissez une ville. Il
affiche les conditions, la température, le ressenti, le vent et la pluie, puis les heures à venir
(toutes les 3 heures) et aujourd’hui et demain (min / max, pluie, plus forte rafale). Chacun des
deux derniers blocs peut être masqué dans les réglages du widget. Afficher le widget ne coûte
aucune requête.

## Déclencheur de scène

**Pluie attendue** se déclenche une fois quand les prévisions commencent à montrer de la pluie
(0,5 mm/h ou plus) dans les 3 prochaines heures, après une prévision sèche ; il ne se redéclenche
qu’après une période sèche. Filtre : la ville. Variables : `town`, `starts_at` (date ISO),
`minutes` (avant la pluie), `rate` (intensité maximale, mm/h), `horizon_hours`. Il est évalué
chaque minute sur les prévisions déjà reçues.

## Action de scène

**Obtenir les prévisions MetService** (ville, aujourd’hui ou demain) renvoie, pour les actions
suivantes : `summary` (une phrase prête, dans la langue configurée), `conditions`, `min`, `max`
(°C), `rain` (mm sur la journée) et `gust` (km/h). Elle lit les prévisions déjà reçues : aucune
requête. Exemple : chaque matin à 7 h, _Obtenir les prévisions MetService_ pour aujourd’hui, puis
envoyer `summary` sur Telegram.

## Exemples de scènes

- _Pluie attendue_ à Auckland → notifier « Pluie dans {{minutes}} min : rentrez le linge ».
- Chaque soir, _Obtenir les prévisions MetService_ pour demain → si `min` est sous 3, notifier un
  risque de gel.
- Quand les _Rafales_ dépassent 90 km/h → replier le store.

## Dépannage

- **« MetService a refusé la clé d’API »** : vérifiez la clé dans la console (sans espace), et
  qu’elle est active.
- **« MetService a refusé la requête »** (HTTP 402/403) : l’offre de la clé, ou sa limite d’usage,
  ne le permet pas ; vérifiez _Usage & keys_ dans la console.
- **« Trop de requêtes MetService »** (HTTP 429) : toutes les requêtes s’arrêtent pendant une
  heure.
- **« MetService ne répond pas »** : les prévisions reprennent dès son retour ; en attendant, les
  valeurs déjà reçues continuent d’avancer, jusqu’à minuit après-demain.
- Aucune valeur sur un appareil : ajoutez-le d’abord dans **Découverte** ; les valeurs arrivent
  aussitôt.
- Logs : **Intégrations → MetService → Logs** ; `LOG_LEVEL=debug` montre chaque requête.

## Limites

- Des prévisions seulement : l’intégration ne lit pas les relevés des stations météo de MetService.
- Pas d’alertes météo de MetService : l’API Point Forecast ne les fournit pas.
- Les conditions sont calculées à partir de la pluie et de la couverture nuageuse : ni orage, ni
  brouillard, ni grêle.
- 43 villes, cinq au plus : pas de coordonnées libres.
- Développée sans clé d’API (voir plus haut) : les unités de chaque variable sont converties
  d’après ce que l’API indique dans sa réponse ; une unité inconnue est ignorée et notée dans les
  logs, jamais publiée de travers.
