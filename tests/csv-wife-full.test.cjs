const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalTitle=title;globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(async()=>{
 const {E,ctx}=setup();
 E(`globalThis.c6=db.cards[0].id;update(()=>{db.wifeCardFinal='1397';db.purchases=[
 {id:'duplicate',card:c6,kind:'one',start:'2027-01',end:'',n:1,value:1000,desc:'Loja Duplicada',purchaseDate:'2026-12-05',wifeCard:true,share:10000,importOrigin:'c6-linda-csv',over:{}},
 {id:'possible',card:c6,kind:'one',start:'2027-01',end:'',n:1,value:999,desc:'Loja Divergente',purchaseDate:'2026-12-06',wifeCard:true,share:5000,over:{}},
 {id:'legacy-refund',card:c6,kind:'one',start:'2027-01',end:'',n:1,value:-500,desc:'Estorno Anterior',wifeCard:true,share:0,importOrigin:'c6-linda-csv',over:{}}
 ];db.sharedAdjustments['2027-01']=[{id:'abat',desc:'Abatimento Manual',amount:300}]});globalThis.before=JSON.stringify(db.purchases)`);
 const fixture=[
 'Data de Compra,Nome no Cartão,Final do Cartão,Categoria,Descrição,Parcela,Valor (em US$),Cotação (em R$),Valor (em R$)',
 '05/12/2026,LINDA,1397,Outros,LOJA DUPLICADA,1/1,0,0,10.00',
 '06/12/2026,LINDA,1397,Outros,LOJA DIVERGENTE,1/1,0,0,20.00',
 '07/12/2026,LINDA,1397,Outros,GRAN ROYALLE,2/3,0,0,80.00',
 '08/12/2026,LINDA,1397,Outros,ESTORNO LOJA,2/4,0,0,-15.00',
 '09/12/2026,LINDA,1397,Outros,DESMARCAR,1/1,0,0,9.00',
 '10/12/2026,OUTRO,9999,Outros,OUTRO CARTAO,1/1,0,0,99.00',
 '11/12/2026,OUTRO,,Outros,SEM FINAL,1/1,0,0,99.00'
 ].join('\n');
 ctx.raw=fixture;
 E(`csvImport();globalThis.fileBytes=new TextEncoder().encode(raw);globalThis.values={ref:'2027-01',file:{size:fileBytes.length,arrayBuffer:async()=>fileBytes.buffer}};globalThis.form={get:k=>values[k]??null,has:k=>Object.hasOwn(values,k)}`);
 await E('submit(form)');
 assert.match(E('modalTitle'),/Conferir fatura/);
 assert.match(E('modalBody'),/class="list csv-review"/);
 assert.match(E('modalBody'),/<tr class="csv-divergence"><td>Loja Divergente/);
 assert.equal((E('modalBody').match(/<tr class="csv-divergence">/g)||[]).length,1);assert.match(E('modalBody'),/Possíveis divergências: 1/);
 assert.match(E('modalBody'),/Outros cartões ignorados: 1/);assert.match(E('modalBody'),/Sem identificação válida: 1/);
 assert.match(E('modalBody'),/Estornos: <strong>1/);
 assert.match(E('modalBody'),/Gran Royalle/);assert.doesNotMatch(E('modalBody'),/GRAN ROYALLE|OUTRO CARTAO|SEM FINAL|name="take0"|name="dest/);
 for(let i=1;i<=4;i++)assert.match(E('modalBody'),new RegExp('name="take'+i+'" checked'));
 assert.equal(E('JSON.stringify(db.purchases)'),E('before'));
 E(`values={take0:'on',take1:'on',take2:'on',take3:'on'};confirm=()=>false`);
 assert.equal(E('submit(form)'),false);assert.equal(E('JSON.stringify(db.purchases)'),E('before'));
 E('confirm=()=>true');assert.equal(E('submit(form)'),true,JSON.stringify(alerts));
 assert.equal(E('db.purchases.length'),6);assert.equal(E('JSON.stringify(db.purchases.slice(0,3))'),E('before'));
 assert.equal(E("db.purchases.slice(3).every(p=>p.share===10000&&p.wifeCard&&p.importOrigin==='c6-linda-csv'&&!p.third)"),true);
 assert.equal(E("entries('2027-01').find(p=>p.desc==='Estorno Loja').v"),-1500);
 assert.equal(E("entries('2027-02').some(p=>p.desc==='Estorno Loja')"),false);
 assert.equal(E("sharedRows('2027-01').find(p=>p.desc==='Estorno Loja').wife"),-1500);
 assert.equal(E("sharedRows('2027-01').find(p=>p.desc==='Estorno Loja').mine"),0);
 assert.equal(E("sharedRows('2027-01').some(p=>p.desc==='Estorno Anterior')"),false);
 assert.equal(E("sharedTotals('2027-01').wife"),9700);
 assert.equal(E("lindaPlan('2027-01')"),9700);
 assert.equal(E("c6WifeForecast('2027-01')[0].v"),8000);
 assert.equal(E("sharedAbatementTotal(sharedTotals('2027-01'))"),-300);
 assert.equal(E("sharedPdfGroups(sharedTotals('2027-01')).find(g=>g.kind==='imported').subtotal"),9500);
 assert.equal(E("csvCompare(csvReadWifeRows(csvParse(raw),csvHeaderMap(csvParse(raw)[0]),'1397').rows,c6,'2027-01').filter(r=>r.status==='match').length"),4);
 assert.doesNotMatch(E('entryView()').split('Gran Royalle')[1].split('</td>')[0],/Dividida/);
 assert.equal(E("sharedPdfGroups(sharedTotals('2027-01')).find(g=>g.kind==='imported').label"),'Compras Cartão C6 Linda ❤️');
 const pdf=E("buildSharedPdf(sharedTotals('2027-01'),'2027-01','Demonstrativo Mensal',c6WifeForecast('2027-01'))");
 assert.ok(pdf.includes(Buffer.from('Compras Cartão C6 Linda','latin1').toString('hex').toUpperCase()));
 assert.ok(pdf.includes('/ActualText <FEFF2764FE0F>'));assert.ok(pdf.includes('0.84 0.16 0.23 rg'));
 if(process.env.PDF_TEST_OUTPUT)fs.writeFileSync(process.env.PDF_TEST_OUTPUT,pdf);
 const visible=(desc,color)=>pdf.split('\n').some(line=>line.includes(color+' rg')&&line.includes('<'+Buffer.from(desc,'latin1').toString('hex').toUpperCase()+'>'));
 assert.ok(visible('Estorno Loja','0.06 0.43 0.24'));assert.ok(visible('Abatimento Manual','0.72 0.16 0.18'));
 E('undoLastOperation()');assert.equal(E('JSON.stringify(db.purchases)'),E('before'));
 assert.throws(()=>E("csvReadWifeRows([['Descrição','Valor'],['Loja','10']],csvHeaderMap(['Descrição','Valor']),'1397')"),/sem identificação/);
 assert.throws(()=>E("csvHeaderMap(['Descrição','Valor','Valor','Final do Cartão'])"),/ambíguas/);
 assert.equal(E("csvReadWifeRows(csvParse('Descrição;Valor;Parcela;Final do cartão\\nLOJA;12,34;1/1;1397'),csvHeaderMap(['Descrição','Valor','Parcela','Final do cartão']),'1397').rows[0].v"),1234);
 console.log('PASS: CSV padrão C6, final 1397, seleção, divergências, duplicidades, estornos, valor integral, previsão, PDF e desfazer');
})().catch(e=>{console.error(e);process.exitCode=1})
