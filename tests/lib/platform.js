// A small in-memory stand-in for the claude.ai platform, shared by several page windows,
// so one test can play the owner and a candidate on two "accounts" at once.
// It enforces db access rules the way the platform documents them (levels view < interact < admin < owner,
// per-path rules with {self}, private data/users/<id>/), so a rule mistake shows up here too.
// It is a model of the documented behaviour, not the platform itself: real verification still needs two accounts.
const LEVEL = {view: 0, interact: 1, admin: 2, owner: 3};

function createBackend({rules = []} = {}) {
  const docs = new Map();         // path -> body
  const listeners = new Set();    // {kind, path, query, fire}
  const peers = new Map();        // peer -> {peer, by, presence, kind, owner}
  const peerWatchers = new Set(); // {peerId, fn}
  let peerSeq = 0;

  const segs = p => p.split('/');
  const parentOf = p => segs(p).slice(0, -1).join('/');

  function effective(path, who) {
    const s = segs(path);
    if (s[0] === 'data' && s[1] === 'users' && s.length >= 3) {
      if (s[2] !== who.uid) return {read: false, write: false};
      return {read: true, write: LEVEL[who.level] >= LEVEL.interact};
    }
    let read = 'view', write = 'interact';
    const applicable = rules
      .map(r => ({...r, p: r.path.replace('{self}', who.uid || '\u0000')}))
      .filter(r => r.p === '' || path === r.p || path.startsWith(r.p + '/'))
      .sort((a, b) => a.p.length - b.p.length);
    for (const r of applicable) {
      if (r.read) read = r.read;
      if (r.write) write = r.write;
    }
    const ok = lv => lv !== 'self' && LEVEL[who.level] >= LEVEL[lv];
    return {read: ok(read), write: ok(write)};
  }

  function snapOf(path, who) {
    const vis = docs.has(path) && effective(path, who).read;
    const body = vis ? JSON.parse(JSON.stringify(docs.get(path))) : undefined;
    return {id: segs(path).pop(), exists: !!vis, data: () => body, metadata: {fromCache: false, hasPendingWrites: false}};
  }
  function querySnap(coll, q, who) {
    const n = segs(coll).length + 1;
    let list = [...docs.keys()].filter(p => segs(p).length === n && parentOf(p) === coll && effective(p, who).read).map(p => snapOf(p, who));
    for (const [f, op, v] of q.where) list = list.filter(d => op === '==' ? d.data()[f] === v : true);
    if (q.order) { const [f, dir] = q.order; list.sort((a, b) => ((a.data()[f] > b.data()[f]) - (a.data()[f] < b.data()[f])) * (dir === 'desc' ? -1 : 1)) }
    else list.sort((a, b) => a.id < b.id ? -1 : 1);
    if (q.limit) list = list.slice(0, q.limit);
    return {docs: list, size: list.length, empty: !list.length, docChanges: () => [], metadata: {fromCache: false, hasPendingWrites: false}};
  }
  const notify = () => setTimeout(() => { for (const l of [...listeners]) l.fire() }, 0);

  function dbFor(who) {
    const bad = () => Promise.reject({code: 'invalid_argument', message: 'not allowed or bad path'});
    const write = (path, fn) => {
      if (segs(path).length % 2) return bad();
      if (!effective(path, who).write) return bad();
      fn(); notify(); return Promise.resolve();
    };
    function docRef(path) {
      if (segs(path).length % 2) throw new TypeError('document path needs an even number of segments: ' + path);
      return {
        id: segs(path).pop(), path,
        get: () => Promise.resolve(snapOf(path, who)),
        set: data => write(path, () => docs.set(path, JSON.parse(JSON.stringify(data)))),
        update: data => docs.has(path) ? write(path, () => docs.set(path, {...docs.get(path), ...JSON.parse(JSON.stringify(data))})) : bad(),
        delete: () => write(path, () => docs.delete(path)),
        onSnapshot(next, err) {
          const l = {fire: () => next(snapOf(path, who))}; listeners.add(l); setTimeout(l.fire, 0);
          return () => listeners.delete(l);
        },
        collection: sub => collRef(path + '/' + sub),
      };
    }
    function collRef(path, q = {where: [], order: null, limit: 0}) {
      if (segs(path).length % 2 === 0) throw new TypeError('collection path needs an odd number of segments: ' + path);
      const api = {
        path,
        doc: id => docRef(path + '/' + (id || Math.random().toString(36).slice(2))),
        add: async data => { const r = api.doc(); await r.set(data); return r },
        where: (f, op, v) => collRef(path, {...q, where: [...q.where, [f, op, v]]}),
        orderBy: (f, dir) => collRef(path, {...q, order: [f, dir || 'asc']}),
        limit: n => collRef(path, {...q, limit: n}),
        get: () => Promise.resolve(querySnap(path, q, who)),
        onSnapshot(next, err) {
          // backend.snapDelay(path, who) -> ms lets a test model a collection that loads slowly on one device
          const hold = Date.now() + (backend.snapDelay ? backend.snapDelay(path, who) || 0 : 0);
          const l = {fire: () => { if (Date.now() >= hold) next(querySnap(path, q, who)) }};
          listeners.add(l); setTimeout(l.fire, Math.max(0, hold - Date.now()) + 1);
          return () => listeners.delete(l);
        },
      };
      return api;
    }
    return {doc: docRef, collection: collRef};
  }

  function userFor(who) {
    return {
      id: async () => who.uid, isOwner: async () => who.level === 'owner', canEdit: async () => LEVEL[who.level] >= LEVEL.admin,
      can: async () => null, me: async () => ({id: who.uid, name: who.name || '', isOwner: who.level === 'owner'}),
      profiles: async ids => Object.fromEntries([].concat(ids).map(id => [id, {id, name: (backend.names[id] || ''), avatarUrl: '', color: '#888', isMe: id === who.uid, guest: false, roles: null, email: null}])),
    };
  }

  function roomFor(who) {
    const me = {peer: 'p' + (++peerSeq), by: who.anon ? null : who.uid, presence: {}, kind: 'viewer', iso: !!who.isolated};   // anon: the platform did not vouch for this sender; isolated: the room puts this viewer with nobody
    peers.set(me.peer, me);
    // every receiver sees peers from its own side (isMe / sameTab are relative to the receiver)
    const viewFor = (rx, p) => ({peer: p.peer, by: p.by, isMe: p.by !== null && p.by === rx.by, sameTab: p.peer === rx.peer, kind: p.kind, guest: false, presence: Object.freeze({...p.presence}), updatedAt: Date.now()});
    const allFor = rx => [...peers.values()].filter(p => p === rx || (!p.iso && !rx.iso)).map(p => viewFor(rx, p));
    const all = () => allFor(me);
    const broadcast = (changed, joined) => setTimeout(() => {
      for (const w of [...peerWatchers]) { if (w.rx !== changed && (w.rx.iso || changed.iso)) continue; const v = viewFor(w.rx, changed); w.fn({peers: allFor(w.rx), joined: joined ? [v] : [], left: [], updated: joined ? [] : [v]}) }
    }, 0);
    broadcast(me, true);
    return {
      presence(patch) { for (const [k, v] of Object.entries(patch)) { if (v === null) delete me.presence[k]; else me.presence[k] = JSON.parse(JSON.stringify(v)) } broadcast(me, false); return Promise.resolve() },
      peers: all,
      onPeers(fn) { const w = {fn, rx: me}; peerWatchers.add(w); setTimeout(() => fn({peers: all(), joined: all(), left: [], updated: []}), 0); return () => peerWatchers.delete(w) },
      connected: () => true,
      onConnection(fn) { setTimeout(() => fn(true), 0); return () => {} },
      emit: () => Promise.reject({code: 'not_permitted', message: 'topics are admin-only in this fake'}),
      on: () => () => {},
    };
  }

  const backend = {docs, names: {}, effective, dbFor, userFor, roomFor,
    readableBy: who => [...docs.keys()].filter(p => effective(p, who).read).map(p => [p, docs.get(p)])};
  return backend;
}

module.exports = {createBackend};
