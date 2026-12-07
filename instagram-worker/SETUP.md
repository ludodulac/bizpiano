# Instagram — configuration de test

Utiliser Instagram API avec Instagram Login, compte professionnel Business ou Creator. Créer une application Meta dédiée et ajouter le compte comme testeur si nécessaire. Autorisations : instagram_business_basic, instagram_business_manage_comments, instagram_business_manage_messages. Vérifier les niveaux d'accès dans le tableau de bord Meta.

Webhook HTTPS : https://bizpiano-instagram-test.rondes.workers.dev/webhook

Configurer les secrets Cloudflare META_APP_SECRET, VERIFY_TOKEN, ADMIN_TOKEN, IG_ACCESS_TOKEN sans les publier dans GitHub. Configurer IG_ACCOUNT_ID, META_API_VERSION (version effectivement disponible dans Meta), CRM_ORIGIN (origine exacte). Souscrire aux événements comments et messages dans Meta et pour le compte Instagram. Garder LIVE_SEND=false pendant les essais. Les notifications simulées consomment leur identifiant de déduplication : utiliser de nouveaux événements pour les essais réels.

Avant activation : vérifier CSP du CRM, authentification, stockage D1, webhook signé, historique et les trois réponses sur des interactions de test. Respecter les fenêtres d'envoi Meta. Ne pas activer LIVE_SEND sans validation explicite.
