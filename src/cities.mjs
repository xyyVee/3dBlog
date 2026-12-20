import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {isIP,BlockList} from 'node:net';

// Only the isolated production container behind our reverse proxy opts in.
// The final address is supplied by that proxy, never by the events payload.
export function clientAddress(req,trustProxy){
 const remote=req.socket.remoteAddress;
 if(!trustProxy)return remote;
 const forwarded=req.headers['x-forwarded-for'];
 if(typeof forwarded!=='string')return;
 const address=forwarded.slice(forwarded.lastIndexOf(',')+1).trim();
 return isIP(address)&&!address.includes('%')?address:undefined
}

const reserved=new BlockList();
for(const cidr of [
 '0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16',
 '172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16',
 '198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3',
 '2001:db8::/32','2001::/23','2002::/16','3fff::/20'
]){
 const [address,bits]=cidr.split('/');
 reserved.addSubnet(address,Number(bits),isIP(address)===6?'ipv6':'ipv4')
}
function addressBytes(ip){
 if(typeof ip!=='string'||ip.length>45||ip.includes('%'))return;
 const family=isIP(ip);
 if(!family)return;
 if(family===4)return reserved.check(ip)?undefined:Buffer.from(ip.split('.').map(Number));
 // URL canonicalization expands embedded dotted IPv4 into two hex groups.
 const [left,right]=new URL('http://['+ip+']/').hostname.slice(1,-1).split('::');
 const a=left?left.split(':'):[], b=right?right.split(':'):[];
 const words=[...a,...Array(8-a.length-b.length).fill('0'),...b];
 const bytes=Buffer.from(words.map(w=>w.padStart(4,'0')).join(''),'hex');
 if(bytes.subarray(0,12).toString('hex')==='00000000000000000000ffff')
  return addressBytes(Array.from(bytes.subarray(12)).join('.'));
 if((bytes[0]&224)!==32||reserved.check(ip,'ipv6'))return;
 return bytes
}

// The index is server-only. Cache the static dictionary, never a request address.
let index;
function load(){
 const raw=gunzipSync(readFileSync(new URL('../vendor/ip2region/cities.bin.gz',import.meta.url)),{maxOutputLength:32*1024*1024});
 const v4=raw.readUInt32BE(4),v6=raw.readUInt32BE(8);
 if(raw.toString('ascii',0,4)!=='CITY'||v4%6||v6%18||!v4||!v6||12+v4+v6>=raw.length)
  throw Error('Invalid offline city index');
 const names=JSON.parse(raw.toString('utf8',12+v4+v6));
 // Consolidate short city names only when the same province has an exact municipal name.
 const cities=new Set(names.filter(([country])=>country==='中国').map(([,region,city])=>region+'|'+city));
 for(const place of names){
  if(place[0]==='中国'&&cities.has(place[1]+'|'+place[2]+'市'))place[2]+='市'
 }
 return {4:raw.subarray(12,12+v4),16:raw.subarray(12+v4,12+v4+v6),names}
}

export function lookupCity(ip){
 const bytes=addressBytes(ip);
 if(!bytes)return;
 if(index===undefined){
  try{index=load()}catch{
   index=null;
   console.warn('未能载入离线城市库，访问城市将显示为未知。')
  }
 }
 if(!index)return;
 const table=index[bytes.length],size=bytes.length+2;
 let low=0,high=table.length/size;
 while(low<high){
  const mid=(low+high)>>>1;
  if(bytes.compare(table,mid*size,mid*size+bytes.length)<0)high=mid;
  else low=mid+1
 }
 const id=low&&table.readUInt16BE(low*size-2);
 if(id)return index.names[id]
}
