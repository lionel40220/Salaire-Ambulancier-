# SALAIRE Ambulancier — PWA personnelle

Cette version réorganise l'application en cinq rubriques : Calendrier, Cycles, Bulletin, Carnets de route et Réglages. Les calculs de paie utilisent uniquement la feuille `SALAIRE - REF` du classeur source.

## Mise à jour
- Décompresser l'archive et remplacer les fichiers du dépôt GitHub par ceux de cette version.
- Garder les mêmes noms et emplacements de fichiers.
- Le stockage local conserve la même clé (`salaireAmbulancierDataV1`) et reprend les anciennes journées, réglages, ajustements hebdomadaires et comparaisons.
- Après publication, fermer puis rouvrir l'application. Le cache PWA a été versionné en `v3`.

Avant toute mise à jour, faire une sauvegarde JSON dans Réglages.

## Rubriques
- **Calendrier** : vue mensuelle interactive ; toucher une date pour saisir ou modifier une journée ; saisie des horaires au clavier numérique (0730 → 07:30) ; calcul automatique du temps effectif après pauses ; choix du repas PLT, Ext ou aucun ; détection des jours fériés et calcul automatique des dépassements de 12 h.
- **Cycles** : création et gestion de plusieurs cycles annuels de 4 ou 5 semaines, avec dates de début et de fin modifiables ; saisie des congés payés, arrêts maladie et arrêts de travail en plages de dates.
- **Bulletin** : saisie des montants du bulletin et comparaison avec l'estimation.
- **Carnets de route** : sélection d'une photo et aperçu local ; saisie/validation des informations dans le calendrier.
- **Réglages** : rubrique et paramètres du modèle initial conservés.

## Limites de la reconnaissance photo
Cette version accepte les photos du bulletin et du carnet de route, mais **ne réalise pas encore de reconnaissance automatique OCR**. Le navigateur Android ne fournit pas de moteur OCR universel et fiable utilisable hors ligne par cette PWA. Les montants et horaires doivent donc être vérifiés et saisis manuellement. Aucun document n'est téléversé par l'application.

Pour ajouter une véritable reconnaissance automatique, il faudra choisir un moteur OCR local embarqué (plus lourd à télécharger) ou un service distant (ce qui implique l'envoi des photos et une question de confidentialité). Il est préférable de valider ce choix et de tester avec des exemples anonymisés de carnet de route et de bulletin.

## Calculs
Le moteur `salary-core.js` reprend les formules documentées de la feuille `SALAIRE - REF` ; les autres feuilles du classeur sont ignorées. Les montants restent des estimations issues du classeur, pas un calcul officiel de paie. Voir `CALCULS.md` pour les réserves et hypothèses.

## Installation Android
La PWA nécessite une adresse HTTPS. Ouvrir le site dans Chrome Android puis choisir « Installer l'application » ou « Ajouter à l'écran d'accueil ». Le service worker met en cache les fichiers de l'application.


V26 : la calculatrice propose une estimation à la fin du cycle. Les heures saisies sont ajoutées à la dernière semaine du cycle sélectionné, puis les seuils hebdomadaires d’heures supplémentaires sont recalculés.


### Formulaire de journée (V40)
Le formulaire affiche les horaires, pauses, repas, gardes et notes uniquement pour une journée travaillée. Le repos ne conserve que la date et reste soumis à la détection automatique des jours fériés. Les congés payés et arrêts de travail sont saisis sur une période, sans horaires ni éléments de journée travaillée. Les arrêts maladie sont également saisis sur une période ; de zéro à trois dates de carence peuvent être renseignées. Les anciens arrêts maladie sans dates de carence enregistrées conservent leur ancien calcul (trois premiers jours calendaires).


## Version 38 — Planning et absences intégrées
- Nouvel onglet Planning : prise de photo ou sélection d’une image, compression et conservation locale pour consultation hors ligne.
- Le formulaire « Nouvelle journée » adapte les champs au type de journée et gère les congés payés, arrêts maladie (0 à 3 jours de carence facultatifs) et arrêts de travail sur une période.
- L’ancienne rubrique Absences est supprimée ; les périodes existantes restent conservées et apparaissent dans le calendrier.
- La reconnaissance OCR automatique du planning n’est pas incluse dans cette version : la photo est consultable uniquement.


Mise à jour V42 : dans la saisie d’une journée travaillée, les horaires de début et de fin restent sur la même ligne avec davantage d’espace entre eux. La pause, le repas et la garde sont regroupés sur une seule ligne juste en dessous.

Mise à jour V43 : les champs Début et Fin de la journée travaillée s'étirent sur toute la largeur disponible, avec un espacement maîtrisé entre les deux.


### Version 44
- Alignement des champs Début et Fin sur les deux colonnes Date et Type de journée.
- Pause, Repas et Garde occupent ensemble toute la largeur.
- Le champ Note occupe toute la largeur disponible.


## Version 47 — alignement des horaires
Les champs Début et Fin sont désormais deux éléments directs de la grille principale de l'éditeur : Début sous Date et Fin sous Type de journée. Les champs Pause, Repas, Garde et Note restent sur toute la largeur.

## Version 49
- Journée en cours (début sans fin), bandeau d'heures effectuées par quart d'heure, rappel de fin de journée (⚙ Réglages).
- Réglages repliables, Majoration de tâche modifiable.
- Planning : « Prendre une photo » et « Choisir dans la galerie ».
- Net estimé sous chaque semaine ISO.
- Calculatrice de paie par jour (hors samedis/dimanches à venir).
Cache PWA : `v49`.

## Version 50
- Bandeau « journée en cours » supprimé : les heures effectuées (pause déduite, par quart d'heure), le repas PLT/Ext et la garde AS/GPJ-N s'affichent dans la case du calendrier.
- Rappel de fin de journée : état détaillé, bouton « Tester la notification ».
- Réglages : Base / Taux horaire et Ancienneté / Majoration de tâche sur la même ligne ; formule retirée.
- Saisie des heures : « 9 » devient « 09:00 » en quittant le champ.
Cache PWA : `v50`.

## Version 51
- Les « : » des heures restent affichés à la réouverture d'une journée.
- Notification : enregistrement du service worker garanti, message d'erreur explicite au test.
- Textes d'aide retirés (éditeur de journée) ; carte « Calculs & limites du classeur » retirée des réglages.
Cache PWA : `v51`.
