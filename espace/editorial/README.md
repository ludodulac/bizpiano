# Catalogue éditorial de BizPiano

- `catalogue.json` : un Reel et une Story indépendants par jour, chacun identifié et versionné.
- `support.json` : messages, relances et trames d’appels, indépendamment des Reels.
- `mission-resources.json` : indique quels contenus et liens vont sur chaque fiche de mission.
- `../campaigns/campagne-01.json` : découpage des 15 journées, priorités et objectifs mesurables. Conserver les ID des tâches (le suivi local les utilise).

Un contenu garde le même ID. Pour refondre un texte dans GitHub, ajoute une version contiguë après les versions existantes, en statut `brouillon` (ou `à valider` si le texte a été préparé pour une revue). Les cinq statuts pris en charge : `brouillon`, `à valider`, `validé`, `tourné`, `publié`. Les statuts ne déclenchent aucune action sur Instagram. Ne pas modifier une ancienne version pour la faire correspondre à un nouveau brouillon. Une Story n’est ni le résumé du script, ni un prétexte pour pousser l’offre : sa première fonction reste d’ouvrir une conversation.

Les Reels contiennent un titre, un objectif, une accroche, le développement prononcé, des consignes de démonstration au piano, une durée indicative en secondes, une description et un appel à l’action. Les autres contenus ont objectif, titre, texte et appel à l’action. Les liens `{freebie}`, `{vsl}`, `{call}` et `{payment}` sont complétés par BizPiano au moment d’afficher et de copier le texte.

Les révisions enregistrées dans le navigateur ont priorité à l’affichage sur ce navigateur. Si le catalogue partagé change entre-temps, la fiche permet de consulter son état séparément ; aucune fusion automatique, aucune perte de brouillon. Le fichier d’édition exporté ne remonte pas dans GitHub tout seul. Comparer les deux historiques avant de décider du texte à inscrire dans une nouvelle version du catalogue. Ne jamais intégrer de données de prospects.

Une ancienne campagne importée ne contenant que des textes plats est toujours lisible. BizPiano lui assigne des identifiants déterministes et des brouillons éditables ; ne pas confondre les champs restant à compléter avec un script final.
