# SALAIRE Ambulancier — PWA personnelle

Cette version réorganise l'application en cinq rubriques : Calendrier, Cycles, Bulletin, Carnets de route et Réglages.

## Mise à jour
- Décompresser l'archive et remplacer les fichiers du dépôt GitHub par ceux de cette version.
- Garder les mêmes noms et emplacements de fichiers.
- Le stockage local conserve la même clé (`salaireAmbulancierDataV1`) et reprend les anciennes journées, réglages, ajustements hebdomadaires et comparaisons.
- Après publication, fermer puis rouvrir l'application. Le cache PWA a été versionné en `v2`.

Avant toute mise à jour, faire une sauvegarde JSON dans Réglages.

## Rubriques
- **Calendrier** : vue mensuelle interactive ; toucher une date pour saisir ou modifier une journée ; type Travail, Congé payé, Arrêt de travail ou Repos ; résumé des heures, repas et gardes.
- **Cycles** : définition d'un cycle de 4 ou 5 semaines et de sa date de début ; suivi des semaines, congés et arrêts ; ajustements hebdomadaires CP conservés.
- **Bulletin** : saisie des montants du bulletin et comparaison avec l'estimation.
- **Carnets de route** : sélection d'une photo et aperçu local ; saisie/validation des informations dans le calendrier.
- **Réglages** : rubrique et paramètres du modèle initial conservés.

## Limites de la reconnaissance photo
Cette version accepte les photos du bulletin et du carnet de route, mais **ne réalise pas encore de reconnaissance automatique OCR**. Le navigateur Android ne fournit pas de moteur OCR universel et fiable utilisable hors ligne par cette PWA. Les montants et horaires doivent donc être vérifiés et saisis manuellement. Aucun document n'est téléversé par l'application.

Pour ajouter une véritable reconnaissance automatique, il faudra choisir un moteur OCR local embarqué (plus lourd à télécharger) ou un service distant (ce qui implique l'envoi des photos et une question de confidentialité). Il est préférable de valider ce choix et de tester avec des exemples anonymisés de carnet de route et de bulletin.

## Calculs
Le moteur `salary-core.js` et ses paramètres par défaut sont conservés sans modification dans cette version. Les montants restent des estimations issues du classeur, pas un calcul officiel de paie. Voir `CALCULS.md` pour les réserves et hypothèses.

## Installation Android
La PWA nécessite une adresse HTTPS. Ouvrir le site dans Chrome Android puis choisir « Installer l'application » ou « Ajouter à l'écran d'accueil ». Le service worker met en cache les fichiers de l'application.
