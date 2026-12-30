const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}
const {E}=setup();
E(`month='2027-01';globalThis.c6=db.cards[0].id;globalThis.cat=db.cats.find(c=>c.name==='Hospital').id;update(()=>{db.start=month;db.purchases=[
 {id:'manual-card',card:c6,kind:'one',start:month,n:1,value:20000,desc:'Manual Cartao',share:5000,over:{}},
 {id:'imported',card:c6,kind:'one',start:month,n:1,value:30000,desc:'Compra Linda',share:10000,wifeCard:true,importOrigin:'c6-linda-csv',purchaseDate:'2026-12-26',over:{}},
 {id:'refund',card:c6,kind:'one',start:month,n:1,value:-5000,desc:'Estorno Linda',share:10000,wifeCard:true,importOrigin:'c6-linda-csv',purchaseDate:'2026-12-25',over:{}}
];db.sharedManualExpenses[month]=[{id:'manual',desc:'Carro',v:40000,share:10000}];db.categoryEntries=[{id:'cat',cat,m:month,desc:'Tratamento',v:20000,share:5000,done:false,date:'',seriesId:'series',categoryParcelPlan:{start:'2027-01',total:6}}];db.sharedAdjustments[month]=[{id:'abat',desc:'Abatimento Teste',amount:5000}];db.receiptLedger[month]=[{id:'r',v:20000,date:'2027-01-05'}]});globalThis.before=JSON.stringify(db)`);
E(`$('dialogForm').elements={valueMode:{addEventListener(){}}};$('dialogForm').querySelector=()=>null;$('modal').querySelector=()=>null;
update(()=>{db.thirdReceipts={'mae|2027-01':[{id:'pix',v:1000}]};
db.purchases.push({id:'series',kind:'part',card:c6,start:month,n:3,value:10001,desc:'Loja',third:'mae',over:{}});
for(let i=0;i<3;i++)(db.sharedAdjustments[shift(month,i)]??=[]).push({id:'a'+i,seriesId:'ab',amount:100+i,desc:'Desconto',part:(i+1)+'/3'})
})`);
function act(act,id,m='2027-01'){E('action({dataset:'+JSON.stringify({act,id,m})+'})')}
function submit(values){E('globalThis.fields='+JSON.stringify(values));return E('submit({get:k=>fields[k]??null,has:k=>Object.hasOwn(fields,k)})')}
const card=E('c6'),cat=E('cat');
assert.match(E('sharedView()'),/data-edit="editPurchase"[^>]+data-id="imported"/);
assert.match(E('sharedView()'),/data-edit="editCategoryEntry"[^>]+data-id="cat"/);
assert.match(E('thirdView()'),/data-edit="editPurchase"[^>]+data-id="series"/);
assert.match(E('thirdView()'),/data-edit="thirdEditReceipt"/);
act('thirdEditReceipt','mae','pix');assert.ok(submit({v:'15,00'}));assert.equal(E('thirdTotals("mae",month).received'),1500);
act('editPurchase','series','2027-02');
assert.match(E('modalBody'),/Esta e as próximas parcelas/);
assert.ok(submit({scope:'future',v:'33,33',desc:'Mercado',destination:'mae',card}));
assert.equal(E('thirdTotals("mae",month).rows[0].desc'),'Loja');
assert.equal(E('thirdTotals("mae","2027-03").rows[0].desc'),'Mercado');
assert.equal(E('thirdTotals("mae","2027-03").total'),3335);
act('editPurchase','series','2027-02');
assert.ok(submit({scope:'future',v:'44,00',desc:'Nova',destination:'gaby',card,invoiceMonth:'2027-04'}));
assert.equal(E('thirdTotals("mae","2027-02").total'),0);
assert.equal(E('thirdTotals("gaby","2027-05").rows[0].part'),'3/3');
E('undoLastOperation()');
let initial=E('JSON.stringify(db)');
act('copyPurchase','imported');assert.equal(E('JSON.stringify(db)'),initial);
assert.match(E('modalBody'),/Compra Linda/);
assert.ok(submit({kind:'one',v:'300,00',desc:'Outra',card,destination:'shared',shareType:'pct',share:'100',wifeCard:'on'}),alerts.join());
assert.equal(E('db.purchases.at(-1).importOrigin'),undefined);
assert.equal(E('db.purchases.at(-1).share'),10000);
E('undoLastOperation()');assert.equal(E('JSON.stringify(db)'),initial);
act('editPurchase','refund');assert.ok(submit({v:'20,00',card,desc:'Estorno'}));assert.equal(E('entries(month).find(x=>x.id==="refund").v'),-2000);
act('copyCategory','cat');assert.ok(submit({cat,desc:'Cópia',amount:'12,00'}),alerts.join());
assert.equal(E('db.categoryEntries.at(-1).seriesId'),undefined);
assert.equal(E('db.categoryEntries.at(-1).done'),false);
act('copyManualShared','manual');assert.ok(submit({desc:'Outro',v:'100,00',shareType:'total'}));assert.equal(E('manualSharedExpenses(month).length'),2);
act('editAdjustment','a1','2027-02');assert.ok(submit({amount:'1,01',desc:'Novo',scope:'future'}));
assert.equal(E("db.sharedAdjustments['2027-03'][0].amount"),102);
assert.equal(E("db.sharedAdjustments['2027-03'][0].desc"),'Novo');
assert.equal(E('db.sharedAdjustments[month].at(-1).desc'),'Desconto');
act('copyAdjustment','a1','2027-02');assert.ok(submit({adjustmentKind:'one',desc:'Outro',amount:'1,01'}));assert.equal(E("db.sharedAdjustments['2027-02'].length"),2);
console.log('PASS: menus, cópias independentes, edição de compras, recebimentos, séries e estornos');
E("update(()=>{db.payments[c6+'|2027-03']={done:true,date:'2027-01-02'}})");
const paid=E('JSON.stringify(db)');
act('editPurchase','series','2027-02');
assert.equal(submit({scope:'future',v:'12,00',desc:'Alterada',destination:'mae',card}),false);
assert.equal(E('JSON.stringify(db)'),paid);
E(`document.documentElement={clientWidth:320,clientHeight:540};
Object.assign($('rowActionMenu'),{parentElement:document.body,offsetWidth:202,offsetHeight:142,style:{},querySelector:()=>({focus(){}})});
globalThis.menuTest=(edit,remove,details='')=>{openRowMenu({dataset:{edit,remove,details,id:'id',m:month},closest:()=>null,setAttribute(){},getBoundingClientRect:()=>({right:310,top:481,bottom:525})});return $('rowActionMenu').innerHTML}`);
assert.match(E("menuTest('editPurchase','deletePurchase')"),/Editar.*Duplicar.*Excluir/);
assert.equal(E("$('rowActionMenu').style.top"),'333px');
assert.doesNotMatch(E("menuTest('thirdEditReceipt','thirdDeleteReceipt')"),/Duplicar/);
assert.match(E("menuTest('editCategoryEntry','deleteCategoryEntry','r1')"),/Detalhar.*Editar.*Duplicar.*Excluir lançamento/);
assert.match(E('reservedActions({id:"r",purchase:"series"})'),/data-edit="editPurchase"/);
assert.match(E('reservedActions({id:"r",categorySeries:"series"})'),/data-edit="editCategoryEntry"/);
assert.match(E("menuTest('editReceipt','deleteReceipt')"),/Editar.*Excluir/);
