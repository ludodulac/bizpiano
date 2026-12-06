# Reprendre BizPiano (6 décembre 2026)

- **Interface quotidienne** : [BizPiano](https://ludodulac.github.io/bizpiano/espace/).
- **Campagne initiale** : [15 jours Instagram](../espace/campaigns/campagne-01.json). La campagne active et le jour réellement commencé sont des données locales, pas ce que montre GitHub. Les scripts sont des textes prêts à utiliser, pas des publications ni une approbation par jour. Pour modifier un texte validé, identifier la campagne et le jour ; pour changer de stratégie, créer une campagne avec un nouvel identifiant.
- **Connaissances** : [bibliothèque](../knowledge/README.md) et [format de campagne](../espace/campaigns/README.md). Les documents historiques restent en place sans être prescrits comme décisions actuelles.
- **Priorité** : conversations volontairement engagées → qualification → appels utiles → ventes du suivi Piano 3D à 497 €. Première campagne : 30 conversations, 15 qualifiés, 8 appels, 3 ventes, 1 491 €. Ce sont des objectifs, pas des résultats.
- **Offre actuelle** : formation complète, premier appel vidéo d'une heure, programme personnalisé, trois mois de suivi direct réactif (24–48 h sauf exception), cinq formations bonus, cinq élèves suivis à la fois maximum, garantie 14 jours satisfait ou remboursé.
- **Parcours** : intention claire → [VSL](https://www.ludovicdulac.com/premium-piano-3d), expliquer les 497 € → [appel](https://calendly.com/ludovicpiano/rdv-gratuit) sans attendre J15 → [paiement](https://www.ludovicdulac.com/premium-piano-3d#formulaire-accompagnement) si la personne est prête. Hésitation → [capture de la masterclass de 53 min](https://www.ludovicdulac.com/public/47389361fade1549d5d30263f3f76bf17b909702/show) → revenir sur l'essai proposé → VSL si pertinent. Ne pas remplacer la capture par la page de destination.
- **Continuité privée** : demander à l’utilisateur de copier **le bilan IA** depuis Résultats s'il souhaite le partager. Ce bilan ne contient ni alias, ni notes, ni coordonnées. Le suivi détaillé et la date de démarrage ne sont pas sur GitHub ; ne pas inventer les chiffres. Ne pas demander la sauvegarde intégrale pour la simple reprise d'une campagne.
- **Prochaine décision** : à J15, comparer les objectifs aux résultats ; retenir les messages qui ont suscité des échanges qualifiés, les objections récurrentes et le meilleur parcours effectivement constaté. Ne jamais supposer que le volume de vues est le résultat commercial.

## Travail technique

La version quotidienne est servie au même emplacement et sur la même origine. Le navigateur importe les anciennes clés `bizpiano-crm-v1`, `bizpiano_clics`, `bizpiano_rdv`, `bizpiano_ventes` et `bizpiano_notes` sans les supprimer. Il n'importe pas d'anciens exemples jamais enregistrés. `espace/daily-store.mjs` contrôle les versions de sauvegarde et `espace/daily.mjs` rend l'interface. Sur un autre navigateur, exporter puis restaurer son fichier JSON privé. Ne jamais committer ce fichier.

### Synchronisation étudiée, pas activée

GitHub Pages ne fournit pas de stockage confidentiel par utilisateur. Un compte GitHub ou une URL discrète n'est pas une barrière d'accès aux fichiers publics. Le choix sans service supplémentaire est de garder les fiches dans le navigateur, d'exporter une sauvegarde privée et de ne transférer à l'IA que le bilan chiffré, volontairement.

Pour une synchronisation future : hébergement séparé des documents publics, compte authentifié avec accès aux seules données du propriétaire, chiffrement et export/suppression, permissions de lecture distinctes pour le bilan agrégé, aucun jeton dans le code servi. Tester refus anonyme et séparation de deux comptes avant tout transfert. Comparer les coûts et obtenir l'accord avant de créer le service. Même en local, évite coordonnées, identifiants Instagram et messages privés dans un site servi sur une origine partagée.

Les archives historiques déjà présentes dans le Git public ne deviennent pas privées par ce changement. Les nouveaux écrans n'affichent pas ces contenus personnels et aucun export utilisateur n'est publié.

## Missions et édition des scripts

- Depuis Aujourd’hui, ouvre une mission. Les liens, textes prêts à copier et indications s’affichent dans la fiche. Une validation enregistre la progression sur cet appareil et ouvre la prochaine mission. Parcours fournit les liens directs `#jour-1` à `#jour-15` ; consulter une journée future ne la coche pas.
- La stratégie et les textes partagés se modifient dans [le catalogue éditorial](../espace/editorial/README.md), sans changer le JavaScript. Les scripts de départ sont des **brouillons**, pas des publications ni une approbation. Un changement de texte ajoute une version ; un changement de statut ne change que la version active. Une mise à jour partagée ne remplace jamais un brouillon local.
- Dans l’interface, **Ressources → Versions de mes contenus** exporte les révisions pour les retravailler avec ChatGPT. Cet export ne contient pas le CRM ; vérifie le texte libre avant de le partager. Renvoyer une révision au catalogue du dépôt est une opération distincte, non automatique.

## Interface quotidienne compacte

- Les 90 fiches opérationnelles de la campagne initiale vivent dans `espace/editorial/operations.json` (générateur `build_operations.py`). Six catégories : DM qui attendent, nouveaux abonnés pertinents, commentaires/sondages, suivi prévu, Reel, Story. Une réponse écrite à une Story se traite dans les DM ; un vote sert à l’éditorial ; un J’aime seul ne déclenche jamais une prise de contact. Aucun envoi automatique ni prospect créé à partir d'une interaction.
- Fait, rien à traiter, reporté et passé sont distincts. « Rien à traiter » clôt la mission, pas une conversation fictive. Les reports restent dans leur journée, sans s’accumuler. Les anciennes cases restent conservées ; les actions qui correspondent au nouveau découpage peuvent conserver leur état. Les contenus et identifiants éditoriaux ne changent pas.
- Depuis Parcours, choisis le jour, puis Reel ou Stories ; la date de démarrage peut être ajustée sans remettre les cases à zéro. Un jour futur reste consultable et modifiable côté scripts, mais ses missions ne sont pas validables en avance.
- Résultats compte les jalons confirmés dans les fiches liées à la campagne active. Les anciens totaux manuels et les appels historiques non ventilés sont conservés sans addition. Le bilan IA est agrégé ; ni surnom, ni note, ni conversation n'en sort.
