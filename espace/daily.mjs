import {mountInstagram} from './instagram-ui.mjs';
import { STAGES, dayNumber, localDate, newRun, openStore, validateCampaign, resultCounts, newMilestones } from './daily-store.mjs?v=operations-2';

import { STATUSES, FIELDS, validateCatalog, currentVersion, editContent, setContentStatus, resolveContent } from './editorial-model.mjs';

const links = Object.freeze({
  instagram: 'https://www.instagram.com/direct/inbox/',
  notifications: 'https://www.instagram.com/accounts/activity/',
  profile: 'https://www.instagram.com/',
  prospects: '#prospects',
  resultats: '#resultats',
  vsl: 'https://www.ludovicdulac.com/premium-piano-3d',
  freebie: 'https://www.ludovicdulac.com/public/47389361fade1549d5d30263f3f76bf17b909702/show',
  call: 'https://calendly.com/ludovicpiano/rdv-gratuit',
  payment: 'https://www.ludovicdulac.com/premium-piano-3d#formulaire-accompagnement',
});
const labels = {notifications:'Activité Instagram', profile:'Ouvrir Instagram',instagram:'Messages Instagram', prospects:'Ouvrir Prospects', resultats:'Ouvrir Résultats', vsl:'Présentation à 497 €', freebie:'Formation gratuite', call:'Appel découverte', payment:'Paiement direct'};
const esc = v => String(v ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fill = v => String(v ?? '').replace(/\{(vsl|freebie|call|payment)\}/g,(_,k)=>links[k]);
const node = document.querySelector('#view');
const notice = document.querySelector('#notice');
const routes = new Set(['aujourdhui','parcours','prospects','resultats','ressources','instagram']);
const oldTabs = {accueil:'aujourdhui',taches:'aujourdhui',indicateurs:'resultats',notes:'resultats',archives:'ressources'};
const stageList = [...new Set([...STAGES, 'Qualifié', 'VSL envoyée', 'Masterclass envoyée', 'Appel réalisé'])];
let store, bundled, catalog, missionBindings, operations;
let preview = null, selectedTask = null, activeProspect = null, messageTimer;
let shownVersions = new Map(), agendaDay = null;
const state = () => store.state;
const catalogs = () => [bundled,...state().custom];
const campaign = () => catalogs().find(c=>c.id===state().active) || bundled;
const run = () => state().campaigns[campaign().id] || newRun();
const today = () => dayNumber(run().start);
const shownDay = () => preview ?? today();
const tab = () => {
  const name = location.hash.slice(1);
  if (/^jour-(?:[1-9]|1[0-5])(?:-reel|-story)?$/.test(name)) return 'aujourdhui';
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
const TASK_KINDS=['inbox','welcome','engagement','followup','reel','story'];
const statuses={done:['✓','Fait'],empty:['✓','Rien à traiter'],deferred:['◷','Reporté'],skipped:['–','Passé']};
const pickedIcons={inbox:'inbox',welcome:'person',engagement:'comment',followup:'clock',reel:'video',story:'story'};
const symbols={
  inbox:'<path d="M4 5h16v13H4zM4 13h5l2 2h2l2-2h5"/>',
  person:'<circle cx="10" cy="8" r="3"/><path d="M4 19c0-3 2-5 6-5s6 2 6 5M18 6v6m-3-3h6"/>',
  comment:'<path d="M4 5h16v11H9l-5 4zM8 9h8m-8 3h6"/>',
  clock:'<circle cx="12" cy="12" r="7"/><path d="M12 8v4l3 2"/>',
  video:'<rect x="3" y="6" width="18" height="12" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  story:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 7h4m-4 9h4"/>',
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[k]+'</svg>';
function tasksFor(n){
  const d=campaign().days[n-1];
  if(campaign().id!==bundled.id)return d.tasks.map(t=>({...t,
    kind:/reel|vidéo|filme|tourne/i.test(t.label)?'reel':/stor(y|ies)|sondage/i.test(t.label)?'story':'inbox'}));
  const pad=String(n).padStart(2,'0');
  return operations.days[n-1].tasks.map(t=>{
    // Keep progress only where the new row covers the same original action.
    // The ambiguous legacy general task and new Story stay separately archived.
    const original={
      inbox:/^réponds/i.test(d.tasks[0].label)?'1':null,
      welcome:'3',followup:'4',reel:'5',
    }[t.kind];
    return {id:'j'+pad+'-'+t.kind,legacyId:original?'j'+pad+'-'+original:null,
            label:t.title,kind:t.kind,essential:t.kind==='inbox'||t.kind==='welcome',op:t};
  });
}
function statusFor(n,t){
  const d=dayTasks(n), disp=run().dispositions?.[n]||{};
  return d[t.id]?'done':disp[t.id]==='reopened'?'':disp[t.id]||(t.legacyId&&d[t.legacyId]?'done':'');
}
const terminal = s => ['done','empty','skipped'].includes(s);
const selectedTasks = n => run().difficult ? tasksFor(n).filter(t=>t.essential) : tasksFor(n);
const progressFor = n => tasksFor(n).filter(t=>terminal(statusFor(n,t))).length;
const isFuture = n => Boolean(run().start && run().start>localDate()) || n>today();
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
  if(c.id===bundled.id) return t.op;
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
  return '<section class="mission-content card" id="content-'+esc(id)+'"><p class="eyebrow">'+esc(id.startsWith('piano3d-youtube-')?'YouTube':kindName[item.kind])+' · v'+v.version+' · '+esc(v.status)+'</p>'+
    '<h3>'+esc(v.title)+'</h3>'+
    (item.kind==='reel'?'<p class="hint">'+esc(v.objective)+'</p>':'')+
    fields.filter(([k])=>k!=='title'&&k!=='objective').map(([key,label])=>
      '<section class="content-field" id="content-'+esc(id)+'-'+key+'"><h4>'+esc(label)+'</h4><div class="script">'+esc(fill(key==='durationSeconds'?v[key]+' s':v[key]||'À compléter'))+'</div>'+
        (key==='description'?'<div class="actions">'+action('Copier la description','copy-content',id+'|description')+'</div>':'')+
      '</section>').join('')+
    '<div class="actions">'+action(id.startsWith('piano3d-youtube-')?'Copier le plan':item.kind==='reel'?'Copier le texte à dire':'Copier le texte','copy-content',id+'|'+(item.kind==='reel'?'spoken':'text'))+'</div>'+
    context+
    '<details><summary>Versions et édition</summary><p class="hint">'+esc(v.objective)+' · '+esc(item.id)+'</p>'+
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
  const m=missionFor(n,t), status=statusFor(n,t);
  const production=t.kind==='reel'||t.kind==='story';
  const items=m.content.map(getItem).filter(Boolean);
  const reel=items.find(i=>i.kind==='reel');
  const jump=reel?'<div class="actions mission-jumps" aria-label="Aller directement à un support">'+
    action('Démo','jump-content',reel.id+'-demonstration')+
    action('Description','jump-content',reel.id+'-description')+
    action('Modifier','edit-jump',reel.id)+'</div>':'';
  const steps=Array.isArray(m.steps)?m.steps:[m.steps];
  const support=production?m.content.map(itemCard).join(''):
    m.message?'<section class="message-box"><h3>Message à adapter</h3><div class="script">'+esc(fill(m.message))+'</div>'+
    action('Copier le message','copy-operation',t.id)+
    (m.content.length?'<details><summary>Autres modèles et édition</summary>'+m.content.map(itemCard).join('')+'</details>':'')+
    '</section>':m.content.map(itemCard).join('');
  return '<section class="mission-card task-panel"><div class="task-head">'+action('‹ Missions','close-mission','','subtle')+
    '<span class="chip">J'+n+(status?' · '+esc(statuses[status][1]):'')+'</span></div>'+
    '<h1>'+icon(pickedIcons[t.kind]||'comment')+' '+esc(t.label)+'</h1>'+
    (production?'':'<ul class="task-steps">'+steps.filter(Boolean).map(step=>'<li>'+esc(step)+'</li>').join('')+'</ul>'+
      (m.max!=null?'<p class="chip">Maximum : '+esc(m.max)+' '+(m.max===1?'personne':'personnes')+'</p>':''))+
    '<div class="actions">'+linkSet(m.links)+'</div>'+jump+support+
    (production?'<ul class="task-steps">'+steps.filter(Boolean).map(step=>'<li>'+esc(step)+'</li>').join('')+'</ul>':'')+
    (m.ifEmpty?'<p class="hint empty-option">'+esc(m.ifEmpty)+'</p>':'')+
    (allowComplete?'<div class="task-dock" role="group" aria-label="Valider la mission">'+
      action(terminal(status)?'Rouvrir':'Fait','disposition',(terminal(status)?'reset':'done')+'|'+t.id,'primary')+
      action('Rien à traiter','disposition','empty|'+t.id)+
      action('Reporter','disposition','deferred|'+t.id)+
      action('Passer','disposition','skipped|'+t.id)+'</div>':
      '<p class="hint">En préparation · validation le jour prévu</p>')+
    '</section>';
}
function dayLinks(n,tasks){
  return '<div class="task-list" aria-label="Missions du jour">'+tasks.map(t=>{
    const st=statusFor(n,t);
    return action('<span class="task-icon '+esc(t.kind)+'">'+icon(pickedIcons[t.kind]||'comment')+'</span>'+
      '<span class="task-name">'+esc(t.label)+'</span><span class="task-state" '+(st?'data-state="'+st+'"':'')+'>'+
      (st?'<span aria-hidden="true">'+statuses[st][0]+'</span><span class="sr-only">'+statuses[st][1]+'</span>':'<span aria-hidden="true">›</span>')+'</span>',
      'open-mission',t.id,'task-line');
  }).join('')+'</div>';
}
function todayView() {
  const r=run(), n=shownDay(), all=tasksFor(n), selected=selectedTasks(n);
  const opened=all.find(t=>t.id===selectedTask);
  if(opened)return missionCard(n,opened,!isFuture(n));
  const count=selected.filter(t=>terminal(statusFor(n,t))).length;
  const previous=Object.keys(dayTasks(n)).filter(k=>/^j\d\d-[1-5]$/.test(k)&&dayTasks(n)[k]).length;
  const quietDay=['inbox','welcome','engagement','followup'].every(k=>{
    const t=all.find(x=>x.kind===k);
    return t&&statusFor(n,t)==='empty';
  });
  return '<div class="work-head"><div><p class="eyebrow">'+(isFuture(n)?'À venir':'Campagne Instagram')+'</p><h1>'+
    (preview===null?'Aujourd’hui':'Jour '+n)+'</h1></div><span class="chip">J'+n+'/15</span></div>'+
    '<div class="bar"><progress aria-label="Progression du jour" value="'+count+'" max="'+selected.length+'"></progress>'+
    '<span class="chip">'+count+'/'+selected.length+' traitées</span></div>'+
    '<div class="row"><label class="toggle"><input type="checkbox" id="difficult" '+(r.difficult?'checked':'')+'> Essentiel</label>'+
    (preview!==null?'<a class="quiet" href="#aujourdhui" data-action="back-today">Aujourd’hui</a>':'')+'</div>'+
    dayLinks(n,selected)+(r.difficult?'<details><summary>Autres missions</summary>'+dayLinks(n,all.filter(t=>!t.essential))+'</details>':'')+
    (quietDay&&all.some(t=>t.kind==='story'&&!terminal(statusFor(n,t)))?
       '<div class="quiet-day"><span>Pas d’échange aujourd’hui.</span>'+action('Ouvrir la Story','open-mission',all.find(t=>t.kind==='story').id)+'</div>':'')+
    (previous?'<p class="hint legacy-count">Ancien suivi conservé : '+previous+'/5.</p>':'')+
    (n===15?'<a class="quiet" href="#resultats">Bilan de campagne</a>':'');
}

function parcoursView() {
  const c=campaign(), r=run(), n=agendaDay??today();
  const options=catalogs().map(q=>'<option value="'+esc(q.id)+'" '+(q.id===c.id?'selected':'')+'>'+esc(q.title)+'</option>').join('');
  const tiles=c.days.map((_,i)=>{
    const day=i+1, full=progressFor(day)===tasksFor(day).length, current=day===today()&&!isFuture(day);
    return '<button type="button" class="btn day-tile '+(day===n?'selected ':'')+(full?'done ':'')+(current?'current ':'')+(isFuture(day)?'future':'')+
      '" aria-pressed="'+(day===n)+'" aria-label="Jour '+day+(current?' · actuel':'')+(full?' · terminé':'')+(isFuture(day)?' · à venir':'')+
      '" data-action="agenda" data-value="'+day+'">'+ day+(full?'<small>✓</small>':'')+'</button>';
  }).join('');
  const reel=tasksFor(n).find(t=>t.kind==='reel'), story=tasksFor(n).find(t=>t.kind==='story');
  return '<h1>Parcours</h1><label class="field">Campagne<select id="choose-campaign">'+options+'</select></label>'+
    '<div class="day-grid">'+tiles+'</div>'+
    '<div class="row"><span class="chip">Jour '+n+'</span><a class="quiet" href="#jour-'+n+'">Toutes les missions</a></div>'+
    '<div class="actions">'+(reel?'<a class="btn primary" href="#jour-'+n+'-reel">'+icon('video')+' Reel</a>':'')+
    (story?'<a class="btn" href="#jour-'+n+'-story">'+icon('story')+' Stories</a>':'')+'</div>'+
    (c.id===bundled.id?'<details'+([4,9,13].includes(n)?' open':'')+'><summary>▶ YouTube · 3 vidéos de 20 min</summary>'+[4,9,13].map((day,i)=>{const id='piano3d-youtube-0'+(i+1);const item=getItem(id);return item?'<details'+(day===n?' open':'')+'><summary>J'+day+' · '+esc(currentVersion(item).title)+'</summary>'+itemCard(id,i)+'</details>':'';}).join('')+'</details>':'')+
    '<details><summary>Choisir la date de démarrage</summary><form id="start-date-form"><label class="field">Date de démarrage'+
    '<input type="date" name="start" min="2000-01-01" max="2099-12-31" required value="'+esc(r.start||localDate())+'"></label>'+
    '<button class="btn primary" type="submit">Enregistrer la date</button></form></details>'+
    '<details><summary>Ajouter une campagne</summary><label class="field">Fichier JSON de 15 jours<input type="file" id="campaign-file" accept=".json,application/json"></label>'+
    '<a class="quiet" href="campaigns/campagne-01.json" download>Voir le format</a></details>';
}

const milestoneLabels={conversation:'Conversation engagée',qualified:'Prospect qualifié',booked:'Appel réservé',completed:'Appel réalisé',sale:'Vente confirmée'};
function prospectMessage(l){
  if(l.stage==='Appel réservé')return 'Merci pour ta réservation ! Si tu peux, viens avec un morceau que tu aimerais jouer et le point précis qui te bloque.';
  if(l.stage==='Qualifié'||l.vsl)return 'Si tu souhaites vérifier que le suivi Piano 3D à 497 € te correspond, on peut en parler ici : {call}.';
  if(l.freebie)return 'As-tu pu essayer un des exercices d’accords ? Lequel te semble le plus utile ou le moins clair ?';
  return 'Merci pour ton message ! Quel morceau voudrais-tu jouer plus librement au piano ?';
}
function prospectForm(l) {
  const stages=[...new Set([...stageList,l.stage].filter(Boolean))], m=l.milestones||newMilestones();
  const related=l.campaignId===campaign().id;
  return '<div class="row">'+action('‹ Prospects','close-lead','','subtle')+'</div><h1>'+(l.id?esc(l.alias):'Nouveau prospect')+'</h1>'+
    '<form id="lead-form" class="card lead-form">'+
    '<label class="field">Surnom<input name="alias" maxlength="300" required value="'+esc(l.alias)+'"></label>'+
    '<label class="field">Prochaine action<input name="next" maxlength="1500" value="'+esc(l.next)+'" placeholder="Ex. Répondre à sa question"></label>'+
    '<div class="lead-grid"><label class="field">Statut<select name="stage" aria-label="Statut">'+stages.map(x=>'<option '+(x===l.stage?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select></label>'+
    '<label class="field">Relance le<input type="date" name="date" value="'+esc(l.date)+'"></label></div>'+
    '<button class="btn primary wide" type="submit">Enregistrer</button>'+
    '<details><summary>Chiffres confirmés</summary>'+
      ((!l.campaignId||related)?'<label class="toggle"><input type="checkbox" name="campaign" '+(!l.id||related?'checked':'')+'> Compter pour la campagne active</label>':
          '<p class="hint">Cette fiche est rattachée à une autre campagne.</p>')+
      Object.entries(milestoneLabels).map(([k,label])=>'<label class="toggle"><input type="checkbox" name="milestone-'+k+'" '+(m[k]?'checked':'')+'> '+label+'</label>').join('')+
      '<label class="field">Montant confirmé (€)<input type="number" step=".01" min="0" max="1000000" inputmode="decimal" name="revenue" value="'+esc(m.revenue||'')+'"></label>'+
      '<button class="btn" type="submit">Enregistrer les chiffres</button></details>'+
    '<details><summary>Liens envoyés et note privée</summary>'+
      '<label class="toggle"><input type="checkbox" name="vsl" '+(l.vsl?'checked':'')+'> Présentation à 497 € envoyée</label>'+
      '<label class="toggle"><input type="checkbox" name="freebie" '+(l.freebie?'checked':'')+'> Masterclass gratuite envoyée</label>'+
      '<label class="field">Note<textarea name="note" maxlength="10000">'+esc(l.note)+'</textarea></label>'+
      '<button class="btn" type="submit">Enregistrer la note</button></details></form>'+
    (l.id?'<section class="card message-box"><h2>Message suggéré</h2><p class="script">'+esc(fill(prospectMessage(l)))+'</p><div class="actions">'+
      action('Copier le message','copy-lead-message',l.id)+linkSet(['instagram'])+'</div></section>':'');
}
const activeStages=l=>!['Client','Sans suite'].includes(l.stage);
const due=l=>activeStages(l)&&l.date&&l.date<=localDate();
function prospectsView(){
  const list=[...state().leads].sort((a,b)=>Number(Boolean(due(b)))-Number(Boolean(due(a)))||
     (a.date||'9999').localeCompare(b.date||'9999')||a.alias.localeCompare(b.alias));
  if(activeProspect)return prospectForm(list.find(x=>x.id===activeProspect)||{alias:'',stage:'À répondre'});
  const renderRows=rows=>'<div class="task-list">'+rows.map(l=>
    action('<span class="task-icon '+(due(l)?'due':'')+'">'+icon(due(l)?'clock':'person')+'</span>'+
      '<span class="task-name">'+esc(l.alias)+'<small>'+(due(l)?'À contacter · ':'')+esc(l.stage)+'</small></span><span aria-hidden="true">›</span>',
      'edit-lead',l.id,'task-line lead-line')).join('')+'</div>';
  const open=list.filter(activeStages), finished=list.filter(x=>!activeStages(x));
  return '<div class="work-head"><h1>Prospects</h1>'+action('+ Ajouter','add-lead','','primary')+'</div>'+
    (open.length?renderRows(open):'<p class="hint">Aucune conversation à suivre.</p>')+
    (finished.length?'<details><summary>Clients et discussions closes</summary>'+renderRows(finished)+'</details>':'');
}
function resultsView(){
  const c=campaign(), r=run(), summary=store.summary(c), counts=resultCounts(state().leads,r,c.id);
  const metrics=[
    ['conversations','Conversations',c.goals.conversations],['qualified','Qualifiés',c.goals.qualified],
    ['booked','Appels réservés',null],['completed','Appels réalisés',null],
    ['sales','Ventes',c.goals.sales],['revenue','Chiffre d’affaires',amount.format(c.goals.revenue)],
  ];
  return '<div class="work-head"><h1>Résultats</h1>'+action('Copier le bilan IA','copy-summary','','primary')+'</div>'+
    '<p class="eyebrow">Confirmés dans Prospects · campagne active</p>'+
    '<div class="metrics compact-metrics">'+metrics.map(([k,label,goal])=>
      '<div class="metric-tile"><small>'+label+'</small><strong>'+esc(k==='revenue'?amount.format(counts.recorded[k]):counts.recorded[k])+'</strong>'+
      (goal!==null?'<small>Objectif '+esc(goal)+'</small>':'')+'</div>').join('')+'</div>'+
    (Object.values(counts.legacy).some(x=>x>0)?'<details><summary>Anciennes saisies</summary><p class="hint">Conservées à part, non additionnées aux fiches.</p>'+
      '<p class="hint">Conversations : '+counts.legacy.conversations+' · qualifiés : '+counts.legacy.qualified+
      ' · appels non ventilés : '+counts.legacy.calls+' · ventes : '+counts.legacy.sales+' · '+esc(amount.format(counts.legacy.revenue))+'</p></details>':'')+
    (Object.values(counts.unattributed).some(x=>x>0)?'<details><summary>Chiffres hors campagne</summary><p class="hint">Fiches non rattachées, non incluses ci-dessus.</p>'+
      '<p class="hint">'+counts.unattributed.conversations+' conversations · '+counts.unattributed.qualified+' qualifiés · '+
      counts.unattributed.booked+' réservés · '+counts.unattributed.completed+' réalisés · '+counts.unattributed.sales+
      ' ventes · '+esc(amount.format(counts.unattributed.revenue))+'</p></details>':'')+
    '<details><summary>Note et bilan de campagne</summary><p class="hint">'+summary.daysWorked+' jour(s) d’activité · objectif de campagne : '+c.goals.calls+' appels découverte.</p>'+
      '<label class="field">Note privée du bilan<textarea id="reflection" maxlength="5000">'+esc(r.reflection)+'</textarea></label></details>'+
    '<details><summary>Sauvegarde JSON</summary><p class="hint">Fichier privé, à garder hors GitHub.</p>'+
      '<div class="actions">'+action('Télécharger ma sauvegarde','backup')+'</div>'+
      '<label class="field">Restaurer un fichier JSON<input id="restore-file" type="file" accept=".json,application/json"></label>'+
      (state().legacy.tasks.length?'<details><summary>Anciennes tâches</summary><ul>'+state().legacy.tasks.map(t=>'<li>'+esc(t.title)+' · '+(t.done?'faite':'à faire')+'</li>').join('')+'</ul></details>':'')+
      (state().legacy.notes?'<details><summary>Ancienne note privée</summary><p class="script">'+esc(state().legacy.notes)+'</p></details>':'')+'</details>';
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
const pageTitles={aujourdhui:'Aujourd’hui',parcours:'Parcours',prospects:'Prospects',resultats:'Résultats',ressources:'Ressources',instagram:'Instagram'};

function render(focus=false){
  const current=tab();
  document.title='BizPiano · '+pageTitles[current];
  document.querySelectorAll('[data-tab]').forEach(a=>a.dataset.tab===current?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(current==='instagram')mountInstagram(node);else node.innerHTML=views[current]();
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
function markTask(t,value){
  const n=shownDay();
  if (isFuture(n))return false;
  return change(s=>{
    const g=currentRun(s);
    if(!g.start)g.start=localDate();
    const done=g.done[n] ||= {};
    const ds=g.dispositions[n] ||= {};
    delete done[t.id];delete ds[t.id];
    if(t.legacyId&&value==='reset'&&done[t.legacyId])ds[t.id]='reopened';
    if(value==='done')done[t.id]=true;
    else if(value!=='reset')ds[t.id]=value;
  }, value==='reset'?'Mission rouverte.':statuses[value][1]+'.',false);
}
function setOpen(id){
  selectedTask=id;shownVersions.clear();render(true);
}
node.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');if(!button)return;
  const {action:a,value:v}=button.dataset;
  if(a==='back-today'){
    preview=null;selectedTask=null;
    if(location.hash==='#aujourdhui'){e.preventDefault();render(true);}
    return;
  }
  if(a==='open-mission'){setOpen(v);}
  if(a==='close-mission'){
    if(/-(reel|story)$/.test(location.hash)){routeTo('jour-'+shownDay());return;}
    setOpen(null);
  }
  if(a==='agenda'){agendaDay=Number(v);render();}
  if(a==='disposition'){
    const [value,id]=v.split('|'), n=shownDay(), tasks=tasksFor(n);
    const t=tasks.find(x=>x.id===id);
    if(!t||!['done','empty','deferred','skipped','reset'].includes(value)||!markTask(t,value))return;
    if(value==='reset'){setOpen(id);return;}
    const current=selectedTasks(n), index=current.findIndex(x=>x.id===id);
    const next=current.slice(index+1).find(x=>!statusFor(n,x))||current.find(x=>!statusFor(n,x));
    // A report stays on this day's list and never creates a new task tomorrow.
    if(/-(reel|story)$/.test(location.hash)){
      history.replaceState(null,'','#jour-'+n);
    }
    setOpen(next?.id??null);
  }
  if(a==='copy-operation'){
    const m=tasksFor(shownDay()).find(x=>x.id===v)?.op;
    if(m?.message)clipboard(fill(m.message));
  }
  if(a==='edit-jump'){
    const target=document.getElementById('content-'+v)?.querySelector('details');
    if(target){target.open=true;target.scrollIntoView({block:'start'});target.querySelector('summary')?.focus({preventScroll:true});}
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
    if(a==='add-lead')node.querySelector('#lead-form input')?.focus(); else window.scrollTo(0,0);
  }

  if(a==='copy-lead-message'){
    const l=state().leads.find(l=>l.id===v);
    if(l)clipboard(fill(prospectMessage(l)));
  }
  if(a==='copy-summary')clipboard(JSON.stringify(store.summary(campaign()),null,2));
  if(a==='backup')download('bizpiano-sauvegarde-'+localDate()+'.json',store.backup());
});

function saveProspect(form, refresh=false){
  if(!form.reportValidity())return;
  const data=new FormData(form), alias=data.get('alias').trim();
  if(!alias){announce('Indique un surnom.',true);return;}
  const existing=state().leads.find(q=>q.id===activeProspect);
  const otherCampaign=existing?.campaignId&&existing.campaignId!==campaign().id;
  const milestones=Object.fromEntries(Object.keys(milestoneLabels).map(k=>[k,data.has('milestone-'+k)]));
  milestones.revenue=Number(data.get('revenue')||0);
  const lead={...existing,id:existing?.id || crypto.randomUUID(),alias,stage:data.get('stage'),
    next:data.get('next').trim(),date:data.get('date'),vsl:data.has('vsl'),freebie:data.has('freebie'),note:data.get('note').trim(),
    campaignId:otherCampaign?existing.campaignId:data.has('campaign')?campaign().id:'',
    contactedAt:existing?.contactedAt??'',milestones};
  if(change(s=>{
    const idx=s.leads.findIndex(l=>l.id===lead.id);
    if(idx<0)s.leads.push(lead);else s.leads[idx]=lead;
  },refresh?'Fiche enregistrée.':'Fiche sauvegardée.',false)){
    activeProspect=refresh?null:lead.id;
    if(refresh)render(true);
  }
}
node.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='lead-form')saveProspect(e.target,true);
  if(e.target.id==='start-date-form'){
    const start=new FormData(e.target).get('start');
    if(start&&change(s=>{currentRun(s).start=start;},'Date enregistrée.'))agendaDay=null;
  }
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
  if(f.name==='stage'&&f.form?.id==='lead-form'){
    // An explicit choice records only the identically named known milestone.
    // Existing stage strings are never converted on load, nor do we infer sales.
    const exact={'En discussion':'conversation','Qualifié':'qualified','Appel réservé':'booked','Appel réalisé':'completed'}[f.value];
    const box=exact&&f.form.elements.namedItem('milestone-'+exact);
    if(box)box.checked=true;
  }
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
    preview=null;agendaDay=null;change(s=>{s.active=f.value;},'Campagne sélectionnée.');
  }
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
  const m=/^#jour-([1-9]|1[0-5])(?:-(reel|story))?$/.exec(location.hash);
  preview=m?Number(m[1]):null;
  selectedTask=m?.[2]?tasksFor(Number(m[1])).find(x=>x.kind===m[2])?.id??null:null;
}
window.addEventListener('hashchange',()=>{syncDayRoute();shownVersions.clear();render(true);});
document.querySelector('[data-tab="aujourdhui"]').addEventListener('click',()=>{preview=null;selectedTask=null;if(location.hash==='#aujourdhui')render(true);});

try {
  async function json(path){
    const r=await fetch(path);
    if(!r.ok)throw Error('Ressource indisponible');
    return r.json();
  }
  const [base,editorial,support,bindings,operational]=await Promise.all([
    json('./campaigns/campagne-01.json'),json('./editorial/catalogue.json'),
    json('./editorial/support.json'),json('./editorial/mission-resources.json'),json('./editorial/operations.json')
  ]);
  bundled=validateCampaign(base);
  catalog=validateCatalog({schema:1,items:[...validateCatalog(editorial).items,...validateCatalog(support).items]});
  missionBindings=bindings;
  if(operational.schema!==1||operational.days?.length!==15||
     operational.days.some((d,i)=>d.day!==i+1||d.tasks?.length!==6||
       new Set(d.tasks.map(t=>t.kind)).size!==6||d.tasks.some(t=>
         !TASK_KINDS.includes(t.kind)||typeof t.title!=='string'||!t.title||
         !Array.isArray(t.steps)||!t.steps.length||t.steps.some(x=>typeof x!=='string')||
         !Array.isArray(t.links)||t.links.some(k=>!Object.hasOwn(links,k))||
         !Array.isArray(t.content)||t.content.some(id=>!catalog.items.some(c=>c.id===id))||
         (t.max!==null&&(!Number.isInteger(t.max)||t.max<1))||
         typeof t.ifEmpty!=='string'||(t.message!==undefined&&typeof t.message!=='string'))))
    throw Error('Plan opérationnel invalide.');
  operations=operational;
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
