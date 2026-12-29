const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};resetEntryFilters=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(async()=>{
 const {E}=setup();
 E(`$('dialogForm').elements={valueMode:{addEventListener(){}}};globalThis.c6=db.cards[0].id;globalThis.xp=db.cards[2].id;globalThis.inter=db.cards[1].id;
 update(()=>{db.purchases=[
 {id:'once',card:c6,kind:'one',start:'2027-01',end:'',n:1,value:2294,desc:'Importada',inboxId:'inbox-1',inboxOriginalDescription:'IMPORTADA',over:{},wifeCard:true},
 {id:'parts',card:c6,kind:'part',start:'2027-01',end:'',n:3,firstPart:1,totalParts:3,value:10001,desc:'Parcelada',over:{}},
 {id:'whole',card:c6,kind:'part',start:'2027-01',end:'',n:3,firstPart:1,totalParts:3,value:12000,desc:'Série',over:{'2027-02':{v:4500,desc:'Série personalizada',third:'mae'},'2027-03':{skip:true}}},
 {id:'rec',card:c6,kind:'rec',start:'2027-01',end:'2027-04',n:1,value:5000,desc:'Recorrente',over:{}},
 {id:'reserve',card:c6,kind:'part',start:'2027-01',end:'',n:2,firstPart:1,totalParts:2,value:20000,desc:'Reserva',over:{}}];db.purchaseReserves=[{id:'res',purchase:'reserve',month:'2027-01',capital:20000,date:'',withdrawals:[],yields:[]}];db.inboxImported={'inbox-1':true}})`);
 const submit=(obj)=>{E('globalThis.values='+JSON.stringify(obj));return E('submit({get:k=>values[k]??null,has:k=>Object.hasOwn(values,k)})')};
 function edit(id,m){E('editPurchase('+JSON.stringify(id)+','+JSON.stringify(m)+')')}
 const before=E('JSON.stringify(db)');
 edit('once','2027-01');assert.match(E('modalBody'),/name="card"/);assert.match(E('modalBody'),/name="invoiceMonth" type="month" value="2027-01"/);
 assert.equal(submit({scope:'one',card:E('xp'),invoiceMonth:'2027-02',v:'22,94',desc:'Importada',destination:'own',wifeCard:'on'}),true,JSON.stringify(alerts));
 assert.equal(E("occurrence(db.purchases[0],'2027-01')"),null);assert.equal(E("occurrence(db.purchases[0],'2027-02').v"),2294);assert.equal(E("db.purchases[0].card"),E('xp'));assert.equal(E("db.purchases[0].wifeCard"),false);assert.equal(E("db.purchases[0].inboxId"),'inbox-1');assert.equal(E("filterMonth"),'2027-02');
 E('undoLastOperation()');assert.equal(E('JSON.stringify(db)'),before);
 edit('parts','2027-02');assert.equal(submit({scope:'one',card:E('inter'),invoiceMonth:'2027-03',v:'33,33',desc:'Parcelada',destination:'own'}),true);
 assert.equal(E("occurrence(db.purchases[1],'2027-02')"),null);assert.equal(E("occurrence(db.purchases[1],'2027-03').v"),3335);
 assert.equal(E("occurrence(db.purchases.at(-1),'2027-03').part"),'2/3');assert.equal(E("occurrence(db.purchases.at(-1),'2027-03').v"),3333);assert.equal(E("db.purchases.at(-1).card"),E('inter'));
 edit('whole','2027-02');assert.equal(submit({scope:'all',card:E('xp'),invoiceMonth:'2027-03',kind:'part',n:'3',seriesValue:'120,00',valueMode:'total',desc:'Série personalizada',destination:'mae'}),true,JSON.stringify(alerts));
 assert.equal(E("db.purchases[2].start"),'2027-02');assert.equal(E("occurrence(db.purchases[2],'2027-03').v"),4500);assert.equal(E("occurrence(db.purchases[2],'2027-03').third"),'mae');assert.equal(E("occurrence(db.purchases[2],'2027-02').third"),'');assert.equal(E("occurrence(db.purchases[2],'2027-04')"),null);assert.equal(E("db.purchases[2].card"),E('xp'));
 edit('rec','2027-02');assert.equal(submit({scope:'future',card:E('xp'),invoiceMonth:'2027-03',v:'50,00',desc:'Recorrente',destination:'own'}),true,JSON.stringify(alerts));
 assert.equal(E("db.purchases[3].end"),'2027-01');assert.equal(E("db.purchases.at(-1).start"),'2027-03');assert.equal(E("db.purchases.at(-1).end"),'2027-05');
 E("update(()=>{db.payments[xp+'|2027-07']={done:true,date:'2027-07-01'}})");let snapshot=E('JSON.stringify(db)');
 edit('once','2027-01');assert.equal(submit({scope:'one',card:E('xp'),invoiceMonth:'2027-07',v:'22,94',desc:'Importada',destination:'own'}),false);assert.equal(E('JSON.stringify(db)'),snapshot);
 edit('reserve','2027-01');assert.equal(submit({scope:'one',card:E('xp'),invoiceMonth:'2027-02',v:'100,00',desc:'Reserva',destination:'own'}),false);assert.equal(E('JSON.stringify(db)'),snapshot);
 edit('reserve','2027-01');assert.equal(submit({scope:'all',card:E('xp'),invoiceMonth:'2027-02',kind:'part',n:'2',seriesValue:'200,00',valueMode:'total',desc:'Reserva',destination:'own'}),true,JSON.stringify(alerts));
 assert.equal(E("db.purchaseReserves[0].purchase"),'reserve');assert.equal(E("reservedFlow('2027-02','resgate')"),10000);
 console.log('PASS: mudança de cartão/fatura, parcelas individuais e série, recorrência, importação, reserva, fatura paga e desfazer');
})().catch(e=>{console.error(e);process.exitCode=1})
