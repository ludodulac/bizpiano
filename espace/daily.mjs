import { METRICS, STAGES, dayNumber, localDate, newRun, openStore, validateCampaign } from './daily-store.mjs';

import { STATUSES, FIELDS, validateCatalog, currentVersion, editContent, setContentStatus, resolveContent } from './editorial-model.mjs';

const links = Object.freeze({
  instagram: 'https://www.instagram.com/direct/inbox/',
  prospects: '#prospects',
  resultats: '#resultats',
  vsl: 'https://www.ludovicdulac.com/premium-piano-3d',
  freebie: 'https://www.ludovicdulac.com/public/47389361fade1549d5d30263f3f76bf17b909702/show',
  call: 'https://calendly.com/ludovicpiano/rdv-gratuit',
  payment: 'https://www.ludovicdulac.com/premium-piano-3d#formulaire-accompagnement',
});
const labels = {instagram:'Messages Instagram', prospects:'Ouvrir Prospects', resultats:'Ouvrir Résultats', vsl:'Présentation à 497 €', freebie:'Formation gratuite', call:'Appel découverte', payment:'Paiement direct'};
const esc = v => String(v ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fill = v => String(v ?? '').replace(/\{(vsl|freebie|call|payment)\}/g,(_,k)=>links[k]);
const node = document.querySelector('#view');
const notice = document.querySelector('#notice');
const routes = new Set(['aujourdhui','parcours','prospects','resultats','ressources']);
const oldTabs = {accueil:'aujourdhui',taches:'aujourdhui',indicateurs:'resultats',notes:'resultats',archives:'ressources'};
const stageList = [...new Set([...STAGES, 'Qualifié', 'VSL envoyée', 'Masterclass envoyée', 'Appel réalisé'])];
let store, bundled, catalog, missionBindings;
let preview = null, selectedTask = null, activeProspect = null, messageTimer;
let shownVersions = new Map();
const state = () => store.state;
const catalogs = () => [bundled,...state().custom];
const campaign = () => catalogs().find(c=>c.id===state().active) || bundled;
const run = () => state().campaigns[campaign().id] || newRun();
const today = () => dayNumber(run().start);
const shownDay = () => preview ?? today();
const tab = () => {
  const name = location.hash.slice(1);
  if (/^jour-(?:[1-9]|1[0-5])$/.test(name)) return 'aujourdhui';
  return routes.has(name) ? name : oldTabs[name] || (name ? 'ressources' : 'aujourdhui');
};

function announce(message, isError=false, sticky=false) {
  clearTimeout(messageTimer);
  notice.textContent=message;
  notice.hidden=false;
  notice.classList.toggle('error', isError);
  if (!sticky) messageTimer=setTimeout(()=>{notice.hidden=true},3500);
}
function change(mutator, text='Enregistré sur cet appareil.', refresh=true) {
  const draft=structuredClone(state());
  try {
    mutator(state());
    store.persist();
  } catch {
    Object.assign(state(),draft);
    if (refresh) render();
    announce('Impossible d’enregistrer ici. Tes données précédentes n’ont pas été remplacées.',true,true);
    return false;
  }
  if (refresh) render();
  if (text) announce(text);
  return true;
}
const currentRun = s => s.campaigns[campaign().id] ||= newRun();
const linkSet = (keys=['vsl','freebie','call','payment']) => keys.filter(k=>Object.hasOwn(links,k)).map(k=>
  '<a class="btn" '+(links[k].startsWith('#')?'':'target="_blank" rel="noopener noreferrer" ')+'href="'+links[k]+'">'+labels[k]+'</a>').join('');
const action = (label,cmd,value='',cls='') =>
  '<button type="button" class="btn '+cls+'" data-action="'+cmd+'" data-value="'+esc(value)+'">'+label+'</button>';
const dayTasks = day => (run().done[day] || {});
const progressFor = n => campaign().days[n-1].tasks.filter(t=>dayTasks(n)[t.id]).length;
const amount = new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const prettyDate = iso => !iso ? '' : new Date(iso+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const routeTo = name => {location.hash=name;};

const kindName = {reel:'Reel',story:'Story',dm:'Message',followup:'Relance',call:'Appel'};
function campaignContentId(c,n,kind) {
  // For old imported plans that have plain strings, make deterministic IDs
  // without rewriting their file or including its text in the identifier.
  let hash=2166136261;
  for(const ch of c.id)hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
  return 'legacy-'+c.id.slice(0,62)+'-'+hash.toString(36)+'-j'+n+'-'+kind;
}
function importedContent(c,n,kind){
  const day=c.days[n-1], base={version:1,status:'brouillon',title:day.title,objective:'À préciser pour ce contenu.'};
  const fields={
    reel:{hook:'',development:day.reel,demonstration:'',durationSeconds:60,description:'',cta:day.cta},
    story:{text:day.stories,cta:day.cta},
    dm:{text:day.dm,cta:day.cta},
  };
  return {id:campaignContentId(c,n,kind),kind,versions:[{...base,...fields[kind]}]};
}
function baseItem(id){
  const shared=catalog.items.find(i=>i.id===id);
  if(shared)return shared;
  for(const c of state().custom) for(const [i] of c.days.entries()) for(const kind of ['reel','story','dm']){
    if(campaignContentId(c,i+1,kind)===id)return importedContent(c,i+1,kind);
  }
  return undefined;
}
function getItem(id){
  const base=baseItem(id);
  return resolveContent({items:base?[base]:[]},state().editorial,id);
}
function missionFor(n,t){
  const c=campaign();
  if(c.id===bundled.id) return missionBindings[t.id];
  const label=t.label.toLowerCase();
  const kinds=/reel|vidéo|filme|tourne|publie|démonstration/.test(label)?['reel','story']:
    /story|stories|sondage/.test(label)?['story']:
    /message|répond|relanc|appel|prospect|abonn/.test(label)?['dm']:['dm','reel','story'];
  return {content:kinds.map(k=>campaignContentId(c,n,k)),links:['instagram','prospects','vsl','freebie','call','payment'],
          steps:'Campagne importée : supports disponibles ci-dessous. Les éléments manquants du brouillon restent à compléter.'};
}
function itemCard(id, index){
  const item=getItem(id);
  if(!item) return '<p class="hint">Contenu indisponible : '+esc(id)+'.</p>';
  const last=currentVersion(item);
  const choice=shownVersions.get(id);
  const shared=baseItem(id);
  const v=(choice==='shared'&&shared ? currentVersion(shared) :
    item.versions.find(x=>String(x.version)===choice) || last);
  const isCurrent=v===last;
  const fields=Object.entries(FIELDS[item.kind]);
  const context=(item.versions.length>1 || (Object.hasOwn(state().editorial,id)&&shared)) ?
    '<label class="field">Historique des versions<select data-editorial-view="'+esc(id)+'">'+
    item.versions.slice().reverse().map(x=>'<option value="'+x.version+'" '+(v===x?'selected':'')+'>Version '+x.version+' · '+esc(x.status)+'</option>').join('')+
    (Object.hasOwn(state().editorial,id)&&shared?'<option value="shared" '+(choice==='shared'?'selected':'')+'>Catalogue partagé · v'+currentVersion(shared).version+'</option>':'')+
    '</select></label>' : '';
  return '<section class="mission-content card" id="content-'+esc(id)+'"><p class="eyebrow">'+esc(kindName[item.kind])+' · v'+v.version+' · '+esc(v.status)+'</p>'+
    '<h3>'+esc(v.title)+'</h3>'+
    (v.status==='brouillon'||v.status==='à valider'?'<p class="hint">Relis et adapte avant de publier ou d’envoyer.</p>':'')+
    fields.filter(([k])=>k!=='title').map(([key,label])=>
      '<section class="content-field" id="content-'+esc(id)+'-'+key+'"><h4>'+esc(label)+'</h4><div class="script">'+esc(fill(key==='durationSeconds'?v[key]+' s':v[key]||'À compléter'))+'</div>'+
        (key==='description'?'<div class="actions">'+action('Copier la description','copy-content',id+'|description')+'</div>':'')+
      '</section>').join('')+
    '<div class="actions">'+action(item.kind==='reel'?'Copier le texte à dire':'Copier le texte','copy-content',id+'|'+(item.kind==='reel'?'spoken':'text'))+'</div>'+
    context+
    '<details><summary>Versions et édition</summary><p class="hint">Identifiant : '+esc(item.id)+'</p>'+
    (isCurrent?'<label class="field">Statut du contenu<select data-editorial-status="'+esc(id)+'">'+
      STATUSES.map(x=>'<option '+(x===last.status?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>':'')+
    '<form class="editor-form" data-edit-content="'+esc(id)+'">'+
    fields.map(([key,label])=>'<label class="field">'+esc(label)+
      (key==='durationSeconds'?'<input required type="number" min="1" max="600" name="'+key+'" value="'+esc(v[key])+'">':
        '<textarea required maxlength="8000" name="'+key+'">'+esc(v[key])+'</textarea>')+'</label>').join('')+
    '<button class="btn primary" type="submit">Enregistrer une nouvelle version</button>'+
    '</form></details></section>';
}
function missionCard(n,t,allowComplete){
  const m=missionFor(n,t);
  const options=campaign().days[n-1].tasks;
  const here=options.findIndex(x=>x.id===t.id);
  const items=m.content.map(getItem).filter(Boolean);
  const reel=items.find(i=>i.kind==='reel');
  const story=items.find(i=>i.kind==='story');
  const jump=reel?'<div class="actions mission-jumps" aria-label="Aller directement à un support">'+
    action('Démo','jump-content',reel.id+'-demonstration')+
    action('Description','jump-content',reel.id+'-description')+
    (story?action('Story','jump-content',story.id):'')+'</div>':'';
  return '<section class="mission-card"><p class="eyebrow">Mission '+(here+1)+' / '+options.length+'</p>'+
    '<h2>'+esc(t.label)+'</h2><p class="mission-steps">'+esc(m.steps)+'</p>'+
    '<div class="actions">'+linkSet(m.links)+'</div>'+
    jump+m.content.map(itemCard).join('')+
    '<div class="actions mission-bottom">'+(allowComplete?action(dayTasks(n)[t.id]?'Rouvrir la mission':'Valider et passer à la suivante',
      'finish-task',t.id,'primary'):'<p class="hint">Jour futur : les contenus sont consultables, la validation sera ouverte le jour prévu.</p>')+
    action('Revenir aux missions','close-mission')+'</div></section>';
}
function dayLinks(n,tasks){
  return '<section class="card"><h2>Missions du jour</h2>'+tasks.map(t=>
    '<div class="mission-row">'+action((dayTasks(n)[t.id]?'✓ ':'')+esc(t.label),'open-mission',t.id,
      'wide mission-link'+(selectedTask===t.id?' selected':''))+'</div>').join('')+'</section>';
}
function todayView() {
  const r=run(), n=shownDay(), d=campaign().days[n-1];
  const selected=r.difficult ? d.tasks.filter(t=>t.essential) : d.tasks;
  const count=selected.filter(t=>dayTasks(n)[t.id]).length;
  const next=selected.find(t=>!dayTasks(n)[t.id]);
  const opened=d.tasks.find(t=>t.id===selectedTask);
  const actual=n===today(), upcoming=n>today(), ending=r.start && dayNumber(r.start)>=15 && actual;
  const reduced=r.difficult?'mode léger':'environ '+esc(d.minutes)+' min';
  return '<p class="eyebrow">'+esc(campaign().title)+'</p><h1>'+(actual&&preview===null?'Aujourd’hui':'Jour '+n)+'</h1>'+
    '<div class="bar"><span class="hint">Jour '+n+' / 15 · '+reduced+'</span><span class="chip">'+count+' / '+selected.length+' faites</span>'+
    '<progress aria-label="Progression du jour" value="'+count+'" max="'+selected.length+'"></progress></div>'+
    (preview!==null?'<p class="hint"><a href="#aujourdhui" data-action="back-today">Revenir à aujourd’hui</a> · '+esc(d.title)+'</p>':'')+
    (!opened?'<section class="hero"><p class="eyebrow">'+(next?(upcoming?'À venir':'Une chose maintenant'):'Terminé pour ce mode')+'</p>'+
    '<h2>'+esc(next?.label || 'Tu peux t’arrêter là.')+'</h2><p class="hint">'+esc(d.title)+'</p>'+
    (next?(!r.start&&n===1?action('Commencer cette campagne','start-campaign',next.id,'primary wide'):
      action('Ouvrir la mission','open-mission',next.id,'primary wide')):ending?'<a class="btn primary wide" href="#resultats">Faire le bilan</a>':'<a class="btn wide" href="#parcours">Voir les autres jours</a>')+
    '</section>':'')+
    '<div class="row"><label class="toggle"><input type="checkbox" id="difficult" '+(r.difficult?'checked':'')+'> Journée difficile</label><a class="quiet" href="#parcours">Voir les 15 jours</a></div>'+
    (opened?missionCard(n,opened,!upcoming):'')+
    dayLinks(n,selected)+(r.difficult?'<details><summary>Voir aussi les missions facultatives</summary>'+dayLinks(n,d.tasks.filter(t=>!t.essential))+'</details>':'');
}

function parcoursView() {
  const c=campaign(), r=run();
  const options=catalogs().map(q=>'<option value="'+esc(q.id)+'" '+(q.id===c.id?'selected':'')+'>'+esc(q.title)+'</option>').join('');
  return '<p class="eyebrow">Une campagne à la fois</p><h1>Parcours</h1><p class="hint">Les journées suivent le calendrier. Tu peux reprendre aujourd’hui sans rattraper les précédentes.</p>'+
    '<section class="card"><label class="field">Campagne active<select id="choose-campaign">'+options+'</select></label>'+
    '<p class="hint">'+(r.start?'Commencée le '+esc(prettyDate(r.start)):'Pas encore commencée')+'</p>'+
    '<div class="day-grid">'+c.days.map((d,i)=>action(String(i+1),'preview',i+1,((i+1)===today()?'selected ':'')+(progressFor(i+1)===d.tasks.length?'done':''))).join('')+'</div>'+
    '<a class="btn primary wide" href="#aujourdhui" data-action="back-today">Reprendre aujourd’hui</a></section>'+
    '<details><summary>Deux parcours commerciaux</summary><h3>Intérêt déjà exprimé</h3><p class="hint">Envoie la présentation, annonce les 497 €, puis propose l’appel si l’offre correspond.</p>'+
    '<div class="actions">'+linkSet(['vsl','call'])+'</div><h3>Encore hésitant</h3><p class="hint">Propose la masterclass gratuite de 53 min si la personne en a envie. Reviens vers elle pour parler de ce qu’elle a essayé, sans relance automatique.</p>'+
    '<div class="actions">'+linkSet(['freebie'])+'</div></details>'+
    '<details><summary>Ajouter une campagne</summary><p class="hint">Importe un fichier JSON de 15 jours. Les autres campagnes et leur progression restent disponibles.</p>'+
    '<label class="field">Choisir un fichier de campagne<input type="file" id="campaign-file" accept=".json,application/json"></label>'+
    '<a class="quiet" href="campaigns/campagne-01.json" download>Voir le format de la première campagne</a></details>';
}

function prospectForm(l) {
  const stages = [...new Set([...stageList, l.stage].filter(Boolean))];
  return '<form id="lead-form" class="card"><h2>'+(l.id?'Suivre cette conversation':'Nouvelle conversation')+'</h2>'+
    '<label class="field">Repère privé<input name="alias" maxlength="300" required placeholder="Ex. Pianiste accord majeur" value="'+esc(l.alias)+'"></label>'+
    '<label class="field">Étape<select name="stage">'+stages.map(s=>'<option '+(s===l.stage?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'+
    '<label class="field">Prochaine action<input name="next" maxlength="1500" value="'+esc(l.next)+'" placeholder="Ex. Demander si la vidéo a été utile"></label>'+
    '<label class="field">Date de relance (facultative)<input type="date" name="date" value="'+esc(l.date)+'"></label>'+
    '<label class="toggle"><input type="checkbox" name="vsl" '+(l.vsl?'checked':'')+'> Présentation à 497 € envoyée</label>'+
    '<label class="toggle"><input type="checkbox" name="freebie" '+(l.freebie?'checked':'')+'> Masterclass gratuite envoyée</label>'+
    '<details '+(l.note?'open':'')+'><summary>Note facultative</summary><label class="field">Note<textarea name="note" maxlength="10000">'+esc(l.note)+'</textarea></label></details>'+
    '<p class="hint">Utilise un surnom. Aucun nom complet, e-mail ou DM privé.</p>'+
    '<div class="actions"><button class="btn primary" type="submit">Enregistrer la fiche</button>'+action('Fermer','close-lead')+'</div></form>';
}
const activeStages = l => !['Client','Sans suite'].includes(l.stage);
const due = l => activeStages(l) && l.date && l.date<=localDate();
function prospectsView() {
  const list=[...state().leads].sort((a,b)=>Number(Boolean(due(b)))-Number(Boolean(due(a))) || (a.date||'9999').localeCompare(b.date||'9999'));
  const picked=activeProspect && list.find(l=>l.id===activeProspect);
  const items = (arr) => arr.map(l=>
    '<article class="card"><div class="row"><h3>'+esc(l.alias)+'</h3><span class="chip">'+esc(l.stage)+'</span></div>'+
    (l.next?'<p>'+esc(l.next)+'</p>':'')+
    (l.date?'<p class="hint">'+(due(l)?'Relance à vérifier : ':'Prévu : ')+esc(prettyDate(l.date))+'</p>':'')+
    '<div class="actions">'+action('Ouvrir la fiche','edit-lead',l.id)+'</div></article>').join('');
  return '<p class="eyebrow">Seulement les conversations utiles</p><h1>Prospects</h1>'+
    (activeProspect?prospectForm(picked||{alias:'',stage:'À répondre'}):action('+ Nouvelle conversation','add-lead','','primary wide'))+
    (list.length?items(list.filter(activeStages)):'<p class="hint">Ajoute une fiche quand une vraie conversation mérite une prochaine action.</p>')+
    (list.some(l=>!activeStages(l))?'<details><summary>Clients et conversations closes</summary>'+items(list.filter(l=>!activeStages(l)))+'</details>':'');
}

function resultsView() {
  const c=campaign(), r=run();
  const s=store.summary(c);
  const metricFields=Object.entries(METRICS).map(([k,label])=>{
    const goal=k==='revenue'?amount.format(c.goals[k]):c.goals[k];
    return '<div class="card"><label class="field">'+esc(label)+
      '<input type="number" step="'+(k==='revenue'?'.01':'1')+'" min="0" max="1000000" inputmode="'+(k==='revenue'?'decimal':'numeric')+'" data-stat="'+k+'" value="'+esc(r.stats[k]??0)+'"></label><p>Objectif : '+esc(goal)+'</p></div>';
  }).join('');
  return '<p class="eyebrow">Tes chiffres, pas tes abonnés</p><h1>Résultats</h1>'+
    '<p class="hint">Saisis les résultats réellement obtenus. Un appel réservé et une vente ne sont pas déduits automatiquement d’un message.</p>'+
    '<div class="metrics">'+metricFields+'</div>'+
    '<section class="card"><h2>Bilan de campagne</h2><p class="hint">'+s.daysWorked+' jour(s) avec des actions · '+s.completedTasks+' mission(s) cochée(s).</p><p class="hint">À J15 : quel Reel a ouvert des conversations ? Quel chemin a amené des appels ? Qu’est-ce que tu changes ensuite ?</p>'+
    '<label class="field">Note privée du bilan<textarea id="reflection" maxlength="5000">'+esc(r.reflection)+'</textarea></label>'+
    '<p class="hint">Le bilan IA ne contient que les chiffres et la progression. La note et les prospects restent ici.</p>'+
    '<div class="actions">'+action('Copier le bilan IA','copy-summary','','primary')+'</div></section>'+
    '<details><summary>Sauvegarde et données précédentes</summary><p class="hint">La sauvegarde JSON est privée ; garde-la dans un endroit protégé. Ne la mets pas sur GitHub.</p>'+
    '<div class="actions">'+action('Télécharger ma sauvegarde','backup')+'</div>'+
    '<label class="field">Restaurer un fichier JSON<input id="restore-file" type="file" accept=".json,application/json"></label>'+
    '<p class="hint">'+state().legacy.tasks.length+' anciennes tâches conservées. Les anciens journaux, chiffres et notes sont inclus dans la sauvegarde.</p>'+
    (state().legacy.tasks.length?'<ul>'+state().legacy.tasks.map(t=>'<li>'+esc(t.title)+' · '+(t.done?'faite':'à faire')+'</li>').join('')+'</ul>':'')+
    (state().legacy.notes?'<details><summary>Ancienne note privée</summary><p class="script">'+esc(state().legacy.notes)+'</p></details>':'')+
    '</details>';
}
function resourcesView() {
  return '<p class="eyebrow">En dehors de ta journée</p><h1>Ressources</h1>'+
    '<section class="card"><h2>Offre Piano 3D · 497 €</h2><p>Formation complète, premier appel vidéo d’une heure, programme personnalisé et trois mois de suivi direct.</p>'+
    '<p class="hint">Réponses sous 24–48 h sauf exception, cinq formations bonus, cinq élèves suivis à la fois maximum. Garantie satisfait ou remboursé de 14 jours.</p>'+
    '<div class="actions">'+linkSet()+'</div></section>'+
    '<details><summary>Bibliothèque et archives</summary><p class="hint">Fiches de référence et stratégie, séparées des tâches du jour.</p>'+
    '<div class="actions"><a class="btn" href="../knowledge/">Bibliothèque de connaissances</a>'+
    '<a class="btn" href="https://github.com/ludodulac/bizpiano/blob/main/compte-rendu/REPRISE-BIZPIANO.md" target="_blank" rel="noopener noreferrer">Reprise ChatGPT / Dot</a></div></details>'+
    '<details><summary>Versions de mes contenus</summary><p class="hint">Les révisions locales restent sur ce navigateur. Exporte uniquement les textes que tu souhaites retravailler. Le catalogue du dépôt et les prospects ne sont pas modifiés.</p>'+
    '<div class="actions">'+action('Exporter mes contenus édités','export-editorial')+'</div></details>'+
    '<details><summary>Installer sur ton téléphone</summary><p>Sur Android, ouvre ce lien dans Chrome puis ⋮ → Ajouter à l’écran d’accueil (ou Installer l’application).</p>'+
    '<p class="hint">Utilise le même profil Chrome pour retrouver tes données locales. La synchronisation entre appareils n’est pas activée.</p></details>';
}
const views={aujourdhui:todayView,parcours:parcoursView,prospects:prospectsView,resultats:resultsView,ressources:resourcesView};
const pageTitles={aujourdhui:'Aujourd’hui',parcours:'Parcours',prospects:'Prospects',resultats:'Résultats',ressources:'Ressources'};

function render(focus=false){
  const current=tab();
  document.title='BizPiano · '+pageTitles[current];
  document.querySelectorAll('[data-tab]').forEach(a=>a.dataset.tab===current?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  node.innerHTML=views[current]();
  if(focus){window.scrollTo(0,0);node.focus({preventScroll:true});}
}
async function clipboard(text){
  try{await navigator.clipboard.writeText(text);announce('Copié.');}
  catch {
    // Explicit, selectable copy fallback on older or restricted browsers.
    const manual=document.createElement('textarea');
    manual.className='script';
    manual.setAttribute('aria-label','Texte à copier manuellement');
    manual.readOnly=true;
    manual.value=text;
    node.prepend(manual);
    manual.focus();manual.select();
    announce('Copie automatique indisponible : le texte est sélectionné.',true,true);
  }
}
function download(name,data){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function refreshOnRejection(message){render();announce(message,true);}
function markTask(id,val){
  const n=shownDay();
  if (!run().start && n!==1){refreshOnRejection('Démarre la campagne au jour 1.');return;}
  if (n>today()){refreshOnRejection('Cette mission n’est pas encore prévue. Tu peux lire le jour en aperçu.');return false;}
  return change(s=>{
    const g=currentRun(s);
    if(!g.start)g.start=localDate();
    const d=g.done[n] ||= {};
    if(val)d[id]=true;else delete d[id];
  },val?'Mission cochée.':'Mission rouverte.');
}
node.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');if(!button)return;
  const {action:a,value:v}=button.dataset;
  if(a==='back-today'){preview=null;selectedTask=null;if(location.hash==='#aujourdhui'){e.preventDefault();render(true);}return;}
  if(a==='start-campaign'){
    selectedTask=v;
    if(!change(s=>{currentRun(s).start=localDate();},'Jour 1 commencé.'))selectedTask=null;
    else render(true);
  }
  if(a==='open-mission'||a==='close-mission'){
    selectedTask=a==='open-mission'?v:null;
    shownVersions.clear();
    render(true);
    node.querySelector('.mission-card h2')?.scrollIntoView({block:'start'});
  }
  if(a==='finish-task'){
    const n=shownDay(), day=campaign().days[n-1], done=dayTasks(n)[v];
    if(markTask(v,!done)){
      selectedTask=done?v:(day.tasks.find(t=>!dayTasks(n)[t.id]&&(!run().difficult||t.essential))?.id??null);
      shownVersions.clear();render(true);
      node.querySelector('.mission-card h2')?.scrollIntoView({block:'start'});
    }
  }
  if(a==='preview'){
    selectedTask=null;shownVersions.clear();
    routeTo('jour-'+Number(v));
  }
  if(a==='jump-content'){
    const target=document.getElementById('content-'+v);
    if(target){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
  }
  if(a==='copy-content'){
    const [id,key]=v.split('|'), item=getItem(id);
    const choice=shownVersions.get(id), shared=baseItem(id);
    const ver=choice==='shared'&&shared?currentVersion(shared):item.versions.find(x=>String(x.version)===choice)||currentVersion(item);
    clipboard(fill(key==='spoken'?[ver.hook,ver.development,ver.cta].join('\n\n'):ver[key]));
  }
  if(a==='export-editorial'){
    download('bizpiano-edition-'+localDate()+'.json',{schema:1,items:Object.values(state().editorial)});
  }
  if(a==='add-lead'||a==='edit-lead'||a==='close-lead'){
    activeProspect=a==='close-lead'?null:(v||'new');
    render();
    node.querySelector('#lead-form input')?.focus();
  }

  if(a==='copy-summary')clipboard(JSON.stringify(store.summary(campaign()),null,2));
  if(a==='backup')download('bizpiano-sauvegarde-'+localDate()+'.json',store.backup());
});

function saveProspect(form, refresh=false){
  if(!form.reportValidity())return;
  const data=new FormData(form), alias=data.get('alias').trim();
  if(!alias){announce('Indique un surnom.',true);return;}
  const existing=state().leads.find(q=>q.id===activeProspect);
  const lead={...existing,id:existing?.id || crypto.randomUUID(),alias,stage:data.get('stage'),
    next:data.get('next').trim(),date:data.get('date'),vsl:data.has('vsl'),freebie:data.has('freebie'),note:data.get('note').trim()};
  if(change(s=>{
    const idx=s.leads.findIndex(l=>l.id===lead.id);
    if(idx<0)s.leads.push(lead);else s.leads[idx]=lead;
  },refresh?'Fiche enregistrée.':'Fiche sauvegardée.',false)){
    activeProspect=lead.id;
    if(refresh)render();
  }
}
node.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='lead-form')saveProspect(e.target,true);
  const id=e.target.dataset.editContent;
  if(id){
    const fields=Object.fromEntries(new FormData(e.target));
    if('durationSeconds' in fields) fields.durationSeconds=Number(fields.durationSeconds);
    try {
      const updated=editContent(getItem(id),fields);
      shownVersions.delete(id);
      change(s=>{s.editorial[id]=updated;},'Nouvelle version enregistrée en brouillon.');
      node.querySelector('[data-edit-content="'+id+'"]')?.closest('section')?.scrollIntoView({block:'start'});
    } catch (error) {announce(error.message,true,true);}
  }
});
node.addEventListener('input',e=>{
  const field=e.target;
  if(field.id==='reflection')change(s=>{currentRun(s).reflection=field.value;},'',false);
});
node.addEventListener('change',async e=>{
  const f=e.target;
  if(f.dataset.editorialView){
    shownVersions.set(f.dataset.editorialView,f.value);
    const id=f.dataset.editorialView;
    render();
    node.querySelector('[data-editorial-view="'+id+'"]')?.focus({preventScroll:true});
  }
  if(f.dataset.editorialStatus){
    const id=f.dataset.editorialStatus, item=getItem(id);
    const form=f.closest('.mission-content').querySelector('.editor-form');
    if([...form.querySelectorAll('textarea,input')].some(x=>x.value!==x.defaultValue)){
      f.value=currentVersion(item).status;
      announce('Enregistre d’abord tes modifications de texte.',true);return;
    }
    try {
      const updated=setContentStatus(item,currentVersion(item).version,f.value);
      change(s=>{s.editorial[id]=updated;},'Statut enregistré.');
    } catch (error) {announce(error.message,true,true);}
  }
  if(f.id==='difficult')change(s=>{currentRun(s).difficult=f.checked;},'');
  if(f.id==='choose-campaign'){
    preview=null;change(s=>{s.active=f.value;},'Campagne sélectionnée.');
  }
  if(f.dataset.stat){
    if(!f.checkValidity()){announce('Entre un nombre positif valide.',true);return;}
    change(s=>{currentRun(s).stats[f.dataset.stat]=Number(f.value||0);},'',false);
  }
  if(f.closest('#lead-form') && activeProspect!=='new')saveProspect(f.form);
  if(f.id!=='restore-file'&&f.id!=='campaign-file')return;
  const file=f.files[0];if(!file)return;
  try {
    if(file.size>2_000_000)throw Error('Fichier trop volumineux.');
    const data=JSON.parse(await file.text());
    if(f.id==='campaign-file'){
      validateCampaign(data);
      if(catalogs().some(c=>c.id===data.id))throw Error('Identifiant déjà présent : choisis un autre id dans le fichier.');
      change(s=>{s.custom.push(data);s.active=data.id;},'Campagne ajoutée.');
    }else{
      if(!window.confirm('Restaurer cette sauvegarde ? Une copie de l’état actuel sera téléchargée avant de la charger.'))return;
      download('bizpiano-avant-restauration-'+localDate()+'.json',store.backup());
      store.restore(data);preview=null;activeProspect=null;render();announce('Sauvegarde restaurée.');
    }
  } catch(e) {announce('Import refusé : '+(e.message||'fichier illisible'),true,true);}
  finally{f.value='';}
});
function syncDayRoute(){
  const m=/^#jour-([1-9]|1[0-5])$/.exec(location.hash);
  preview=m?Number(m[1]):null;
}
window.addEventListener('hashchange',()=>{syncDayRoute();selectedTask=null;shownVersions.clear();render(true);});
document.querySelector('[data-tab="aujourdhui"]').addEventListener('click',()=>{preview=null;selectedTask=null;if(tab()==='aujourdhui')render(true);});

try {
  async function json(path){
    const r=await fetch(path);
    if(!r.ok)throw Error('Ressource indisponible');
    return r.json();
  }
  const [base,editorial,support,bindings]=await Promise.all([
    json('./campaigns/campagne-01.json'),json('./editorial/catalogue.json'),
    json('./editorial/support.json'),json('./editorial/mission-resources.json')
  ]);
  bundled=validateCampaign(base);
  catalog=validateCatalog({schema:1,items:[...validateCatalog(editorial).items,...validateCatalog(support).items]});
  missionBindings=bindings;
  for(const d of bundled.days) for(const t of d.tasks){
    const m=bindings[t.id];
    if(!m || typeof m.steps!=='string' || !m.content?.length ||
      !m.content.every(id=>catalog.items.some(i=>i.id===id)) ||
      !Array.isArray(m.links) || !m.links.every(k=>Object.hasOwn(links,k)))
      throw Error('Ressource de mission invalide');
  }
  store=openStore(localStorage);
  syncDayRoute();
  render();
  if(store.error)announce('Le stockage local ne peut pas être lu. Les données existantes ne seront pas écrasées.',true,true);
} catch{
  node.innerHTML='<h1>Aujourd’hui</h1><p>BizPiano n’a pas pu charger la campagne. Recharge la page. Les données existantes n’ont pas été modifiées.</p>';
}
