import {loadContent} from '../scripts/content.mjs'
import {tr} from './i18n.mjs'
// Route numbers match the original three paths. A slot identifies one physical box.
// Only the allowlisted public entries below are packaged. No filesystem discovery.
export const sections=[
 {key:'life',name:tr('生活'),place:tr('度假岛'),title:tr('海边别墅'),color:'#177461',sub:tr('屋檐下'),stamp:'LIFE'},
 {key:'writing',name:tr('博客'),place:tr('度假岛'),title:tr('灯塔书屋'),color:'#305884',sub:tr('技术与思考'),stamp:'JOURNAL'},
 {key:'work',name:tr('项目'),place:tr('主岛'),title:tr('作品码头'),color:'#b04425',sub:tr('产品与开发'),stamp:'WORK'}
];
export const types={
 product:[tr('独立产品'),'P','STUDIO',0xe55c29,0xff8840,tr('查看项目')],
 lab:[tr('实验室'),'P','LAB',0xe06931,0xff9653,tr('进入实验')],
 log:[tr('项目手记'),'B','NOTES',0x375795,0x598ac6,tr('阅读文章')],
 tech:[tr('技术'),'B','TECH',0x345fa2,0x628edf,tr('阅读文章')],
 idea:[tr('思考'),'B','IDEAS',0x426e98,0x66a4cf,tr('阅读文章')],
 album:[tr('相册'),'A','ALBUM',0xe2a126,0xffc951,tr('翻看相册')],
 comic:[tr('漫画'),'C','COMIC',0xc94940,0xf7806b,tr('看漫画')],
 diary:[tr('随笔'),'D','DIARY',0x167c6c,0x29b291,tr('读随笔')]
};
const catalogRows=typeof CONTENT_ROWS==='undefined'?loadContent().rows:CONTENT_ROWS;
export const entries=catalogRows.map(([key,route,slot,type,no,short,title,note,source])=>{
 let [category,mark,eng,ink,trim,verb]=types[type],code=mark+'-'+no;
 short=tr(short);title=tr(title);note=tr(note);
 if(route===2)[ink,trim]=[[0xff400e,0xff9521],[0x00a681,0x28eec5],[0x2744e2,0x7897ff]][(Number(no)-1)%3];
 return {key,route,slot,type,no,short,title,note,source,category,mark,eng,ink,trim,verb,code};
});
export const catalog=new Map(entries.map(v=>[v.key,v]));
export const bySection=route=>entries.filter(v=>v.route===route);
export const filterEntries=(list,term)=>list.filter(v=>term.trim().toLowerCase().split(/\s+/).every(word=>
 [v.title,v.short,v.code,v.category,v.note,sections[v.route].name,sections[v.route].place,sections[v.route].title,sections[v.route].sub].join(' ').toLowerCase().includes(word)));
