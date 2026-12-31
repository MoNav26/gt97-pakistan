'use strict';
const assert=require('node:assert/strict');
let pads=[],screen='splash',pauses=0,clock=1000;
Object.defineProperty(global,'navigator',{configurable:true,value:{getGamepads:()=>pads}});
global.NFS_GAME={get screen(){return screen},togglePause(){pauses++;screen='pause';}};
const realNow=Date.now;Date.now=()=>clock;
const p=require('../vendor/nfs-platform.js');
function device(mapping='standard',n=17){return {id:'Test USB pad',connected:true,mapping,axes:[0,0,0,0],buttons:Array.from({length:n},()=>({value:0,pressed:false}))};}
function press(d,i,value=1){d.buttons[i]={value,pressed:value>.5};}
const d=device();pads=[d];
p.pollGamepad();assert.equal(p.padInfo().layout,'standard');assert.equal(p.getAxes().active,false);
press(d,0);assert.equal(p.getMenuButtons().confirm,true);assert.equal(p.getMenuButtons().confirm,false,'held confirm must not repeat');
press(d,0,0);p.pollGamepad();d.axes[1]=-.9;assert.equal(p.getMenuButtons().up,true);assert.equal(p.getMenuButtons().up,false);clock+=350;assert.equal(p.getMenuButtons().up,true);d.axes[1]=0;p.pollGamepad();
screen='race';d.axes[2]=.82;const gaze=p.getAxes();assert.ok(gaze.lookX>.55);assert.equal(gaze.steer,0);assert.equal(gaze.active,false,'looking must not take over driving inputs');assert.equal(p.getLookX(),gaze.lookX);d.axes[2]=.08;assert.equal(p.getAxes().lookX,0);d.axes[2]=-.9;assert.ok(p.getAxes().lookX<-.68);screen='garage';assert.equal(p.getAxes().lookX,0);screen='race';d.axes[2]=0;
d.axes[0]=.6;press(d,7,.65);press(d,6,.2);press(d,4);press(d,1);const a=p.getAxes();assert.ok(a.steer>0&&a.steer<.6);assert.equal(a.throttle,.65);assert.equal(a.brake,.2);assert.ok(a.nitro&&a.handbrake);
press(d,9);assert.equal(p.getButtons().pause,true);assert.equal(p.getButtons().pause,false);press(d,12);assert.equal(p.getButtons().musicNext,true);press(d,13);assert.equal(p.getButtons().musicPrev,true);press(d,11);assert.equal(p.getButtons().musicToggle,true);
pads=[];assert.equal(p.getAxes().connected,false);assert.equal(pauses,1,'disconnect pauses race safely');assert.equal(p.getAxes().active,false);
screen='race';const g=device('',12);g.id='Generic USB 12-button';pads=[g];press(g,1,.7);press(g,0,.35);press(g,2);assert.equal(p.padInfo().layout,'usb12');assert.equal(p.getAxes().throttle,.7);assert.equal(p.getAxes().brake,.35);assert.ok(p.getAxes().handbrake);
const h=device('',8);h.id='Generic USB 8-button';pads=[h];press(h,0,.55);press(h,1,.3);press(h,3);assert.equal(p.padInfo().layout,'usb8');assert.equal(p.getAxes().throttle,.55);assert.equal(p.getAxes().brake,.3);assert.ok(p.getAxes().nitro);
p.set('padLayout','standard');assert.equal(p.padInfo().layout,'standard');p.set('padLayout','auto');p.set('deadzone',.3);h.axes[0]=.21;assert.equal(p.getAxes().steer,0);
Date.now=realNow;console.log('Standard and generic USB mapping, analog controls, menu edges, transport and disconnect safety passed');
