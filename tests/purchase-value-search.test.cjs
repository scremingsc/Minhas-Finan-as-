const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(async()=>{
 const {E}=setup();
 E(`globalThis.c6=db.cards[0].id;globalThis.xp=db.cards[2].id;update(()=>{db.purchases=[
 {id:'a',card:c6,kind:'one',start:'2027-01',end:'',n:1,value:2294,desc:'GRAN ROYALLE Osasco BRA',inboxId:'a',over:{}},
 {id:'b',card:xp,kind:'one',start:'2027-02',end:'',n:1,value:2294,desc:'Pomar da vila',over:{}},
 {id:'c',card:c6,kind:'part',start:'2027-01',end:'',n:3,value:6882,desc:'Compra Parcelada',over:{'2027-02':{v:2500},'2027-03':{skip:true}}},
 {id:'d',card:c6,kind:'one',start:'2027-01',end:'',n:1,value:-2294,desc:'Estorno',over:{}},
 {id:'e',card:c6,kind:'rec',start:'2027-01',end:'2027-02',n:1,value:2294,desc:'Mensalidade',over:{}}
 ]})`);
 const ids=expr=>JSON.parse(E('JSON.stringify('+expr+'.map(r=>r.id+"|"+r.m))'));
 assert.equal(E("optionalPurchaseValue('')"),null);
 assert.equal(E("optionalPurchaseValue('R$ 22,94')"),2294);
 assert.equal(E("optionalPurchaseValue('-R$ 22,94')"),-2294);
 assert.deepEqual(ids("purchaseSearchRows('','','2027-02',2294)"),['e|2027-02','b|2027-02','e|2027-01','c|2027-01','a|2027-01']);
 assert.deepEqual(ids("purchaseSearchRows('gran','','2027-02',2294)"),['a|2027-01']);
 assert.deepEqual(ids("purchaseSearchRows('','2027-02','2027-02',2500)"),['c|2027-02']);
 assert.deepEqual(ids("purchaseSearchRows('','','2027-02',-2294)"),['d|2027-01']);
 assert.deepEqual(ids("purchaseSearchRows('','','2027-02',6882)"),[]);
 assert.deepEqual(JSON.parse(E("JSON.stringify(purchaseDescriptionMatches('gran',db.purchases))")),['Gran Royalle']);
 assert.deepEqual(JSON.parse(E("JSON.stringify(purchaseDescriptionMatches('pomar',db.purchases))")),['Pomar Da Vila']);
 assert.equal(E("db.purchases[1].desc"),'Pomar da vila');
 E("entryFilters()");assert.match(E('modalBody'),/name="filterValue"/);
 E(`globalThis.values={card:c6,kind:'',dest:'',descriptionFilter:'',filterValue:'R$ 22,94'}`);
 assert.equal(E("submit({get:k=>values[k]??null,has:k=>Object.hasOwn(values,k)})"),true);
 assert.equal(E("entries('2027-01').filter(entryMatchesFilter).reduce((a,p)=>a+p.v,0)"),6882);
 assert.match(E("entryFilterLabels().join(' ')"),/22,94/);
 E("resetEntryFilters()");assert.equal(E('filterValue'),null);
 assert.equal(E("entries('2027-01').filter(entryMatchesFilter).length"),4);
 // Simulate the search dialog's live value input.
 E(`Object.assign($('modal'),{showModal(){this.open=true}});for(let key of ['purchaseSearchQuery','purchaseSearchMonth','purchaseSearchValue','purchaseSearchResults'])Object.assign($(key),{value:'',listeners:{},addEventListener(n,f){this.listeners[n]=f},focus(){}});searchPurchases();$('purchaseSearchValue').value='2294';$('purchaseSearchValue').listeners.input({inputType:'insertText'})`);
 assert.match(E("$('purchaseSearchValue').value"),/22,94/);assert.match(E("$('purchaseSearchResults').innerHTML"),/Gran Royalle/);assert.doesNotMatch(E("$('purchaseSearchResults').innerHTML"),/Osasco BRA|Estorno/);
 console.log('PASS: busca por valor, combinação de filtros, centavos, estorno, parcelas e sugestões com iniciais maiúsculas');
})().catch(e=>{console.error(e);process.exitCode=1})
