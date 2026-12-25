// Step 1: Main.dc.html (the source) -> _work/standalone.html (a plain page with a tiny built-in runtime).
const fs=require('fs');
const src=fs.readFileSync('Main.dc.html','utf8');
const script=src.slice(src.indexOf('data-dc-script'));const js=script.slice(script.indexOf('>')+1,script.indexOf('</script>'));
let body=src.slice(src.indexOf('<x-dc>')+6,src.indexOf('</x-dc>'));
const helm=body.slice(body.indexOf('<helmet>'),body.indexOf('</helmet>')+9);
body=body.replace(helm,'');
const head=helm.replace('<helmet>','').replace('</helmet>','');
let tpl=body.replace(/\bon(\w+)="\{\{\s*([^}]+?)\s*\}\}"/g,'data-on-$1="{{$2}}"').replace(/\bref="\{\{\s*([^}]+?)\s*\}\}"/g,'data-ref="{{$1}}"').replace(/>\s*\n\s*</g,'><');
const map={};fs.readFileSync('menu_photos_map/blobs.txt','utf8').trim().split(/\r?\n/).forEach(l=>{const [id,h]=l.trim().split(/\s+/);map[h]=id;});
let jsx=js;
for(const[h,n] of Object.entries(map)){tpl=tpl.split('/_blob/'+h).join('img/'+n+'.jpg');jsx=jsx.split('/_blob/'+h).join('img/'+n+'.jpg');}
const leftover=(jsx+tpl).match(/_blob\/[0-9a-f]+/g);
const runtime=`
const TPL=${JSON.stringify(tpl)};
class DCLogic{ setState(o){this.state={...this.state,...o};this.__q();} }
${jsx}
;(function(){
const get=(s,p)=>p.trim().split('.').reduce((a,k)=>a==null?a:a[k],s);
const tokRe=/<(\\/?)(sc-if|sc-for)([^>]*)>/g;
function parse(src){let pos=0;const root={children:[]};const st=[root];let m;tokRe.lastIndex=0;
 while((m=tokRe.exec(src))){const top=st[st.length-1];if(m.index>pos)top.children.push({text:src.slice(pos,m.index)});pos=m.index+m[0].length;
  if(m[1])st.pop();else{const n={tag:m[2],attrs:m[3],children:[]};top.children.push(n);st.push(n);}}
 root.children.push({text:src.slice(pos)});return root;}
const tree=parse(TPL);let H=[];
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const holes=(s,sc)=>s.replace(/\\{\\{\\s*([^}]+?)\\s*\\}\\}/g,(_,p)=>{const v=get(sc,p);if(typeof v==='function'){H.push(v);return String(H.length-1);}return v==null?'':String(v).replace(/[&<>"']/g,c=>ESC[c]);});
function render(n,sc){let o='';for(const ch of n.children){
 if(ch.text!==undefined){o+=holes(ch.text,sc);continue;}
 if(ch.tag==='sc-if'){const v=get(sc,/value="\\{\\{\\s*([^}]+?)\\s*\\}\\}"/.exec(ch.attrs)[1]);if(v&&v!=='false')o+=render(ch,sc);}
 else{const L=get(sc,/list="\\{\\{\\s*([^}]+?)\\s*\\}\\}"/.exec(ch.attrs)[1])||[];const as=/as="([^"]+)"/.exec(ch.attrs)[1];L.forEach((it,i)=>{o+=render(ch,{...sc,[as]:it,$index:i});});}}
 return o;}
const KEEP=new Set(['live']);
function syncAttrs(a,b){
 for(const {name,value} of [...b.attributes]){
  if(name==='class'){const keep=[...a.classList].filter(c=>KEEP.has(c));const nv=b.className+(keep.length?' '+keep.join(' '):'');if(a.className!==nv)a.className=nv;}
  else if(a.getAttribute(name)!==value)a.setAttribute(name,value);}
 for(const {name} of [...a.attributes]) if(!b.hasAttribute(name)&&name!=='class') a.removeAttribute(name);
 if(a.tagName==='svg'||a.namespaceURI!=='http://www.w3.org/1999/xhtml'){}
}
function morph(a,b){
 const ac=[...a.childNodes],bc=[...b.childNodes];
 for(let i=0;i<bc.length;i++){const x=ac[i],y=bc[i];
  if(!x){a.appendChild(y.cloneNode(true));continue;}
  if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName){a.replaceChild(y.cloneNode(true),x);continue;}
  if(y.nodeType===3){if(x.nodeValue!==y.nodeValue)x.nodeValue=y.nodeValue;continue;}
  if(y.nodeType===1){syncAttrs(x,y);morph(x,y);}
 }
 while(a.childNodes.length>bc.length)a.removeChild(a.lastChild);
}
function wire(root){
 root.querySelectorAll('*').forEach(el=>{
  for(const at of [...el.attributes]){
   let m=/^data-on-(\\w+)$/.exec(at.name);
   if(m){let t=m[1].toLowerCase(),cap=false;if(t.endsWith('capture')){t=t.slice(0,-7);cap=true;}
    const key=t+(cap?'C':'');el._h=el._h||{};el._h[key]=H[+at.value];el._l=el._l||{};
    if(!el._l[key]){el._l[key]=1;el.addEventListener(t,(ev)=>{const f=el._h[key];if(f)f(ev);},cap);}}
   if(at.name==='data-ref'&&H[+at.value])H[+at.value](el);
  }});
}
const root=document.getElementById('app');
const comp=new Component();
let pending=false;
comp.__q=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;draw();});};
function draw(){H=[];const html=render(tree,comp.renderVals());
 const t=document.createElement('div');t.innerHTML=html;
 if(!root.firstChild)root.innerHTML=html;else morph(root,t);
 wire(root);}
draw();
if(comp.componentDidMount)comp.componentDidMount();
})();`;
let page=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>ScrollMyMenu – local diner preview</title><meta name="theme-color" content="#0F0E0C">
${head}
<style>html,body{margin:0;background:#0F0E0C}#app{position:relative}</style></head><body><div id="app"></div>
<script>${runtime.replace(/<\/script>/g,'<\\/script>')}</script><script>document.addEventListener('error',function(e){var t=e.target;if(!t||t.tagName!=='IMG')return;var n=(t._retry||0)+1;if(n>6)return;t._retry=n;var base=t.getAttribute('src').split('?')[0];setTimeout(function(){t.src=base+'?r='+n;},1200*n);},true);</script></body></html>`;
// languages of the sample menu (lang.js), added as its own script at the end of the page
page=page.replace(/<\/body>(?![\s\S]*<\/body>)/,()=>'<script>'+fs.readFileSync('lang.js','utf8').replace(/<\/script/gi,'<\\/script')+'</script></body>');
if(!page.includes('smm_lang'))throw new Error('lang.js was not added: no </body> found');
fs.mkdirSync('_work',{recursive:true});fs.writeFileSync('_work/standalone.html',page);
console.log('built',page.length,'leftover blobs',leftover);
