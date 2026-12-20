import {htmlText,renderPost} from './edition.mjs';
import {adminHeader,documentHTML} from './dashboard.mjs';

const editorCSS=`
:root{--wash:#edf5f2;--focus:#147f75}
[hidden]{display:none!important}
.wrap{width:var(--admin-width);margin:auto;padding:clamp(22px,3vw,34px) 0 42px;--pad:clamp(18px,2.1vw,28px)}
.wrap h1{font-size:clamp(24px,2.5vw,30px);letter-spacing:.02em}
.wrap h2{font-size:17px}
.heading{display:flex;align-items:baseline;gap:6px 16px;flex-wrap:wrap;margin-bottom:20px}
.tools,.filebar>div,.rowText small,.addresses h2,.btn,.badge{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
fieldset{border:0;padding:0;margin:0;min-width:0}
.areas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:22px}
.areas button{min-width:0;display:flex;align-items:center;text-align:left;gap:16px;background:var(--paper);border:1px solid var(--rule);border-radius:14px;padding:15px clamp(15px,1.8vw,22px);font-size:16px;font-weight:650;transition:background .18s,border-color .18s}
.areas small{display:block;font-weight:400;margin-top:1px}
.areas b{margin-left:auto;font-size:14px;background:var(--wash);border-radius:9px;padding:2px 9px;min-width:30px;text-align:center;color:var(--teal);font-weight:600}
.areas svg{width:68px;height:61px;flex:none;filter:drop-shadow(0 3px 2px #143d3c13)}
.areas button:hover{text-decoration:none;border-color:var(--teal)}
.areas [aria-pressed=true]{background:linear-gradient(112deg,#104947,#176159);border-color:#104947;color:#fff;box-shadow:0 4px 12px #12423f12}
.areas button:not([aria-pressed=true]):hover{background:#fbfdfb}
.areas [aria-pressed=true] small{color:#c3dfda}
.areas [aria-pressed=true] svg{filter:drop-shadow(0 4px 4px #06262345)}
.areas [aria-pressed=true] b{color:#ffcf8d;background:#ffffff18}
.workspace{display:grid;grid-template-columns:clamp(262px,25vw,324px) minmax(0,1fr);gap:20px;align-items:start}
.workspace>.panel{min-width:0}
aside.panel{position:sticky;top:16px;padding:18px}
.search{position:relative;padding-top:1px}
.search svg{position:absolute;bottom:11px;left:12px;pointer-events:none;color:var(--muted)}
#query{font-size:14px;height:40px;padding-left:36px;margin-top:15px;background:#f6f9f8}
#query:focus{background:#fff}
#results{margin:12px -6px -4px;max-height:calc(100svh - 180px);overflow:auto;padding:3px;scrollbar-width:thin}
#results button{display:flex;align-items:center;width:100%;text-align:left;padding:13px 12px;gap:11px;border:1px solid transparent;border-radius:11px;font-size:14px;overflow-wrap:anywhere;line-height:1.55}
#results button+button{margin-top:5px}
#results button:hover{background:#f4f8f6;text-decoration:none}
#results button[aria-current]{background:#e6f4ee;border-color:#cfe7df;color:#075e56}
#results button[aria-current] .index{background:var(--ocean);color:white}
#results p{font-size:14px;color:var(--muted);padding:12px}
#results img,.index{flex:none;width:38px;height:44px;object-fit:cover;border-radius:7px}
.index{display:grid;place-items:center;background:var(--wash);color:var(--teal);font:600 16px/1.2 var(--serif)}
.rowText{min-width:0;flex:1}
#results button[aria-current]{box-shadow:inset 3px 0 #087970}
#results button:not([aria-current]) .index{border:1px solid #e1ece7}
#results button[aria-current] .rowText b{color:var(--ocean)}
#results{scroll-padding:3px}
.rowText b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:600}
.rowText small{margin-top:5px;font-size:12px;gap:4px 8px}
.rowText em{font-style:normal}
.badge{font-weight:600;color:#805118;background:#fff2db;border-radius:6px;gap:6px;padding:4px 10px}
.badge[data-live=true],.rowText em[data-live=true]{color:#076d59}
.badge[data-live=true]{background:#e4f4ed}
.badge:before,.rowText em:before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:#dfa436}
.rowText em:before{vertical-align:2px;margin-right:5px}
.badge[data-live=true]:before,.rowText em[data-live=true]:before{background:#139577}
.wrap label{display:block;font-weight:600;font-size:14px;min-width:0}
.wrap label small{font-weight:400;font-size:12px;margin-left:4px}
.wrap :is(input,textarea,select){display:block;margin:7px 0 0;padding:10px 12px;width:100%;min-width:0;color:var(--ocean);border:1px solid #cbd9d5;border-radius:9px;font:400 15px/1.5 system-ui,sans-serif;background:white;transition:border-color .15s,box-shadow .15s;scroll-margin-block:14px 120px}
.wrap :is(input,textarea,select):focus{outline:none;border-color:var(--focus);box-shadow:0 0 0 3px #08797018}
.wrap :is(input,textarea)::placeholder{color:#728985}
.wrap :is(input,select){height:44px}
.wrap textarea{resize:vertical;min-height:75px}
.wrap input[type=range]{accent-color:var(--teal);padding:0;cursor:pointer;height:20px}
#title{font-size:18px;font-weight:600}
#stage[data-scene=library] #name{position:relative}
#stage[data-scene=library] #titleLabel{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
#stage[data-scene=library] #title{font:700 clamp(22px,2.1vw,30px)/1.45 var(--serif);margin:0;height:1.9em;border-radius:0;border:0;border-bottom:1px solid var(--rule);padding:0 0 .28em;letter-spacing:.015em}
#stage[data-scene=library] #title:focus{box-shadow:0 1px var(--teal);border-color:var(--teal)}
#stage[data-scene=library] #title::placeholder{font-size:.77em;font-weight:400}
.writing{display:grid;min-width:0;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:10px;container-type:inline-size}
.writing .row{gap:7px;align-items:center}
.writing label{display:flex;align-items:center;gap:8px}
.writing .mdLabel{color:var(--teal);background:#e8f4ef;font:600 12px/1.6 system-ui,sans-serif;letter-spacing:.01em;padding:1px 7px;border-radius:6px}
.mdView,.mdView>div{display:flex;gap:4px;align-items:center}
.mdView>div{background:#eff4f1;border-radius:9px;padding:3px;gap:0}
.mdView button,.formatbar button{display:inline-flex;align-items:center;justify-content:center;flex:none;gap:5px;border-radius:6px;color:#496461;font-size:13px;font-weight:550;min-height:31px;padding:3px 11px}
.mdView button[aria-pressed=true]{color:#056759;background:white;box-shadow:0 1px 4px #0f393927}
.mdView button:hover,.formatbar button:hover:not(:disabled){background:#e1eee8;color:#075e56;text-decoration:none}
#mdExpand{min-height:36px;width:36px;padding:0}
.manuscript{min-width:0;min-height:0;overflow:hidden;border:1px solid #cbd9d5;border-radius:12px;background:white;display:flex;flex-direction:column}
.manuscript:focus-within{border-color:var(--teal);box-shadow:0 0 0 3px #08797010}
.formatbar{display:flex;gap:2px;align-items:center;flex-wrap:wrap;background:#f6f9f7;border-bottom:1px solid var(--rule);padding:6px 9px}
.formatbar button{height:33px;width:34px;padding:0;color:#315551}
.formatbar button:disabled{opacity:.34}
.formatbar .divide{height:16px;border-left:1px solid #cedbd5;margin:0 6px}
.formatbar svg,.mdView svg{width:18px;height:18px;pointer-events:none}
.mdPanes{display:grid;grid-template-columns:minmax(0,1fr);height:clamp(340px,43vh,560px);min-height:180px;grid-template-rows:minmax(0,1fr);resize:vertical;overflow:hidden}
#stage:not([data-scene=library]) .mdPanes{height:260px}
.writing[data-mode=split] .mdPanes{grid-template-columns:repeat(2,minmax(0,1fr))}
.writing[data-mode=preview] .formatbar,.writing[data-mode=preview] .mdSource,.writing[data-mode=source] #mdLive{display:none}
.mdSource,#mdLive{min-width:0;min-height:0;overflow:hidden;position:relative}
#body,#mdPaint{display:block;width:100%;height:100%;max-height:none;min-height:0;resize:none;margin:0;border:0;box-shadow:none;border-radius:0;padding:18px 20px;tab-size:2;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;font:400 15px/1.95 ui-monospace,"SFMono-Regular",Menlo,"PingFang SC",monospace;font-variant-ligatures:none;letter-spacing:normal;color:var(--ocean);background:transparent;overflow-anchor:none}
#body{position:relative;z-index:1;overflow:auto;caret-color:#073b3b}
#body:focus-visible{outline:none}
#body::selection,#title::selection{background:#c9e7dc;color:#103f40}
#mdPaint{position:absolute;inset:0;overflow:hidden;pointer-events:none;visibility:hidden}
.mdHeading{color:#05766c}.mdQuote{color:#996032}.mdCode{color:#6158a2}.mdToken{color:#a24531}
@media (forced-colors:none) and (hover:hover) and (min-width:740px){
 .mdSource[data-paint=true] #body{color:transparent}
 .mdSource[data-paint=true] #mdPaint{visibility:visible}
}
#mdLive{overflow:auto;background:#fffefa;padding:18px 22px;overscroll-behavior:contain}
.writing[data-mode=split] #mdLive{border-left:1px solid var(--rule)}
.writing[data-mode=preview] #mdLive{padding:24px max(20px,50% - 33ch)}
.mdText{line-height:1.9;overflow-wrap:anywhere;white-space:normal}
.mdText :is(h1,h2,h3){font-family:var(--serif);font-weight:700;line-height:1.45;margin:1.2em 0 .55em;color:var(--ocean)}
.mdText h1{font-size:1.65em}.mdText h2{font-size:1.37em}.mdText h3{font-size:1.16em}
.mdText :is(p,ol,ul,blockquote,pre){margin:0 0 1em}
.mdText :is(ol,ul){padding-left:1.45em}
.mdText :is(ol,ul) li::marker{color:var(--teal)}
.mdText blockquote{margin-inline:0;padding:8px 13px;border-left:3px solid #e7aa56;background:#fbf4e3;color:#705330;border-radius:0 6px 6px 0}
.mdText code{font: .91em/1.7 ui-monospace,Menlo,monospace;border-radius:4px;padding:.13em .32em;color:#99412b;background:#faede5}
.mdText pre{white-space:pre;overflow:auto;tab-size:2;color:#deefe9;background:#123e40;border-radius:9px;padding:14px}
.mdText pre code{padding:0;background:none;color:inherit}
.mdText hr{border:0;border-top:1px solid #ccdcd5;margin:1.6em 0}
.mdText a{display:inline;color:var(--teal);text-decoration:underline;text-underline-offset:3px}
.mdText>:first-child{margin-top:0}.mdText>:last-child{margin-bottom:0}
#mdLive:empty:before{content:"正文预览";color:var(--muted);font-size:14px}
.mdFoot{border-top:1px solid #e5ece7;display:flex;gap:12px;align-items:center;justify-content:space-between;font-size:12px;color:var(--muted);padding:7px 14px}
#mdPosition{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#length{white-space:nowrap;font-size:12px}
#writingRoom{max-width:none;width:min(1440px,97vw);height:94svh;max-height:94svh;margin:auto;padding:16px 20px 20px}
#writingRoom .writing{height:100%}
#writingRoom .mdPanes{height:auto!important;flex:1;resize:none}
body:has(#writingRoom[open]){overflow:hidden}
@container(max-width:590px){
 .writing[data-mode=split] .mdPanes{grid-template-columns:1fr;grid-template-rows:repeat(2,minmax(0,1fr));height:max(410px,60svh)}
 .writing[data-mode=split] #mdLive{border-left:none;border-top:1px solid var(--rule)}
 .formatbar{padding:4px;gap:1px}.formatbar button{height:36px;width:32px}
 .formatbar .divide{margin:0 3px}
 #mdLive,#body,#mdPaint{font-size:16px;padding:14px}
 .mdView button{padding-inline:9px}
}
@container(max-width:410px){
 .formatbar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));justify-items:center;gap:0}
 .formatbar .divide{display:none}
 .formatbar button{width:100%;height:37px}
 .mdView button{font-size:12px;padding-inline:7px}
 .mdView{gap:1px}.mdView>div{padding:2px}
 .mdLabel{display:none}
}
@media(max-width:640px){#writingRoom{width:100vw;height:100dvh;max-height:100dvh;padding:12px 9px max(12px,env(safe-area-inset-bottom));border-radius:0}}
#mdExpand[aria-pressed=false] svg:last-child,#mdExpand[aria-pressed=true] svg:first-child{display:none}
#mdSlot{min-width:0}
#writingRoom .mdPanes{min-height:0}

#type:disabled{background:#f5f8f6;opacity:1;color:#526762;-webkit-text-fill-color:#526762}
.wrap :disabled{cursor:default;opacity:.65}
.btn{display:inline-flex;flex-wrap:nowrap;gap:7px;justify-content:center;white-space:nowrap;font-size:14px;font-weight:600;border:1px solid #c7d7d1;background:var(--paper);border-radius:9px;min-height:42px;padding:8px 15px;transition:background .15s}
.btn:hover:not(:disabled){background:var(--wash);color:var(--teal);border-color:#a1c8b9;text-decoration:none}
.btn.primary{background:var(--teal);color:#fff;border-color:var(--teal)}
.btn.primary:hover:not(:disabled){background:var(--ocean);border-color:var(--ocean);color:white}
.btn.mini{font-size:13px;min-height:38px;padding:5px 11px}
.danger,[data-error=true]{color:#a63d22}
.text{font-size:13px;font-weight:500;min-height:38px}
.fields{display:grid;gap:18px;grid-template-columns:minmax(0,1fr)}
.addresses{padding:18px;background:#f2f8f6;border:1px solid #deece5;border-radius:12px;display:grid;gap:13px}
.addresses input{font-size:14px}
.addresses p,.addresses small{font-weight:400}
.addresses p{font-size:13px;color:var(--muted);overflow-wrap:anywhere}
.addresses a,article a{color:var(--teal);text-decoration:underline;overflow-wrap:anywhere}
article a{display:block;margin:10px 0}
.addresses h2{font-size:15px}
.meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.meta.top{align-items:end;grid-template-columns:minmax(0,1fr) minmax(194px,.47fr)}
.meta>*{min-width:0}
.compose.panel{scroll-margin-top:12px;padding:0 var(--pad)}
#state{font-size:13px;font-weight:500;color:var(--amber)}
.filebar{padding:16px 0;border-bottom:1px solid var(--rule)}
#where{font-size:13px}
#state:empty{display:none}
.filebar button{background:transparent;border-color:transparent;padding-inline:8px}
.filebar .tools{gap:4px}
.filebar .tools svg,.addresses svg,.media svg{color:var(--teal)}
.media{border-top:1px solid var(--rule);padding-top:18px;display:grid;gap:12px}
.media:has(#picture[hidden]){padding:18px;border:1px dashed #bbd2c8;border-radius:12px;background:#f8fbf9}
#stage[data-scene=villa] .media{border-top:0;padding-top:0}
#stage[data-scene=villa] .media:has(#picture[hidden]){border:1px dashed #a6c5b9;padding:24px}
#stage[data-scene=villa] #pickImage{background:var(--teal);border-color:var(--teal);color:white}
#stage[data-scene=villa] #pickImage:hover{background:var(--ocean)}
.media h2{font-size:15px;margin-bottom:4px}
#picture{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(204px,1fr);gap:22px}
.stage{display:grid;place-items:center;align-content:center;grid-template-columns:minmax(0,1fr);border-radius:12px;background:var(--wash);padding:14px;overflow:hidden}
canvas{display:block;max-height:345px;max-width:100%;width:auto;height:auto;object-fit:contain}
#info{margin-top:10px}
.sliders{display:grid;gap:14px;align-content:center}
.sliders label{font-weight:500;font-size:13px}
.sliders output{float:right;color:var(--teal)}
#status{font-size:14px;overflow-wrap:anywhere}
#status:not(:empty){margin-top:8px}
.commit{background:var(--paper);border-top:1px solid var(--rule);position:sticky;bottom:0;padding:14px var(--pad) max(14px,env(safe-area-inset-bottom));margin:22px calc(-1 * var(--pad)) 0;border-radius:0 0 16px 16px;box-shadow:0 -6px 14px #143d3c05;z-index:1}
.commit .tools{gap:10px}
.commit .tools:last-child{margin-left:auto}
.commit .tools:first-child:not(:has(button:not([hidden]))){display:none}
.commit .btn{min-width:90px}
dialog{background:var(--paper);color:var(--ocean);border:0;border-radius:16px;padding:0;width:min(760px,94%);max-height:90svh}
dialog::backdrop{background:#0e343598;backdrop-filter:blur(4px)}
dialog>.row{padding:12px 24px;border-bottom:1px solid var(--rule);background:var(--paper);position:sticky;top:0}
article{padding:28px clamp(18px,6vw,54px) 48px;overflow-wrap:anywhere;line-height:1.9;font-size:17px}
article :is(h2,h3,p,blockquote,pre,canvas){margin:1em 0}
article h2{font-size:26px}
article h3{font-size:20px}
article blockquote{border-left:3px solid #dfaa57;padding-left:16px}
article canvas{max-height:none;margin-inline:auto}
article pre{white-space:pre-wrap;padding:14px;background:var(--wash);border-radius:8px}
article .summary{color:var(--muted)}
@media(max-width:1020px){
 .workspace{gap:14px}
 .areas button{gap:11px}
 .areas svg{width:56px;height:50px}
 .commit .btn{min-width:0;padding-inline:10px}
}
@media(max-width:850px){
 .areas{gap:10px;margin-bottom:14px}
 .areas button{padding:11px;gap:8px;font-size:15px}
 .areas svg{width:45px;height:42px}
 .areas small{font-size:12px}
 .workspace{grid-template-columns:minmax(0,1fr)}
 aside.panel{position:static;padding:15px}
 #results{display:flex;gap:8px;max-height:none;scroll-snap-type:x proximity;padding-bottom:7px}
 #results button{flex:0 0 min(226px,87%);border-color:var(--rule);scroll-snap-align:start;padding:9px}
 #results button+button{margin:0}
 #results button:only-child{flex-basis:100%}
 .wrap :is(input,textarea,select),#query,.addresses input{font-size:16px}
}
@media(max-width:640px){
 .wrap{--pad:15px}
 .heading{display:block;margin-bottom:15px}
 .heading p{margin-top:5px}
 .areas{gap:7px}
 .areas button{display:grid;grid-template-columns:1fr auto;gap:2px 4px;justify-items:start;padding:9px;font-size:14px}
 .areas button>span{grid-column:span 2}
 .areas b{grid-column:2;grid-row:1;min-width:19px;padding:1px 5px;font-size:12px}
 .areas svg{width:42px;height:38px}
 .areas small{font-size:11px}
 #picture,.meta.top,.meta{grid-template-columns:minmax(0,1fr);gap:12px}
 .sliders .tools{justify-content:flex-start}
 .sliders{grid-template-columns:1fr 1fr}
 .sliders>.tools{grid-column:span 2}
 .commit{padding-block:10px max(10px,env(safe-area-inset-bottom))}
 .commit .tools{gap:6px}
 .commit .btn{font-size:13px;min-height:44px;min-width:0;flex:auto;padding:9px 5px}
 .commit .text{padding:4px 2px}
 .commit .tools:first-child{justify-content:space-between}
 .commit .row{gap:5px}
 .commit .tools,.commit #status{width:100%}
 .commit .text{min-height:30px}
 .addresses{padding:13px}
 .filebar{gap:6px;padding-block:12px}
 .filebar button{padding-inline:3px}

 .areas button>span{white-space:nowrap}
 .media:has(#picture[hidden]){padding:13px}
}
@media(max-width:420px){
 .commit .btn svg{display:none}
 .areas button{font-size:13px;padding:8px 6px}
 .btn.mini{padding-inline:7px}
 .filebar .tools{width:100%;justify-content:space-between}
 #results button{min-width:0}
}
@media(max-width:360px){
 .areas small{display:none}
 .areas button{font-size:12px}
 .filebar .btn{font-size:12px}
 .filebar .btn svg{display:none}
}
#status:empty{display:none}
@media(max-height:550px){.commit,aside.panel{position:static}#results{max-height:none}}
@media(max-width:360px){.commit .btn{font-size:12px;padding-inline:3px}}
@media(prefers-reduced-motion:reduce){.wrap *{transition:none!important}}
`;

const toolIcons={
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
 contract:'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5',
 search:'M18 18l4 4m-2-12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
 upload:'M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
 download:'M12 3v13m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
 link:'M10 14l4-4M7 11 5 13a4.25 4.25 0 0 0 6 6l3-3a4.25 4.25 0 0 0 0-6M17 13l2-2a4.25 4.25 0 0 0-6-6l-3 3a4.25 4.25 0 0 0 0 6',
 image:'M3 3h18v18H3z M3 18l5-5 3 3 6-7 4 5 M10 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 review:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 save:'M3 3h13l5 5v13H3z M7 3v6h8V3M7 21v-7h10v7',
 send:'M3 10 21 3l-7 18-3-8-8-3z M11 13 21 3'
};
const icon=key=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${toolIcons[key]}"/></svg>`;
const commands=[
 ['undo','撤销','M4 5v6h6M4 11a8 8 0 1 1 2 7'],
 ['redo','重做','M20 5v6h-6m6 0a8 8 0 1 0-2 7'],
 ['heading2','二级标题','M3 5v14m9-14v14M3 12h9m4 1a3 3 0 1 1 5 2l-5 5h6'],
 ['heading3','三级标题','M3 5v14m9-14v14M3 12h9m4-1h5l-3 4a3 3 0 1 1-2 4'],
 ['bold','加粗 · ⌘/Ctrl B','M6 4h7.5a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 1 1 0 8H6z'],
 ['italic','斜体 · ⌘/Ctrl I','M10 4h9M5 20h9M15 4 9 20'],
 ['strike','删除线','M18 7c-1-5-12-5-12 0 0 2 2 3 5 4M6 17c1 5 12 5 12 0 0-2-2-3-4-4M3 12h18'],
 ['quotation','引用','M10 5C5 6 3 10 3 15v4h7v-7H6q0-3 4-5zM21 5c-5 1-7 5-7 10v4h7v-7h-4q0-3 4-5z'],
 ['bullets','无序列表','M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1'],
 ['ordered','有序列表','M10 6h11m-11 6h11m-11 6h11M3 4l2-1v6m-2 5a2 2 0 1 1 3 2l-3 4h4'],
 ['mdLink','插入 HTTPS 链接 · ⌘/Ctrl K','M9 15l6-6m-4-2 2-2a5 5 0 1 1 7 7l-3 3M7 9l-3 3a5 5 0 0 0 7 7l2-2'],
 ['inlineCode','行内代码 · ⌘/Ctrl E','M7 6l-6 6 6 6M17 6l6 6-6 6M14 4l-4 16'],
 ['fence','代码块','M2 4h20v16H2zM6 9l3 3-3 3m6 0h5'],
 ['rule','分隔线','M3 12h18M8 6h8m-8 12h8']
];
function markdownToolbar(){
 return commands.map(([key,title,path],i)=>
  ([2,7,10].includes(i)?'<span aria-hidden="true" class="divide"></span>':'')+
  `<button type="button" id="${key}" title="${title}" aria-label="${title.split(' · ')[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${key==='bold'?3:1.9}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg></button>`).join('')
}


// Miniature scenes share the same camera angle, sunlit roofs and shaded east faces.
const scenes=[
 ['harbor','作品码头','项目与链接',`
 <path fill="#40867f" d="M4 51 39 36l37 13v5L41 69 4 56z"/>
 <path fill="#96d5c7" d="M4 51 39 36l37 13-35 15z"/>
 <path fill="#267572" d="M8 34 40 22l16 6v18L24 59 8 52z"/>
 <path fill="#46b7a4" d="M8 34 24 40v19L8 52z"/>
 <path fill="#89dacc" d="m8 34 31-12 17 6-32 12z"/>
 <path stroke="#206863" stroke-width="1.7" d="m12 38 0 12m4-10v12m4-11v12"/>
 <path fill="#d27a2a" d="m29 43 29-12 16 6v16L45 65 29 59z"/>
 <path fill="#f3a43a" d="m45 49 29-12v16L45 65z"/>
 <path fill="#ffda75" d="m29 43 29-12 16 6-29 12z"/>
 <path d="M33 47v10m7-7v10M50 51v9m5-11v9m5-11v9m5-11v9m5-11v9" stroke="#9e5421" stroke-width="1.8"/>
 <path fill="#b3462b" d="M16 20 47 8l17 6v17L33 44 16 37z"/>
 <path fill="#ed6339" d="M33 27 64 14v17L33 44z"/>
 <path fill="#ff9a64" d="M16 20 47 8l17 6-31 13z"/>
 <path d="M38 29v10m5-12v10m5-12v10m5-12v10m5-12v10" stroke="#a43c2b" stroke-width="2"/>
 <path d="m19 24 11 4v12l-11-5zm5.5 2v11" stroke="#ffd19e" stroke-width="1.45" fill="none"/>
 <path d="m35 27 28-12" stroke="#ffcc84" stroke-width="1.5"/>
 `],
 ['library','灯塔书屋','博客文章',`
 <circle cx="54" cy="22" r="14" fill="#ffcd69"/>
 <path d="M13 18q3-1 6 3 0-5 5-6m35 19q3-3 6 0 1-4 5-4" fill="none" stroke="#8fd3c4" stroke-width="2"/>
 <path fill="#16847d" d="M4 55 35 44l40 9-1 5-29 11L5 60z"/>
 <path fill="#75cebf" d="m4 55 30-12 41 10-30 12z"/>
 <path fill="#27766a" d="M10 54 18 42l18-5 18 6 8 11-27 8z"/>
 <path fill="#83b666" d="m10 54 8-12 18-5 18 6-22 12z"/>
 <path fill="#e0e9dd" d="M26 50 30 21h14l4 29-11 5z"/>
 <path fill="#fffbdf" d="m26 50 4-29h7v34z"/>
 <path fill="#e4613f" d="m28 37 1-8 8 3 8-3 1 8-9 4z"/>
 <path fill="#bc402d" d="m37 32 8-3 1 8-9 4z"/>
 <path fill="#1e4950" d="M25 21h24v4l-12 3-12-3zm9 32v-6a3 3 0 0 1 6 0v6z"/>
 <path fill="#ffca59" stroke="#204950" stroke-width="2" d="M29 12h16v10H29z"/>
 <path d="M37 12v10M37 3v4" stroke="#204950" stroke-width="2"/>
 <path fill="#ff8251" d="m25 13 12-9 12 9z"/><path fill="#c74a30" d="M37 4v9h12z"/>
 <path fill="#fdf1cd" d="M48 45 58 42l7 6v6l-9 4-8-3z"/>
 <path fill="#ec6942" d="m45 47 11-6 6 1 6 6-12 4-6-5z"/>
 <path d="m53 54 0 2M12 59l7 2m39 0 10-4" stroke="#ffedd0" stroke-width="1.6"/>
 `],
 ['villa','海边别墅','图片与漫画',`
 <path fill="#277e75" d="m4 49 28-9 43 10v6L44 68 4 55z"/>
 <path fill="#73cbbe" d="m4 49 28-10 43 11-31 13z"/>
 <path fill="#f3bf79" d="M10 47 36 37l35 9v5L45 61 10 51z"/>
 <path fill="#ffe5a7" d="m10 47 27-10 34 9-26 11z"/>
 <path fill="#ffecc6" d="M20 30 46 39v17l-26-9z"/>
 <path fill="#e4bd8c" d="m46 39 18-8v17l-18 8z"/>
 <path fill="#388980" d="m25 34 16 6v12l-16-5zm26 8 9-4v8l-9 4z"/>
 <path d="M33 37v13m22-10v9" stroke="#fff4d7" stroke-width="2.4"/>
 <path fill="#753a2c" d="M15 27 37 18l31 11v4l-22 9-31-11z"/>
 <path fill="#ff8556" d="M15 27 37 18l31 11-22 9z"/>
 <path fill="#fff3d4" d="M24 15 45 22v13l-21-7z"/>
 <path fill="#e1c49c" d="m45 22 14-6v13l-14 6z"/>
 <path fill="#308880" d="m28 19 13 5v7l-13-5zM49 24l6-3v6l-6 3z"/>
 <path d="M35 21v8" stroke="#ffefd7" stroke-width="2"/>
 <path fill="#b34b2b" d="m19 14 16-7 29 9v3l-19 7-26-9z"/>
 <path fill="#ff945a" d="m19 14 17-8 16 3 12 7-19 7z"/>
 <path fill="#ec6336" d="m45 23 7-14 12 7z"/>
 <path d="M13 46q3-11 0-20" stroke="#97592f" stroke-width="3" fill="none"/>
 <path fill="#309467" d="M14 28Q5 29 4 37q-4-10 8-12-7-1-11 3 3-10 12-5-3-7-8-7 6-5 11 5 1-6 8-5l-7 8q9-2 9 6-3-3-9-3 7 5 3 12-1-7-6-11"/>
 <path d="m38 58-9-3m29 0 10-4" stroke="#fdf6cf" stroke-width="1.8"/>
 `]
];
function areaTabs(){
 return scenes.map(([id,title,sub,art])=>`<button id="tab-${id}" aria-pressed="false">
<svg viewBox="0 0 80 72" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
<ellipse cx="40" cy="57" rx="33" ry="9" fill="#082c2a" opacity=".1"/>${art}</svg>
<span>${title}<small>${sub}</small></span><b id="count-${id}"></b></button>`).join('')
}

// The authenticated editor and offline sample use separate storage adapters.
function serverStorage(){
 return {
  async photo(next){
   const url=new URL(next,location.origin);
   if(url.origin!==location.origin||!['http:','https:'].includes(url.protocol))throw Error('仅支持本站图片。');
   const res=await fetch(url,{mode:'same-origin',redirect:'error'});
   if(!res.ok)throw Error('读取图片失败，请检查登录状态。');
   return res.blob()
  },
  async save(data,action){
   const response=await fetch('/stats/editor',{
    method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',referrerPolicy:'same-origin',
    body:JSON.stringify({...data,action})
   });
   const result=await response.json().catch(()=>null);
   if(!result)throw Error('请在新的标签页重新登录站长看板，再返回这里重试。');
   if(!response.ok||!result.ok||(!result.post&&action!=='discard'))throw Error(result.error||'未能保存，请稍后重试。');
   return result
  }
 }
}

// The text area is the single source of truth for drafts, imports and .md downloads.
// Formatting, keyboard commands and paste share the same per-document undo history.
function mountMarkdown(el,changed,report){
 const field=el('body'),paint=el('mdPaint'),live=el('mdLive'),writing=el('writing');
 const room=el('writingRoom'),expand=el('mdExpand'),source=el('mdSource');
 const tick=String.fromCharCode(96),fence=tick.repeat(3);
 const undo=[],redo=[];
 let cached=null,composing=false,group='',lastTime=0,lastCaret=-1;
 const snapshot=()=>({text:field.value,start:field.selectionStart,end:field.selectionEnd,top:field.scrollTop});
 function buttons(){
  el('undo').disabled=!undo.length;el('redo').disabled=!redo.length
 }
 function remember(){
  undo.push(snapshot());if(undo.length>48)undo.shift();
  redo.length=0;group='';buttons()
 }
 function history(from,to){
  if(!from.length)return;
  to.push(snapshot());
  const prev=from.pop();
  field.value=prev.text;field.setSelectionRange(prev.start,prev.end);field.scrollTop=prev.top;
  group='';buttons();changed();field.focus({preventScroll:true})
 }
 function position(){
  const start=field.selectionStart||0,end=field.selectionEnd||0;
  const before=field.value.slice(0,start);
  el('mdPosition').textContent=writing.dataset.mode==='preview'?'正文预览':
   end>start?'已选 '+(end-start).toLocaleString('zh-CN')+' 字符':'第 '+(before.split('\n').length)+' 行 · 第 '+(start-before.lastIndexOf('\n'))+' 列'
 }
 function sync(){
  paint.scrollTop=field.scrollTop;
  if(writing.dataset.mode!=='split')return;
  const max=field.scrollHeight-field.clientHeight;
  live.scrollTop=max>0?field.scrollTop/max*(live.scrollHeight-live.clientHeight):0
 }
 function fit(){
  if(!field.clientWidth)return;
  paint.style.width=field.clientWidth+'px';sync()
 }
 function draw(){
  const text=field.value;
  position();
  if(text===cached||composing)return;
  cached=text;
  live.innerHTML=renderPost(text);
  // Only the escaped source is painted. Keep the native caret, selection and IME.
  let code=false;
  paint.innerHTML=text.split('\n').map(line=>{
   const safe=htmlText(line);
   if(line.trimStart().startsWith(fence)){code=!code;return '<span class="mdCode">'+safe+'</span>'}
   if(code)return '<span class="mdCode">'+safe+'</span>';
   if(/^\s*#{1,3}\s/.test(line))return '<span class="mdHeading">'+safe+'</span>';
   if(/^\s*>/.test(line))return '<span class="mdQuote">'+safe+'</span>';
   return safe.replace(/^\s*(?:[-+]|\d+\.) |[*~\x60]+|\[|\]\(|\)/g,'<span class="mdToken">$&</span>')
  }).join('\n')+'\n';
  source.dataset.paint='true';fit()
 }
 function reset(){
  undo.length=0;redo.length=0;group='';composing=false;
  if(!field.value&&writing.dataset.mode==='preview')mode('source');
  live.scrollTop=field.scrollTop=0;buttons();cached=null;
  if(field.setSelectionRange)field.setSelectionRange(0,0);
  draw()
 }
 function mode(next){
  writing.dataset.mode=next;
  for(const name of ['source','split','preview'])el('md-'+name).setAttribute('aria-pressed',String(name===next));
  position();fit()
 }
 for(const name of ['source','split','preview'])el('md-'+name).onclick=()=>mode(name);
 function expandState(on){
  expand.title=on?'退出专注写作':'专注写作';
  expand.setAttribute('aria-label',expand.title);expand.setAttribute('aria-pressed',String(on));
  fit()
 }
 expand.onclick=()=>{
  if(room.open)return room.close();
  room.append(writing);room.showModal();expandState(true);
  if(writing.dataset.mode!=='preview')field.focus({preventScroll:true})
 };
 room.onclose=()=>{
  el('mdSlot').append(writing);expandState(false);expand.focus({preventScroll:true})
 };
 if(typeof ResizeObserver==='function')new ResizeObserver(fit).observe(field);
 field.onscroll=sync;
 field.onselect=field.onclick=field.onkeyup=position;
 field.oncompositionstart=()=>{
  remember();composing=true;source.dataset.paint='false'
 };
 field.oncompositionend=()=>{
  composing=false;source.dataset.paint='true';draw()
 };
 field.onbeforeinput=e=>{
  if(composing||e.isComposing)return;
  if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){
   e.preventDefault();return e.inputType==='historyUndo'?history(undo,redo):history(redo,undo)
  }
  const now=Date.now(),kind=e.inputType;
  if(!['insertText','deleteContentBackward','deleteContentForward'].includes(kind)||kind!==group||
     now-lastTime>850||field.selectionStart!==lastCaret||field.selectionStart!==field.selectionEnd)remember();
  group=kind;lastTime=now
 };
 field.addEventListener('input',()=>{lastCaret=field.selectionEnd});
 el('undo').onclick=()=>history(undo,redo);
 el('redo').onclick=()=>history(redo,undo);
 function replace(start,end,value,offset=value.length,length=0){
  if(field.value.length-(end-start)+value.length>field.maxLength)return report('正文最多 100,000 字。',true);
  remember();field.focus({preventScroll:true});
  field.setRangeText(value,start,end,'end');
  field.setSelectionRange(start+offset,start+offset+length);
  changed()
 }
 const marks={bold:'**',italic:'*',strike:'~~',inlineCode:tick};
 const hints={bold:'加粗文字',italic:'斜体文字',strike:'删除文字',inlineCode:'code',heading2:'小标题',heading3:'三级标题',bullets:'列表项',ordered:'列表项',quotation:'引用文字'};
 function format(id){
  const text=field.value,a=field.selectionStart,b=field.selectionEnd,selected=text.slice(a,b);
  const mark=marks[id];
  if(mark){
   const n=mark.length;
   if(a>=n&&text.slice(a-n,a)===mark&&text.slice(b,b+n)===mark)return replace(a-n,b+n,selected,0,selected.length);
   if(selected.length>2*n&&selected.startsWith(mark)&&selected.endsWith(mark))return replace(a,b,selected.slice(n,-n),0,selected.length-2*n);
   const inner=selected||hints[id];
   return replace(a,b,mark+inner+mark,n,inner.length)
  }
  if(id==='mdLink'){
   const pasted=/^https:\/\/[^\s]+$/i.test(selected),label=pasted||!selected?'链接文字':selected;
   const dest=pasted?selected:'https://';
   return replace(a,b,'['+label+']('+dest+')',pasted?1:label.length+3,pasted?label.length:dest.length)
  }
  if(id==='fence'||id==='rule'){
   const lead=a&&text[a-1]!=='\n'?'\n':'',tail=b===text.length||text[b]!=='\n'?'\n':'';
   if(id==='rule')return replace(a,b,lead+'---'+tail);
   const code=selected||'code';
   return replace(a,b,lead+fence+'\n'+code+'\n'+fence+tail,lead.length+4,code.length)
  }
  const start=text.slice(0,a).lastIndexOf('\n')+1;
  const stop=text.indexOf('\n',b>a&&text[b-1]==='\n'?b-1:b);
  const end=stop<0?text.length:stop;
  const lines=(text.slice(start,end)||hints[id]).split('\n');
  const prefix=i=>({heading2:'## ',heading3:'### ',bullets:'- ',quotation:'> ',ordered:(i+1)+'. '})[id];
  const remove=lines.every((line,i)=>!line||line.startsWith(prefix(i)));
  const content=lines.map((line,i)=>!line?'':remove?line.slice(prefix(i).length):prefix(i)+line.replace(/^(?:#{1,3}|[-+*>]|\d+\.)\s+/,'')).join('\n');
  const skip=remove?0:prefix(0).length;
  return replace(start,end,content,skip,Math.max(0,content.length-skip))
 }
 for(const id of [...Object.keys(hints),'mdLink','rule','fence'])el(id).onclick=()=>format(id);
 field.onkeydown=e=>{
  if(composing||e.isComposing||e.altKey)return;
  if(e.metaKey||e.ctrlKey){
   const key=e.key.toLowerCase();
   if(key==='z'||key==='y'){
    e.preventDefault();return key==='y'||e.shiftKey?history(redo,undo):history(undo,redo)
   }
   const cmd=({b:'bold',i:'italic',e:'inlineCode',k:'mdLink'})[key];
   if(cmd&&!e.shiftKey){e.preventDefault();format(cmd)}
   return
  }
  if(e.key!=='Enter'||e.shiftKey||field.selectionStart!==field.selectionEnd)return;
  const pos=field.selectionStart,before=field.value.slice(0,pos);
  if((before.match(/^[ \t]*\x60{3}/gm)||[]).length%2)return;
  const line=before.slice(before.lastIndexOf('\n')+1);
  const m=line.match(/^(\s*)([-*+>]|(\d{1,8})\.)(\s+)(.*)$/);
  if(!m)return;
  e.preventDefault();
  if(!m[5].trim())return replace(pos-line.length,pos,'');
  const next=m[3]?String(Number(m[3])+1)+'.':m[2];
  return replace(pos,pos,'\n'+m[1]+next+m[4])
 };
 mode(matchMedia('(max-width:680px), (min-width:851px) and (max-width:1040px)').matches?'source':'split');
 return {reset,draw}
}


function editorClient(posts,preview,createStorage){
 'use strict';
 const store=createStorage(posts);
 const el=id=>document.getElementById(id);
 const node=(tag,text)=>{
  const item=document.createElement(tag);
  if(text!==undefined)item.textContent=text;
  return item
 };
 const types={
  idea:['library','灯塔书屋 · 思考'],tech:['library','灯塔书屋 · 技术'],log:['library','灯塔书屋 · 项目手记'],
  comic:['villa','海边别墅 · 漫画'],product:['harbor','作品码头 · 产品']
 };
 Object.assign(types,{diary:['villa','海边别墅 · 随笔'],album:['villa','海边别墅 · 相册'],lab:['harbor','作品码头 · 实验']});
 const areas={
  harbor:{type:'product',name:'项目',body:'项目介绍'},
  library:{type:'idea',name:'文章',body:'正文'},
  villa:{type:'comic',name:'图片',body:'配文（选填）'}
 };
 const urls={projectUrl:'集装箱直达地址',websiteUrl:'官网地址',repoUrl:'开源仓库'};
 const fields=['title','short','summary','date','body',...Object.keys(urls)];
 const sides=['left','right','top','bottom'];
 const blank=scene=>({id:'',revision:0,scene,type:areas[scene].type,title:'',image:'',live:false,draft:false});
 const pending=new Map(),selection=new Map();
 const key=p=>p.scene+'/'+p.id;
 let current=blank('harbor'),photo='',turns=0,source=null,loading=false,saving=false,sequence=0;
 const canvas=el('canvas');
 const state=p=>p.withdrawn?'已下架':p.live?(p.draft?'已发布 · 有新草稿':'已发布'):p.draft?'草稿':'新'+areas[p.scene].name;
 const crop=()=>sides.map(side=>Number(el(side).value));
 const edited=()=>photo instanceof File||turns!==0||crop().some(Boolean);
 const message=(text='',error=false)=>{
  el('status').textContent=text;
  el('status').dataset.error=String(error)
 };
 function list(reveal=false){
  const query=el('query').value.toLowerCase().trim();
  const results=el('results');
  results.replaceChildren();
  const {scene}=current;
  for(const name of Object.keys(areas)){
   const unsaved=pending.has(key(blank(name)));
   el('count-'+name).textContent=posts.filter(p=>p.scene===name).length+(unsaved?1:0);
   el('tab-'+name).setAttribute('aria-pressed',String(name===scene))
  }
  const visible=posts.filter(p=>p.scene===scene);
  if(pending.has(key(blank(scene)))||!current.id)visible.unshift(blank(scene));
  for(const p of visible){
   const item=pending.get(key(p))??p;
   const title=item.title||p.title||(p.id?'无标题':'新'+areas[scene].name);
   const typeLabel=types[item.type][1],dirty=pending.has(key(p));
   const status=dirty?'未保存':state(p);
   const info=typeLabel+' · '+status;
   if(![title,info,item.short,item.summary,item.projectUrl,item.websiteUrl,item.repoUrl].join(' ').toLowerCase().includes(query))continue;
   const button=node('button');
   button.type='button';
   if(scene==='villa'&&typeof item.image==='string'&&/^\/(assets|stats\/image)\//.test(item.image)){
    const img=node('img');img.alt='';img.loading='lazy';img.src=item.image;
    button.append(img)
   }else{
    const index=node('span',p.no||'＋');index.className='index';index.setAttribute('aria-hidden','true');
    button.append(index)
   }
   if(p.id===current.id)button.setAttribute('aria-current','true');
   const row=node('span'),tag=node('em',status),meta=node('small');
   tag.dataset.live=String(p.live&&!p.draft&&!dirty);
   row.className='rowText';
   meta.append(tag,node('span',scene!=='library'&&item.date?item.date:typeLabel.split(' · ')[1]));
   row.append(node('b',title),meta);button.append(row);
   button.onclick=()=>openDoc(p,true);
   results.append(button);
   if(reveal===true&&p.id===current.id&&button.offsetWidth){
    const shift=button.getBoundingClientRect().left-results.getBoundingClientRect().left;
    if(shift<0||shift+button.offsetWidth>results.clientWidth)results.scrollLeft+=shift-3
   }
  }
  if(!results.childElementCount)results.append(node('p','没有匹配的'+areas[scene].name))
 }
 function lock(){
  el('tools').disabled=loading||saving;
  el('browse').disabled=loading||saving;
  el('areas').disabled=loading||saving;
  el('type').disabled=!!current.id;
  el('stage').setAttribute('aria-busy',String(loading||saving))
 }
 function value(){
  const type=el('type').value;
  const data={id:current.id,revision:current.revision,scene:types[type][0],type};
  for(const k of fields){
   if(Object.hasOwn(urls,k)){
    if(type==='product')data[k]=el(k).value.trim()
   }else data[k]=el(k).value
  }
  return data
 }
 function validURL(value){
  if(!/^https:\/\/[^/?#]/i.test(value)||/[\s\\\x00-\x1f\x7f]/.test(value)||value.length>2048)return false;
  try{
   const url=new URL(value);
   return url.protocol==='https:'&&url.hostname&&!url.username&&!url.password
  }catch{return false}
 }
 function external(text,href){
  const link=node('a',text+' ↗');link.href=href;link.target='_blank';link.rel='noopener noreferrer';
  return link
 }
 function labels(){
  el('where').textContent=state(current);
  el('where').dataset.live=String(current.live&&!current.draft);
  el('state').textContent=pending.has(key(current))?'未保存':'';
  el('length').textContent=el('body').value.length.toLocaleString('zh-CN')+' / 100,000';
  el('imageLabel').textContent=el('type').value==='comic'?'别墅挂画 · 发布时必填':'配图';
  el('unpublish').hidden=!current.live;
  el('revert').hidden=!current.draft||!!current.withdrawn;
  el('revert').textContent=current.live?'丢弃草稿，恢复已发布版':'丢弃草稿';
  el('reset').hidden=!pending.has(key(current));
  el('restore').hidden=!current.image||(!edited()&&photo===current.image);
  el('deleteImage').hidden=!photo;
  el('pickImage').textContent=photo?'替换图片':'选择图片';
  if(current.type==='product'){
   const v=value(),target=v.projectUrl||v.websiteUrl;
   const hint=el('target');
   if(!target)hint.textContent='集装箱将打开站内项目详情。';
   else if(!validURL(target))hint.textContent='请填写完整的 HTTPS 网址。';
   else hint.replaceChildren('集装箱将打开'+(v.projectUrl?'项目地址':'官网')+' ',external(new URL(target).hostname,target))
  }
 }
 // Keep unsaved work per document only for this tab, including the original File.
 function change(event){
  const wasDirty=pending.has(key(current));
  pending.set(key(current),{...value(),image:photo,turns,crop:crop()});
  message();labels();md.draw();
  if(!wasDirty||event?.target!==el('body'))list()
 }
 function firstIn(scene){
  return posts.find(p=>p.scene===scene)??blank(scene)
 }
 for(const scene of Object.keys(areas))el('tab-'+scene).onclick=()=>{
  if(loading||saving)return;
  el('query').value='';
  const id=selection.get(scene);
  openDoc(id===''?blank(scene):posts.find(p=>p.id===id)??firstIn(scene))
 };
 function openDoc(p,focus=false){
  if(saving||loading)return;
  current=p;selection.set(p.scene,p.id);
  const v=pending.get(key(p))??p;
  for(const k of fields)el(k).value=v[k]??'';
  const {scene}=p,{name,body}=areas[scene];
  const villa=scene==='villa';
  el('stage').dataset.scene=scene;
  el('collection').textContent='我的'+name;
  el('new').textContent='＋ 新建'+name;
  el('query').placeholder='查找'+name+'或草稿';
  el('type').replaceChildren();
  for(const [kind,[,description]] of Object.entries(types)){
   if(kind===v.type||(!p.id&&scene==='library'&&types[kind][0]===scene))el('type').add(new Option(description,kind))
  }
  el('type').value=v.type;
  el('category').hidden=scene!=='library';
  if(scene==='library')el('metadata').before(el('name'));
  else el('metadata').prepend(el('name'));
  el('titleLabel').textContent=scene==='harbor'?'项目名称':villa?'图片标题':'文章标题';
  el('title').placeholder=villa?'选择图片后默认使用文件名':'输入标题，或留空从正文生成';
  el('bodyLabel').textContent=body;
  el('body').rows=scene==='library'?11:4;
  el('addresses').hidden=v.type!=='product';
  if(villa)el('filebar').after(el('media'));
  else el('fields').append(el('media'));
  setCrop(v.turns,v.crop);md.reset();
  message();list(true);
  loadPhoto(v.image||'',false);
  if(focus){
   if(matchMedia('(max-width:850px)').matches||el('stage').getBoundingClientRect().top<0)el('stage').scrollIntoView();
   el(villa?'pickImage':'title').focus({preventScroll:true})
  }
 }
 function validateText(v){
  for(const [key,label,max] of [['title','标题',100],['short','短标题',40],['summary','摘要',240],['body','正文',100000]]){
   if(v[key].length>max)throw Error(label+'最多 '+max+' 字。')
  }
  for(const [name,label] of Object.entries(urls))if(v[name]&&!validURL(v[name]))throw Error(label+'须使用完整的 HTTPS 网址，不能包含账号或口令。');
  if(v.date&&!/^\d{4}-\d{2}-\d{2}$/.test(v.date))throw Error('日期请使用 YYYY-MM-DD。');
  if(/<\s*(?:!doctype\s+html|html|head|body|script|svg|iframe)\b/i.test(v.body))throw Error('不支持 HTML 或 SVG 文档，请使用 Markdown 或纯文本。')
 }
 function importText(text){
  let body=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  if(body.includes('\0'))throw Error('文件含有非文本数据，请导入 UTF-8 文档。');
  const data=value();
  const match=body.match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
  if(match){
   for(const line of match[1].split('\n')){
    const pair=line.match(/^([a-zA-Z]+):\s*(.*?)\s*$/);
    if(!pair||!['title','short','date','summary',...Object.keys(urls)].includes(pair[1])||!Object.hasOwn(data,pair[1]))continue;
    let v=pair[2];
    if(v.startsWith('"')){
     try{v=JSON.parse(v)}catch{throw Error('文稿信息的双引号格式有误。')}
    }
    if(typeof v!=='string'||/[\x00-\x1f]/.test(v))throw Error('请检查文稿信息中的换行和特殊字符。');
    data[pair[1]]=v
   }
   body=match[2].replace(/^\n/,'')
  }
  const heading=body.match(/^# +(.+?)(?:\n|$)/);
  if(!data.title&&heading){data.title=heading[1].trim();body=body.slice(heading[0].length).trimStart()}
  if(!body.trim()&&!data.title.trim())throw Error('文件中没有可导入的文字。');
  data.body=body;
  validateText(data);
  if(data.date){
   const date=new Date(data.date+'T00:00:00Z');
   if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==data.date)throw Error('文稿日期无效。')
  }
  if(el('body').value&&!confirm('导入将替换当前正文及文档中指定的标题等信息，是否继续？'))return;
  for(const k of fields)el(k).value=data[k]??'';
  md.reset();change();message('已导入，请预览后保存。')
 }
 function download(){
  const v=value();
  const meta=['title','short','summary','date',...Object.keys(urls)].filter(k=>v[k]).map(k=>k+': '+JSON.stringify(v[k]));
  meta.push('published: '+Boolean(current.live&&!current.draft&&!pending.has(key(current))));
  const markdown=['---',...meta,'---','',v.body].join('\n');
  const link=node('a');
  link.href=URL.createObjectURL(new Blob([markdown],{type:'text/markdown;charset=utf-8'}));
  link.download=(v.title.trim()||'我的文稿').replace(/[\\/:*?"<>|\x00-\x1f]/g,'-')+'.md';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 function setCrop(angle=0,values=[0,0,0,0]){
  turns=angle;
  sides.forEach((side,i)=>{el(side).value=values[i]})
 }
 function draw(){
  if(!source)return;
  const w=source.naturalWidth,h=source.naturalHeight;
  const [left,right,top,bottom]=crop();
  const width=turns%2?h:w,height=turns%2?w:h;
  const cw=width*(100-left-right)/100,ch=height*(100-top-bottom)/100;
  const scale=Math.min(1,3200/Math.max(cw,ch));
  canvas.width=Math.max(1,Math.round(cw*scale));
  canvas.height=Math.max(1,Math.round(ch*scale));
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.scale(canvas.width/cw,canvas.height/ch);
  ctx.translate(width*(.5-left/100),height*(.5-top/100));
  ctx.rotate(turns*Math.PI/2);
  ctx.drawImage(source,-w/2,-h/2);
  el('info').textContent=canvas.width+' × '+canvas.height+' px'+(edited()?' · WebP':'');
  sides.forEach(side=>{el(side+'Value').textContent=el(side).value+'%'})
 }
 async function decode(file){
  if(file.size>32*1024*1024)throw Error('请选择小于 32 MB 的图片。');
  const bytes=new Uint8Array(await file.slice(0,16).arrayBuffer());
  const sig=String.fromCharCode(...bytes);
  if(!(/^\x89PNG\r\n\x1a\n/.test(sig)||/^\xff\xd8\xff/.test(sig)||(sig.startsWith('RIFF')&&sig.slice(8,12)==='WEBP')||sig.slice(4,12)==='ftypavif')){
   throw Error('请选择 JPG、PNG、WebP 或 AVIF 图片。')
  }
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();
   img.src=url;
   await img.decode();
   if(img.naturalWidth*img.naturalHeight>60000000)throw Error('图片分辨率过高，请压缩后再试。');
   return img
  }finally{URL.revokeObjectURL(url)}
 }
 async function loadPhoto(next,replace){
  const token=++sequence;
  loading=true;lock();
  try{
   let image=null;
   if(next){
    if(next instanceof File)image=await decode(next);
    else{
     image=await decode(await store.photo(next))
    }
   }
   if(token!==sequence)return;
   photo=next;source=image;
   if(replace)setCrop();
   if(replace&&next instanceof File&&current.scene==='villa'&&!el('title').value.trim()){
    el('title').value=Array.from(next.name.replace(/\.[^.]+$/,'').replace(/[\r\n]/g,' ').trim()).slice(0,100).join('')
   }
   el('picture').hidden=!image;
   draw();
   if(replace)change()
  }catch(error){
   if(!replace){photo=next;source=null;el('picture').hidden=true}
   message(error instanceof Error&&error.name==='Error'?error.message:'无法读取图片，请检查格式或更换图片。',true)
  }finally{
   if(token===sequence){loading=false;lock();labels()}
  }
 }
 async function webp(){
  if(!photo||!edited())return photo;
  if(!source)throw Error('图片未能完整载入，请重新选择。');
  for(const quality of [.92,.83,.72,.6]){
   const file=await new Promise(done=>canvas.toBlob(done,'image/webp',quality));
   if(file?.type!=='image/webp')throw Error('当前浏览器不支持 WebP 导出，请换用新版 Chrome 或 Edge。');
   if(file.size>4*1024*1024)continue;
   return new Promise((ok,fail)=>{
    const reader=new FileReader();
    reader.onerror=()=>fail(Error('转换图片失败，请重试。'));
    reader.onload=()=>ok(reader.result);
    reader.readAsDataURL(file)
   })
  }
  throw Error('图片压缩后仍超过 4 MB，请缩小或裁切图片。')
 }
 function previewDoc(){
  const v=value();
  try{validateText(v)}catch(error){message(error.message,true);return}
  const article=el('article');
  article.replaceChildren(node('small',types[v.type][1]+(v.date?'　'+v.date:'')),node('h2',v.title||v.body.trim().split('\n')[0].slice(0,40)||'未命名文稿'));
  if(v.summary){const s=node('p',v.summary);s.className='summary';article.append(s)}
  if(source){
   const image=node('canvas');
   image.width=canvas.width;image.height=canvas.height;
   image.getContext('2d').drawImage(canvas,0,0);
   image.setAttribute('aria-label',v.title||'配图');
   article.append(image)
  }
  for(const [field,label] of Object.entries(urls))if(v[field])article.append(external(label+' · '+v[field],v[field]));
  const content=node('div');
  content.className='mdText';content.innerHTML=renderPost(v.body);
  article.append(content)
  el('preview').showModal();el('preview').scrollTop=0
 }
 async function save(action){
  if(loading||saving)return;
  message();
  const discard=action==='discard',publish=action==='publish',withdraw=action==='unpublish';
  if(withdraw){
   if(pending.has(key(current)))return message('请先保存草稿或放弃修改，再下架。',true);
   if(!confirm('确认从'+(preview?'本地预览':'正式网站')+'下架《'+current.title+'》？文稿将保留在后台，重新发布可恢复原链接。'))return
  }
  if(discard&&!confirm(current.live?'丢弃当前草稿和未保存修改，恢复这篇文稿的已发布版本？':'丢弃这篇未发布的草稿？此操作无法撤销。'))return;
  try{
   const data=discard||withdraw?{id:current.id,revision:current.revision}:value();
   if(!discard&&!withdraw){
    validateText(data);
    if(!data.title.trim()&&!data.body.trim())throw Error('请填写标题或正文。');
    if(publish&&data.type==='comic'&&!photo)throw Error('请先选择漫画图片。');
    if(publish&&!preview&&!confirm('确认发布到正式网站？读者将能看到这篇文稿和配图。'))return
   }
   saving=true;lock();
   message(withdraw?'正在下架…':discard?'正在丢弃草稿…':'正在保存…');
   if(!discard&&!withdraw)data.image=await webp();
   const {id}=data;
   const result=await store.save(data,action);
   pending.delete(key(current));
   const index=posts.findIndex(p=>p.id===id);
   if(index>=0)posts.splice(index,1);
   if(result.post)posts.unshift(result.post);
   saving=false;
   el('query').value='';
   openDoc(result.post??firstIn(current.scene));
   message(withdraw?'已下架。重新发布后会恢复原链接。':discard?'草稿已丢弃。':publish?(preview?'已更新本地预览，正式网站保持不变。':'已发布到正式网站。'):'已保存草稿，读者看不到这次修改。')
  }catch(error){
   message(error instanceof TypeError?'网络请求失败，请检查连接后重试。':error.message,true)
  }finally{saving=false;lock()}
 }
 const md=mountMarkdown(el,change,message);
 for(const id of [...fields,'type'])el(id).addEventListener('input',change);
 el('query').oninput=list;
 el('new').onclick=()=>{el('query').value='';openDoc(blank(current.scene),true)};
 el('reset').onclick=()=>{
  if(confirm('放弃本篇未保存的修改？已保存的版本不受影响。')){
   pending.delete(key(current));openDoc(current)
  }
 };
 el('import').onclick=()=>el('textfile').click();
 el('textfile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  loading=true;lock();
  try{
   if(!/\.(md|txt)$/i.test(file.name)||file.size>512*1024)throw Error('请选择不超过 512 KB 的 .md 或 .txt 文件。');
   importText(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
  }catch(error){message(error instanceof TypeError?'请导入 UTF-8 编码的文档。':error.message,true)}
  finally{loading=false;lock()}
 };
 el('download').onclick=download;
 el('pickImage').onclick=()=>el('imagefile').click();
 el('imagefile').onchange=e=>{
  const file=e.target.files[0];e.target.value='';
  if(file)loadPhoto(file,true)
 };
 el('deleteImage').onclick=()=>loadPhoto('',true);
 el('restore').onclick=()=>loadPhoto(current.image,true);
 for(const [i,id] of sides.entries())el(id).oninput=()=>{
  el(id).value=Math.min(Number(el(id).value),95-Number(el(sides[i^1]).value));draw();change()
 };
 el('rotate').onclick=()=>{
  const [left,right,top,bottom]=crop();
  setCrop((turns+1)%4,[bottom,top,left,right]);draw();change()
 };
 el('clearCrop').onclick=()=>{setCrop();draw();change()};
 el('review').onclick=previewDoc;
 el('preview').onclose=()=>el('article').replaceChildren();
 el('close').onclick=()=>el('preview').close();
 for(const [id,action] of [['revert','discard'],['unpublish','unpublish'],['save','draft'],['publish','publish']])el(id).onclick=()=>save(action);
 window.addEventListener('pageshow',event=>{
  if(event.persisted){pending.clear();location.reload()}
 });
 window.addEventListener('beforeunload',event=>{
  if(pending.size||saving){event.preventDefault();event.returnValue=''}
 });
 openDoc(firstIn(posts[0]?.scene??'harbor'))
}

export function editorPage({siteName,preview,posts,nonce=''},storage=serverStorage){
 const data=JSON.stringify(posts).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
 const nonceAttr=nonce&&/^[a-zA-Z0-9+/_=-]+$/.test(nonce)?' nonce="'+nonce+'"':'';
 const sliders=[['left','左侧'],['right','右侧'],['top','上方'],['bottom','下方']].map(([id,label])=>
  `<label>裁去${label}<output id="${id}Value" for="${id}">0%</output><input type="range" min="0" max="95" step="1" value="0" id="${id}"></label>`).join('');
 return documentHTML(siteName,'内容管理',editorCSS,`
${adminHeader(siteName,'editor',preview)}
<main class="wrap">
<div class="heading"><h1>内容管理</h1>
<p class="sub">${preview?'修改只保存在本机。':'草稿仅自己可见，发布后读者即可查看。'}</p></div>
<noscript>请开启 JavaScript 以编辑文稿。</noscript>
<fieldset class="areas" id="areas" aria-label="选择管理区域">
${areaTabs()}
</fieldset>
<div class="workspace">
<aside class="panel"><fieldset id="browse">
<div class="row"><h2 id="collection">我的文稿</h2><button class="btn mini primary" id="new">＋ 新建文稿</button></div>
<div class="search">${icon('search')}<input type="search" id="query" placeholder="查找文稿" aria-label="查找文稿"></div>
<div id="results"></div>
</fieldset></aside>
<section class="compose panel" id="stage">
<fieldset id="tools">
<div class="fields" id="fields">
<div class="row filebar" id="filebar">
<div><h2 class="badge" id="where">文稿</h2> <span id="state"></span></div>
<div class="tools">
<input id="textfile" type="file" accept=".md,.txt" hidden>
<button class="btn mini" id="import">${icon('upload')}导入文档</button><button class="btn mini" id="download" title="下载文稿文字与标题、摘要等信息，图片单独管理">${icon('download')}下载 Markdown</button>
</div></div>
<div class="meta top" id="metadata">
<label id="category">文章分类<select id="type"></select></label>
<label>日期 <small>默认今天</small><input type="date" id="date"></label>
</div>
<label id="name"><span id="titleLabel">标题</span><input type="text" id="title" maxlength="100" placeholder="输入标题，或留空从正文生成"></label>
<section id="addresses" class="addresses" hidden>
<div class="row"><h2>${icon('link')}项目链接</h2><small>仅填写可公开访问的 HTTPS 地址</small></div>
<label>集装箱直达地址<input id="projectUrl" type="url" autocomplete="off" spellcheck="false" maxlength="2048" placeholder="留空时优先打开官网，其次为项目详情"></label>
<div class="meta"><label>官网地址<input id="websiteUrl" type="url" spellcheck="false" autocomplete="off" maxlength="2048" placeholder="https://"></label>
<label>开源仓库<input id="repoUrl" type="url" spellcheck="false" autocomplete="off" maxlength="2048" placeholder="https://"></label></div>
<p id="target"></p>
</section>
<div id="mdSlot"><div class="writing" id="writing" data-mode="split">
<div class="row"><label for="body"><span id="bodyLabel">正文</span> <span class="mdLabel">Markdown</span></label>
<div class="mdView"><div role="group" aria-label="编辑视图">
<button type="button" id="md-source" aria-pressed="false">编辑</button>
<button type="button" id="md-split" aria-pressed="true">分栏</button>
<button type="button" id="md-preview" aria-pressed="false">预览</button>
</div><button type="button" id="mdExpand" title="专注写作" aria-label="专注写作" aria-pressed="false">${icon('expand')}${icon('contract')}</button></div></div>
<div class="manuscript">
<div class="formatbar" role="group" aria-label="Markdown 排版">${markdownToolbar()}</div>
<div class="mdPanes" id="mdPanes">
<div class="mdSource" id="mdSource"><pre id="mdPaint" aria-hidden="true"></pre><textarea rows="11" maxlength="100000" id="body" placeholder="写下 Markdown 正文，或导入 .md、.txt 文稿"></textarea></div>
<div id="mdLive" role="region" tabindex="0" aria-label="正文实时预览" class="mdText"></div>
</div>
<div class="mdFoot"><span id="mdPosition">Markdown</span><small id="length"></small></div>
</div></div></div>

<label>短标题 <small>选填，最多 40 字</small><input id="short" maxlength="40" type="text" placeholder="用于场景中的简短展示"></label>
<label>摘要 <small>选填，最多 240 字</small><textarea rows="2" id="summary" maxlength="240" placeholder="用一两句话概括内容"></textarea></label>
<section class="media" id="media">
<div class="row">
<div><h2 id="imageTitle" class="tools">${icon('image')}<span id="imageLabel">配图</span></h2><p class="sub">支持 JPG、PNG、WebP 和 AVIF，最长边保留 3200 像素。</p></div>
<div class="tools">
<input hidden type="file" id="imagefile" accept="image/jpeg,image/png,image/webp,image/avif">
<button class="btn mini" id="pickImage">选择图片</button>
<button class="text" id="restore" hidden>恢复原图</button>
<button class="text danger" id="deleteImage" hidden>移除图片</button>
</div></div>
<div id="picture" hidden>
<div class="stage"><canvas id="canvas" aria-label="裁切后的图片"></canvas><small id="info"></small></div>
<div class="sliders"><div class="tools"><button class="btn mini" id="rotate">顺时针旋转 90°</button><button class="text" id="clearCrop">重置裁切与角度</button></div>${sliders}</div>
</div></section>
</div>
<div class="commit">
<div class="row"><div class="tools"><button class="text" id="reset" hidden>放弃修改</button><button class="text danger" id="unpublish" hidden>下架</button><button class="text danger" id="revert" hidden>丢弃草稿</button></div>
<div class="tools"><button class="btn" id="review">${icon('review')}全文预览</button><button class="btn" id="save">${icon('save')}保存草稿</button><button class="btn primary" id="publish">${icon('send')}${preview?'更新本地预览':'发布到正式站'}</button></div></div>
<p role="status" id="status" aria-live="polite"></p></div>
</fieldset></section>
</div></main>
<dialog id="writingRoom" class="wrap" aria-label="专注写作"></dialog>
<dialog id="preview" aria-labelledby="previewTitle"><div class="row"><h2 id="previewTitle">图文预览</h2><button class="btn mini" id="close">继续编辑</button></div><article id="article"></article></dialog>
<script${nonceAttr}>${htmlText.toString()}
${renderPost.toString()}
${mountMarkdown.toString()}
;(${editorClient.toString()})(${data},${Boolean(preview)},${storage.toString()})</script>`)
}
