(() => {
  'use strict';
  const script = document.currentScript;
  const APP = script?.dataset.app || 'habits';
  const URL = 'https://mxnurupkujlsaqgnkrwc.supabase.co';
  const KEY = 'sb_publishable_MPsc3GRRH4-xqGn3hlM6Ig_FhbEnN_p';
  const LABEL = { lvt: 'LV Tracker', habits: 'Habits OS', body: 'BodyTrack' };
  if (!window.supabase?.createClient) { console.error('Supabase SDK não carregou.'); return; }
  const db = window.supabase.createClient(URL, KEY);
  let user = null, busy = false, applying = false, timer = 0, again = false;
  const ownKey = k => APP === 'lvt' ? (k.startsWith('lvt_') || /^(draft_|warm_|session_)/.test(k) || ['current','day','settings'].includes(k)) :
    APP === 'habits' ? ['habit-os-v3','habit-os-data-v1'].includes(k) :
    k === 'bodytrack:v1';
  const lvtKey = k => k.startsWith('lvt_') || /^(draft_|warm_|session_)/.test(k) || ['current','day','settings'].includes(k);
  const meta = id => { try { return JSON.parse(localStorage.getItem('appcloud:meta:'+id)) || null; } catch { return null; } };
  const setMeta = (id, revision, payload) => localStorage.setItem('appcloud:meta:'+id, JSON.stringify({ owner:user.id, revision, hash:hash(payload) }));
  function hash(o) {
    const t = JSON.stringify(Object.keys(o||{}).sort().map(k=>[k,o[k]]));
    let h = 2166136261;
    for (let i=0;i<t.length;i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    return (h>>>0).toString(36)+':'+t.length;
  }
  function snapshot(test) {
    const out = {};
    for (let i=0;i<localStorage.length;i++) { const k=localStorage.key(i); if (k && test(k)) out[k]=localStorage.getItem(k); }
    return out;
  }
  function applyPayload(payload, test) {
    if (!payload || typeof payload !== 'object') return;
    applying = true;
    try {
      Object.keys(snapshot(test)).forEach(k => { if (!(k in payload)) localStorage.removeItem(k); });
      Object.entries(payload).forEach(([k,v]) => { if (test(k) && typeof v === 'string') localStorage.setItem(k,v); });
    } finally { applying = false; }
  }
  const backupKey = () => 'appcloud:backup:'+APP+':';
  function backup(owner, payload) { localStorage.setItem(backupKey()+owner, JSON.stringify(payload)); }
  async function push(payload, revision) {
    const row = { user_id:user.id, app_id:APP, payload, revision:revision+1, updated_at:new Date().toISOString() };
    if (!revision) {
      const { error } = await db.from('app_sync_data').insert(row);
      if (error) throw error;
    } else {
      // só grava se ninguém mudou a nuvem desde a leitura
      const { data, error } = await db.from('app_sync_data').update(row).eq('user_id',user.id).eq('app_id',APP).eq('revision',revision).select('revision');
      if (error) throw error;
      if (!data?.length) throw new Error('a nuvem mudou, vou tentar de novo');
    }
    setMeta(APP, row.revision, payload);
  }
  function useCloud(row) {
    applyPayload(row.payload, ownKey);
    setMeta(APP, row.revision, snapshot(ownKey));
    location.reload();
  }
  async function reconcile(row) {
    const local = snapshot(ownKey), m = meta(APP), empty = !Object.keys(local).length;
    if (m && m.owner !== user.id && !empty) {
      if (!confirm('Os dados deste aparelho são de outra conta.\n\nOK: guardar uma cópia deles e abrir os dados desta conta.\nCancelar: sair, sem mudar nada.')) { await db.auth.signOut(); return; }
      backup(m.owner, local);
      if (row) return useCloud(row);
      applyPayload({}, ownKey); localStorage.removeItem('appcloud:meta:'+APP); location.reload(); return;
    }
    if (!row) { if (!empty) await push(local, 0); return; }
    if (hash(local) === hash(row.payload)) { setMeta(APP, row.revision, local); return; }
    if (empty && !m) return useCloud(row);
    const localChanged = !m || hash(local) !== m.hash;
    const cloudChanged = !m || row.revision !== m.revision;
    if (!localChanged) return useCloud(row);
    if (!cloudChanged) return push(local, row.revision);
    if (confirm('Este aparelho e a nuvem têm dados diferentes ('+LABEL[APP]+').\n\nOK: manter os deste aparelho.\nCancelar: usar os da nuvem (os deste aparelho ficam guardados em uma cópia).')) return push(local, row.revision);
    backup(user.id, local);
    useCloud(row);
  }
  // Habits e BodyTrack leem o treino do LV Tracker, mas nunca passam por cima de treino ainda não enviado
  function readLvt(row) {
    const local = snapshot(lvtKey), m = meta('lvt');
    const safe = !Object.keys(local).length || (m && m.owner === user.id && hash(local) === m.hash);
    if (!safe || (m && m.owner === user.id && m.revision === row.revision)) return;
    applyPayload(row.payload, lvtKey);
    setMeta('lvt', row.revision, snapshot(lvtKey));
    ['lvt_logs','lvt_bodylog','lvt_plan_v2'].forEach(key => window.dispatchEvent(new StorageEvent('storage',{key,newValue:localStorage.getItem(key)})));
    window.dispatchEvent(new Event('appcloud:lvt-updated'));
  }
  async function sync() {
    if (!user) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const { data, error } = await db.from('app_sync_data').select('app_id,payload,revision,updated_at').eq('user_id',user.id);
      if (error) throw error;
      const rows = data||[];
      await reconcile(rows.find(x=>x.app_id===APP));
      const lvt = rows.find(x=>x.app_id==='lvt');
      if (user && lvt && APP!=='lvt') readLvt(lvt);
      if (user) status('Sincronizado · '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));
    } catch(e) { status('Falha na sincronização: '+(e.message||'verifique sua conexão')); console.error(e); }
    finally { busy = false; if (again) { again = false; schedule(); } }
  }
  function restore() {
    const t = user && localStorage.getItem(backupKey()+user.id);
    if (!t) { status('Não há cópia guardada para esta conta.'); return; }
    if (!confirm('Trocar os dados atuais pela cópia guardada?')) return;
    const current = snapshot(ownKey);
    applyPayload(JSON.parse(t), ownKey);
    backup(user.id, current);
    location.reload();
  }
  function schedule() { if (!user || applying) return; clearTimeout(timer); timer=setTimeout(sync,900); }
  function status(s) { const el=document.getElementById('appcloud-status'); if(el) el.textContent=s; }
  function openPanel() { const p=document.getElementById('appcloud-panel'); if(p) p.hidden=!p.hidden; }
  function mount() {
    if(document.getElementById('appcloud-root')) return;
    const root=document.createElement('div'); root.id='appcloud-root';
    root.innerHTML='<style>#appcloud-root{position:fixed;left:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:99999;font:14px system-ui;color:#f5f5f5}#appcloud-trigger{border:1px solid #777;background:#20251f;color:#fff;border-radius:999px;padding:9px 13px;box-shadow:0 4px 18px #0004;cursor:pointer}#appcloud-panel{position:absolute;left:0;bottom:46px;width:min(320px,calc(100vw - 28px));background:#1d211d;border:1px solid #596057;border-radius:15px;padding:16px;box-shadow:0 12px 35px #0008}#appcloud-panel[hidden]{display:none}#appcloud-panel h3{margin:0 0 6px;font-size:16px}#appcloud-panel p{font-size:12px;line-height:1.4;color:#c5c9c3}#appcloud-panel input{box-sizing:border-box;width:100%;margin:5px 0;padding:11px;border-radius:8px;border:1px solid #687067;background:#101410;color:#fff}#appcloud-panel button{border:0;border-radius:8px;padding:10px 12px;margin:5px 4px 0 0;background:#d5a34b;color:#171710;font-weight:650;cursor:pointer}#appcloud-panel button.secondary{background:#394139;color:#fff}#appcloud-status{display:block;margin-top:10px;font-size:12px;color:#d8dfd3}#appcloud-actions{display:flex;flex-wrap:wrap}</style><button id="appcloud-trigger" type="button">☁ Conta</button><section id="appcloud-panel" hidden><h3>Sincronização na nuvem</h3><p>Use o mesmo e-mail e senha no Habits OS, LV Tracker e BodyTrack.</p><div id="appcloud-auth"><input id="appcloud-email" type="email" autocomplete="email" placeholder="Seu e-mail"><input id="appcloud-password" type="password" autocomplete="current-password" placeholder="Senha (mín. 8 caracteres)"><div id="appcloud-actions"><button id="appcloud-login">Entrar</button><button class="secondary" id="appcloud-register">Criar conta</button></div></div><div id="appcloud-user" hidden><p id="appcloud-email-label"></p><button id="appcloud-sync">Sincronizar agora</button><button class="secondary" id="appcloud-restore">Recuperar cópia</button><button class="secondary" id="appcloud-logout">Sair</button></div><span id="appcloud-status">Não conectado. Seus dados locais continuam funcionando.</span></section>';
    document.body.appendChild(root);
    updateAuthUI();
    document.getElementById('appcloud-trigger').onclick=openPanel;
    document.getElementById('appcloud-login').onclick=async()=>{const email=document.getElementById('appcloud-email').value.trim(),password=document.getElementById('appcloud-password').value;if(!email||!password){status('Informe e-mail e senha.');return}status('Entrando…');const {error}=await db.auth.signInWithPassword({email,password});if(error)status(error.message);};
    document.getElementById('appcloud-register').onclick=async()=>{const email=document.getElementById('appcloud-email').value.trim(),password=document.getElementById('appcloud-password').value;if(!email||password.length<8){status('Informe e-mail e senha com pelo menos 8 caracteres.');return}status('Criando conta…');const {data,error}=await db.auth.signUp({email,password});if(error)status(error.message);else if(!data.session)status('Conta criada. Confirme o e-mail recebido e depois entre.');else status('Conta criada!');};
    document.getElementById('appcloud-sync').onclick=()=>sync();
    document.getElementById('appcloud-restore').onclick=restore;
    document.getElementById('appcloud-logout').onclick=()=>db.auth.signOut();
  }
  function updateAuthUI() {
    const signed=!!user, a=document.getElementById('appcloud-auth'), u=document.getElementById('appcloud-user');
    if(a)a.hidden=signed;if(u)u.hidden=!signed;
    const label=document.getElementById('appcloud-email-label');if(label)label.textContent=user?.email||'';
    const trigger=document.getElementById('appcloud-trigger');if(trigger)trigger.textContent=signed?'☁ Conectado':'☁ Conta';
  }
  const originalSet=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){originalSet.call(this,k,v);if(this===localStorage&&ownKey(String(k)))schedule();};
  const originalRemove=Storage.prototype.removeItem;
  Storage.prototype.removeItem=function(k){originalRemove.call(this,k);if(this===localStorage&&ownKey(String(k)))schedule();};
  db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;updateAuthUI();if(user)setTimeout(()=>sync(),0);});
  document.addEventListener('DOMContentLoaded',mount);
  if(document.readyState!=='loading')mount();
  window.addEventListener('focus',()=>{if(user)sync()});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&user)sync()});
  setInterval(()=>{if(user&&document.visibilityState==='visible')sync()},30000);
  window.AppCloud={sync,user:()=>user,app:APP};
})();