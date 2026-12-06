"""Generate the first BizPiano campaign, without personal data or network access."""
from pathlib import Path
import json

# Title; minutes; priorities for the difficult day first, then optional actions.
# The assistant marks tasks by ID; never reuse an ID for a different action.
DAYS = [
    dict(title="Lancer deux vraies conversations", minutes=25,
         priorities=["Réponds aux messages Instagram déjà en attente (5 min).", "Pose une seule question à deux personnes qui ont montré de l’intérêt."],
         extra="Publie le Reel avec le mot LIBRE et la story-sondage.",
         reel="""[Face caméra] Tu sais jouer un morceau appris, mais dès que tu fermes la partition, tes mains ne savent plus quoi faire ?
[Au clavier] Je tiens un do à gauche. À droite, je joue do–mi–sol. Puis je reprends les mêmes notes dans un autre ordre : sol–mi–do. Écoute : deux idées différentes, une seule famille de notes.
[Face caméra] L’autonomie commence là : savoir quoi garder pour pouvoir changer le reste. Écris LIBRE si tu veux me dire ce qui te bloque quand tu enlèves la partition.""",
         stories="""1. « Tu peux rejouer un morceau sans partition ? » Sondage : « Un peu » / « Pas du tout ».
2. Filme les trois notes. « C’est une façon de démarrer. Réponds LIBRE et dis-moi où tu bloques. »""",
         cta="Écris LIBRE et dis-moi : sans partition, c’est le choix des notes ou le rythme qui bloque ?",
         dm="Merci pour ton message ! Quand tu enlèves la partition, tu bloques plutôt pour choisir les notes ou pour trouver un rythme ?"),
    dict(title="Qualifie avant de donner un lien", minutes=25,
         priorities=["Réponds aux messages et demande l’objectif piano à trois mois.", "Si le besoin est clair et que la personne veut être guidée, propose la VSL avec le prix."],
         extra="Publie le Reel et repère les réponses concrètes à ton sondage.",
         reel="""[Face caméra] Si tu reprends le piano, ton objectif n’a pas besoin d’être « apprendre tout le piano ».
[Au clavier] Je joue un accord de do une seule fois par mesure. Maintenant, je le répète deux fois. Puis je choisis ce que je préfère pour une chanson lente. C’est déjà un choix d’accompagnement, sans savoir lire une mesure de plus.
[Face caméra] Choisis un résultat concret que tu aimerais obtenir dans trois mois. Écris CHANSON si ton objectif est d’accompagner un morceau sans suivre note à note.""",
         stories="""1. « Dans trois mois, tu voudrais pouvoir jouer quoi ? » Boîte à questions.
2. « Donne-moi un morceau ou une situation, pas un niveau. »""",
         cta="Écris CHANSON et donne-moi un morceau que tu aimerais accompagner.",
         dm="Si j’ai bien compris, tu veux jouer sans devoir attendre d’avoir trouvé la partition parfaite. Est-ce que tu cherches une piste à essayer seul ou quelqu’un qui t’aide à construire une méthode ? J’explique mon accompagnement Piano 3D à 497 € ici : {vsl}"),
    dict(title="Ouvre les premiers créneaux", minutes=30,
         priorities=["Réponds, puis invite à un appel une personne qualifiée qui connaît déjà les 497 €.", "S’il n’y a personne à inviter, demande à une personne intéressée ce qu’elle voudrait pouvoir jouer."],
         extra="Publie un test musical simple et relis la fiche du prospect avant de proposer un créneau.",
         reel="""[Face caméra] « Improviser », ce n’est pas te demander d’inventer trente notes magnifiques d’un coup.
[Au clavier] Je marque quatre temps. Je joue mi puis sol, et je laisse les deux temps suivants vides. Je répète. Cette fois, la réponse sera sol, mi, puis silence. Écoute le dialogue entre les deux phrases.
[Face caméra] Essaie avec deux notes seulement. Si tu as déjà des morceaux dans les doigts mais que l’impro bloque, écris DEUX NOTES.""",
         stories="""1. Montre le jeu question/réponse : « Tu entends où je laisse de la place ? ».
2. « Si tu cherches un accompagnement pour sortir de la partition, demande-moi le lien de présentation. »""",
         cta="Écris DEUX NOTES si tu veux passer de jouer un texte à inventer une réponse.",
         dm="D’après ce que tu m’as expliqué, un accompagnement personnalisé pourrait être adapté. Piano 3D coûte 497 € et comprend trois mois de suivi. Voici la présentation : {vsl}. Si le cadre te convient, l’appel découverte est gratuit : {call}"),
    dict(title="Envoie le bon gratuit, au bon moment", minutes=25,
         priorities=["Réponds aux personnes qui demandent un exercice d’accords.", "Envoie Accord Éclair uniquement aux personnes qui manifestent cet intérêt."],
         extra="Publie le Reel et la story ; note d’où viennent les demandes.",
         reel="""[Face caméra] Un accord n’est pas une forme de main à apprendre par cœur.
[Au clavier] En do majeur : do, mi, sol. Je garde do et sol et je descends mi d’un demi-ton, sur mi bémol. Écoute le changement. Une seule note a suffi pour que do majeur devienne do mineur.
[Face caméra] Si tu veux comprendre cette logique pour ne plus deviner quels accords jouer, écris ACCORD. Je t’enverrai ma masterclass gratuite de 53 minutes.""",
         stories="""1. Fais entendre do majeur puis do mineur. Sondage : « J’entends la différence » / « Fais-moi réécouter ».
2. « Formation gratuite Accord Éclair. Réponds ACCORD si tu veux le lien. »""",
         cta="Écris ACCORD pour recevoir la masterclass gratuite Accord Éclair (53 min).",
         dm="Voici Accord Éclair, ma masterclass gratuite de 53 minutes pour comprendre les accords : {freebie}. Essaie de comparer un accord majeur et mineur au clavier. Qu’est-ce que tu entends quand tu ne changes qu’une note ?"),
    dict(title="Relance par une question utile", minutes=20,
         priorities=["Réponds d’abord aux nouveaux messages et aux créneaux demandés.", "Relance une seule personne qui avait demandé la ressource et dont la prochaine action est due."],
         extra="Filme un mini-exercice de main gauche ; note l’obstacle le plus cité.",
         reel="""[Face caméra] Si ta main gauche te fait paniquer, enlève-lui presque tout son travail.
[Au clavier] Je tiens un do à gauche pendant quatre temps. Par-dessus, je joue deux notes à droite. Je recommence, puis seulement après je change le do en sol. Si le rythme s’arrête au changement, je reviens à un seul accord.
[Face caméra] Tu n’as pas raté l’exercice parce que tu l’as simplifié. Tu t’es donné une chance de l’entendre. Écris GAUCHE si c’est ton blocage.""",
         stories="""1. « Au piano, qu’est-ce qui lâche en premier ? » Sondage : « Main gauche » / « Rythme ».
2. Montre le do tenu : « Aujourd’hui, une seule note à la main gauche suffit. »""",
         cta="Écris GAUCHE et raconte-moi à quel moment tes deux mains se perdent.",
         dm="Petit retour sur Accord Éclair : tu as eu l’occasion d’essayer un accord ? Si ça n’a pas été le moment, aucun souci. Si tu l’as essayé, dis-moi juste où ça coince et je te proposerai un point de départ."),
    dict(title="Présente le suivi, pas le catalogue", minutes=30,
         priorities=["Réponds à une question concrète en DM.", "Présente la VSL et le tarif à une personne qui demande du suivi, sans remettre à plus tard."],
         extra="Publie une explication simple de la différence entre savoir et être accompagné.",
         reel="""[Face caméra] Quand je donne un cours, connaître les accords ne me suffit pas pour décider quoi faire travailler.
[Au clavier] Si je joue juste mais que je m’arrête à chaque changement, je garde les mêmes deux accords et je travaille la transition. Si mes changements sont fluides mais que j’hésite sur les notes à droite, c’est un autre exercice.
[Face caméra] La bonne prochaine étape dépend de ce qui se passe sous tes doigts. Écris SUIVI si tu veux savoir comment j’organise un travail qui part de ton vrai blocage.""",
         stories="""1. « C’est quoi le plus frustrant ? » Sondage : « Savoir quoi faire » / « Tenir sur la durée ».
2. « Piano 3D : 497 € et trois mois de suivi. Tu peux demander la présentation avant de décider. »""",
         cta="Écris SUIVI pour voir ce que contient Piano 3D, à 497 €.",
         dm="Piano 3D à 497 €, c’est la formation complète, un premier appel vidéo d’une heure, un programme personnalisé, trois mois de suivi direct et cinq formations bonus. Je réponds habituellement sous 24 à 48 h, sauf circonstance exceptionnelle. La présentation est ici : {vsl}"),
    dict(title="Prends l’objection au sérieux", minutes=25,
         priorities=["Réponds aux objections en reformulant avant de conseiller.", "Si un prix a déjà été donné, propose un appel à la personne prête, pas à tout le monde."],
         extra="Publie une démonstration de travail court et tenable, sans promettre un résultat.",
         reel="""[Face caméra] Tu n’as que dix minutes et tu te dis que ça ne compte pas ? Donne-leur un seul objectif.
[Au clavier] Deux minutes : retrouver do et sol. Trois minutes : passer de l’un à l’autre sans accélérer. Trois minutes : reprendre la même alternance sous une petite mélodie. Les deux dernières : écouter une prise et choisir le passage à revoir.
[Face caméra] Dix minutes ne font pas tout. Elles peuvent t’éviter de recommencer à zéro chaque fois. Quel moment pourrais-tu vraiment garder pour jouer ?""",
         stories="""1. « Aujourd’hui, tu as plutôt 5, 10 ou 20 minutes ? » Boîte à réponses.
2. « Choisis un seul passage ; laisse le reste pour un autre jour. »""",
         cta="Écris TEMPS et dis-moi quel moment de la semaine est réaliste pour toi.",
         dm="Je comprends : ce n’est pas seulement le prix, c’est aussi la peur de ne pas trouver le temps. Quel créneau serait réellement possible dans ta semaine ? Si tu veux examiner le cadre avant de décider, voici la présentation des 497 € : {vsl}"),
    dict(title="Fais un point à mi-parcours", minutes=25,
         priorities=["Compte les conversations utiles et les prochains rendez-vous; ne rattrape rien.", "Réponds à deux messages et choisis le sujet qui a ouvert le plus de discussions."],
         extra="Publie le Reel comme un petit test et conserve les mots qui déclenchent des réponses.",
         reel="""[Face caméra] Tu veux savoir où tu en es, mais les niveaux « débutant » et « intermédiaire » ne t’aident pas ?
[Au clavier] Défi : joue do–sol–la mineur–fa, lentement. D’abord avec l’aide sous les yeux. Puis retourne l’aide et retrouve seulement les basses. Enfin, change leur rythme. Regarde sur quelle étape tu perds le fil.
[Face caméra] Ce point de rupture te donne un meilleur exercice qu’une étiquette. Écris NIVEAU et dis-moi à quelle étape tu t’arrêtes.""",
         stories="""1. « Avec une grille, tu peux suivre ? » Sondage : « Oui » / « Pas encore ».
2. « En retournant la grille, c’est la mémoire, les doigts ou le rythme qui bloque ? » Boîte à questions.""",
         cta="Écris NIVEAU avec l’étape qui te bloque ; je te réponds sur ce point précis.",
         dm="Merci d’avoir fait le test. Est-ce que le blocage arrive quand tu retrouves les basses ou seulement quand tu changes le rythme ? Pour répondre, prends un morceau qui te plaît, pas un exercice parfait."),
    dict(title="Transforme un visionnage en décision", minutes=25,
         priorities=["Réponds aux personnes qui ont regardé la présentation.", "Propose un créneau si besoin, blocage et budget sont compatibles."],
         extra="Publie le Reel et garde une objection réelle anonyme pour les prochains contenus.",
         reel="""[Face caméra] Jouer les bons accords sans donner l’impression d’accompagner : tu connais ?
[Au clavier] Écoute mon do et mon fa plaqués tout le temps pareil. Maintenant, je garde les mêmes accords et je fais basse sur le premier temps, accord sur les deuxième et quatrième. Même harmonie, autre mouvement.
[Face caméra] Choisis une chanson lente. Essaie les deux versions et garde celle qui la sert. Écris STYLE si tu voudrais trouver ton accompagnement plutôt que le recopier.""",
         stories="""1. Fais entendre les deux versions « Plaqué ou basse + accord ? » Sondage.
2. « Tu as regardé ma présentation et quelque chose te manque pour te décider ? Réponds ici. »""",
         cta="Écris STYLE avec une chanson dont tu voudrais changer l’accompagnement.",
         dm="Tu m’avais demandé la présentation de Piano 3D à 497 €. Est-ce qu’il te reste une question sur le programme ou le suivi ? Si tu te reconnais dans l’offre et veux vérifier que c’est adapté, voici l’appel gratuit : {call}"),
    dict(title="Prépare un appel sans rejouer le questionnaire", minutes=25,
         priorities=["Vérifie les réservations et lis les réponses Calendly déjà données.", "Prépare une question utile sur le prochain résultat à atteindre."],
         extra="Publie le Reel et propose, si une personne demande à en parler, VSL puis appel.",
         reel="""[Face caméra] Si tu veux jouer à l’oreille, ne commence pas par chercher toutes les notes à la fois.
[Au clavier] Chante trois notes d’une phrase connue. Je trouve la première au piano, puis je me demande seulement si la deuxième monte ou descend. Je vérifie, je recommence, puis je cherche la troisième.
[Face caméra] C’est un exercice d’écoute, pas un test de talent. Écris OREILLE si tu veux appliquer ça à trois notes d’un morceau qui t’intéresse.""",
         stories="""1. Chante trois notes et demande « La deuxième monte ou descend ? ».
2. « Quel morceau essayerais-tu avec cette méthode ? » Boîte à questions.""",
         cta="Écris OREILLE et donne-moi le morceau avec lequel tu veux tenter trois notes.",
         dm="Merci pour ta réservation ! J’ai lu tes réponses. Pour l’appel, apporte simplement le nom d’un morceau que tu aimerais pouvoir jouer et une situation où tu te bloques souvent. Inutile de préparer une performance."),
    dict(title="Réponds au doute « pas assez bon »", minutes=25,
         priorities=["Réponds aux prospects qui hésitent à cause de leur niveau.", "Propose le parcours gratuit à ceux qui veulent essayer avant de se faire accompagner."],
         extra="Publie le Reel et la story ; accueille sans proposer automatiquement une offre.",
         reel="""[Face caméra] « Il faut déjà être bon pour jouer librement. » Écoute ce que je peux faire avec une seule note à gauche.
[Au clavier] Je pose un do grave et je laisse de la place. À droite je joue deux mi, puis un sol plus long. Même geste, je décale le dernier sol d’un temps. La deuxième phrase a une intention différente.
[Face caméra] Le défi n’est pas de sonner compliqué. Il est de faire un choix et de l’entendre. Écris DÉBUT si tu veux un premier essai accessible.""",
         stories="""1. « Est-ce que tu attends d’être meilleur avant d’improviser ? » Sondage : « Oui » / « J’essaie déjà ».
2. Rejoue l’exercice : « Un do tenu, deux notes à droite. Rien à prouver. »""",
         cta="Écris DÉBUT si tu veux une première piste pour jouer librement à ton niveau.",
         dm="Tu n’as pas besoin de me montrer un morceau difficile. Si tu veux essayer sans pression, voici Accord Éclair : {freebie}. Prends une idée, teste-la au piano et dis-moi si tu arrives à la refaire sans aide."),
    dict(title="Envoie un suivi clair après l’appel", minutes=25,
         priorities=["Traite les suivis d’appels dus. S’il n’y en a pas, réponds à un message ouvert.", "Donne une prochaine étape sans urgence inventée."],
         extra="Publie un Reel de méthode et rattache chaque suivi à une date choisie avec la personne.",
         reel="""[Face caméra] Un bon conseil de piano doit changer quelque chose quand tu poses tes mains.
[Au clavier] Je prends un changement do–fa où je m’arrête. Au lieu de repartir du début, je joue uniquement les deux derniers temps sur do et les deux premiers sur fa. Je les enchaîne trois fois sans augmenter le tempo.
[Face caméra] Demain je saurai exactement par où reprendre. Écris PASSAGE et dis-moi à quel endroit précis de ton morceau tu t’arrêtes.""",
         stories="""1. « Tu reprends tout ton morceau à la moindre erreur ? » Sondage.
2. Montre deux temps avant et deux temps après : « Travaille le passage, pas le morceau entier. »""",
         cta="Écris PASSAGE avec l’endroit qui te fait recommencer ton morceau.",
         dm="Merci pour l’appel. Si tu choisis de démarrer, l’accompagnement Piano 3D coûte 497 € et bénéficie d’une garantie satisfait ou remboursé de 14 jours. Voici le lien direct : {payment}. Tu peux me répondre s’il te reste une question avant de décider."),
    dict(title="Garde le CRM au service de l’action", minutes=20,
         priorities=["Pour chaque conversation active, choisis une seule prochaine action.", "Fais une relance due ou archive proprement une discussion terminée."],
         extra="Publie le Reel en assimilant les mots de l’audience, sans citer personne.",
         reel="""[Face caméra] Pour repérer ce qui ne va pas, enregistre quinze secondes. Pas pour les publier.
[Au clavier] Je joue une phrase. À la réécoute, je ne me demande pas si j’ai été bon. J’écoute seulement si mes basses arrivent au même rythme que je voulais. Si oui, je garde. Sinon, je simplifie une mesure.
[Face caméra] Je repars avec une chose à travailler, pas une liste de reproches. Écris ÉCOUTE si tu veux essayer ce regard sur un extrait.""",
         stories="""1. « Tu t’écoutes parfois jouer ? » Sondage : « Oui » / « J’évite ».
2. « Réécoute uniquement le rythme ou la mélodie. Pas tout à la fois. »""",
         cta="Écris ÉCOUTE si tu veux apprendre à te corriger sans te juger.",
         dm="Je clos la boucle de mon côté pour ne pas te relancer inutilement. Si tu veux reprendre la discussion plus tard, écris-moi simplement le morceau ou le blocage qui t’amène. Aucune réponse attendue."),
    dict(title="Fais choisir entre deux portes", minutes=25,
         priorities=["Propose à une personne intéressée le lien adapté : ressource ou présentation.", "Confirme les rendez-vous à venir et réponds aux questions sur le suivi."],
         extra="Publie le Reel et les deux stories ; ne crée pas de fausse urgence.",
         reel="""[Face caméra] Si tu veux gagner en autonomie, tu peux commencer de deux façons.
[Au clavier] Tu ne comprends pas encore les accords ? Pars d’un do majeur puis change une note et écoute. Tu comprends la logique, mais tu ne sais pas comment progresser avec tes morceaux ? L’enjeu est de te donner un parcours, pas un autre exercice au hasard.
[Face caméra] Écris ACCORD pour la formation gratuite, ou SUIVI pour la présentation de l’accompagnement à 497 €.""",
         stories="""1. « Je veux comprendre les accords » → « Réponds ACCORD : je t’envoie la masterclass. »
2. « Je veux un programme et un suivi » → « Réponds SUIVI : je t’envoie Piano 3D, 497 €. »""",
         cta="Écris ACCORD pour la masterclass ou SUIVI pour la présentation à 497 €.",
         dm="Tu as deux possibilités : découvrir gratuitement Accord Éclair ({freebie}) ou voir directement le cadre de l’accompagnement Piano 3D, à 497 € ({vsl}). Je limite le suivi à cinq élèves simultanément pour rester disponible, sans présumer des places libres aujourd’hui. Qu’est-ce qui t’est le plus utile ?"),
    dict(title="Fais le bilan, pas les journées ratées", minutes=30,
         priorities=["Renseigne seulement les résultats que tu connais : conversations, qualifiés, appels, ventes et euros encaissés.", "Donne une prochaine action aux conversations ouvertes, puis choisis un test pour la campagne suivante."],
         extra="Publie le Reel, relève le mot qui a suscité de vraies réponses, exporte une sauvegarde privée si nécessaire.",
         reel="""[Face caméra] Le signe que tu progresses n’est pas toujours de jouer plus difficile. C’est aussi de pouvoir choisir.
[Au clavier] Je joue la même petite mélodie deux fois. D’abord avec une basse simple. Ensuite, je garde les notes et je change l’accompagnement. Laquelle ressemble le plus à la manière dont tu veux entendre le morceau ?
[Face caméra] Mon travail, c’est de t’aider à faire ces choix seul. Écris PIANO si tu veux me raconter ce que tu aimerais savoir faire à la place de simplement reproduire.""",
         stories="""1. « Quelle idée de ces quinze jours as-tu vraiment testée ? » Boîte à questions.
2. « Quelle question piano voudrais-tu que je traite la prochaine fois ? »""",
         cta="Écris PIANO avec le geste, le morceau ou le style que tu veux apprendre à jouer librement.",
         dm="Merci pour nos échanges. Si tu veux avancer, donne-moi ton blocage principal et je te dirai si un exercice gratuit suffit ou si l’accompagnement peut être pertinent. Si tu connais déjà l’offre à 497 € et qu’elle te convient, l’appel découverte est ici : {call}"),
]

campaign = {
    "id": "campagne-01",
    "title": "15 jours pour ouvrir des conversations Piano 3D",
    "goals": {"conversations": 30, "qualified": 15, "calls": 8, "sales": 3, "revenue": 1491},
    "days": [],
}
for i, original in enumerate(DAYS, 1):
    d = dict(original)
    priorities, extra = d.pop("priorities"), d.pop("extra")
    rows = [(label, True) for label in priorities]
    rows.extend([
        ("Vérifie les nouveaux abonnés. Si une personne a interagi ou répondu, accueille-la avec une question utile, sans lien ni vente d’emblée.", False),
        ("Réponds aux demandes reçues. Relance seulement si une suite était attendue; sans réponse après une relance, laisse la porte ouverte.", False),
        (extra, False),
    ])
    d["tasks"] = [{"id": f"j{i:02d}-{n}", "label": label, "essential": essential}
                  for n, (label, essential) in enumerate(rows, 1)]
    campaign["days"].append(d)

Path(__file__).with_name("campagne-01.json").write_text(
    json.dumps(campaign, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
