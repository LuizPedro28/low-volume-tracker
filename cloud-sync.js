import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm";

const SUPABASE_URL = "https://mxnurupkujlsaqgnkrwc.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_MPsc3GRRH4-xqGn3hlM6Ig_FhbEnN_p";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

let currentUser = null;
let cloudRevision = null;
let cloudSyncEnabled = false;
let syncTimer = null;
let busy = false;

const $ = (id) => document.getElementById(id);
const status = (message) => { if ($("cloudStatus")) $("cloudStatus").textContent = message; };
const errorText = (error) => error?.message || "Ocorreu um erro inesperado.";
const isSyncKey = (key) => typeof key === "string" &&
  (key.startsWith("lvt_") || key.startsWith("draft_") || key.startsWith("warm_")) &&
  !["lvt_backup_meta", "lvt_pre_restore", "lvt_ai_chat", "lvt_plan_backup"].includes(key);

function readLocalData() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (isSyncKey(key)) data[key] = localStorage.getItem(key);
  }
  return data;
}

function canonical(value) {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function localPayload() {
  return { format: "low-volume-tracker/cloud", version: 1, saved_at: new Date().toISOString(), data: readLocalData() };
}

function sameAsLocal(payload) {
  return !!payload?.data && canonical(payload.data) === canonical(readLocalData());
}

async function fetchCloudBackup() {
  if (!currentUser) throw new Error("Entre na sua conta primeiro.");
  const { data, error } = await supabase.from("user_backups")
    .select("payload, schema_version, revision, updated_at")
    .eq("user_id", currentUser.id).maybeSingle();
  if (error) throw error;
  return data;
}

function renderSignedIn(info) {
  $("cloudAuthPanel").style.display = "none";
  $("cloudRecoveryPanel").style.display = "none";
  $("cloudSignedPanel").style.display = "block";
  $("cloudAccountInfo").textContent = info || ("Conectado como " + (currentUser?.email || "usuário"));
}

function renderSignedOut(message) {
  $("cloudAuthPanel").style.display = "block";
  $("cloudSignedPanel").style.display = "none";
  $("cloudRecoveryPanel").style.display = "none";
  $("cloudAccountInfo").textContent = "";
  cloudSyncEnabled = false;
  cloudRevision = null;
  if (message) status(message);
}

async function refreshAccountState() {
  if (!currentUser) return renderSignedOut("Você ainda não entrou. Seus dados continuam salvos neste aparelho.");
  renderSignedIn("Conta: " + (currentUser.email || "e-mail não disponível") + " · verificando backup…");
  try {
    const remote = await fetchCloudBackup();
    if (!remote) {
      cloudRevision = null;
      cloudSyncEnabled = false;
      status("Conta conectada. Ainda não existe backup na nuvem. Use “Enviar este aparelho” para iniciar.");
      renderSignedIn("Conectado: " + currentUser.email + " · nenhum backup na nuvem");
      return;
    }
    cloudRevision = Number(remote.revision);
    cloudSyncEnabled = sameAsLocal(remote.payload);
    const when = new Date(remote.updated_at).toLocaleString("pt-BR");
    status(cloudSyncEnabled
      ? "Sincronizado. As alterações locais serão enviadas automaticamente quando houver internet."
      : "Existe um backup na nuvem diferente dos dados deste aparelho. Escolha enviar o aparelho ou restaurar a nuvem; nada foi sobrescrito.");
    renderSignedIn("Conectado: " + currentUser.email + " · revisão " + remote.revision + " · último backup: " + when);
  } catch (error) {
    cloudSyncEnabled = false;
    status("Conta conectada, mas não consegui consultar o backup: " + errorText(error));
  }
}

async function withBusy(task) {
  if (busy) return;
  busy = true;
  try { await task(); }
  catch (error) { status(errorText(error)); }
  finally { busy = false; }
}

window.cloudSignUp = () => withBusy(async () => {
  const email = $("cloudEmail").value.trim();
  const password = $("cloudPassword").value;
  if (!email || password.length < 6) return status("Informe um e-mail válido e uma senha com pelo menos 6 caracteres.");
  status("Criando sua conta…");
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  if (data.session) {
    currentUser = data.user;
    await refreshAccountState();
    status("Conta criada e conectada. Envie o backup deste aparelho para começar.");
  } else {
    status("Cadastro iniciado! Confira seu e-mail e confirme o endereço antes de entrar.");
  }
});

window.cloudSignIn = () => withBusy(async () => {
  const email = $("cloudEmail").value.trim();
  const password = $("cloudPassword").value;
  if (!email || !password) return status("Informe seu e-mail e sua senha.");
  status("Entrando…");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  currentUser = data.user;
  await refreshAccountState();
});

window.cloudResetPassword = () => withBusy(async () => {
  const email = $("cloudEmail").value.trim();
  if (!email) return status("Digite seu e-mail para receber o link de recuperação.");
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.href });
  if (error) throw error;
  status("Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha. Confira também o spam.");
});

window.cloudSaveNewPassword = () => withBusy(async () => {
  const password = $("cloudNewPassword").value;
  if (password.length < 6) return status("A nova senha precisa ter pelo menos 6 caracteres.");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  $("cloudNewPassword").value = "";
  $("cloudRecoveryPanel").style.display = "none";
  status("Senha atualizada. Sua conta está recuperada.");
  await refreshAccountState();
});

window.cloudSignOut = () => withBusy(async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  currentUser = null;
  renderSignedOut("Você saiu da conta. Os dados locais não foram apagados.");
});

window.cloudSyncNow = (options = {}) => withBusy(async () => {
  if (!currentUser) throw new Error("Entre na sua conta primeiro.");
  const remote = await fetchCloudBackup();
  const payload = localPayload();
  let result;
  if (!remote) {
    const { data, error } = await supabase.from("user_backups").insert({
      user_id: currentUser.id, payload, schema_version: 1, revision: 1
    }).select("revision, updated_at").single();
    if (error) throw error;
    result = data;
  } else {
    if (options.silent && Number(remote.revision) !== cloudRevision) {
      cloudSyncEnabled = false;
      throw new Error("Conflito: outro aparelho alterou o backup. Atualize a tela e escolha qual versão manter.");
    }
    if (!options.silent && !confirm("Isso substituirá o backup da nuvem pelos dados deste aparelho. Quer continuar?")) return;
    const expectedRevision = options.silent ? cloudRevision : Number(remote.revision);
    const { data, error } = await supabase.from("user_backups").update({
      payload, schema_version: 1, revision: expectedRevision + 1, updated_at: new Date().toISOString()
    }).eq("user_id", currentUser.id).eq("revision", expectedRevision)
      .select("revision, updated_at").maybeSingle();
    if (error) throw error;
    if (!data) {
      cloudSyncEnabled = false;
      throw new Error("O backup mudou em outro aparelho. Nenhum dado foi sobrescrito; atualize e resolva o conflito.");
    }
    result = data;
  }
  cloudRevision = Number(result.revision);
  cloudSyncEnabled = true;
  status("Backup enviado com sucesso. A sincronização automática está ativada neste aparelho.");
  renderSignedIn("Conectado: " + currentUser.email + " · revisão " + cloudRevision + " · atualizado agora");
});

window.cloudRestoreNow = () => withBusy(async () => {
  const remote = await fetchCloudBackup();
  if (!remote?.payload?.data || typeof remote.payload.data !== "object") {
    return status("Ainda não existe backup para restaurar nesta conta.");
  }
  if (!confirm("Restaurar o backup da nuvem? Os dados locais atuais serão substituídos. Uma cópia local será guardada para permitir desfazer pelo recurso de restauração do app.")) return;
  const before = readLocalData();
  localStorage.setItem("lvt_pre_restore", JSON.stringify({ criadoEm: new Date().toISOString(), dados: before }));
  if (typeof window.applyBackupData !== "function") throw new Error("O restaurador local não está disponível.");
  window.applyBackupData(remote.payload.data);
  cloudRevision = Number(remote.revision);
  cloudSyncEnabled = true;
  status("Backup restaurado. Recarregando o tracker…");
  window.location.reload();
});

function scheduleSync() {
  if (!currentUser || !cloudSyncEnabled || !navigator.onLine) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => window.cloudSyncNow({ silent: true }), 2500);
}

const storageProto = Storage.prototype;
const originalSetItem = storageProto.setItem;
const originalRemoveItem = storageProto.removeItem;
storageProto.setItem = function(key, value) {
  originalSetItem.call(this, key, value);
  if (this === localStorage && isSyncKey(String(key))) scheduleSync();
};
storageProto.removeItem = function(key) {
  originalRemoveItem.call(this, key);
  if (this === localStorage && isSyncKey(String(key))) scheduleSync();
};
window.addEventListener("storage", event => { if (isSyncKey(event.key)) scheduleSync(); });
window.addEventListener("online", () => { if (currentUser && cloudSyncEnabled) scheduleSync(); });

supabase.auth.onAuthStateChange((event, session) => {
  currentUser = session?.user || null;
  if (event === "PASSWORD_RECOVERY") {
    $("cloudAuthPanel").style.display = "none";
    $("cloudSignedPanel").style.display = "none";
    $("cloudRecoveryPanel").style.display = "block";
    status("Digite uma nova senha para recuperar sua conta.");
    return;
  }
  if (currentUser) {
    setTimeout(() => refreshAccountState(), 0);
  } else {
    renderSignedOut("Você ainda não entrou. Seus dados continuam salvos neste aparelho.");
  }
});

if (!navigator.onLine) status("Sem internet. O tracker continua funcionando offline; a conta ficará disponível quando a conexão voltar.");
