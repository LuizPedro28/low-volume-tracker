
const SUPABASE_URL = "https://mxnurupkujlsaqgnkrwc.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_MPsc3GRRH4-xqGn3hlM6Ig_FhbEnN_p";
// Carrega a biblioteca sem travar o app: sem internet, o modo offline continua funcionando.
let supabase;
try {
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
} catch (e) {
  const fail = async () => ({ data: { session: null, user: null }, error: new Error("Sem conexão com o servidor. Use o modo offline ou recarregue quando tiver internet.") });
  supabase = { auth: { getSession: fail, signInWithPassword: fail, signUp: fail, resend: fail, resetPasswordForEmail: fail, updateUser: fail, verifyOtp: fail, signOut: fail, onAuthStateChange() {} } };
}

const $ = (id) => document.getElementById(id);
const status = (message, isError = false) => {
  const el = $("cloudStatus");
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? "var(--danger, #d44)" : "";
};
const email = () => $("cloudEmail").value.trim();
const password = () => $("cloudPassword").value;
const gateStatus = (message, isError = false) => {
  const el = $("gateStatus");
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? "#ff9b91" : "#c4d6be";
};
let gateMode = "login";
function setGateMode(mode) {
  gateMode = mode;
  const login = mode === "login";
  $("gateLoginPanel").hidden = !login;
  $("gateSignupPanel").hidden = login;
  $("gateTabLogin").classList.toggle("active", login);
  $("gateTabSignup").classList.toggle("active", !login);
  $("gateTabLogin").setAttribute("aria-selected", String(login));
  $("gateTabSignup").setAttribute("aria-selected", String(!login));
  $("authTitle").textContent = login ? "Acesse sua conta" : "Crie sua conta";
  $("authSubtitle").textContent = login
    ? "Entre para continuar acompanhando sua evolução."
    : "Só falta um passo para começar a registrar suas conquistas.";
  gateStatus("");
}
const copyGateCredentials = () => {
  const address = gateMode === "login" ? $("gateEmail").value : $("gateSignupEmail").value;
  const pass = gateMode === "login" ? $("gatePassword").value : $("gateSignupPassword").value;
  $("cloudEmail").value = address.trim();
  $("cloudPassword").value = pass;
};
let offlineMode = localStorage.getItem("lvt_offline_mode") === "1";
function enterOfflineMode() {
  offlineMode = true;
  localStorage.setItem("lvt_offline_mode", "1");
  renderCloud();
  status("Modo offline ativado. Seus treinos e alterações serão salvos neste aparelho. Entre na conta depois para usar o backup na nuvem.");
}
function leaveOfflineMode() {
  offlineMode = false;
  localStorage.removeItem("lvt_offline_mode");
  renderCloud();
  gateStatus("Entre com sua conta ou crie uma nova para continuar.");
}
function renderGate() {
  const gate = $("authGate");
  if (!gate) return;
  gate.hidden = !!currentUser || recoveryMode || offlineMode;
  gate.style.display = gate.hidden ? "none" : "flex";
}
let currentUser = null;
let cloudRow = null;
let recoveryMode = location.hash.includes("type=recovery");

function localSnapshot() {
  if (typeof window.readAllBackupKeys !== "function") {
    throw new Error("O módulo de backup local não está disponível. Atualize a página e tente novamente.");
  }
  return window.readAllBackupKeys(true);
}
function localKeyCount() {
  return Object.keys(localSnapshot()).length;
}
async function fetchCloudBackup() {
  if (!currentUser) throw new Error("Entre na sua conta primeiro.");
  const { data, error } = await supabase
    .from("user_backups")
    .select("payload, schema_version, revision, updated_at")
    .eq("user_id", currentUser.id)
    .maybeSingle();
  if (error) throw error;
  cloudRow = data;
  renderCloud();
  return data;
}
function renderCloud() {
  $("cloudAuthArea").hidden = !!currentUser;
  $("cloudSignedArea").hidden = !currentUser;
  renderGate();
  $("cloudRecoveryArea").hidden = !recoveryMode;
  $("cloudBackToLogin").hidden = !offlineMode;
  if (offlineMode && !currentUser) status("Modo offline ativo. Os dados ficam salvos somente neste aparelho; entre na conta para sincronizar com a nuvem.");
  if (currentUser) {
    $("cloudUserLine").textContent = "Conectado como " + currentUser.email;
    $("cloudBackupInfo").textContent = cloudRow
      ? `Backup encontrado · revisão ${cloudRow.revision} · atualizado em ${new Date(cloudRow.updated_at).toLocaleString("pt-BR")}`
      : "Ainda não existe backup na nuvem para esta conta.";
  }
}
async function refreshSession(session) {
  const sessionUser = session?.user || null;
  const confirmed = !!(sessionUser?.email_confirmed_at || sessionUser?.confirmed_at);
  currentUser = confirmed ? sessionUser : null;
  if (currentUser) { offlineMode = false; localStorage.removeItem("lvt_offline_mode"); }
  cloudRow = null;
  renderCloud();
  if (sessionUser && !confirmed) {
    gateStatus("Seu e-mail ainda não foi confirmado. Abra o link enviado para sua caixa de entrada ou peça um novo link abaixo.", true);
    status("Confirme seu e-mail antes de usar o aplicativo.", true);
    return;
  }
  if (currentUser) {
    try {
      await fetchCloudBackup();
      if (!cloudRow && localKeyCount()) {
        status("Conta pronta. Encontramos dados neste aparelho; use “Enviar dados deste aparelho” para criar o primeiro backup.");
      } else if (cloudRow) {
        status("Conta conectada. Escolha quando enviar ou restaurar; nada foi sobrescrito automaticamente.");
      } else {
        status("Conta conectada. Ainda não há dados locais nem backup na nuvem.");
      }
    } catch (error) {
      status("Conectado, mas não consegui consultar o backup: " + error.message, true);
    }
  } else {
    status("Entre ou crie uma conta para ativar o backup na nuvem.");
  }
}
async function signIn() {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email(), password: password() });
  if (error) throw error;
  await refreshSession(data.session);
}
async function signUp() {
  const { data, error } = await supabase.auth.signUp({
    email: email(),
    password: password(),
    options: { emailRedirectTo: location.origin + location.pathname }
  });
  if (error) throw error;
  if (data.session?.user && (data.session.user.email_confirmed_at || data.session.user.confirmed_at)) {
    await refreshSession(data.session);
  } else {
    gateStatus("Conta criada! Enviamos um link de confirmação. Confira a caixa de entrada e o spam; depois volte e entre. Se não chegou, use “Reenviar confirmação”.");
    status("Conta criada. Falta confirmar o e-mail para liberar o aplicativo.");
  }
}
async function resendConfirmation() {
  const address = $("gateEmail").value.trim() || $("gateSignupEmail").value.trim() || email();
  if (!address) throw new Error("Digite seu e-mail primeiro.");
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: address,
    options: { emailRedirectTo: location.origin + location.pathname }
  });
  if (error) throw error;
  gateStatus("Novo e-mail de confirmação solicitado. Confira também o spam.");
}
async function sendRecovery() {
  if (!email()) throw new Error("Digite seu e-mail primeiro.");
  const { error } = await supabase.auth.resetPasswordForEmail(email(), {
    redirectTo: location.origin + location.pathname + "#type=recovery"
  });
  if (error) throw error;
  status("Enviamos um link de recuperação para seu e-mail. Abra-o neste aparelho para definir uma nova senha.");
}
async function setNewPassword() {
  const newPassword = $("cloudNewPassword").value;
  if (newPassword.length < 6) throw new Error("A nova senha precisa ter pelo menos 6 caracteres.");
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
  $("cloudNewPassword").value = "";
  history.replaceState(null, "", location.pathname + location.search);
  $("cloudRecoveryArea").hidden = true;
  status("Senha atualizada. Sua conta está pronta para uso.");
}
async function uploadLocal() {
  if (!currentUser) throw new Error("Entre na sua conta primeiro.");
  const snapshot = localSnapshot();
  if (!Object.keys(snapshot).length) throw new Error("Não encontrei dados locais para enviar.");
  const existing = await fetchCloudBackup();
  if (existing && !confirm(
    `Já existe um backup na nuvem (revisão ${existing.revision}, atualizado em ${new Date(existing.updated_at).toLocaleString("pt-BR")}).\n\nEnviar os dados deste aparelho vai substituir a cópia da nuvem. Deseja continuar?`
  )) return;
  const row = {
    user_id: currentUser.id,
    payload: snapshot,
    schema_version: 1,
    revision: (existing?.revision || 0) + 1,
    updated_at: new Date().toISOString()
  };
  if (existing) {
    // Optimistic concurrency: do not overwrite a newer backup from another device.
    const { data, error } = await supabase.from("user_backups")
      .update({ payload: row.payload, schema_version: row.schema_version, revision: row.revision, updated_at: row.updated_at })
      .eq("user_id", currentUser.id).eq("revision", existing.revision)
      .select("revision").maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("O backup mudou em outro aparelho enquanto você confirmava. Atualize as informações e tente novamente; nada foi sobrescrito.");
  } else {
    const { error } = await supabase.from("user_backups").insert(row);
    if (error) {
      if (error.code === "23505") throw new Error("Outro aparelho criou o primeiro backup ao mesmo tempo. Atualize as informações antes de tentar novamente.");
      throw error;
    }
  }
  await fetchCloudBackup();
  status("Backup enviado com sucesso. Seus dados locais foram mantidos.");
}
async function restoreCloud() {
  if (!currentUser) throw new Error("Entre na sua conta primeiro.");
  const backup = await fetchCloudBackup();
  if (!backup) throw new Error("Não existe backup na nuvem para esta conta.");
  if (!backup.payload || typeof backup.payload !== "object" || Array.isArray(backup.payload)) {
    throw new Error("O backup da nuvem está em um formato inválido.");
  }
  const count = localKeyCount();
  const message = count
    ? `Este aparelho já tem ${count} itens de dados locais. Restaurar vai substituir esses dados locais pelos dados da nuvem.\n\nO backup da nuvem não será apagado. Deseja continuar?`
    : "Restaurar o backup da nuvem neste aparelho?";
  if (!confirm(message)) return;
  if (typeof window.applyBackupData !== "function") {
    throw new Error("A rotina de restauração local não está disponível. Atualize a página e tente novamente.");
  }
  window.applyBackupData(backup.payload);
  status("Backup restaurado. Recarregando o aplicativo…");
  setTimeout(() => location.reload(), 500);
}
async function run(action, successMessage) {
  try { await action(); if (successMessage) status(successMessage); }
  catch (error) { status(error.message || "Ocorreu um erro inesperado.", true); }
}
function friendlyAuthError(error) {
  const message = String(error?.message || "");
  if (/email rate limit exceeded|over_email_send_rate_limit|rate.?limit/i.test(message)) {
    return "O limite de envio de e-mails do Supabase foi atingido: o serviço gratuito permite apenas 2 e-mails por hora para o projeto inteiro. Não é um bloqueio da sua conta. Pare de clicar em reenviar e aguarde a cota liberar. Para não passar por isso novamente, precisamos configurar um serviço SMTP próprio.";
  }
  if (/email address not authorized/i.test(message)) {
    return "O envio gratuito do Supabase só permite endereços autorizados na equipe do projeto. Para enviar para qualquer e-mail, precisamos configurar um SMTP próprio.";
  }
  return message || "Ocorreu um erro inesperado. Tente novamente.";
}
async function runGate(action, options = {}) {
  const button = options.button;
  if (button?.disabled) return;
  if (button) { button.disabled = true; button.dataset.originalText ||= button.textContent; }
  try { await action(); }
  catch (error) { gateStatus(friendlyAuthError(error), true); }
  finally { if (button) button.disabled = false; }
}

$("gateOffline").addEventListener("click", enterOfflineMode);
$("cloudBackToLogin").addEventListener("click", leaveOfflineMode);
$("gateTabLogin").addEventListener("click", () => setGateMode("login"));
$("gateTabSignup").addEventListener("click", () => setGateMode("signup"));
$("gateGoSignup").addEventListener("click", () => setGateMode("signup"));
$("gateGoLogin").addEventListener("click", () => setGateMode("login"));
$("gateSignIn").addEventListener("click", () => { setGateMode("login"); copyGateCredentials(); runGate(signIn); });
$("gateSignUp").addEventListener("click", () => {
  setGateMode("signup");
  if ($("gateSignupPassword").value !== $("gatePasswordConfirm").value) {
    gateStatus("As senhas não coincidem. Confira os dois campos.", true);
    return;
  }
  copyGateCredentials();
  runGate(signUp);
});
$("gatePassword").addEventListener("keydown", event => { if (event.key === "Enter") $("gateSignIn").click(); });
$("gatePasswordConfirm").addEventListener("keydown", event => { if (event.key === "Enter") $("gateSignUp").click(); });
$("gateResend").addEventListener("click", () => runGate(resendConfirmation, { button: $("gateResend") }));
$("gateForgot").addEventListener("click", () => { copyGateCredentials(); runGate(sendRecovery).then(() => gateStatus("Se o endereço estiver cadastrado, enviaremos um link para redefinir sua senha.")); });
$("cloudSignIn").addEventListener("click", () => run(signIn));
$("cloudSignUp").addEventListener("click", () => run(signUp));
$("cloudForgot").addEventListener("click", () => run(sendRecovery));
$("cloudSetPassword").addEventListener("click", () => run(setNewPassword));
$("cloudUpload").addEventListener("click", () => run(uploadLocal));
$("cloudRestore").addEventListener("click", () => run(restoreCloud));
$("cloudRefresh").addEventListener("click", () => run(fetchCloudBackup, "Informações do backup atualizadas."));
$("cloudSignOut").addEventListener("click", () => run(async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  await refreshSession(null);
  status("Você saiu da sua conta. Os dados locais continuam neste aparelho.");
}));

// Process confirmation/recovery links before deciding whether to unlock the app.
async function initializeAuth() {
  try {
    const params = new URLSearchParams(location.search);
    const tokenHash = params.get("token_hash");
    const linkType = params.get("type");
    if (tokenHash && (linkType === "signup" || linkType === "email")) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: linkType === "email" ? "email" : "signup" });
      if (error) throw error;
      history.replaceState(null, "", location.pathname + location.search.replace(/([?&])token_hash=[^&]+&?/, "$1").replace(/[?&]$/, ""));
      gateStatus("E-mail confirmado com sucesso! Agora entre com seu e-mail e senha.");
    }
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    await refreshSession(data.session);
    if (!data.session && (location.hash.includes("access_token=") || location.hash.includes("error="))) {
      gateStatus("O link foi aberto, mas não foi possível iniciar sua sessão. Entre com seu e-mail e senha; se ainda não confirmar, solicite outro link.", true);
    }
  } catch (error) {
    gateStatus("Não consegui concluir a confirmação: " + (error.message || "link inválido ou expirado") + ". Solicite um novo e-mail de confirmação.", true);
    status("Falha ao processar o link de confirmação.", true);
  }
}
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") { recoveryMode = true; renderCloud(); status("Defina sua nova senha abaixo."); }
  // Defer data requests so the auth callback never blocks the auth state lock.
  if (event !== "INITIAL_SESSION") queueMicrotask(() => refreshSession(session));
});
initializeAuth();
