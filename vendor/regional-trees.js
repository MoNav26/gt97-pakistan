/* Evidence-based regional planting palettes, not an individual-tree survey.
 * Keys name intended flora; actual render assets remain incumbent generic
 * genus/form proxies; see REGIONAL-VEGETATION-SOURCES.md. */
(function(root){'use strict';
 const forms={
  date:{form:'palm',height:1.18,width:.72,tint:0xa7b37c,asset:'palm'},neem:{form:'broad',height:1,width:1,tint:0xc4d5a6,asset:'broad'},fig:{form:'broad',height:1.04,width:1.24,tint:0x99c08d,asset:'broad'},shisham:{form:'broad',height:1.10,width:.90,tint:0xb9cf91,asset:'broad'},kikar:{form:'thorn',height:.76,width:1.15,tint:0xc8c28c,asset:'dry'},kao:{form:'thorn',height:.76,width:.93,tint:0xadb49b,asset:'dry'},phulai:{form:'thorn',height:.70,width:1.03,tint:0xb4be95,asset:'dry'},ghaf:{form:'thorn',height:.70,width:1.04,tint:0xb6b78e,asset:'dry'},sidr:{form:'thorn',height:.72,width:.91,tint:0xaeb887,asset:'dry'},tamarisk:{form:'thorn',height:.61,width:1.10,tint:0xb2b8a1},juniper:{form:'juniper',height:.84,width:.86,tint:0xa1ad9a},mulberry:{form:'broad',height:.90,width:1.12,tint:0xb0c394,asset:'broad'},apricot:{form:'orchard',height:.72,width:1.13,tint:0xc2bc88},poplar:{form:'column',height:1.34,width:.40,tint:0xb1c68b},willow:{form:'broad',height:.94,width:1.02,tint:0xa9c5a1,asset:'broad'},chir:{form:'chir',height:1.26,width:.91,tint:0xa6b89f},deodar:{form:'conifer',height:1.32,width:.96,tint:0x9bb5a5,asset:'pine'},bluepine:{form:'conifer',height:1.30,width:.85,tint:0x9cbdad,asset:'pine'},fir:{form:'conifer',height:1.30,width:.68,tint:0x8ca597,asset:'pine'}
 };
 for(const [key,profile] of Object.entries(forms)){profile.key=key;Object.freeze(profile);}
 const hunzaTamarisk=Object.freeze({...forms.tamarisk,form:'juniper',height:.57,width:.83,tint:0xa6b294});
 const city={karachi:{street:['date','date','neem','kikar'],wild:['kikar','tamarisk','neem']},lahore:{street:['neem','fig','shisham','mulberry','fig'],wild:['shisham','fig','neem']},islamabad:{street:['shisham','neem','fig','mulberry','kao'],wild:['phulai','kao','shisham','kao']},peshawar:{street:['mulberry','shisham','neem','kikar','poplar'],wild:['kao','kikar','mulberry']},quetta:{street:['mulberry','poplar','apricot','willow'],wild:['kao','juniper','phulai','tamarisk']},murree:{street:['chir','bluepine','deodar','fir','mulberry'],wild:['bluepine','deodar','fir','chir']},gwadar:{street:['tamarisk','ghaf','date','tamarisk'],wild:['tamarisk','ghaf','kikar','ghaf']},saltrange:{street:['kao','phulai','kao','mulberry'],wild:['kao','phulai','kao','phulai']},swat:{street:['mulberry','shisham','willow','poplar','phulai'],wild:['phulai','shisham','ghaf','sidr','tamarisk']},hunza:{street:['poplar','apricot','mulberry','willow','poplar'],wild:['tamarisk','tamarisk','juniper']}};
 function choose(id,zone,seed,rural=false,kind=''){
  const p=city[id]||city.lahore;let list=rural?p.wild:p.street;
  if(id==='karachi'&&/clifton|dodarya|seafront|beach/.test(zone||''))list=['date','date','neem','kikar'];
  if(id==='gwadar'&&/bluff|makran/.test(zone||''))list=p.wild;
  if(id==='gwadar'&&/harbour/.test(zone||'')&&!rural)list=['date','tamarisk','ghaf'];
  if(id==='hunza'&&/spur|summit|exposed/.test(zone||''))list=p.wild;
  if(id==='quetta'&&/bolan-pass|koh-e-murdar/.test(zone||''))list=p.wild;
  if(id==='hunza'&&/urak-valley|jinnah-road|orchard|karimabad/.test(zone||''))list=['apricot','poplar','mulberry','apricot','willow'];
  if(id==='hunza'&&/hanna-lake|river/.test(zone||''))list=['tamarisk','willow','poplar'];
  if(id==='quetta'&&/urak-valley|orchard/.test(zone||''))list=['apricot','poplar','mulberry'];
  if(id==='swat'&&/orchard|lodge|valley/.test(zone||''))list=['poplar','willow','mulberry','apricot'];
  if(id==='swat'&&/forest|high/.test(zone||'')&&rural)list=['chir','phulai','shisham'];
  if(id==='islamabad'&&/margalla/.test(zone||'')&&rural)list=['chir','kao','phulai','kao'];
  if(id==='islamabad'&&/shakarparian/.test(zone||''))list=['kao','phulai','shisham'];
  if(/orchard/i.test(kind)&&['quetta','hunza','swat'].includes(id)&&!(id==='hunza'&&/spur|summit|exposed/.test(zone||'')))list=['apricot','mulberry'];
  const key=list[(Math.imul(seed|0,2654435761)>>>0)%list.length];return id==='hunza'&&key==='tamarisk'?hunzaTamarisk:forms[key];
 }
 root.GTRegionalTrees={choose,forms,city};if(typeof module!=='undefined')module.exports=root.GTRegionalTrees;
})(typeof window!=='undefined'?window:globalThis);
