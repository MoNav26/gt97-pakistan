// Register the same route catalogue as the HTTP entry point after the
// metric fitter is loaded. Survey packs remain restricted to mapped cities.
const fs=require('node:fs'),vm=require('node:vm');
require('../assets/terrain-pipeline/authentic-expansion-surroundings.js');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
vm.runInThisContext(html.slice(html.indexOf('window.NFS_CARS = ['),html.indexOf('window.NFS_TIPS = [')));
for(const s of NFS_STAGES)require('../vendor/tracks/'+s.id+'.js');
require('../vendor/tracks/expansion.js');
module.exports=NFS_STAGES.flatMap(stage=>(global.GTAuthenticPaths?.[stage.id]?['arcade','authentic']:['arcade']).map(layout=>({...stage,layout})));
