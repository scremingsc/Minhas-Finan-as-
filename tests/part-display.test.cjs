const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}
const {E}=setup();
E(`month='2027-01';filterMonth=month;globalThis.c6=db.cards[0].id;db.purchases=[
{id:'a',card:c6,kind:'one',start:month,n:1,value:15000,desc:'Compra Avulsa',share:10000,wifeCard:true,over:{}},
{id:'b',card:c6,kind:'part',start:month,n:6,firstPart:5,totalParts:10,value:30000,desc:'Parcelada',share:10000,over:{}},
{id:'c',card:c6,kind:'rec',start:month,n:1,value:2000,desc:'Recorrente',share:10000,over:{}},
{id:'d',card:c6,kind:'one',start:month,n:1,value:1000,desc:'Compra Mae',third:'mae',over:{}},
{id:'e',card:c6,kind:'one',start:month,n:1,value:-500,desc:'Estorno Linda',share:10000,wifeCard:true,importOrigin:'c6-linda-csv',over:{}}
];globalThis.before=JSON.stringify(db);`);
assert.equal(E("displayPart('1/1')"),'-');
assert.equal(E("displayPart('1/10')"),'1/10');
assert.equal(E("displayPart('1 / 1')"),'-');
assert.equal(E("displayPart('Recorrente')"),'Recorrente');
assert.equal(E("displayPart('')"),'');
let html=E('entryView()');
assert.match(html,/<td class="entry-part-col">-<\/td>/);
assert.match(html,/<td class="entry-part-col">5\/10<\/td>/);
assert.match(html,/C6 · - · Importada/);
assert.match(html,/<td class="entry-part-col">Recorrente<\/td>/);
assert.doesNotMatch(html,/1\/1\b/);
for(let v of ['sharedView()','thirdView()','printReport(sharedTotals(month))']){
 let h=E(v);assert.match(h,/<td>-<\/td>/);assert.doesNotMatch(h,/1\/1\b/);
}
let pdf=E("buildSharedPdf(sharedTotals(month),month,'Demonstrativo Mensal',c6WifeForecast(month))");
assert.ok(pdf.includes('<2D> Tj'));assert.ok(pdf.includes('<352F3130> Tj'));assert.ok(!pdf.includes('<312F31> Tj'));
let third=E("buildSharedPdf({wife:1000,rows:thirdTotals('mae',month).rows.map(r=>({...r,wife:r.v}))},month,'Compras para Mãe')");
assert.ok(third.includes('<2D> Tj'));assert.ok(!third.includes('<312F31> Tj'));
E(`globalThis.csvRows=[{desc:'Compra Avulsa',first:1,total:1,v:15000,purchaseDate:''},{desc:'Outra Parcelada',first:1,total:2,v:4000,purchaseDate:''}];csvReview(csvRows,[],c6,month,{others:0,unknown:0},'1397')`);
assert.match(E('modalBody'),/Compra Avulsa<small class="entry-note">-<\/small>/);
assert.match(E('modalBody'),/Outra Parcelada<small class="entry-note">1\/2<\/small>/);
assert.equal(E("csvCompare(csvRows,c6,month)[0].status"),'match');
E(`Object.assign($('modal'),{showModal(){this.open=true}});for(let key of ['purchaseSearchQuery','purchaseSearchMonth','purchaseSearchValue','purchaseSearchResults'])Object.assign($(key),{value:'',listeners:{},addEventListener(n,f){this.listeners[n]=f},focus(){}});searchPurchases();$('purchaseSearchQuery').value='Compra Avulsa';$('purchaseSearchQuery').listeners.input()`);
assert.match(E("$('purchaseSearchResults').innerHTML"),/Jan\/2027 · -<\/small>/);
assert.equal(E("occurrence(db.purchases[0],month).part"),'1/1');
assert.equal(E('JSON.stringify(db)'),E('before'));
console.log('PASS: traço na compra única em todas as telas, pesquisa, CSV e PDFs; dados, recorrências, parcelas e duplicidades preservados');
