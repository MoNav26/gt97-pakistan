'use strict';
// Test-only driver: independently predicts braking distance, steers to the
// visible tangent and corrects cross-track/heading error through the normal
// gamepad input API. This is NOT bundled or used by the human player.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
module.exports=function pilot(race, context, throttleOverride) {
 const {track,player:p}=race, v=Math.max(1,p.speed/3.6), n=track.N;
 const at=Math.floor(p.z/200), step=track.metresPerSegment;
 const curvature=(j)=>track.route?track.route.turn[(j+n)%n]/step:track.segments[(j+n)%n].curve*.014/step;
 const grip=9.81*1.27*clamp(p.eff.handling/76,.69,1.32)*(1-(race.fx.rain||0)*.18)*(1-(race.fx.dust||0)*.1);
 let safe=p.eff.topSpeed;
 for(let j=0;j<Math.ceil((v*v/15+20)/step);j+=2){
   const k=Math.abs(curvature(at+j));
   const turn=Math.sqrt(grip*.78/Math.max(.0001,k));
   safe=Math.min(safe,3.6*Math.sqrt(turn*turn+2*5.8*j*step));
 }
 if (race.handling !== 'simulation') {
   const seg = track.segments[at % n];
   const steer = clamp(-p.x * 1.45 + (seg?.curve || 0) * 0.16, -1, 1);
   const brake = throttleOverride === undefined ? clamp((p.speed - safe * 1.18) / 10, 0, 1) : 0;
   const throttle = throttleOverride === undefined ? (brake > 0.15 ? 0 : 1) : throttleOverride;
   const axes = { active: true, steer, throttle, brake };
   context.NFSPlatform.getAxes = () => axes;
   return axes;
 }
 const desired=clamp(-p.x*.28,-.27,.27);
 const yaw=curvature(at+Math.ceil(v*.11/step))*v + (desired-(p.headingErr||0))*3.5;
 const wb=clamp((p.car.dims?.[0]||4.1)*.61,1.85,3.35);
 const lock=.34/(1+Math.pow(v/12,1.28));
 const steer=clamp(Math.atan(yaw*wb/v)/lock,-1,1);
 const brake=throttleOverride===undefined?clamp((p.speed-safe)/6,0,1):0;
 const throttle=throttleOverride===undefined?clamp((safe-p.speed)/7,0,1):throttleOverride;
 const axes={active:true,steer,throttle,brake};
 context.NFSPlatform.getAxes=()=>axes;
 return axes;
};
