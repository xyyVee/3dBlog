import {parseArgs} from 'node:util';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {webServer} from '../src/server.mjs';

const {values:{root,host,port,production}}=parseArgs({
 options:{
  root:{type:'string',default:fileURLToPath(new URL('../dist/web',import.meta.url))},
  port:{type:'string',default:'3228'},
  host:{type:'string',default:'127.0.0.1'},
  production:{type:'boolean',default:false}
 }
});
if(!/^\d+$/.test(port)||Number(port)>65535)throw new Error('Invalid --port');
if(host!=='127.0.0.1'&&!(production&&host==='0.0.0.0')){
 throw new Error('Only --production supports --host 0.0.0.0');
}
const server=webServer({
 root:resolve(root),production,publicOrigin:process.env.PUBLIC_ORIGIN,
 dataDir:production?process.env.DATA_DIR:fileURLToPath(new URL('../.feedback',import.meta.url))
});
server.listen(Number(port),host,()=>{
 console.log(production?'Production listener on '+host+':'+server.address().port:
  'http://127.0.0.1:'+server.address().port+'/');
});
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
