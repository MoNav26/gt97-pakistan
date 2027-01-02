'use strict';
// Exercise the production lobby protocol over paired, in-memory data channels.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const source=fs.readFileSync(require.resolve('../vendor/multiplayer.js'),'utf8');
const peers=new Map();
class Peer extends EventEmitter {
  constructor(name){
    super();
    this.id=typeof name==='string'?name:'guest';
    peers.set(this.id,this);
    queueMicrotask(()=>this.emit('open',this.id));
  }
  connect(name){
    const a=new EventEmitter(),b=new EventEmitter();
    a.open=b.open=true;
    a.peer=name;
    b.peer=this.id;
    a.send=m=>b.emit('data',structuredClone(m));
    b.send=m=>a.emit('data',structuredClone(m));
    a.close=b.close=()=>{};
    queueMicrotask(()=>{peers.get(name).emit('connection',b);a.emit('open');});
    return a;
  }
  destroy(){peers.delete(this.id);}
}
function client(tag,version=source) {
  const window={Peer,location:{href:'https://example.invalid/'}};
  vm.runInNewContext(version,{window,URL,performance});
  const mp=window.NFSMultiplayer;
  mp.saveName(tag);
  mp.configure({onStartRace:opts=>{mp.match=opts;}});
  return mp;
}
(async()=>{
  const host=client('Axle'), guest=client('Boost');
  host.createLobby('swift',1,3,2);
  await Promise.resolve();
  guest.joinLobby(host.getSnapshot().code,'civic96',0);
  await new Promise(setImmediate);
  assert.equal(host.getSnapshot().players.length,2);
  for(const first of [host,guest]){
    host.startMatch();
    const second=first===host?guest:host;
    const seed=host.match.seed;
    assert.ok(Number.isInteger(seed));
    assert.equal(seed,guest.match.seed);
    assert.equal(guest.match.players[0].name,'Axle');
    let started=false;
    const ready=first.gridReady(seed).then(()=>{started=true;});
    await Promise.resolve();
    assert.equal(started,false);
    await Promise.all([ready,second.gridReady(seed)]);
    assert.equal(started,true);
  }
  host.startMatch();
  guest.sendRaceState({z:123,x:.4,speed:85,lap:0,steer:.25,drift:.12,bodyYaw:1.2},true);
  assert.equal(host.getRemoteState(guest.match.myId).heading,.54,'world heading survives packet');
  const ready=host.gridReady(host.match.seed);
  guest.leaveLobby();
  await ready;
  host.leaveLobby();
  const oldSource=source.replace("const HANDLING_PROTOCOL = 'steer1-rails1-drift2'","const HANDLING_PROTOCOL = 'steer1-rails1'");
  for(const swapped of [false,true]){
    const h=client('Host',swapped?oldSource:source), guest2=client('Other',swapped?source:oldSource);
    h.createLobby('swift',1,3,2);await Promise.resolve();
    guest2.joinLobby(h.getSnapshot().code,'civic96',0);await new Promise(setImmediate);
    assert.equal(h.getSnapshot().players.length,1,'incompatible handling cannot enter lobby');
    assert.match(guest2.getSnapshot().errorMsg,/Different handling/);
    h.leaveLobby();guest2.leaveLobby();
  }
  clearTimeout(timeout);
  console.log('Shared grid seed, both load orders and departure passed');
})();
const timeout=setTimeout(()=>{throw Error('Grid barrier failed to release');},3000);
