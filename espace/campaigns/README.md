# Campagnes commerciales Piano 3D

La campagne 01 privilégie les conversations utiles, pas les vues. Les objectifs
(30 conversations, 15 prospects qualifiés, 8 appels, 3 ventes, 1 491 €) sont
des cibles expérimentales, pas une prévision. Rien n'est envoyé automatiquement.

## Deux parcours

- **Intérêt mûr :** clarifie la situation (niveau, objectif, blocage), puis
  envoie la présentation de l'accompagnement à 497 €. Dès que c'est
  pertinent, propose l'appel, sans attendre la fin de la campagne.
- **Encore hésitant :** si la demande porte sur les accords, envoie la
  masterclass gratuite de 53 min. Pose une question utile après l'essai, sans
  inscrire la personne ailleurs ni interpréter son silence comme un accord.
- **Une conversation** suppose un échange réel. Pas un abonnement ou un like.
  **Un prospect qualifié** est une personne pour qui l'accompagnement semble
  pertinent au vu de son objectif, son obstacle concret et son intérêt.
- Pour toute relance, vérifie l'historique et la prochaine action avant d'envoyer.
  Adapte les modèles au message réel. Aucun quota de messages froids.
- Le mode journée difficile garde deux tâches essentielles, parfois alternatives
  selon l'état du CRM. Les journées passées n'ont pas à être rattrapées.

## Rédiger la suivante

Duplique un fichier de campagne sous un nouvel identifiant unique. N'enlève
pas une campagne précédente pour en ajouter une autre. Prévois exactement
15 entrées dans days, chacune comprenant title, minutes, tasks,
reel, stories, cta, dm. Chaque tâche possède id, label et essential
(booléen) ; garde une ou deux tâches essentielles par jour.
N'écrase pas les identifiants déjà utilisés dans une campagne en cours.
goals contient les cibles conversations, qualified, calls, sales,
revenue (EUR). L'interface remplace les marqueurs {freebie}, {vsl}, {call} et
{payment} par les liens de référence.

Pour la campagne suivante, garde le format qui a ouvert des échanges, note la
principale objection et modifie un seul levier à la fois (par exemple le CTA).
Ne copie ici ni liste de membres, ni échanges réels, ni sauvegarde du CRM.
Les données dans ce dossier servent à préparer le travail, pas à publier une
liste de prospects. build_campaign.py reproduit le fichier JSON de la
première campagne localement avec Python 3 standard.
