(() => {
'use strict';

const engine = window.nightshiftEngine;
if (!engine || !window.nightshiftLanUI) return;

const version = 1;
const interval = 50;
const idleInput = { x: 0, y: 0, angle: 0, fire: false };
const actions = new Set(['dash', 'interact']);
const playerInput = new Map();
let membership = null;
let lobby = null;
let stream = null;
let connected = false;
let publishing = false;
let sending = false;
let resetting = false;
let nextPacketAt = 0;
let guestPaused = false;
let snapshot = null;
let worldKey = '';
let hudKey = '';
let overlayKey = '';

const bridge = window.nightshiftLan = {
  active: false, isHost: false, isGuest: false, guestParty: [], getParty, tick, sendAction, leave: leaveRoom,
  get name() { return lobby?.players.find(member => member.id === membership?.id)?.name || ''; }
};

const ui = window.nightshiftLanUI.mount({
  onCreate: name => joinRoom('/api/room/create', { name }),
  onJoin: (code, name) => joinRoom('/api/room/join', { code, name }),
  onStart: startRound,
  onLeave: leaveRoom
});

const style = document.createElement('style');
style.textContent = `
  #lanRoundBar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px 6px;
    color:#c8e3db;background:#142628;border:1px solid #395752;font-size:12px;line-height:1.3}
  #lanRoundBar span{min-width:0;overflow-wrap:anywhere}
  #lanRoundBar button{flex:none;padding:4px 8px;min-height:30px}
  .lan-guest .battle-supplies,.lan-guest :is(#bag,#touchBag,#touchSupply,#touchSkill){display:none}
  .touch-mode.mobile-battle #lanRoundBar{position:absolute;z-index:3;top:48px;right:9px;
    background:#112226df;padding:2px 5px;max-width:38%;font-size:10px}
  .touch-mode.mobile-battle #lanRoundBar button{min-height:32px}
`;
document.head.append(style);
const bar = document.createElement('div');
bar.id = 'lanRoundBar';
bar.hidden = true;
bar.innerHTML = '<span id="lanRoundStatus"></span><button class="quiet" type="button" id="lanLeaveRound">离开</button>';
$('gameLayout').querySelector('.machine').prepend(bar);
$('lanLeaveRound').onclick = leaveRoom;

if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  fetch('/api/info').then(response => response.json()).then(info => {
    if (info.addresses?.length) ui.setAddress(info.addresses[0]);
  }).catch(() => {});
}

async function request(path, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), signal: controller.signal
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || '请求失败，请重试。');
    return body;
  } finally {
    clearTimeout(timer);
  }
}

function showLobby(next) {
  lobby = next;
  ui.setLobby(next && membership ? { ...next, selfId: membership.id } : null);
  paintBar();
}

function paintBar() {
  bar.hidden = !bridge.active || !membership;
  const count = lobby?.players.filter(member => member.connected !== false).length || 1;
  $('lanRoundStatus').textContent = membership
    ? `房间 ${membership.code} · ${count}/4${connected ? '' : ' · 重连中'}` : '';
}

async function joinRoom(path, body) {
  if (membership) return;
  ui.setBusy(true);
  try {
    const joined = await request(path, body);
    membership = { id: joined.id, token: joined.token, code: joined.code };
    bridge.isHost = joined.id === joined.hostId;
    bridge.isGuest = !bridge.isHost;
    showLobby(joined);
    ui.setStatus('正在连接房间…', { kind: 'waiting' });
    connect();
  } catch (error) {
    ui.setStatus(error.message || '暂时无法连接房间服务。', { kind: 'error' });
  } finally {
    ui.setBusy(false);
  }
}

function connect() {
  const current = new EventSource(`/api/events?token=${encodeURIComponent(membership.token)}`);
  stream = current;
  const handle = (type, callback) => current.addEventListener(type, event => {
    if (stream !== current) return;
    try { callback(JSON.parse(event.data)); } catch (error) { console.error('LAN', type, error); }
  });
  current.onopen = () => {
    if (stream !== current) return;
    connected = true;
    ui.setStatus('已连接房间', { kind: 'connected' });
    paintBar();
  };
  current.onerror = () => {
    if (stream !== current) return;
    connected = false;
    ui.setStatus('连接中断，正在重连…', { kind: 'reconnecting' });
    paintBar();
    if (bridge.active && bridge.isGuest) presentGuest();
    if (current.readyState === EventSource.CLOSED) closeWithMessage('房间连接已结束，请重新加入。');
  };
  handle('lobby', next => {
    showLobby(next);
    if (bridge.isGuest && next.started && !bridge.active) {
      openRound();
      presentGuest();
    } else if (bridge.isGuest && !next.started && bridge.active) {
      returnToLobby();
    }
  });
  handle('input', ({ id, input }) => {
    if (!bridge.active || !bridge.isHost || !input) return;
    if (actions.has(input.action)) {
      engine.remoteAction(id, input.action);
      return;
    }
    const finite = (value, limit) => Number.isFinite(value) ? clamp(value, -limit, limit) : 0;
    playerInput.set(id, { at: performance.now(), input: {
      x: finite(input.x, 1), y: finite(input.y, 1), angle: finite(input.angle, Math.PI), fire: input.fire === true
    } });
  });
  handle('state', state => {
    if (!bridge.active || !bridge.isGuest || state.version !== version || !state.player) return;
    snapshot = state;
    presentGuest();
  });
  handle('closed', ({ message }) => closeWithMessage(message || '房间已关闭。'));
}

function openRound() {
  bridge.active = true;
  nextPacketAt = 0;
  engine.beginCoop();
  document.body.classList.toggle('lan-guest', bridge.isGuest);
  ui.close();
  paintBar();
}

async function startRound() {
  if (!membership || !bridge.isHost || bridge.active) return;
  ui.setBusy(true);
  try {
    await request('/api/start', { token: membership.token, started: true });
    openRound();
    showThemePicker();
  } catch (error) {
    ui.setStatus(error.message || '无法开始本局。', { kind: 'error' });
  } finally {
    ui.setBusy(false);
  }
}

function closeRound() {
  const wasActive = bridge.active;
  bridge.active = false;
  bridge.guestParty = [];
  document.body.classList.remove('lan-guest');
  snapshot = null;
  guestPaused = false;
  worldKey = hudKey = overlayKey = '';
  playerInput.clear();
  if (wasActive) engine.leaveCoop();
  paintBar();
}

function returnToLobby() {
  closeRound();
  ui.open();
  ui.setStatus('已返回房间，可以开始下一局。', { kind: 'connected' });
}

function closeWithMessage(message) {
  stream?.close();
  stream = null;
  membership = null;
  connected = false;
  closeRound();
  bridge.isHost = bridge.isGuest = false;
  showLobby(null);
  ui.open();
  ui.setStatus(message, { kind: 'info' });
}

async function leaveRoom() {
  const token = membership?.token;
  closeWithMessage('已离开房间。');
  if (token) await request('/api/leave', { token }).catch(() => {});
}

function getParty() {
  const now = performance.now();
  return lobby?.players.filter(member => member.id !== membership?.id).map(member => {
    const sample = playerInput.get(member.id);
    const input = member.connected !== false && sample && now - sample.at < 650 ? sample.input : { ...idleInput, angle: sample?.input.angle ?? 0 };
    return { id: member.id, name: member.name, input };
  }) || [];
}

function sendAction(action) {
  if (!bridge.active || !bridge.isGuest) return false;
  if (action === 'pause') {
    guestPaused = !guestPaused;
    presentGuest();
  } else if (actions.has(action) && connected && !guestPaused && mode === 'play') {
    request('/api/input', { token: membership.token, input: { action } }).catch(() => {});
  }
  return true;
}

function tick(now) {
  if (!bridge.active || !membership || !connected || now < nextPacketAt) return;
  nextPacketAt = now + interval;
  const token = membership.token;
  if (bridge.isHost) {
    if (mode === 'menu') {
      if (resetting) return;
      resetting = true;
      request('/api/start', { token, started: false }).then(() => {
        if (membership?.token !== token) return;
        returnToLobby();
      }).catch(() => {}).finally(() => { resetting = false; });
      return;
    }
    if (publishing) return;
    publishing = true;
    request('/api/state', { token, state: packWorld() }).catch(() => {}).finally(() => { publishing = false; });
  } else if (!sending) {
    sending = true;
    const input = guestPaused ? idleInput : engine.getLocalInput();
    request('/api/input', { token, input }).catch(() => {}).finally(() => { sending = false; });
  }
}

function packPlayer(actor) {
  const { hero, weapon, bag, zone, rammed, ...stats } = actor;
  return { ...stats, hero: hero.id, colors: hero.colors, weapon: weaponId(weapon), bag: bag.map(weaponId) };
}

function packWorld() {
  return {
    version, mode, phase, room, theme: activeTheme?.tag ?? null, reading: revealQueue.length > 0,
    time: runTime, kills, shots, wave, player: packPlayer(player),
    party: engine.getPartyState().map(member => ({ id: member.id, name: member.name, player: packPlayer(member.player) })),
    modules: chosen.map(module => MODULES.indexOf(module)), enemies,
    bullets: bullets.map(({ loot, hit, ...bullet }) => bullet),
    drops: drops.map(({ weapon, ...drop }) => ({ ...drop, weapon: weapon ? weaponId(weapon) : null })),
    silverDrops, effects: effects.slice(-50), particles: particles.slice(-75)
  };
}

function unpackPlayer(actor) {
  const hero = HEROES.find(candidate => candidate.id === actor.hero) || HEROES[0];
  return {
    ...actor, hero: { ...hero, colors: actor.colors || hero.colors },
    weapon: weaponById(actor.weapon) || WEAPONS[0], bag: actor.bag.map(weaponById).filter(Boolean)
  };
}

function presentGuest() {
  if (!bridge.active || !bridge.isGuest) return;
  const host = lobby?.players.find(member => member.id === lobby.hostId);
  const state = snapshot;
  const local = state?.party.find(member => member.id === membership.id);
  if (state) {
    const selectedTheme = THEMES.find(theme => theme.tag === state.theme);
    const key = `${state.theme}/${state.room}`;
    if (key !== worldKey) {
      worldKey = key;
      activeTheme = selectedTheme || null;
      rooms = selectedTheme?.rooms || [];
      room = state.room;
      map = room < 0 ? dock : rooms[room] || core;
      backdrop = makeBackdrop(map);
    }
    if (local) player = unpackPlayer(local.player);
    bridge.guestParty = [
      { id: lobby?.hostId, name: host?.name || '房主', player: unpackPlayer(state.player) },
      ...state.party.filter(member => member.id !== membership.id).map(member => ({ ...member, player: unpackPlayer(member.player) }))
    ];
    phase = state.phase;
    runTime = state.time;
    kills = state.kills;
    shots = state.shots;
    wave = state.wave;
    enemies = state.enemies;
    bullets = state.bullets;
    drops = state.drops.map(drop => ({ ...drop, weapon: weaponById(drop.weapon) }));
    silverDrops = state.silverDrops;
    effects = state.effects;
    particles = state.particles;
    chosen = state.modules.map(index => MODULES[index]).filter(Boolean);
  } else if (!backdrop) {
    backdrop = makeBackdrop(dock);
  }

  const notice = !connected ? ['连接已中断', '正在重连，连接恢复后将继续同步。']
    : guestPaused ? ['联机菜单', '队友的战斗仍在继续。']
    : !state || state.mode === 'select' ? ['等待出发', '房主正在选择地图。']
    : state.reading ? ['等待房主', '房主正在查看档案。']
    : state.mode === 'loadout' ? ['战前配装', '等待房主确认装备。']
    : state.mode === 'upgrade' ? ['房间已清理', '等待房主选择检修模块。']
    : state.mode === 'win' ? ['团队通关', '房主返回办公室后，可以在房间再开一局。']
    : state.mode === 'loss' ? ['团队检修中断', '房主返回办公室后，可以在房间再开一局。']
    : state.mode === 'pause' || state.mode === 'bag' ? ['房主已暂停', '等房主继续后，队伍会返回战斗。']
    : !local ? ['正在进入战斗', '正在同步维修员位置。']
    : local.player.hp <= 0 ? ['维修员倒下', '队友进入下一关后，你会重新出战。']
    : null;
  const playable = !notice && state.mode === 'play';
  mode = playable ? 'play' : 'pause';
  const nextOverlay = notice ? `${guestPaused}/${notice[0]}` : '';
  if (!playable && nextOverlay !== overlayKey) {
    keys.clear();
    mouse.held = false;
    const menu = $('menu');
    menu.className = 'menu compact';
    menu.innerHTML = '<h2></h2><p></p><button type="button" class="primary" id="lanResumeGuest">返回战斗</button><button type="button" class="quiet loadout-back" id="lanLeaveGuest">离开房间</button>';
    menu.querySelector('h2').textContent = notice[0];
    menu.querySelector('p').textContent = notice[1];
    $('lanResumeGuest').hidden = !guestPaused;
    $('lanResumeGuest').onclick = () => sendAction('pause');
    $('lanLeaveGuest').onclick = leaveRoom;
  }
  overlayKey = nextOverlay;
  $('shade').hidden = playable;
  const nextHud = `${worldKey}/${phase}/${mode}/${player.hp}/${player.weapon.name}/${kills}/${wave.number}/${wave.left}`;
  if (hudKey !== nextHud) {
    hudKey = nextHud;
    updateHUD();
  }
}
})();
