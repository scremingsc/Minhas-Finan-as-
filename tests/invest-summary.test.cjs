const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};resetEntryFilters=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}
const {E}=setup();
E("month='2027-01';db.start=month;db.reserve.initial=420000;db.reserve.includeInAssets=true;db.assets=[{id:'t',name:'Teste',bank:'Banco',capital:200817,balance:200817,date:'2027-01-01'}]");
const before=E('JSON.stringify(db)');
const html=E('investView()');
assert.doesNotMatch(html,/Saldo disponível efetivo|Patrimônio financeiro bruto/);
assert.ok(html.includes(E("tile('Patrimônio investido (reservas + ativos selecionados)',620817)")));
assert.match(html,/Reserva prevista/);
assert.match(html,/Compras com valor reservado/);
assert.equal(E('JSON.stringify(db)'),before);
E('db.reserve.includeInAssets=false');
assert.ok(E("investView().includes(tile('Patrimônio investido (reservas + ativos selecionados)',200817))"));
console.log('PASS: resumo de investimentos e composição do patrimônio');
