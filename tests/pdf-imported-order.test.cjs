const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}
const {E}=setup();
E(`month='2027-01';filterMonth=month;globalThis.c6=db.cards[0].id;
globalThis.seed=(id,desc,date,imported,value=1000)=>({id,card:c6,kind:'one',start:month,n:1,value,desc,purchaseDate:date,share:10000,wifeCard:imported,importOrigin:imported?'c6-linda-csv':'',over:{}});
db.purchases=[
 seed('m1','Manual Primeiro','2026-12-01',false),
 seed('no','Sem Data','',true),
 seed('old','Antiga','2026-12-19',true),
 seed('m2','Manual Segundo','2026-12-29',false),
 seed('latest','Mais Recente','2026-12-22',true),
 seed('same','Mesmo Dia','2026-12-22',true,-500),
 seed('invalid','Data Invalida','2026-02-30',true),
 seed('middle','Intermediaria','2026-12-21',true)
];globalThis.before=JSON.stringify(db);globalThis.report=sharedTotals(month)`);
let list=['Mais Recente','Mesmo Dia','Intermediaria','Antiga','Sem Data','Data Invalida'];
const asJson=s=>JSON.parse(E('JSON.stringify('+s+')'));
assert.deepEqual(asJson("sharedPdfGroups(report).find(g=>g.kind==='imported').rows.map(r=>r.desc)"),list);
assert.deepEqual(asJson("sharedPdfGroups(report).find(g=>g.kind==='manual').rows.map(r=>r.desc)"),['Manual Primeiro','Manual Segundo']);
assert.equal(E("sharedPdfGroups(report).find(g=>g.kind==='imported').subtotal"),4500);
assert.equal(E('report.wife'),6500);
assert.deepEqual(asJson('report.rows.map(r=>r.desc)'),['Manual Primeiro','Sem Data','Antiga','Manual Segundo','Mais Recente','Mesmo Dia','Data Invalida','Intermediaria']);
const hex=s=>'<'+Buffer.from(s,'latin1').toString('hex').toUpperCase()+'>';
function ordered(output,values,encode=x=>x){let prev=-1;for(let name of values){let pos=output.indexOf(encode(name));assert.ok(pos>prev,name+' fora de ordem');prev=pos}}
let pdf=E("buildSharedPdf(report,month,'Demonstrativo Mensal',c6WifeForecast(month))");
ordered(pdf,['Manual Primeiro','Manual Segundo',...list],hex);
ordered(E('printReport(report)'),['Manual Primeiro','Manual Segundo',...list]);
assert.ok(pdf.includes('0.06 0.43 0.24 rg'));
assert.equal(E('JSON.stringify(db)'),E('before'));
assert.deepEqual(asJson('sharedTotals(month).rows.map(r=>r.desc)'),asJson('report.rows.map(r=>r.desc)'));
E(`globalThis.long={wife:80000,rows:Array.from({length:80},(_,i)=>({desc:'Item '+String(i+1).padStart(2,'0'),wife:1000,part:'1/1',importedLinda:true,purchaseDate:new Date(Date.UTC(2026,9,i+1)).toISOString().slice(0,10)}))}`);
let long=E("buildSharedPdf(long,month,'Demonstrativo Mensal',c6WifeForecast(month))");
ordered(long,Array.from({length:80},(_,i)=>'Item '+String(80-i).padStart(2,'0')),hex);
for(let i=1;i<=80;i++)assert.equal(long.split(hex('Item '+String(i).padStart(2,'0'))).length-1,1);
console.log('PASS: PDF importadas por data decrescente, empates estáveis, sem data no fim, estornos, subtotais, HTML e múltiplas páginas sem alterar dados');
