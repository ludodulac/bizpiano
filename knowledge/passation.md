# Passation ChatGPT / Dot

## Reprendre une campagne

1. Lire [les décisions commerciales](decisions-commerciales.md), puis [le format de campagne](../espace/campaigns/README.md) et [la campagne 01](../espace/campaigns/campagne-01.json), chargées par l'application sur `/espace/`. Relever l'identifiant de campagne, la durée de 15 jours, les actions prioritaires, les scripts, le mode court et les objectifs. Les nouveaux scripts préparés sont des propositions prêtes à utiliser, pas des publications confirmées.
2. Distinguer la **campagne disponible** dans le code de la **campagne et du jour effectivement choisis** dans le navigateur. Les cases cochées, conversations, durées et résultats réels ne remontent pas dans GitHub.
3. En cas de reprise avec un assistant, demander seulement le bilan agrégé utile (ou l'utiliser si la personne le partage déjà) : campagne et jour, actions terminées, conversations, qualifiés, appels, ventes, recettes vérifiées, mieux/pire, prochaine étape. Ne demander ni identifiants Instagram, ni captures de DM, ni export CRM complet pour un bilan.
4. Si l'utilisateur valide ou corrige un script, écrire la décision et sa date dans la source de campagne ou cette bibliothèque. Ne pas modifier rétroactivement l'historique de ce qui a réellement été publié. Mettre à jour la date de version affichée par le logiciel quand le contenu livré change.
5. Pour ajouter une campagne, prévoir un nouvel identifiant permanent, exactement 15 jours, des identifiants durables pour les actions, un bilan et les deux parcours. Ne pas écraser la campagne précédente ni cocher des actions par déduction.

## Données locales et sauvegardes

L'ancienne version stockait le CRM sous `bizpiano-crm-v1` (tâches, contacts, historique), les compteurs sous `bizpiano_clics`, `bizpiano_rdv`, `bizpiano_ventes` et les notes sous `bizpiano_notes`. Les sauvegardes doivent préserver les données d'origine en cas de migration. Tester avec des données synthétiques, sur petit Android, sur le même domaine et après rechargement. Réimporter ou transférer une sauvegarde seulement quand l'utilisateur le demande.

GitHub Pages ne fournit pas un espace privé par simple URL. `localStorage` est une persistance locale, pas un coffre : les autres scripts du même domaine peuvent y accéder et une suppression des données du navigateur l'efface. Ne pas y stocker de mots de passe, d'informations sensibles ou de transcriptions ; limiter les fiches à un alias et au minimum utile. Une sauvegarde de contacts est **privée** : ne jamais la pousser sur GitHub, la publier avec Pages ou la transmettre sans décision explicite et contrôle de l'audience.

## Synchronisation : étude, pas activation

| Option | Avantage | Limite et règle |
| --- | --- | --- |
| Bilan agrégé copié par l'utilisateur | Pas de service, pas d'identité ; lisible par ChatGPT et Dot. | Pas de temps réel ; choix immédiat. |
| Export privé enregistré dans un espace déjà restreint | Échange entre appareils et passage de relais si nécessaire. | Contrôler accès effectif, données incluses et compte avant chaque partage. Ne jamais rendre le dossier « accessible à toute personne ayant le lien ». |
| Synchronisation sécurisée via service déjà autorisé | Une source de vérité privée et contrôlable. | Exiger authentification réelle, isolation par utilisateur et par origine, HTTPS, stockage chiffré, droits de lecture limités, journal et retrait d'accès, sauvegarde puis essai avec données fictives. Pas de clé dans un JavaScript public, pas de duplication du CRM dans GitHub. Examiner coût et protections avant toute intégration. |

Préférer à terme un accès en lecture aux **indicateurs agrégés**, distinct d'un accès aux contacts. Les assistants ne doivent jamais deviner la progression depuis les anciennes conversations ni envoyer un DM parce qu'il apparaît dans une mission cochable. Ils peuvent préparer des textes ; l'envoi reste manuel.
