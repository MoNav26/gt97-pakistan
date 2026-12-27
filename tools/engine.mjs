import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Geodetic,Ellipsoid,radians} from '@takram/three-geospatial';
import {getSunDirectionECEF,getSunLightColor,SkyLightProbe} from '@takram/three-atmosphere';

// The lookup textures are bundled for offline use. The CPU probe samples these
// half floats directly, so it doesn't need a GPU readback or a network request.
function texture(data,w,h) {
  const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0));
  return new THREE.DataTexture(new Uint16Array(bytes.buffer),w,h,THREE.RGBAFormat,THREE.HalfFloatType);
}
const irradianceTexture=texture(GT_IRRADIANCE,64,16);
const transmittance=texture(GT_TRANSMITTANCE,256,64);
const origins=GT_ORIGINS;
const states=new WeakMap();
function create(scene) {
  const probe=new SkyLightProbe({irradianceTexture});
  scene.add(probe);
  return {probe,site:new Geodetic(),position:new THREE.Vector3(),east:new THREE.Vector3(),
    north:new THREE.Vector3(),up:new THREE.Vector3(),local:new THREE.Vector3(),
    light:new THREE.Color(),clock:-1,city:null};
}

// A clear September race day in 1997. Convert the compressed game clock to
// Pakistani local solar conditions, then to the player's rotating road frame.
function sample(scene,id,phase,yaw,height=0) {
  if (!origins[id]) return null;
  if (!states.has(scene)) states.set(scene,create(scene));
  const state=states.get(scene);
  const {probe,site,position,east,north,up,local,light}=state;
  const clock=Math.round(phase*7200);
  if (state.city!==id || state.clock!==clock || Math.abs(state.height-height)>2) {
    state.city=id; state.clock=clock; state.height=height;
    const [lat,lon,alt]=origins[id];
    site.set(radians(lon),radians(lat),Math.max(2,alt+height+2)).toECEF(position);
    Ellipsoid.WGS84.getEastNorthUpVectors(position,east,north,up);
    // A west / up / north basis shares the race renderer's handedness.
    probe.worldToECEFMatrix.makeBasis(east.negate(),up,north).setPosition(position);
    const utc=Date.UTC(1997,8,17)+(1.1+phase*17.3)*3600000;
    getSunDirectionECEF(utc,probe.sunDirection);
    probe.update();
    getSunLightColor(transmittance,position,probe.sunDirection,light);
    state.west=probe.sunDirection.dot(east);
    state.vertical=probe.sunDirection.dot(up);
    state.northward=probe.sunDirection.dot(north);
    state.strength=Math.max(light.r,light.g,light.b);
    if (state.strength>1e-6) light.multiplyScalar(1/state.strength);
  }
  const s=Math.sin(yaw),c=Math.cos(yaw);
  local.set(c*state.west+s*state.northward,state.vertical,c*state.northward-s*state.west);
  return state;
}
window.THREE={...THREE, GLTFLoader, HDRLoader};
window.MeshoptDecoder=MeshoptDecoder;
window.GTGeospatial={sample};
