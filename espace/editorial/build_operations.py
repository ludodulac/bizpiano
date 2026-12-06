"""Generate the operational campaign from editorial links and explicit targeting."""
import json
from pathlib import Path

HERE=Path(__file__).parent
T=['Jeu sans partition','Objectif piano concret','Première improvisation','Accords majeur et mineur','Coordination des mains','Suivi personnalisé','Temps pour jouer','Test de niveau','Accompagnement choisi','Jouer à l’oreille','Débuter en improvisation','Isoler une transition','Écoute ciblée','Deux parcours','Bilan de campagne']
Q=['Le choix des notes ou le rythme : lequel te bloque sans partition ?','Quel refrain aimerais-tu accompagner dans trois mois ?','Tu bloques pour démarrer ou pour inventer une réponse ?','Tu veux essayer la différence majeur/mineur au clavier ?','À quel changement précis tes deux mains se perdent ?','Tu veux un exercice à tenter seul ou un programme guidé ?','Quel créneau serait réaliste cette semaine ?','Tu perds la suite des basses ou le rythme ?','Quelle chanson voudrais-tu accompagner à ta manière ?','Quelles trois notes veux-tu retrouver à l’oreille ?','Tu veux essayer un premier exercice seul ou en parler ?','Où es-tu obligé de recommencer ton morceau ?','Tu voudrais mieux entendre ton rythme ou ta mélodie ?','Tu veux comprendre les accords ou être guidé avec tes morceaux ?','Qu’aimerais-tu jouer plus librement maintenant ?']
F=['intro','vsl','call','freebie','resource','vsl','call','review','call','booked','freebie','payment','close','choice','review']
R={
'intro':('Suivi promis','Une personne à qui tu avais promis une réponse.','Réponds au moment convenu.','Tu veux qu’on reprenne la question piano dont on avait parlé ?','instagram'),
'vsl':('Envoyer la présentation demandée','Une personne qui a demandé les modalités ou cherche explicitement un suivi.','Annonce 497 € avec la présentation, seulement si la réponse est attendue.','Voici la présentation de mon accompagnement Piano 3D à 497 € : {vsl}. Dis-moi ce qui reste à éclaircir.','vsl'),
'call':('Proposer un appel si pertinent','Une personne intéressée, dont l’objectif et le blocage sont clairs, et qui connaît déjà les 497 €.','Propose l’appel dès qu’elle veut vérifier que l’offre lui convient.','Si l’accompagnement Piano 3D à 497 € te convient et que tu veux vérifier que c’est adapté, voici l’appel gratuit : {call}.','call'),
'freebie':('Partager le cours gratuit','Une personne qui a demandé ou accepté le lien de la formation.','Partage le lien une fois ; ne poursuis pas sans réponse.','Voici Accord Éclair, la masterclass gratuite de 53 min : {freebie}. Essaie une idée au clavier et dis-moi si tu bloques quelque part.','freebie'),
'resource':('Reprendre après le cours','Une personne qui avait demandé la ressource et avec qui une suite était attendue.','Relance une seule fois après le délai convenu. Si elle a décliné ou déjà ignoré une relance, passe.','As-tu eu l’occasion d’essayer un accord ? Si ce n’est pas le moment, aucun souci.','instagram'),
'review':('Noter la prochaine action','Les échanges qui attendent réellement une décision ou une action.','Une prochaine action par échange. N’invente pas de relance et ne rattrape rien.',None,'resultats'),
'booked':('Préparer un appel réservé','Uniquement un rendez-vous confirmé. Relis les réponses Calendly déjà données.','Avant l’appel, choisis une question utile. N’envoie pas un nouveau questionnaire.','Merci pour ta réservation. Si tu veux, apporte simplement le nom d’un morceau et un exemple de blocage.','call'),
'payment':('Faire le suivi après l’appel','Une personne qui attend le récapitulatif et souhaite connaître la suite.','Suis le délai convenu. Donne le lien de paiement seulement si son intérêt est confirmé.','Merci pour l’appel. Si tu décides de démarrer, Piano 3D coûte 497 € et voici le lien : {payment}.','payment'),
'close':('Clore une relance','Une conversation où une suite prévue reste ouverte.','Si une relance est restée sans réponse, archive sans envoyer un deuxième rappel.',None,'instagram'),
'choice':('Donner le lien demandé','Une personne qui a demandé ACCORD ou SUIVI ; ne donne pas les deux systématiquement.','Réponds à la demande : masterclass gratuite ou VSL annoncée à 497 €, puis appel si pertinent.','ACCORD : Voici la masterclass gratuite de 53 min : {freebie}.\nSUIVI : Voici la présentation de mon suivi de trois mois à 497 € : {vsl}.','vsl')}

def mk(kind,title,steps,limit,empty,links,content=None,msg=None):
    return dict(kind=kind,title=title,steps=steps,max=limit,ifEmpty=empty,content=content or [],links=links,
                **({'message':msg} if msg else {}))

days=[]
for i,(t,q,f) in enumerate(zip(T,Q,F,strict=True),1):
    p=f'piano3d-j{i:02d}'
    title,who,when,msg,key=R[f]
    days.append(dict(day=i,tasks=[
        mk('inbox','Répondre aux DM',['Boîte Instagram → DM qui attendent et réponses écrites aux stories.','Choisis les demandes laissées ouvertes. Réponds sur le même fil ; pose une question si besoin.','Un J’aime ou un vote seul ne devient pas un DM à traiter.'],3,
           'Aucun DM qui attend ? Rien à traiter.',['instagram'],msg='Merci pour ton message ! '+q),
        mk('welcome','Accueillir les abonnés',['Notifications d’Instagram → nouveaux abonnés.','Choisis une personne récemment abonnée dont le profil public montre un intérêt clair pour le piano, même sans commentaire.','Un seul accueil personnalisé, sans lien ni vente. Jamais sur un J’aime seul.'],2,
           'Personne de pertinent ? Rien à traiter.',['notifications','profile'],
           msg='Bonjour, merci de suivre ! Si tu as envie de me dire : tu débutes au piano ou tu reprends ?'),
        mk('engagement','Commentaires et sondages',['Activité → commentaires sur tes contenus ; ta story → résultats du sondage.','Réponds publiquement aux commentaires utiles. Les réponses écrites aux stories sont déjà traitées dans DM.','Un vote inspire un contenu, pas un DM. Ne poursuis en privé qu’avec l’accord de la personne.'],2,
           'Aucune interaction ? Rien à traiter. La Story du jour peut ouvrir un échange.',['notifications','profile'],msg=q),
        mk('followup',title,['Prospects → prochaines actions.',who,when+' Ne reprends pas un fil déjà traité aujourd’hui.'],2 if f in ('booked','choice','freebie','review') else 1,
           'Personne concernée ? Rien à traiter.',['prospects',key],msg=msg),
        mk('reel','Reel · '+t,['Prépare la démonstration et filme un essai. Vérifie le son avant publication.'],None,
           '', ['profile'],[p+'-reel']),
        mk('story','Story · '+t,['Utilise un seul écran si tu manques de temps. La publication reste manuelle.'],None,
           '', ['profile'],[p+'-story']),
    ]))
catalogue={x['id'] for x in json.loads((HERE/'catalogue.json').read_text())['items']}
assert len(days)==15 and all(len(d['tasks'])==6 for d in days)
assert {v for d in days for t in d['tasks'] for v in t['content']} <= catalogue
(HERE/'operations.json').write_text(json.dumps(dict(schema=1,days=days),indent=2,ensure_ascii=False)+'\n')
