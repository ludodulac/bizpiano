import {createInstagramClient} from './instagram-api.mjs';
let sessionClient=null;
import {validateRule,selectRule,buildActions,tokens} from './instagram-rules.mjs';
const key='bizpiano-instagram-drafts-v1';
export function mountInstagram(root){
  let rules=[];
  try{rules=JSON.parse(localStorage.getItem(key)||'[]').map(validateRule);}catch{root.textContent='Brouillons illisibles. Aucune donnée remplacée.';return;}
  let selected=null, client=sessionClient, remoteRules=null, busy=false;
  const el=(tag,text,parent)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;};
  const button=(label,parent,fn)=>{const n=el('button',label,parent);n.type='button';n.className='btn';n.onclick=fn;return n;};
  function render(){
    root.replaceChildren();
    el('h1','Instagram',root);
    el('p',client?'Serveur connecté — règles distantes':'Mode brouillon local : aucun envoi réel.',root);
    const connection=el('section','',root);
    const info=el('p','',connection);info.setAttribute('role','status');
    if(!client){
      const endpoint=el('input','',connection);endpoint.placeholder='https://serveur.workers.dev';endpoint.setAttribute('aria-label','Adresse du serveur');
      const secret=el('input','',connection);secret.type='password';secret.placeholder='Clé administrateur';secret.setAttribute('aria-label','Clé administrateur');
      button('Connecter',connection,async()=>{if(busy)return;busy=true;try{const candidate=createInstagramClient(endpoint.value,secret.value);remoteRules=(await candidate.list()).map(validateRule);client=sessionClient=candidate;selected=null;render();}catch(e){info.textContent=e.message;}finally{secret.value='';busy=false;}});
    }else{
      button('Déconnecter',connection,()=>{client=sessionClient=null;remoteRules=null;selected=null;render();});
      button('Historique',connection,async()=>{try{const rows=await client.history();info.textContent=rows.map(r=>r.action+' : '+r.status).join(' / ')||'Aucune action.';}catch(e){info.textContent=e.message;}});
      if(remoteRules===null){client.list().then(rows=>{remoteRules=rows.map(validateRule);if(root.isConnected&&location.hash==='#instagram')render();}).catch(e=>{info.textContent=e.message;});return;}
    }
    const current=client?remoteRules:rules;
    const list=el('section','',root);
    for(const rule of current)button(rule.keyword+' — '+(rule.enabled?'Activé en simulation':'Désactivé'),list,()=>{selected=rule.id;render();});
    button('+ Ajouter un mot-clé',list,()=>{selected='new';render();});
    if(!selected)return;
    const rule=current.find(r=>r.id===selected)||{keyword:'',enabled:false};
    const form=el('form','',root);
    const fields={};
    for(const [name,label] of Object.entries({keyword:'Mot-clé',publicReply:'Réponse publique au commentaire',commentDm:'Message privé après commentaire',incomingDm:'Réponse à un message privé',link:'Lien du freebie (HTTPS)'})){
      const l=el('label',label,form);const f=el(name==='keyword'||name==='link'?'input':'textarea','',l);f.value=rule[name]||'';fields[name]=f;
    }
    const l=el('label','Activer la règle ',form);const enabled=el('input','',l);enabled.type='checkbox';enabled.checked=rule.enabled;
    const status=el('p','',form);status.setAttribute('role','status');
    function persist(next){localStorage.setItem(key,JSON.stringify(next));rules=next;}
    button('Enregistrer',form,async()=>{if(busy)return;busy=true;try{
      const updated=validateRule({...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),id:rule.id||crypto.randomUUID(),enabled:enabled.checked});
      if(current.some(r=>r.id!==updated.id&&tokens(r.keyword).join(' ')===tokens(updated.keyword).join(' ')))throw Error('Mot-clé déjà utilisé.');
      if(client){await client.save(updated);remoteRules=[...current.filter(r=>r.id!==updated.id),updated];}else persist([...rules.filter(r=>r.id!==updated.id),updated]);selected=updated.id;render();
    }catch(e){status.textContent=e.message;}finally{busy=false;}});
    if(rule.id)button('Supprimer',form,async()=>{if(busy||!confirm('Supprimer cette règle ?'))return;busy=true;try{if(client){await client.remove(rule.id);remoteRules=current.filter(r=>r.id!==rule.id);}else persist(rules.filter(r=>r.id!==rule.id));selected=null;render();}catch(e){status.textContent=e.message;}finally{busy=false;}});
    form.onsubmit=e=>e.preventDefault();
    el('h2','Tester les règles enregistrées',root);
    const test=el('input','',root);test.placeholder='Ex. Je veux les accords';test.setAttribute('aria-label','Texte à simuler');
    const output=el('pre','',root);
    for(const [type,label] of [['comment','Simuler un commentaire'],['message','Simuler un message privé']])button(label,root,()=>{const actions=buildActions(selectRule(current,test.value,type),type);output.textContent=actions.length?actions.map(a=>a.type+' : '+a.text).join('\n\n'):'Aucune réponse prévue.';});
  }
  render();
}
