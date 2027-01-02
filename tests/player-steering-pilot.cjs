'use strict';
// Test-only driver: independently predicts braking distance, steers to the
// visible tangent and corrects cross-track/heading error through the normal
// gamepad input API. This is NOT bundled or used by the human player.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
module.exports=function pilot(race, context, throttleOverride) {
 const {track,player:p}=race, v=Math.max(1,p.speed/3.6), n=track.N;
 const at=Math.floor(p.z/200), step=track.metresPerSegment;
 if (race.handling !== 'simulation') {
   // Test-only competent Arcade driver. The restored handling no longer
   // uses the metric corner speed ceiling, so predict its actual apex
   // speed and centrifugal steering demand instead.
   const car=p.eff, seg=track.segments[at%n];
   const rain=race.fx.rain||0,dust=race.fx.dust||0;
   const surface=(1-(rain>.25?rain*.18:0))*(1-(dust>.25?dust*.10:0));
   const grip=clamp(car.handling/76,.56,1.42)*surface;
   const speedPct=p.speed/car.topSpeed;
   const cent=seg.curve*.132*Math.pow(clamp(p.speed/110,0,2.5),1.52)/Math.max(.83,surface);
   const steer=clamp(cent/Math.max(.45,(.76+1.05*speedPct)*grip*.90)-p.x*1.5,-1,1);
   const weather=1-.088*rain-.04*dust;
   let target=car.topSpeed;
   for(let i=0;i<Math.ceil((v*v/13+18)/step);i+=3){
     const c=Math.abs(track.segments[(at+i)%n].curve);
     const apex=Math.max(58,car.topSpeed*(1.03+clamp((car.handling-65)*.002,-.065,.065)-.077*Math.max(0,c-.65))*weather);
     target=Math.min(target,Math.sqrt(apex*apex+2*6.6*i*step*12.96));
   }
   const brake=throttleOverride===undefined?clamp((p.speed-target)/7,0,1):0;
   const throttle=throttleOverride===undefined?(brake>.12?0:1):throttleOverride;
   const axes={active:true,steer,throttle,brake};
   context.NFSPlatform.getAxes=()=>axes;
   return axes;
 }
 const curvature=(j)=>track.route?track.route.turn[(j+n)%n]/step:track.segments[(j+n)%n].curve*.014/step;
 const grip=9.81*1.27*clamp(p.eff.handling/76,.69,1.32)*(1-(race.fx.rain||0)*.18)*(1-(race.fx.dust||0)*.1);
 let safe=p.eff.topSpeed;
 for(let j=0;j<Math.ceil((v*v/15+20)/step);j+=2){
   const k=Math.abs(curvature(at+j));
   const turn=Math.sqrt(grip*.78/Math.max(.0001,k));
   safe=Math.min(safe,3.6*Math.sqrt(turn*turn+2*5.8*j*step));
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
