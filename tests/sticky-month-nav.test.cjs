const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}
const {ctx,E}=setup();
let styles={},height=51.5,resize,notify,observed;
ctx.document.documentElement={style:{setProperty:(k,v)=>styles[k]=v}};
nodes.nav={getBoundingClientRect:()=>({height})};
ctx.window.addEventListener=(type,fn)=>{if(type==='resize')resize=fn};
ctx.ResizeObserver=class{constructor(fn){notify=fn}observe(el){observed=el}};
E('initStickyNav()');
assert.equal(styles['--sticky-nav-height'],'51.5px');
assert.equal(observed,nodes.nav);
height=61;notify();assert.equal(styles['--sticky-nav-height'],'61px');
height=69;resize();assert.equal(styles['--sticky-nav-height'],'69px');
height=0;notify();assert.equal(styles['--sticky-nav-height'],'69px');
for(const view of ['overview','entryView','sharedView','thirdView','investView','cardView']){
 const markup=E(view+'()');
 assert.match(markup,/class="toolbar date-nav no-print"/,view);
 assert.match(markup,/aria-label="Mês anterior"/,view);
 assert.match(markup,/aria-label="Próximo mês"/,view);
}
const css=fs.readFileSync('styles.css','utf8');
assert.match(css,/\.date-nav\{[^}]+position:sticky;top:var\(--sticky-nav-height,56px\);z-index:4;background:var\(--bg\)/);
assert.match(css,/nav\{[^}]+position:sticky;top:0;z-index:5/);
assert.match(css,/\.date-nav\{[^}]+grid-template-columns:44px minmax\(0,1fr\) 44px/);
console.log('Seletor de mês fixo: testes aprovados');
