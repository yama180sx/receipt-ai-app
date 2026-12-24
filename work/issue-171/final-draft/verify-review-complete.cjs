const fs=require('fs'),vm=require('vm'),path=require('path');
const postcss=require(path.resolve('frontend/node_modules/postcss'));
const html=fs.readFileSync(path.join(__dirname,'all-screens-review-complete.html'),'utf8');
const script=html.match(/<script>\n(const screens=[\s\S]*?)<\/script><\/body>/)[1];
const data=JSON.parse(script.match(/^const screens=([\s\S]*?);\nconst nav=/)[1]);
if(data.length!==38 || new Set(data.map(x=>x.title)).size!==38) throw Error('screen inventory');
let count=0;
for(const page of data){
 if(!Array.isArray(page.states))throw Error(page.title+' states missing');
 for(const [label,source] of [['通常',page.source],...page.states.map(s=>[s.label,s.source])]){
  count++;
  if(!source.includes('Shared visual rules for the review illustrations'))throw Error(page.title+' '+label+' shared CSS missing');
  const styles=[...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
  for(const css of styles)try{postcss.parse(css[1]);}catch(e){throw Error(page.title+' '+label+' CSS: '+e.message)}
  if(label!=='通常' && (!source.includes('スマートフォン')||!source.includes('Web')))throw Error(page.title+' '+label+' layouts missing');
  const old=source.split('/* Shared visual rules')[0];
  if(/!important/i.test(old))throw Error(page.title+' '+label+' priority conflict');
 }
}
class E {constructor(){this.children=[];this.listeners={};this.attrs={};this.value='';this.title='';this.srcdoc='';this.textContent=''}appendChild(x){this.children.push(x)}replaceChildren(){this.children=[]}addEventListener(n,f){this.listeners[n]=f}setAttribute(n,v){this.attrs[n]=v}}
let nav=new E(),theme=new E(),zoom=new E(),state=new E(),view=new E(),status=new E();theme.value='system';zoom.value='1';
let document={getElementById(id){return {nav,theme,zoom,state,view,status}[id]},createElement(){return new E()}};
vm.runInNewContext(script,{document,matchMedia:()=>({matches:false,addEventListener(){}})});
for(let i=0;i<data.length;i++){
 nav.children[i].listeners.click(); if(state.children.length!==data[i].states.length+1)throw Error(data[i].title+' state options');
 for(const mode of ['light','dark','system']){theme.value=mode;theme.listeners.change();for(let j=-1;j<data[i].states.length;j++){
  state.value=j<0?'normal':String(j);state.listeners.change();
  let expected=j<0?data[i].title:data[i].title+'：'+data[i].states[j].label;
  if(view.title!==expected||!view.srcdoc.includes('color-scheme:'))throw Error(expected+' '+mode+' draw');
 }}
}
zoom.value='1.5';zoom.listeners.change();if(!view.srcdoc.includes('zoom:1.5'))throw Error('zoom');
console.log(`PASS: ${data.length} screens, ${count} normal/state illustrations, CSS parse & priority audit, every state × 3 modes, zoom`);
