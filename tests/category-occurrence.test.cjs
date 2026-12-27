const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};resetEntryFilters=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(async()=>{
 const {E}=setup();
 E(`globalThis.modalNode=Object.assign($('modal'),{open:false,querySelector:()=>null,close(){this.open=false}});$('dialogForm').elements={};globalThis.cat=db.cats.find(c=>c.name==='Hospital').id;globalThis.income=db.cats.find(c=>c.name==='Salário').id;
 update(()=>{db.categoryEntries=[
 {id:'same-old-id',seriesId:'s1',cat,m:'2027-01',v:10000,desc:'Hospital',done:true,date:'2027-01-09'},
 {id:'same-old-id',seriesId:'s1',cat,m:'2027-02',v:10000,desc:'Hospital',done:false,date:''},
 {id:'same-old-id',seriesId:'s1',cat,m:'2027-03',v:10000,desc:'Hospital',done:false,date:''},
 {id:'other',cat,m:'2027-02',v:5000,desc:'Exame',done:false,date:''},
 {id:'inc1',seriesId:'s2',cat:income,m:'2027-01',v:20000,desc:'Receita',done:false,date:''},
 {id:'inc2',seriesId:'s2',cat:income,m:'2027-02',v:20000,desc:'Receita',done:false,date:''}
 ]})`);
 const submit=(obj)=>{E('globalThis.values='+JSON.stringify(obj));return E('submit({get:k=>values[k]??null,has:k=>Object.hasOwn(values,k)})')};
 const before=E('JSON.stringify(db)');
 E("action({dataset:{act:'editCategoryEntry',id:'same-old-id',m:'2027-02'}})");
 assert.match(E('modalBody'),/Fev\/2027/);assert.match(E('modalBody'),/Somente este lançamento/);
 assert.equal(submit({cat:E('cat'),desc:'Hospital fevereiro',amount:'150,00',scope:'one'}),true,JSON.stringify(alerts));
 assert.deepEqual(JSON.parse(E("JSON.stringify(db.categoryEntries.slice(0,4).map(x=>x.v))")),[10000,15000,10000,5000]);
 assert.equal(E("db.categoryEntries[0].done"),true);assert.equal(E("cell(cat,'2027-02').v"),20000);
 E('undoLastOperation()');assert.equal(E('JSON.stringify(db)'),before);
 E("action({dataset:{act:'editCategoryEntry',id:'inc2',m:'2027-02'}})");
 assert.equal(submit({cat:E('income'),amount:'250,00',desc:'Receita fevereiro',scope:'one'}),true);
 assert.equal(E("cell(income,'2027-01').v"),20000);assert.equal(E("cell(income,'2027-02').v"),25000);
 E("action({dataset:{act:'editCategoryEntry',id:'same-old-id',m:'2027-02'}})");
 assert.equal(submit({cat:E('cat'),amount:'175,00',desc:'Hospital',scope:'future'}),true);
 assert.deepEqual(JSON.parse(E("JSON.stringify(db.categoryEntries.slice(0,4).map(x=>x.v))")),[10000,17500,17500,5000]);
 E("action({dataset:{act:'editCategoryEntry',id:'same-old-id',m:'2027-03'}})");
 assert.equal(submit({cat:E('cat'),amount:'180,00',desc:'Hospital',scope:'all'}),true);
 assert.deepEqual(JSON.parse(E("JSON.stringify(db.categoryEntries.slice(0,4).map(x=>x.v))")),[18000,18000,18000,5000]);
 E("action({dataset:{act:'deleteCategoryEntry',id:'same-old-id',m:'2027-02'}})");
 assert.equal(submit({scope:'one'}),true);
 assert.equal(E("categoryRows('2027-02',cat).length"),1);assert.equal(E("categoryRows('2027-01',cat).length"),1);assert.equal(E("categoryRows('2027-03',cat).length"),1);
 E("action({dataset:{act:'newCategoryEntry',id:cat,m:'2027-04'}})");
 assert.equal(submit({cat:E('cat'),desc:'Consulta recorrente',amount:'60,00',repeatCategory:'on',repeatMonths:'3'}),true);
 assert.equal(E("categoryRows('2027-06',cat).length"),1);
 E("action({dataset:{act:'editCategoryEntry',id:categoryRows('2027-06',cat)[0].id,m:'2027-06'}})");
 assert.equal(submit({cat:E('cat'),desc:'Consulta alterada',amount:'75,00',scope:'one'}),true);
 assert.deepEqual(JSON.parse(E("JSON.stringify(['2027-04','2027-05','2027-06'].map(m=>cell(cat,m).v))")),[6000,6000,7500]);
 console.log('PASS: editar e excluir ocorrência selecionada mesmo com ID legado repetido; despesas, receitas, totais, escopos e desfazer');
})().catch(e=>{console.error(e);process.exitCode=1})
