# Correspondance des calculs de paie

**Source utilisée exclusivement : feuille `SALAIRE - REF` du classeur fourni.** Les feuilles `CYCLE A`, `CYCLE A (2)` et `CYCLE A (3)` ne sont pas utilisées.

| Rubrique | Cellule / formule de référence | Application |
|---|---|---|
| Salaire de base | C2 = 1 944,08 € | Paramètre `base` |
| HS 25 % | C5 = Y5 × Z5 ; Z5 = 15,9875 € | Heures hebdomadaires au-delà de 35 h, plafonnées à 8 h |
| HS 50 % | C6 = Y6 × Z6 ; Z6 = 19,185 € | Heures hebdomadaires au-delà de 43 h |
| HS non majorées | C7 = Y11 × Z11 ; Z11 = 12,79 € | Seuil de 35 h réduit par les JF et CP J |
| Ancienneté | C8 = (C2+C5+C6+C7) × 2 % | Reproduit |
| Majoration heure fériée | C9 = Y17 × Z17 ; Z17 = 12,79 € | Compte saisi × taux |
| Dimanche / JF | C10 = Y16 × Z16 ; Z16 = 23,90 € | Compte saisi × taux |
| Dépassement 12 h | C11 = Y18 × Z18 ; Z18 = 12,79 € | Dépassement calculé automatiquement après déduction des pauses, arrondi au quart d'heure |
| PLT | C12 = Y12 × Z12 ; Z12 = 9,59 € | Un repas PLT sélectionné × taux |
| Prime de garde GPJ/N | C13 = Y15 × Z15 ; Z15 = 30 € | Compte saisi × taux |
| Prime UPH / AS | C14 = Y14 × Z14 ; Z14 = 20 € | Compte saisi × taux |
| Brut | C15 = SOMME(C4:C14)+C2-C3 | Reproduit, avec déduction CP soustraite du brut |
| Cotisations | C17:C25 | Taux et montants fixes repris ; appliqués au brut global |
| Repas ext. / GPJ | C28 = Y13 × Z13 ; Z13 = 15,54 € | Ajouté au net hors brut |
| Net | C30 = C15-C26+C28 | Reproduit |

## Hypothèses et limites conservées

- Les heures de chaque journée sont calculées à partir de l'heure de début et de fin, moins les pauses non travaillées.
- Les heures supplémentaires sont calculées par semaine, selon les seuils de la feuille de référence.
- Les dépassements au-delà de 12 h sont détectés automatiquement. La feuille indique « par 0,25 » : le dépassement est donc arrondi au quart d'heure avant application du taux Z18.
- Le calendrier reconnaît les jours fériés nationaux de France métropolitaine et distingue visuellement le 1er mai. La détection visuelle ne remplit pas automatiquement les rubriques de majoration fériée ou dimanche : les colonnes de la feuille de référence ne suffisent pas à déterminer sans ambiguïté le traitement de chaque situation.
- Les congés payés saisis en plage de dates sont pris en compte dans le modèle de CP de l'application. Les arrêts maladie et arrêts de travail sont affichés, mais aucune indemnisation n'est ajoutée faute de formule correspondante dans `SALAIRE - REF`.
- `T20:X20` contient des références croisées qui semblent décalées. L'application utilise la valeur de 5,8 h indiquée en Z19 comme réduction unitaire CP J.
- Les congés payés saisis par plage de dates ajoutent 5 h 50 min par jour du lundi au samedi, soit 35 h pour six jours. Les six jours restent comptés pour le suivi des jours CP. Les dimanches restent visibles dans le calendrier mais ne génèrent pas d'heures de congé.
- Les cotisations sont une estimation simplifiée : les éventuelles assiettes, plafonds et régularisations du bulletin réel ne sont pas reproduits.
- Le salaire brut/net est une estimation de contrôle, pas un bulletin officiel.


## Saisie des absences depuis le calendrier (v38)
Les absences se créent depuis « Nouvelle journée ». Une période est enregistrée avec sa date de début et sa date de fin. Les congés payés et arrêts de travail conservent le calcul de 35 h par semaine complète (5 h 50 par jour du lundi au samedi). Pour un arrêt maladie, de zéro à trois dates de carence peuvent être choisies individuellement ; seules les dates renseignées sont exclues du calcul. Les anciens arrêts sans liste de dates conservent la règle historique des trois premiers jours calendaires.

## Majoration de tâche (v49)
Élément ajouté au brut : **Salaire de base × 0,02** (1 944,08 × 0,02 = 38,8816 €). Le montant est modifiable dans ⚙ Réglages ; le bouton « Appliquer la formule » le recalcule depuis le salaire de base. Il n'entre pas dans l'assiette de l'ancienneté. Attention : ce montant est identique à la part « ancienneté » calculée sur la base (2 % de la base) — à vérifier sur le bulletin pour éviter un doublon.

## Net hebdomadaire (v49)
Sous chaque semaine ISO du calendrier : part fixe du cycle (base, ancienneté sur la base, majoration de tâche, après cotisations) répartie au jour près, plus la part variable de la semaine (HS, primes, CP, repas ext.). La somme des semaines d'un cycle égale le net estimé du cycle. Affiché uniquement pour les semaines commencées.

## Calculatrice de paie (v49)
Calcul par jour : de aujourd'hui (inclus) à la fin du cycle, chaque jour reçoit le nombre d'heures saisi. Ne sont pas comptés : samedis et dimanches à venir, jours déjà saisis, jours d'absence. Seulement dans la calculatrice ; le récapitulatif du calendrier ne projette rien.

## Journée en cours (v49)
Une journée « travail » sans heure de fin est en cours : heures effectuées = (maintenant − début − pause), arrondies au quart d'heure inférieur, intégrées au calcul tant que la fin n'est pas saisie.
