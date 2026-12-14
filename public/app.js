import { firebaseConfig } from './config.js';
import { pointsFor, reviewChange, escapeHTML as e } from './game.js';
const $ = s => document.querySelector(s), app = $('#app');
let api, uid, room, code, players = [], answers = [], off = [], offAnswers, selectedRound, busy = false, connecting;
const initialCode = new URLSearchParams(location.search).get('salon')?.toUpperCase() || '';
function toast(message) { $('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(()=>$('#toast').hidden=true,5000); }
function message(error) {
  console.error(error);
  return ({'permission-denied':'Accès refusé. Vérifiez que les règles Firebase sont déployées et que cette étape est toujours ouverte.','auth/operation-not-allowed':'La connexion anonyme doit être activée dans Firebase.','auth/unauthorized-domain':'Ce domaine doit être autorisé dans Firebase Authentication.','unavailable':'Connexion indisponible. Vérifiez votre accès Internet.','auth/network-request-failed':'Impossible de joindre Firebase. Vérifiez votre connexion.'})[error.code] || error.message || 'Une erreur est survenue.';
}
async function perform(fn) { if(busy)return; busy=true; document.body.classList.add('busy'); try { await fn(); } catch(error) { toast(message(error)); } finally {busy=false;document.body.classList.remove('busy');} }
async function connect() {
  if(api)return api;
  if(connecting)return connecting;
  connecting=(async()=>{
    const base='https://www.gstatic.com/firebasejs/12.0.0/';
    const [core,auth,fs]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);
    const instance=core.initializeApp(firebaseConfig), a=auth.getAuth(instance);
    await auth.setPersistence(a,auth.browserLocalPersistence);
    await a.authStateReady();
    if(!a.currentUser)await auth.signInAnonymously(a);
    uid=a.currentUser.uid;
    api={...fs,db:fs.getFirestore(instance)};
    return api;
  })().catch(error=>{connecting=null;throw error;});
  return connecting;
}
const roomRef=()=>api.doc(api.db,'cinemaRooms',code);
const playerRef=id=>api.doc(roomRef(),'players',id);
const answerRef=id=>api.doc(roomRef(),'answers',id);
const host=()=>room?.hostId===uid;
function remember(value) { try {value?localStorage.setItem('cinema-room',value):localStorage.removeItem('cinema-room');}catch{} }
function home() {
  stop(); room=null; code=null;
  app.innerHTML=`<section class="landing"><div class="intro"><span class="eyebrow"><span class="tiny-star">✦</span> NOËL S’INVITE AU SEPTIÈME STREAM</span><h1>Le Jeu<br>de la <em>Dinde.</em></h1><p>Au menu : quatre indices et un film à trouver.<br>Faites le plein de points avant le dessert !</p><div class="holiday-scene"><img src="./turkey.svg" width="160" height="127" alt="Une dinde malicieuse coiffée d’un bonnet de Noël"><div><span class="holiday-tag">✦ ÉDITION DE NOËL</span><span>Cette année, la dinde<br>fait son cinéma.</span></div></div><div class="scoring">${[1,2,3,4].map(n=>`<div><span>INDICE ${n}</span><strong>${5-n}<small> pt${n<4?'s':''}</small></strong></div>`).join('')}</div><div class="film-strip"><span>UN FILM</span><span>QUATRE INDICES</span><span>JOYEUX NOËL</span></div></div><div class="entry-panel"><div class="panel-symbol" aria-hidden="true">❄</div><span class="eyebrow">UNE PLACE AU COIN DU FEU</span><h2>Installez-vous à table.</h2><p>La dinde vous attend. Rejoignez votre salon.</p><form id="join-form"><label for="join-code">Code du salon</label><input id="join-code" name="code" required maxlength="6" minlength="6" pattern="[A-Za-z2-9]{6}" placeholder="EX. CINE7X" autocomplete="off" value="${e(initialCode)}" class="code-input"><label for="nickname">Votre pseudo</label><input id="nickname" name="nickname" required maxlength="24" placeholder="Votre pseudo pour le réveillon" autocomplete="nickname"><button class="button primary wide">Rejoindre le salon <span>→</span></button></form><div class="divider"><span>VOUS PRÉPAREZ LE FESTIN ?</span></div><form id="create-form"><label for="room-name">Nom de votre soirée</label><input id="room-name" name="name" required maxlength="60" value="Le réveillon de la Dinde"><button class="button secondary wide">＋ Créer un salon</button></form><p class="fine">Sans compte. Juste un pseudo et votre culture cinéma.</p><button class="text-button" id="resume" hidden>Reprendre mon dernier salon →</button></div></section><section class="how"><div><span>01</span><h3>Écoutez les indices</h3><p>Le maître du jeu révèle les indices sur le stream, à son rythme.</p></div><div><span>02</span><h3>Tentez votre chance</h3><p>Une réponse par indice. Votre proposition reste privée.</p></div><div><span>03</span><h3>Visez le haut de l’affiche</h3><p>Le maître du jeu valide. Les points s’ajoutent automatiquement.</p></div></section>`;
  $('#join-form').onsubmit=event=>{event.preventDefault();perform(()=>join($('#join-code').value.trim().toUpperCase(),$('#nickname').value.trim()));};
  $('#create-form').onsubmit=event=>{event.preventDefault();perform(create);};
  let saved;try{saved=localStorage.getItem('cinema-room');}catch{}
  if(saved){$('#resume').hidden=false;$('#resume').onclick=()=>perform(()=>enter(saved));}
}
async function create() {
  const name=$('#room-name').value.trim();if(!name)throw new Error('Choisissez un nom de soirée.');
  await connect();
  for(let i=0;i<5;i++) {
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', bytes=crypto.getRandomValues(new Uint8Array(6));
    code=Array.from(bytes,b=>alphabet[b%alphabet.length]).join('');
    const created=await api.runTransaction(api.db,async tx=>{
      const ref=roomRef();if((await tx.get(ref)).exists())return false;
      tx.set(ref,{name,hostId:uid,round:0,stage:1,status:'lobby',createdAt:api.serverTimestamp()});return true;
    });
    if(created){await enter(code);return;}
  }
  throw new Error('Impossible de créer un code. Réessayez.');
}
async function join(value,name) {
  if(!/^[A-Z2-9]{6}$/.test(value))throw new Error('Le code doit contenir 6 lettres ou chiffres.');
  if(!name||name.length>24)throw new Error('Choisissez un pseudo de 1 à 24 caractères.');
  await connect();code=value;
  await api.runTransaction(api.db,async tx=>{
    const r=await tx.get(roomRef()),p=await tx.get(playerRef(uid));
    if(!r.exists())throw new Error('Ce salon est introuvable.');
    if(r.data().hostId===uid)return;
    if(r.data().status==='closed')throw new Error('Cette soirée est terminée.');
    if(!p.exists())tx.set(playerRef(uid),{name,score:0,wins:{},joinedAt:api.serverTimestamp()});
  });
  await enter(value);
}
function stop(){off.forEach(f=>f());off=[];offAnswers?.();offAnswers=null;players=[];answers=[];selectedRound=null;}
async function enter(value) {
  await connect();stop();code=value;
  const doc=await api.getDoc(roomRef());if(!doc.exists())throw new Error('Ce salon est introuvable.');
  room=doc.data();
  if(!host()&&!(await api.getDoc(playerRef(uid))).exists()) {home();$('#join-code').value=value;toast('Choisissez un pseudo pour rejoindre ce salon.');return;}
  remember(code);history.replaceState(null,'',`?salon=${code}`);
  off.push(api.onSnapshot(roomRef(),snap=>{
    if(!snap.exists()){toast('Ce salon n’existe plus.');home();return;}
    const previous=room?.round;room=snap.data();
    if(selectedRound===null||selectedRound===previous)selectedRound=room.round;
    watchAnswers();render();
  },error=>toast(message(error))));
  off.push(api.onSnapshot(api.collection(roomRef(),'players'),snap=>{players=snap.docs.map(d=>({id:d.id,...d.data()}));render();},error=>toast(message(error))));
  watchAnswers();render();
}
let answerWatchKey='';
function watchAnswers() {
  const key=`${code}_${selectedRound}_${host()}`;
  if(offAnswers&&answerWatchKey===key)return;
  offAnswers?.();answerWatchKey=key;answers=[];
  const constraints=[api.where('round','==',selectedRound||0)];
  if(!host())constraints.push(api.where('uid','==',uid));
  offAnswers=api.onSnapshot(api.query(api.collection(roomRef(),'answers'),...constraints),snap=>{
    answers=snap.docs.map(d=>({id:d.id,...d.data()}));render();
  },error=>toast(message(error)));
}
function render() {
  if(!room)return;
  // Préserver le brouillon lors des mises à jour du classement.
  const draft=$('#answer-text')?.value, focus=document.activeElement?.id, start=document.activeElement?.selectionStart;
  const sorted=[...players].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'fr'));
  const pending=answers.filter(a=>a.status==='pending').length;
  app.innerHTML=`<div class="room-heading"><div><span class="eyebrow">${host()?'VOTRE POSTE DE RÉGIE':'LE SEPTIÈME STREAM PRÉSENTE'}</span><h1>${e(room.name)}</h1><p>${host()?'À vous de donner le rythme. Que le meilleur cinéphile gagne.':'Écoutez le stream, suivez les indices et proposez votre film.'}</p></div><div class="room-code"><span>CODE DU SALON</span><button id="copy-code" title="Copier le lien d’invitation">${e(code)} <small>⧉</small></button></div></div><div class="status-bar"><span><span class="dot ${room.status==='closed'?'muted':''}"></span> ${room.status==='lobby'?'EN ATTENTE DU GÉNÉRIQUE':room.status==='closed'?'SOIRÉE TERMINÉE':'LA PARTIE EST EN COURS'}</span><span>${players.length} joueur${players.length>1?'s':''} inscrit${players.length>1?'s':''}</span><button id="leave" class="text-button">Quitter la vue ↗</button></div><div class="game-layout"><section class="play-area"><div class="card round-card"><div class="card-heading"><span class="eyebrow">${room.round?'MANCHE '+String(room.round).padStart(2,'0'):'AVANT-PREMIÈRE'}</span><span class="badge">${host()?'MAÎTRE DU JEU':'JOUEUR'}</span></div><h2>${room.status==='lobby'?'Tout le monde est à table ?':room.status==='closed'?'Le festin est terminé.':`La dinde donne les indices !`}</h2><p>${room.status==='lobby'?'Partagez le code du salon et préparez votre premier film.':room.status==='closed'?'Les scores sont conservés. Merci d’avoir joué !':'Les indices sont donnés sur le stream. Une seule proposition par étape.'}</p><div class="steps">${[1,2,3,4].map(n=>`<div class="step ${room.round&&room.stage===n?'current':''} ${room.stage>n?'past':''}"><span class="step-number">${room.stage>n?'✓':String(n).padStart(2,'0')}</span><span>Indice ${n}<strong>${5-n} point${n<4?'s':''}</strong></span>${room.round&&room.stage===n?'<i>EN COURS</i>':''}</div>`).join('')}</div>${host()?hostControls():playerControls()}</div>${host()?hostAnswers(pending):playerAnswers()}</section><aside class="card leaderboard"><div class="card-heading"><span class="eyebrow">LES ÉTOILES DU RÉVEILLON</span><span>♜</span></div><h2>Le classement</h2><p>Qui repartira avec les étoiles ?</p><div class="ranking">${sorted.length?sorted.map((p,i)=>`<div class="rank-row ${p.id===uid?'self':''}"><span class="rank-number">${String(i+1).padStart(2,'0')}</span><span class="avatar color-${i%4}">${e(p.name.slice(0,1).toUpperCase())}</span><span class="rank-name">${e(p.name)}${p.id===uid?'<small>VOUS</small>':''}</span><div class="score"><strong>${p.score}</strong><small>PTS</small></div>${host()?`<div class="adjust"><button data-adjust="${e(p.id)}" data-delta="1" aria-label="Ajouter un point à ${e(p.name)}">+</button><button data-adjust="${e(p.id)}" data-delta="-1" aria-label="Retirer un point à ${e(p.name)}">−</button></div>`:''}</div>`).join(''):'<div class="empty">Les premiers rôles sont encore à prendre.<br>Invitez vos joueurs avec le code du salon.</div>'}</div><div class="leaderboard-foot">${host()?'Les boutons + et − permettent d’ajuster librement les scores.':'Vos réponses restent privées. Seul le maître du jeu peut les valider.'}</div>${host()?'<button id="export" class="button secondary wide">↓ Exporter les scores</button>':''}</aside></div>`;
  $('#copy-code').onclick=()=>perform(async()=>{const link=new URL(location.href);link.search=`?salon=${code}`;try{await navigator.clipboard.writeText(link.href);toast('Lien d’invitation copié.');}catch{toast(`Code du salon : ${code}`);}});
  $('#leave').onclick=()=>{remember(null);history.replaceState(null,'',location.pathname);home();};
  if(host())bindHost();
  else if($('#answer-form')) {
    if(draft!==undefined)$('#answer-text').value=draft;
    if(focus==='answer-text'){$('#answer-text').focus();$('#answer-text').setSelectionRange(start,start);}
    $('#answer-form').onsubmit=event=>{event.preventDefault();perform(submit);};
  }
}
function hostControls() {
  if(room.status==='closed')return '<div class="notice">Le salon est fermé aux nouvelles réponses.</div>';
  return `<div class="host-actions"><button id="advance" class="button primary">${room.status==='lobby'?'▶ Lancer la première manche':room.stage<4?'Passer à l’indice suivant →':'Passer au film suivant →'}</button>${room.status==='playing'?'<button id="next-round" class="button secondary">Film suivant ↗</button>':''}<button id="close" class="text-button">Terminer la soirée</button></div>`;
}
function playerControls() {
  if(room.status!=='playing')return `<div class="notice">${room.status==='lobby'?'Le maître du jeu lancera bientôt la première manche.':'Retrouvez votre score dans le classement.'}</div>`;
  const me=players.find(p=>p.id===uid);
  if(me?.wins?.[room.round])return '<div class="notice success">✦ Bien joué, vous avez trouvé ! Rendez-vous au prochain film.</div>';
  if(answers.some(a=>a.round===room.round&&a.stage===room.stage))return '<div class="notice">✓ Votre proposition a été envoyée. Vous pourrez rejouer à l’indice suivant.</div>';
  return `<form id="answer-form"><label for="answer-text">Votre proposition pour l’indice ${room.stage}</label><div class="answer-input"><input id="answer-text" required maxlength="160" placeholder="Le titre du film…" autocomplete="off"><button class="button primary">Envoyer →</button></div><p class="fine">${pointsFor(room.stage)} point${room.stage<4?'s':''} à gagner · Réponse définitive pour cet indice</p></form>`;
}
function hostAnswers(pending) {
  return `<section class="card answers"><div class="card-heading"><div><span class="eyebrow">À VOUS DE TRANCHER</span><h2>Les propositions <span class="count">${pending}</span></h2></div><label class="round-select">Manche<select id="round-select">${room.round?Array.from({length:room.round},(_,i)=>`<option value="${i+1}" ${selectedRound===i+1?'selected':''}>${i+1}${i+1===room.round?' · en cours':''}</option>`).join(''):'<option value="0">—</option>'}</select></label></div><p>Les points dépendent de l’indice d’envoi, même en cas de validation tardive.</p><div class="answer-list">${answers.length?answerRows(true):'<div class="empty"><span>✧</span>Aucune proposition pour le moment.<small>Les réponses arriveront ici en direct.</small></div>'}</div></section>`;
}
function playerAnswers() {return `<section class="card answers"><span class="eyebrow">RIEN QU’ENTRE NOUS</span><h2>Vos propositions</h2>${answers.length?answerRows(false):'<div class="empty">Vos propositions de cette manche s’afficheront ici.</div>'}</section>`;}
function answerRows(isHost) {
  return [...answers].sort((a,b)=>a.stage-b.stage||(a.sentAt?.toMillis?.()||0)-(b.sentAt?.toMillis?.()||0)).map(a=>{
    const p=players.find(p=>p.id===a.uid),alreadyWon=!!p?.wins?.[a.round];
    return `<article class="answer-row"><div class="answer-person"><span class="avatar">${e((p?.name||'?').slice(0,1).toUpperCase())}</span><div><strong>${e(p?.name||'Joueur')}</strong><small>INDICE ${a.stage} · ${pointsFor(a.stage)} PTS</small></div></div><div class="answer-content">${e(a.text)}<small class="answer-status ${a.status}">${a.status==='accepted'?'✓ Validée':a.status==='rejected'?'Non retenue':'En attente de validation'}</small></div>${isHost?`<div class="review-actions">${a.status==='accepted'?`<button class="button secondary small" data-review="${e(a.id)}" data-action="undo">Annuler · −${pointsFor(a.stage)}</button>`:`<button class="button accept small" data-review="${e(a.id)}" data-action="accept" ${alreadyWon?'disabled title="Ce joueur a déjà trouvé ce film"':''}>Valider +${pointsFor(a.stage)}</button>${a.status==='pending'?`<button class="reject-button" data-review="${e(a.id)}" data-action="reject" aria-label="Refuser cette réponse">×</button>`:`<button class="text-button" data-review="${e(a.id)}" data-action="reopen">Revoir</button>`}`}</div>`:''}</article>`;
  }).join('');
}
async function confirmAction(title,text) {$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;const d=$('#confirm');d.showModal();return new Promise(resolve=>d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true}));}
function bindHost() {
  if($('#advance'))$('#advance').onclick=()=>perform(()=>advance(room.status==='lobby'||room.stage===4));
  if($('#next-round'))$('#next-round').onclick=()=>perform(async()=>{if(await confirmAction('Passer au film suivant ?','La manche actuelle sera terminée. Les propositions restent consultables et vous pourrez encore les valider.'))await advance(true);});
  if($('#close'))$('#close').onclick=()=>perform(async()=>{if(await confirmAction('Terminer la soirée ?','Les nouvelles réponses seront bloquées. Les scores et les propositions resteront consultables.'))await api.updateDoc(roomRef(),{status:'closed'});});
  if($('#round-select'))$('#round-select').onchange=event=>{selectedRound=Number(event.target.value);watchAnswers();render();};
  document.querySelectorAll('[data-adjust]').forEach(button=>button.onclick=()=>perform(async()=>{
    const ref=playerRef(button.dataset.adjust),delta=Number(button.dataset.delta);
    await api.runTransaction(api.db,async tx=>{const p=await tx.get(ref);tx.update(ref,{score:p.data().score+delta});});
  }));
  document.querySelectorAll('[data-review]').forEach(button=>button.onclick=()=>perform(()=>review(button.dataset.review,button.dataset.action)));
  $('#export').onclick=()=>{
    const csv='\uFEFFPseudo;Score\r\n'+[...players].sort((a,b)=>b.score-a.score).map(p=>`"${(/^[=+@\-\t\r\n]/.test(p.name)?"'":'')+p.name.replaceAll('"','""')}";${p.score}`).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=`scores-${code}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
}
async function advance(next) {
  const expected={round:room.round,stage:room.stage,status:room.status};
  await api.runTransaction(api.db,async tx=>{
    const ref=roomRef(),r=(await tx.get(ref)).data();
    if(r.round!==expected.round||r.stage!==expected.stage||r.status!==expected.status)throw new Error('La manche a changé depuis un autre onglet.');
    if(r.status==='closed')throw new Error('La soirée est terminée.');
    tx.update(ref,next?{round:r.round+1,stage:1,status:'playing'}:{stage:r.stage+1});
  });
}
async function review(id,action) {
  await api.runTransaction(api.db,async tx=>{
    const ref=answerRef(id),snap=await tx.get(ref);if(!snap.exists())throw new Error('Réponse introuvable.');
    const answer=snap.data(),pRef=playerRef(answer.uid),p=(await tx.get(pRef)).data();
    const change=reviewChange(answer,p,action,id);
    tx.update(ref,{status:change.status});
    if(action==='accept'||action==='undo')tx.update(pRef,{score:change.score,wins:change.wins});
  });
}
async function submit() {
  const text=$('#answer-text').value.trim();if(!text)throw new Error('Entrez un titre de film.');
  const round=room.round,stage=room.stage;
  const ref=answerRef(`${uid}_${round}_${stage}`);
  // Un set sur un document existant est refusé par les règles : aucune seconde tentative.
  await api.setDoc(ref,{uid,round,stage,text,status:'pending',sentAt:api.serverTimestamp()});
  toast('Votre proposition a été envoyée.');
}
window.addEventListener('offline',()=>toast('Connexion perdue. Reconnectez-vous pour envoyer une réponse.'));
window.addEventListener('online',()=>toast('Connexion rétablie.'));
home();
