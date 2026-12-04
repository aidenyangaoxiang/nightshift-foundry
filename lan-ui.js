(() => {
 'use strict';

 const NAME_KEY = 'nightshift-lan-name';
 const ROOM_SIZE = 4;
 const statusKinds = new Set(['info', 'waiting', 'connected', 'reconnecting', 'error']);
 let mounted;

 const styles = `
 .lan-launch{display:flex;align-items:center;justify-content:space-between;gap:14px;margin:12px 0 0;padding:12px 14px;background:#132521;border:1px solid #35584b;color:#c5d8cd}
 .lan-launch p{margin:0;color:#a9c6b8;font-size:13px;line-height:1.4}
 .lan-launch button{min-height:44px;white-space:nowrap}
 .lan-dialog[hidden],.lan-dialog [hidden],.lan-net-notice[hidden]{display:none!important}
 .lan-dialog{
  color:#ecf6ef;background:#122220;border:1px solid #577970;box-shadow:0 12px 60px #000a;
  width:min(540px,calc(100% - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));
  max-height:calc(100vh - 26px);
  max-height:calc(100dvh - 26px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));
  overflow-y:auto;overscroll-behavior:contain;padding:0
 }
 .lan-dialog::backdrop{background:#060d10c9;backdrop-filter:blur(4px)}
 .lan-dialog--fallback[open]{position:fixed;inset:0;margin:auto;z-index:20;box-shadow:0 0 0 100vmax #060d10cf}
 .lan-panel{padding:clamp(15px,4vw,25px)}
 .lan-panel-head,.lan-seat-head,.lan-panel-actions,.lan-invite-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
 .lan-panel-head h2{margin:0;font-family:var(--display,system-ui);font-size:clamp(22px,5vw,32px);font-weight:650;color:#eefdf3}
 .lan-panel .lan-close{min-width:44px;width:44px;padding:0;font-size:21px}
 .lan-lead{margin:8px 0 14px;color:#bacdc4;font-size:14px;line-height:1.55}
 .lan-dialog .lan-button{min-height:44px;padding:8px 13px;border:1px solid #4d7466;background:#223c34;color:#e9f9ef;font-weight:650}
 .lan-dialog .lan-button:not(:disabled):hover,.lan-dialog .lan-button:focus-visible,.lan-launch button:focus-visible{border-color:#a9e8bc;outline:2px solid #b1eabf;outline-offset:1px}
 .lan-dialog .lan-button-accent{background:#abedb7;border-color:#afefbc;color:#102b20}
 .lan-dialog .lan-button-danger{color:#f7c4b1;border-color:#775749;background:#342823}
 .lan-dialog .lan-button:disabled{opacity:.58}
 .lan-fields{display:grid;gap:11px;margin-top:12px}
 .lan-field{display:grid;gap:5px;min-width:0;color:#d5eadc;font-size:14px}
 .lan-dialog input{
  min-width:0;width:100%;min-height:44px;padding:8px 10px;border:1px solid #496961;border-radius:0;
  font:500 16px system-ui,sans-serif;color:#ebfaf1;background:#0d1919
 }
 .lan-dialog input:focus-visible{outline:2px solid #a8dcba;outline-offset:1px}
 .lan-dialog input::placeholder{color:#87a79a;opacity:1}
 .lan-dialog .lan-mono{font-family:var(--mono,monospace);letter-spacing:.08em}
 .lan-invite-row input{letter-spacing:0}
 .lan-invite-row button{flex:none;white-space:nowrap}
 .lan-panel-actions{margin-top:12px}
 .lan-panel-actions .lan-button{flex:1}
 .lan-status{margin:0;padding:8px 10px;min-height:38px;border-left:3px solid #547e72;background:#1b302a;color:#c9dfd4;font-size:14px;line-height:1.45}
 .lan-status[data-kind=error]{border-color:#f39787;background:#392825;color:#ffdcd2}
 .lan-status[data-kind=connected]{border-color:#9ee5a5;color:#d8f7dc}
 .lan-status[data-kind=waiting],.lan-status[data-kind=reconnecting]{border-color:#e7bb7e;color:#ffdeaf}
 .lan-seat-head{margin:18px 0 8px}
 .lan-seat-head h3,.lan-invite h3{margin:0;font-size:15px;color:#d7ecdf}
 .lan-seat-head span,.lan-seat span{color:#a6c5b6;font-size:13px}
 .lan-seats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:0;margin:0;list-style:none}
 .lan-seat{display:grid;grid-template-columns:30px minmax(0,1fr);gap:4px 8px;align-items:center;padding:8px;border:1px solid #406859;background:#20372f}
 .lan-seat .lan-seat-index{grid-row:1 / 3;display:grid;place-items:center;min-width:28px;height:28px;color:#a7dbbd;background:#162924;font:700 13px var(--mono,monospace)}
 .lan-seat strong,.lan-seat span{min-width:0;overflow-wrap:anywhere}
 .lan-seat strong{font-size:14px;line-height:1.3}
 .lan-seat.is-vacant{border-style:dashed;background:#192925}
 .lan-seat.is-vacant strong{color:#a9c1b6;font-weight:500}
 .lan-seat.is-offline span:last-child{color:#eec899}
 .lan-wait{margin:10px 0 0;color:#bad3c9;font-size:13px;line-height:1.45}
 .lan-invite{display:grid;gap:6px;margin-top:16px;padding-top:12px;border-top:1px solid #37584c;font-size:13px}
 .lan-invite .lan-help{margin:0;color:#aac4b8;line-height:1.5}
 .lan-copy-feedback{margin:0;color:#d5ecc1;min-height:1.4em;line-height:1.4}
 .lan-net-notice{
  z-index:8;position:fixed;bottom:max(12px,env(safe-area-inset-bottom,0px));left:50%;
  transform:translateX(-50%);max-width:min(460px,calc(100% - 24px));padding:9px 12px;
  border:1px solid #846c4b;background:#312b1f;color:#ffedcd;font-size:14px;pointer-events:none
 }
 @media(max-width:400px){
  .lan-launch{padding-inline:8px;gap:6px}.lan-dialog{width:calc(100% - 16px)}
  .lan-seat{grid-template-columns:24px minmax(0,1fr);gap:4px;padding:7px}
  .lan-seat .lan-seat-index{min-width:24px;height:24px}.lan-panel-actions .lan-button{padding-inline:7px}
 }

 @media(orientation:landscape) and (max-height:420px){
  .lan-dialog{width:min(740px,calc(100% - 16px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));overflow:hidden}
  .lan-panel{display:grid;grid-template-columns:minmax(0,2fr) minmax(145px,1fr);gap:5px 10px;padding:7px 11px}
  .lan-panel-head{grid-column:1/-1;grid-row:1}
  .lan-status{grid-column:2;grid-row:1;align-self:center;margin-right:47px;z-index:1}
  .lan-panel-head h2{font-size:21px}
  .lan-lead{display:none}
  .lan-status{min-height:0;padding:4px 7px;font-size:12px}
  .lan-panel>form,.lan-panel>#lanRoomView{grid-column:1}
  .lan-fields{margin:0;gap:4px}
  .lan-fields input{padding:4px 7px}
  .lan-panel>form .lan-fields{grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
  .lan-panel-actions{margin-top:4px}
  .lan-panel-actions .lan-button{padding:4px 7px}
  #lanRoomView .lan-fields{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:5px}
  #lanRoomView .lan-invite-row{gap:4px}
  #lanRoomView .lan-invite-row .lan-button{padding-inline:6px}
  .lan-seat-head{margin:4px 0 3px}
  .lan-seats{grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}
  .lan-seat{display:grid;grid-template-columns:minmax(0,1fr);gap:1px;padding:3px;text-align:center}
  .lan-seat .lan-seat-index{display:none}
  .lan-seat strong,.lan-seat span{font-size:11px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  .lan-wait{margin:3px 0 0;font-size:11px}
  .lan-panel .lan-invite{
   grid-column:2;grid-row:2;align-content:start;
   margin:0;padding:3px 0 0 8px;border-top:0;border-left:1px solid #37584c
  }
  .lan-invite .lan-invite-row{display:grid;grid-template-columns:1fr;gap:4px}
  .lan-invite h3,.lan-invite .lan-help,.lan-copy-feedback{font-size:11px;line-height:1.3}
 }
 @media(orientation:portrait) and (max-height:520px){
  .lan-panel{padding:8px}
  .lan-lead{display:none}
  .lan-status{min-height:0;padding:4px 6px;font-size:12px}
  .lan-panel>form .lan-fields{grid-template-columns:repeat(2,minmax(0,1fr));margin-top:4px}
  .lan-panel-actions,.lan-seat-head,.lan-invite{margin-top:5px}
  .lan-seats{gap:3px}
  .lan-seat{padding:4px}
  .lan-invite{padding-top:4px}
 }
 `;

 const panel = `
 <div class="lan-panel">
  <header class="lan-panel-head">
   <h2 id="lanLobbyTitle">局域网联机</h2>
   <button type="button" class="lan-button lan-close" id="lanClose" aria-label="关闭联机大厅">×</button>
  </header>
  <p class="lan-lead">同一局域网内最多四名玩家。其他玩家打开下方地址，输入房间号加入。</p>
  <p class="lan-status" id="lanLobbyStatus" role="status" aria-live="polite" data-kind="info"></p>

  <form id="lanConnectForm" novalidate>
   <div class="lan-fields">
    <label class="lan-field" for="lanPlayerName">昵称
     <input id="lanPlayerName" maxlength="16" autocomplete="nickname" placeholder="输入队员昵称">
    </label>
    <label class="lan-field" for="lanJoinCode">房间号
     <input class="lan-mono" id="lanJoinCode" maxlength="6" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="输入 6 位房间号">
    </label>
   </div>
   <div class="lan-panel-actions">
    <button type="submit" class="lan-button lan-button-accent" id="lanCreate" value="create">创建房间</button>
    <button type="submit" class="lan-button" id="lanJoin" value="join">加入房间</button>
   </div>
  </form>

  <section id="lanRoomView" hidden>
   <div class="lan-fields">
    <label class="lan-field" for="lanRoomCode">当前房间号</label>
    <div class="lan-invite-row">
     <input class="lan-mono" id="lanRoomCode" readonly>
     <button type="button" class="lan-button" id="lanCopyCode">复制房间号</button>
    </div>
   </div>
   <div class="lan-seat-head"><h3>队员</h3><span id="lanSeatCount">0 / 4</span></div>
   <ol class="lan-seats" id="lanSeatList" aria-label="房间座位"></ol>
   <p class="lan-wait" id="lanWaiting"></p>
   <div class="lan-panel-actions">
    <button type="button" class="lan-button lan-button-accent" id="lanStart">开始联机挑战</button>
    <button type="button" class="lan-button lan-button-danger" id="lanLeave">离开房间</button>
   </div>
  </section>

  <section class="lan-invite">
   <h3><label for="lanInviteAddress">设备访问地址</label></h3>
   <div class="lan-invite-row">
    <input class="lan-mono" id="lanInviteAddress" readonly inputmode="none">
    <button type="button" class="lan-button" id="lanCopyAddress">复制地址</button>
   </div>
   <p id="lanAddressHelp" class="lan-help" hidden></p>
   <p id="lanCopyFeedback" class="lan-copy-feedback" role="status"></p>
  </section>
 </div>
 `;

 function rememberedName() {
  try { return localStorage.getItem(NAME_KEY) || ''; }
  catch { return ''; }
 }

 function digits(value) {
  return String(value ?? '').normalize('NFKC').replace(/\D/g, '').slice(0, 6);
 }

 function mount(callbacks = {}) {
  if (mounted) return mounted;

  const office = document.getElementById('officeView');
  if (!office) return null;

  const themeStyle = document.createElement('style');
  themeStyle.textContent = styles;
  document.head.append(themeStyle);
  const launcher = document.createElement('div');
  launcher.className = 'lan-launch';
  launcher.innerHTML = '<p>同一局域网 · 最多 4 人</p><button class="quiet" id="lanOfficeButton" type="button" aria-haspopup="dialog">局域网联机</button>';
  const officeRoom = office.querySelector('.office-stage-wrap, .office-room');
  if (officeRoom) officeRoom.after(launcher);
  else office.append(launcher);

  const dialog = document.createElement('dialog');
  dialog.id = 'lanLobbyDialog';
  dialog.className = 'lan-dialog';
  dialog.setAttribute('aria-labelledby', 'lanLobbyTitle');
  dialog.hidden = true;
  dialog.innerHTML = panel;
  document.body.append(dialog);

  const notice = document.createElement('div');
  notice.className = 'lan-net-notice';
  notice.id = 'lanNetNotice';
  notice.setAttribute('role','status');
  notice.hidden = true;
  document.body.append(notice);

  const $ = id => dialog.querySelector('#' + id);
  const trigger = launcher.querySelector('button');
  const connect = $('lanConnectForm');
  const nameInput = $('lanPlayerName');
  const joinInput = $('lanJoinCode');
  const codeInput = $('lanRoomCode');
  const inviteInput = $('lanInviteAddress');
  const start = $('lanStart');
  const leave = $('lanLeave');
  let lobby = null;
  let busy = false;
  let statusKind = 'info';
  let focusBefore;
  let noticeTimer;

  function setStatus(message, options = {}) {
   const kind = typeof options === 'string' ? options : options?.kind;
   statusKind = statusKinds.has(kind) ? kind : 'info';
   const status = $('lanLobbyStatus');
   status.dataset.kind = statusKind;
   status.textContent = message || (lobby ? '已加入房间。' : '可以创建或加入房间。');
   syncControls();
  }

  function ownsRoom() {
   return Boolean(lobby && lobby.hostId != null && lobby.selfId != null && String(lobby.hostId) === String(lobby.selfId));
  }

  function syncControls() {
   const reconnecting = statusKind === 'reconnecting';
   nameInput.disabled = busy;
   joinInput.disabled = busy;
   $('lanCreate').disabled = busy;
   $('lanJoin').disabled = busy;
   start.hidden = !ownsRoom();
   start.disabled = busy || reconnecting || Boolean(lobby?.started);
   leave.disabled = busy && !reconnecting;
  }

  function setBusy(value, message) {
   busy = Boolean(value);
   dialog.setAttribute('aria-busy', String(busy));
   if (message) setStatus(message, {kind:'waiting'});
   syncControls();
  }

  function setAddress(url) {
   const address = String(url || window.location.origin);
   inviteInput.value = address;
   const hint = $('lanAddressHelp');
   let loopback = false;
   try { loopback = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i.test(new URL(address).hostname); }
   catch {}
   hint.hidden = !loopback;
   hint.textContent = loopback ? '这是本机地址。其他设备需打开服务终端显示的局域网地址。' : '';
  }

  function updateSeats(players) {
   const list = $('lanSeatList');
   list.replaceChildren();
   $('lanSeatCount').textContent = players.filter(Boolean).length + ' / ' + ROOM_SIZE;
   for (let i = 0; i < ROOM_SIZE; i++) {
    const member = players[i];
    const seat = document.createElement('li');
    seat.className = 'lan-seat';
    const index = document.createElement('span');
    index.className = 'lan-seat-index';
    index.textContent = String(i + 1).padStart(2, '0');
    index.setAttribute('aria-hidden', 'true');
    const nickname = document.createElement('strong');
    const state = document.createElement('span');
    nickname.textContent = member ? String(member.name || '维修员') : '空位';
    if (!member) {
     seat.classList.add('is-vacant');
     state.textContent = '等待加入';
    } else {
     const host = lobby.hostId != null && String(member.id) === String(lobby.hostId);
     const self = lobby.selfId != null && String(member.id) === String(lobby.selfId);
     const labels = [];
     if (host) labels.push('房主');
     if (self) labels.push('你');
     if (member.connected === false) {
      seat.classList.add('is-offline');
      labels.push('离线');
     } else labels.push('在线');
     state.textContent = labels.join(' · ');
    }
    seat.append(index,nickname,state);
    list.append(seat);
   }
  }

  function setLobby(value) {
   lobby = value ? {
    ...value,
    code:digits(value.code),
    players:Array.isArray(value.players) ? value.players.slice(0, ROOM_SIZE) : []
   } : null;
   connect.hidden = Boolean(lobby);
   $('lanRoomView').hidden = !lobby;
   if (lobby) {
    codeInput.value = lobby.code;
    updateSeats(lobby.players);
    $('lanWaiting').textContent = lobby.started ? '挑战已开始。' : ownsRoom()
     ? '分享地址和房间号，确认队员后开始挑战。'
     : '已加入房间，等待房主开始挑战。';
    setStatus(lobby.started ? '联机挑战已开始。' : '房间已连接。', {kind:lobby.started?'connected':'waiting'});
   } else {
    codeInput.value = '';
    setStatus('可以创建或加入房间。');
   }
   syncControls();
  }

  function setNotice(message, {timeout=0} = {}) {
   window.clearTimeout(noticeTimer);
   notice.textContent = message || '';
   notice.hidden = !message;
   if (message && timeout > 0) noticeTimer = window.setTimeout(() => setNotice(''), timeout);
  }

  function open() {
   if (dialog.open) return;
   focusBefore = document.activeElement;
   dialog.hidden = false;
   if (typeof dialog.showModal === 'function') dialog.showModal();
   else {
    dialog.setAttribute('open','');
    dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('role','dialog');
    dialog.classList.add('lan-dialog--fallback');
   }
   (lobby || busy || window.matchMedia?.('(pointer:coarse)').matches ? $('lanClose') : nameInput).focus({preventScroll:true});
  }

  function close() {
   if (dialog.open && typeof dialog.close === 'function') dialog.close();
   else dialog.removeAttribute('open');
   dialog.hidden = true;
   $('lanCopyFeedback').textContent = '';
   focusBefore?.focus?.({preventScroll:true});
  }

  async function copyField(field, label) {
   const value = field.value;
   if (!value) return;
   const feedback = $('lanCopyFeedback');
   try {
    if (navigator.clipboard?.writeText) {
     await navigator.clipboard.writeText(value);
     feedback.textContent = '已复制' + label + '。';
     return;
    }
   } catch {}
   field.focus({preventScroll:true});
   field.select();
   try { field.setSelectionRange(0, value.length); } catch {}
   let copied = false;
   try { copied = typeof document.execCommand === 'function' && document.execCommand('copy'); }
   catch {}
   feedback.textContent = copied ? '已复制' + label + '。' : '请长按已选中的内容，选择复制' + label + '。';
  }

  async function run(action,args,pending) {
   const callback = callbacks[action];
   if (typeof callback !== 'function') return;
   setBusy(true,pending);
   try {
    await callback(...args);
   } catch(error) {
    setStatus(error?.message || '连接失败，请再试一次。', {kind:'error'});
   } finally {
    setBusy(false);
   }
  }

  trigger.addEventListener('click',open);
  $('lanClose').addEventListener('click',close);
  dialog.addEventListener('cancel',event => { event.preventDefault();close(); });
  dialog.addEventListener('keydown',event => {
   event.stopPropagation();
   if (event.key==='Escape'&&dialog.classList.contains('lan-dialog--fallback')) close();
  });
  joinInput.addEventListener('input',() => { joinInput.value = digits(joinInput.value); });
  connect.addEventListener('submit',event => {
   event.preventDefault();
   if (busy) return;
   const playerName = Array.from(nameInput.value.trim()).slice(0, 16).join('');
   if (!playerName) {
    setStatus('请填写昵称。',{kind:'error'});
    nameInput.focus();
    return;
   }
   const joining = event.submitter?.value === 'join' || document.activeElement === joinInput;
   const code = digits(joinInput.value);
   if (joining && code.length !== 6) {
    setStatus('请输入 6 位房间号。',{kind:'error'});
    joinInput.focus();
    return;
   }
   try { localStorage.setItem(NAME_KEY, playerName); } catch {}
   if (joining) run('onJoin',[code,playerName],'正在加入房间…');
   else run('onCreate',[playerName],'正在创建房间…');
  });
  $('lanCopyCode').addEventListener('click',() => copyField(codeInput,'房间号'));
  $('lanCopyAddress').addEventListener('click',() => copyField(inviteInput,'地址'));
  start.addEventListener('click',() => {
   if (!start.disabled && ownsRoom()) run('onStart',[],'正在准备挑战…');
  });
  leave.addEventListener('click',() => {
   if (!leave.disabled) run('onLeave',[],'正在离开房间…');
  });

  nameInput.value = rememberedName();
  setAddress();
  setLobby(null);
  mounted = {open,close,setLobby,setStatus,setBusy,setNotice,setAddress};
  return mounted;
 }

 window.nightshiftLanUI = {mount};
})();
