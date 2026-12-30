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
const view=()=>E('sharedView()'),section=(html,id)=>html.split('data-overview-box="'+id+'"')[1].split('</details>')[0];
let html=view(),manual=section(html,'shared-manual'),imported=section(html,'shared-linda-csv');
assert.ok(html.indexOf('shared-manual')<html.indexOf('shared-linda-csv'));
assert.ok(manual.startsWith(' open'));assert.ok(!imported.startsWith(' open'));
assert.match(manual,/Lançamentos manuais/);assert.match(manual.split('</summary>')[0],/R\$\s*550,00/);
assert.match(imported,/Compras C6 Linda ❤️/);assert.match(imported.split('</summary>')[0],/R\$\s*250,00/);
assert.match(manual,/Manual Cartao/);assert.match(manual,/Carro/);assert.match(manual,/Tratamento<\/td><td>1\/6<\/td>/);
assert.match(manual,/<tr class="shared-abatement"><td>Abatimento Teste/);
assert.match(manual,/data-edit="editManualShared"/);assert.match(manual,/data-edit="editAdjustment"/);
assert.doesNotMatch(manual,/Compra Linda|Estorno Linda/);
assert.match(imported,/Compra Linda/);assert.match(imported,/Estorno Linda/);
assert.doesNotMatch(imported,/Manual Cartao|Carro|Tratamento|Abatimento Teste/);
assert.equal(E('sharedTotals(month).wife'),80000);assert.equal(E('sharedTotals(month).remaining'),60000);assert.equal(E('lindaPlan(month)'),80000);
assert.match(html,/Valor Total[\s\S]*?R\$\s*800,00/);assert.match(html,/Falta receber[\s\S]*?R\$\s*600,00/);
assert.ok(E("sharedPdfGroups(sharedTotals(month)).length")===3);
const pdf=E("buildSharedPdf(sharedTotals(month),month,'Demonstrativo Mensal',c6WifeForecast(month))");
assert.ok(pdf.includes('0.06 0.43 0.24 rg'));assert.ok(pdf.includes('0.72 0.16 0.18 rg'));
assert.equal(E('JSON.stringify(db)'),E('before'));
E(`rememberOverviewBox({dataset:{overviewBox:'shared-manual'},open:false});rememberOverviewBox({dataset:{overviewBox:'shared-linda-csv'},open:true})`);
assert.ok(!section(view(),'shared-manual').startsWith(' open'));assert.ok(section(view(),'shared-linda-csv').startsWith(' open'));
const {E:R}=setup();R("month='2027-01'");assert.ok(!section(R('sharedView()'),'shared-manual').startsWith(' open'));assert.ok(section(R('sharedView()'),'shared-linda-csv').startsWith(' open'));
E("month='2027-02'");html=view();for(let id of ['shared-manual','shared-linda-csv']){let s=section(html,id);assert.match(s,/R\$\s*0,00/);assert.match(s,/Nenhuma despesa nesta caixa/)}
assert.match(fs.readFileSync('styles.css','utf8'),/\.overview-box\.shared-section\[open\]>summary \.overview-summary-value\{display:block\}/);
console.log('PASS: duas caixas independentes, rateios/estornos/abatimentos, subtotais, edição, preferências persistentes, meses vazios e PDF preservado');
