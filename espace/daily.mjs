import { METRICS, STAGES, dayNumber, localDate, newRun, openStore, validateCampaign } from './daily-store.mjs';

const links = Object.freeze({
  vsl: 'https://www.ludovicdulac.com/premium-piano-3d',
  freebie: 'https://www.ludovicdulac.com/public/47389361fade1549d5d30263f3f76bf17b909702/show',
  call: 'https://calendly.com/ludovicpiano/rdv-gratuit',
  payment: 'https://www.ludovicdulac.com/premium-piano-3d#formulaire-accompagnement',
});
const labels = {vsl:'Présentation à 497 €', freebie:'Formation gratuite', call:'Appel découverte', payment:'Paiement direct'};
const esc = v => String(v ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fill = v => String(v ?? '').replace(/\{(vsl|freebie|call|payment)\}/g,(_,k)=>links[k]);
const node = document.querySelector('#view');
const notice = document.querySelector('#notice');
const routes = new Set(['aujourdhui','parcours','prospects','resultats','ressources']);
const oldTabs = {accueil:'aujourdhui',taches:'aujourdhui',indicateurs:'resultats',notes:'resultats',archives:'ressources'};
const stageList = [...new Set([...STAGES, 'Qualifié', 'VSL envoyée', 'Masterclass envoyée', 'Appel réalisé'])];
let store, bundled, preview = null, activeProspect = null, messageTimer;
const state = () => store.state;
const catalogs = () => [bundled,...state().custom];
const campaign = () => catalogs().find(c=>c.id===state().active) || bundled;
const run = () => state().campaigns[campaign().id] || newRun();
const today = () => dayNumber(run().start);
const shownDay = () => preview ?? today();
const tab = () => {
  const name = location.hash.slice(1);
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
const linkSet = (keys=['vsl','freebie','call','payment']) => keys.map(k=>'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+links[k]+'">'+labels[k]+'</a>').join('');
const action = (label,cmd,value='',cls='') =>
  '<button type="button" class="btn '+cls+'" data-action="'+cmd+'" data-value="'+esc(value)+'">'+label+'</button>';
const dayTasks = day => (run().done[day] || {});
const progressFor = n => campaign().days[n-1].tasks.filter(t=>dayTasks(n)[t.id]).length;
const amount = new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR',maximumFractionDigits:2});
const prettyDate = iso => !iso ? '' : new Date(iso+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const routeTo = name => {location.hash=name;};

function sp(title,key,text) {
  if (!text) return '';
  return '<details><summary>'+title+'</summary><div class="script">'+esc(fill(text))+'</div><div class="actions">'+action('Copier '+title.toLowerCase(),'copy',key)+'</div></details>';
}
function allDay(n, tasks) {
  return '<details><summary>Toutes les missions du jour</summary>'+tasks.map(t=>
    '<label class="check"><input type="checkbox" data-task="'+esc(t.id)+'" '+(dayTasks(n)[t.id]?'checked':'')+'><span>'+esc(t.label)+(t.essential?' <small> · essentielle</small>':'')+'</span></label>').join('')+'</details>';
}
function todayView() {
  const r=run(), n=shownDay(), d=campaign().days[n-1];
  const selected=r.difficult ? d.tasks.filter(t=>t.essential) : d.tasks;
  const count=selected.filter(t=>dayTasks(n)[t.id]).length;
  const next=selected.find(t=>!dayTasks(n)[t.id]);
  const actual=n===today(), upcoming=n>today();
  const ending=r.start && dayNumber(r.start)>=15 && actual;
  const reduced=r.difficult?'mode léger':'environ '+esc(d.minutes)+' min';
  return '<p class="eyebrow">'+esc(campaign().title)+'</p><h1>'+(actual?'Aujourd’hui':'Jour '+n)+'</h1>'+
    '<div class="bar"><span class="hint">Jour '+n+' / 15 · '+reduced+'</span><span class="chip">'+count+' / '+selected.length+' faites</span>'+
    '<progress aria-label="Progression du jour" value="'+count+'" max="'+selected.length+'"></progress></div>'+
    (actual?'':'<p class="hint">Aperçu du jour '+n+'. <a href="#aujourdhui" data-action="back-today">Revenir à aujourd’hui</a></p>')+
    '<section class="hero"><p class="eyebrow">'+(next?(upcoming?'À venir':'Une chose maintenant'):'Terminé pour ce mode')+'</p>'+
    '<h2>'+esc(next?.label || 'Tu peux t’arrêter là.')+'</h2>'+
    '<p class="hint">'+esc(d.title)+'</p>'+
    (next?action(r.start?'Marquer comme faite':'Commencer cette campagne','finish-task',next.id,'primary wide'):ending?'<a class="btn primary wide" href="#resultats">Faire le bilan</a>':'<a class="btn wide" href="#parcours">Voir les autres jours</a>')+
    '</section>'+
    '<div class="row"><label class="toggle"><input type="checkbox" id="difficult" '+(r.difficult?'checked':'')+'> Journée difficile</label><a class="quiet" href="#parcours">Voir les 15 jours</a></div>'+
    (r.difficult?'<p class="hint">Seulement l’essentiel. Les autres actions restent facultatives.</p>':'')+
    (!r.start?'<p class="hint">La campagne commence le jour où tu appuies sur le bouton. Aucune mission passée à rattraper.</p>':'')+
    allDay(n,d.tasks)+sp('Script Reel','reel',d.reel)+sp('Stories','stories',d.stories)+sp('Appel à l’action','cta',d.cta)+sp('Message privé','dm',d.dm)+
    '<details><summary>Liens utiles</summary><div class="actions">'+linkSet()+'</div></details>';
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
  if (n>today()){refreshOnRejection('Cette mission n’est pas encore prévue. Tu peux lire le jour en aperçu.');return;}
  change(s=>{
    const g=currentRun(s);
    if(!g.start)g.start=localDate();
    const d=g.done[n] ||= {};
    if(val)d[id]=true;else delete d[id];
  },val?'Mission cochée.':'Mission rouverte.');
}
node.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');if(!button)return;
  const {action:a,value:v}=button.dataset;
  if(a==='back-today'){preview=null;if(tab()==='aujourdhui'){e.preventDefault();render(true);}return;}
  if(a==='finish-task'){
    if(!run().start){
      if(shownDay()!==1){preview=null;render(true);return;}
      change(s=>{currentRun(s).start=localDate();},'Jour 1 commencé.');
    }else markTask(v,true);
  }
  if(a==='preview'){
    preview=Number(v);
    routeTo('aujourdhui');
  }
  if(a==='add-lead'||a==='edit-lead'||a==='close-lead'){
    activeProspect=a==='close-lead'?null:(v||'new');
    render();
    node.querySelector('#lead-form input')?.focus();
  }
  if(a==='copy')clipboard(fill(campaign().days[shownDay()-1][v]));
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
});
node.addEventListener('input',e=>{
  const field=e.target;
  if(field.id==='reflection')change(s=>{currentRun(s).reflection=field.value;},'',false);
});
node.addEventListener('change',async e=>{
  const f=e.target;
  if(f.dataset.task)markTask(f.dataset.task,f.checked);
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
window.addEventListener('hashchange',()=>{if(tab()!=='aujourdhui')preview=null;render(true);});
document.querySelector('[data-tab="aujourdhui"]').addEventListener('click',()=>{preview=null;if(tab()==='aujourdhui')render(true);});

try {
  const r=await fetch('./campaigns/campagne-01.json');
  if(!r.ok)throw Error('Campagne indisponible');
  bundled=validateCampaign(await r.json());
  store=openStore(localStorage);
  render();
  if(store.error)announce('Le stockage local ne peut pas être lu. Les données existantes ne seront pas écrasées.',true,true);
} catch{
  node.innerHTML='<h1>Aujourd’hui</h1><p>BizPiano n’a pas pu charger la campagne. Recharge la page. Les données existantes n’ont pas été modifiées.</p>';
}
