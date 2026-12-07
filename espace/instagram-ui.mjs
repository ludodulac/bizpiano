import {validateRule,selectRule,buildActions,tokens} from './instagram-rules.mjs';
const key='bizpiano-instagram-drafts-v1';
export function mountInstagram(root){
  let rules=[];
  try{rules=JSON.parse(localStorage.getItem(key)||'[]').map(validateRule);}catch{root.textContent='Brouillons illisibles. Aucune donnée remplacée.';return;}
  let selected=null;
  const el=(tag,text,parent)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;};
  const button=(label,parent,fn)=>{const n=el('button',label,parent);n.type='button';n.className='btn';n.onclick=fn;return n;};
  function render(){
    root.replaceChildren();
    el('h1','Instagram',root);
    el('p','Mode brouillon : aucun envoi réel. Connexion Meta non configurée.',root);
    const list=el('section','',root);
    for(const rule of rules)button(rule.keyword+' — '+(rule.enabled?'Activé en simulation':'Désactivé'),list,()=>{selected=rule.id;render();});
    button('+ Ajouter un mot-clé',list,()=>{selected='new';render();});
    if(!selected)return;
    const rule=rules.find(r=>r.id===selected)||{keyword:'',enabled:false};
    const form=el('form','',root);
    const fields={};
    for(const [name,label] of Object.entries({keyword:'Mot-clé',publicReply:'Réponse publique au commentaire',commentDm:'Message privé après commentaire',incomingDm:'Réponse à un message privé',link:'Lien du freebie (HTTPS)'})){
      const l=el('label',label,form);const f=el(name==='keyword'||name==='link'?'input':'textarea','',l);f.value=rule[name]||'';fields[name]=f;
    }
    const l=el('label','Activer en simulation ',form);const enabled=el('input','',l);enabled.type='checkbox';enabled.checked=rule.enabled;
    const status=el('p','',form);status.setAttribute('role','status');
    function persist(next){localStorage.setItem(key,JSON.stringify(next));rules=next;}
    button('Enregistrer',form,()=>{try{
      const updated=validateRule({...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),id:rule.id||crypto.randomUUID(),enabled:enabled.checked});
      if(rules.some(r=>r.id!==updated.id&&tokens(r.keyword).join(' ')===tokens(updated.keyword).join(' ')))throw Error('Mot-clé déjà utilisé.');
      persist([...rules.filter(r=>r.id!==updated.id),updated]);selected=updated.id;render();
    }catch(e){status.textContent=e.message;}});
    if(rule.id)button('Supprimer',form,()=>{if(confirm('Supprimer ce brouillon ?'))try{persist(rules.filter(r=>r.id!==rule.id));selected=null;render();}catch(e){status.textContent=e.message;}});
    form.onsubmit=e=>e.preventDefault();
    el('h2','Tester les règles enregistrées',root);
    const test=el('input','',root);test.placeholder='Ex. Je veux les accords';test.setAttribute('aria-label','Texte à simuler');
    const output=el('pre','',root);
    for(const [type,label] of [['comment','Simuler un commentaire'],['message','Simuler un message privé']])button(label,root,()=>{const actions=buildActions(selectRule(rules,test.value,type),type);output.textContent=actions.length?actions.map(a=>a.type+' : '+a.text).join('\n\n'):'Aucune réponse prévue.';});
  }
  render();
}
