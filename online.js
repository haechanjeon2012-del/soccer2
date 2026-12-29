/* GitHub Pages용 온라인: Supabase 로그인, 저장/불러오기, 실시간 방 */
(() => {
  const cfg = window.CSC_CONFIG || {};
  let sb = null, user = null, note = '', problem = '';
  const redraw = () => { if ($('home').style.display !== 'none' && tab === 7) home(); };
  const base = online;
  online = function () {
    if (problem) return card(problem + '<br>싱글 플레이(일정·친선)는 그대로 할 수 있어요.');
    if (!sb) return card('서버에 연결하는 중이에요…');
    const msg = note ? card(note) : '';
    if (!user) return msg + card('로그인<br><input id="em" type="email" placeholder="이메일"><br>' +
      '<input id="pw" type="password" placeholder="비밀번호 (6자 이상)"><br>' +
      chip('acc', 'in', '로그인', 1) + chip('acc', 'up', '회원가입'));
    return msg + card('로그인됨<br>' + chip('acc', 'save', '서버에 저장') + chip('acc', 'load', '서버에서 불러오기') + chip('acc', 'out', '로그아웃')) + base();
  };
  const prev = $('home').onclick;
  $('home').onclick = async e => {
    const a = e.target.dataset && e.target.dataset.acc;
    if (!a) return prev(e);
    try {
      if (a === 'in' || a === 'up') {
        const cred = { email: $('em').value.trim(), password: $('pw').value };
        const r = a === 'in' ? await sb.auth.signInWithPassword(cred) : await sb.auth.signUp(cred);
        if (r.error) throw r.error;
        user = r.data.session ? r.data.user : null;
        note = user ? '' : '확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인하세요.';
      } else if (a === 'out') {
        if (net) quit();
        await sb.auth.signOut(); user = null; note = '';
      } else if (a === 'save') {
        const r = await sb.from('saves').upsert({ user_id: user.id, data: L, updated_at: new Date().toISOString() });
        if (r.error) throw r.error;
        note = '서버에 저장했어요.';
      } else if (a === 'load') {
        const r = await sb.from('saves').select('data').eq('user_id', user.id).maybeSingle();
        if (r.error) throw r.error;
        if (!r.data) note = '저장된 데이터가 없어요.';
        else { L = r.data.data; keep(); note = '불러왔어요.'; }
      }
    } catch (err) { note = '실패: ' + (err.message || '연결할 수 없어요'); }
    home();
  };
  const api = {
    join: name => new Promise((ok, fail) => {
      const ch = sb.channel(name, { config: { broadcast: { self: false } } });
      const id = Math.random().toString(36).slice(2), state = {}, peers = new Map(), watchers = [];
      const changed = () => watchers.forEach(f => f());
      const send = () => ch.send({ type: 'broadcast', event: 's', payload: { id, p: state } });
      let beat = null, done = false;
      const room = {
        presence: o => { Object.assign(state, o); send(); },
        peers: () => [...peers.values()],
        onPeers: f => watchers.push(f),
        leave: () => { clearInterval(beat); ch.send({ type: 'broadcast', event: 'bye', payload: { id } }); sb.removeChannel(ch); }
      };
      ch.on('broadcast', { event: 's' }, ({ payload }) => {
        const fresh = !peers.has(payload.id), old = JSON.stringify(peers.get(payload.id)?.presence.tac);
        peers.set(payload.id, { sameTab: false, presence: payload.p, at: Date.now() });
        if (fresh) { send(); changed(); } else if (old !== JSON.stringify(payload.p.tac)) changed();
      });
      ch.on('broadcast', { event: 'bye' }, ({ payload }) => { if (peers.delete(payload.id)) changed(); });
      ch.subscribe(status => {
        if (status === 'SUBSCRIBED' && !done) {
          done = true;
          beat = setInterval(() => {
            send();
            for (const [k, v] of peers) if (Date.now() - v.at > 5000) { peers.delete(k); changed(); }
          }, 1000);
          ok(room);
        } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !done) {
          done = true; sb.removeChannel(ch); fail(new Error(status));
        }
      });
    })
  };
  if (!cfg.url || !cfg.anonKey) { problem = '온라인 서버가 아직 설정되지 않았어요 (config.js).'; return; }
  const tag = document.createElement('script');
  tag.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  tag.onerror = () => { problem = '서버에 연결하지 못했어요.'; redraw(); };
  tag.onload = async () => {
    try {
      sb = window.supabase.createClient(cfg.url, cfg.anonKey, { realtime: { params: { eventsPerSecond: 20 } } });
      const r = await sb.auth.getSession();
      user = r.data.session?.user || null;
      roomApi = api;
    } catch (e) { sb = null; problem = '서버에 연결하지 못했어요.'; }
    redraw();
  };
  document.head.appendChild(tag);
})();
