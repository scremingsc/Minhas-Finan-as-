const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};resetEntryFilters=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}

(async()=>{
 let x=setup(),E=x.E;
 E(`page='entries';localStorage.setItem(inboxReadStorage,'a'.repeat(64));update(()=>{db.cards[0].inboxFinals=['0123']});globalThis.dialog=Object.assign($('modal'),{open:false,marker:null,close(){this.open=false},querySelector(sel){return this.marker}});modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn;dialog.open=true;dialog.marker=body.includes('inboxLoading')?{}:null};globalThis.requests=0;inboxRequest=()=>{requests++;return new Promise(resolve=>globalThis.finish=resolve)}`);
 let refresh=E('inboxRefresh()');let open=E('inboxOpen()');assert.match(E('modalBody'),/Consultando/);assert.equal(E('requests'),1);
 E(`finish({compras:[{id:'a0000000-0000-4000-8000-000000000001',seq:1,final_cartao:'0123',valor_centavos:100,tipo:'crédito',descricao:'Loja SÃO PAULO BRA'},{id:'b0000000-0000-4000-8000-000000000001',seq:2,final_cartao:'9999',valor_centavos:200,tipo:'crédito',descricao:'Outro cartão'}],mais:false})`);
 await Promise.all([refresh,open]);assert.match(E('modalBody'),/1 compra\(s\) pendente/);assert.doesNotMatch(E('modalBody'),/Outro cartão|SÃO PAULO BRA/);assert.equal(E('db.purchases.length'),0);
 E(`globalThis.values={pick0:'on',card0:db.cards[0].id,month0:'2027-01',parts0:'1',desc0:'LOJA TESTE'}`);
 assert.equal(E(`submit({has:k=>Object.hasOwn(values,k),get:k=>values[k]??null})`),true,JSON.stringify(alerts));
 assert.equal(E('db.purchases[0].desc'),'Loja Teste');
 assert.equal(E('db.purchases[0].inboxOriginalDescription'),'Loja SÃO PAULO BRA');
 E('undoLastOperation()');assert.equal(E('db.purchases.length'),0);
 E(`inboxRequest=()=>Promise.reject(new Error('Falha teste'))`);await E('inboxReload()');assert.match(E('modalBody'),/Falha teste/);assert.match(E('modalBody'),/Consultar novamente/);assert.doesNotMatch(E('modalBody'),/Nenhuma compra pendente/);
 E(`navigator.onLine=false`);await E('inboxReload()');assert.match(E('modalBody'),/Sem internet/);assert.equal(E('db.purchases.length'),0);
 E(`navigator.onLine=true;inboxRequest=()=>new Promise(resolve=>globalThis.finish=resolve);dialog.close()`);let q=E('inboxOpen()');E('dialog.close();finish({compras:[],mais:false})');await q;assert.equal(E('dialog.open'),false);
 assert.equal(E("inboxDescription('SHOPEE *ALEZZI MODAS LTD Sao Paulo BRA, em 25/12/2026, às 00:27')"),'Shopee *Alezzi Modas Ltd');
 assert.equal(E("inboxDescription('MERCADOLIVRE*MERCADOLI Osasco BRA')"),'Mercadolivre*Mercadoli');
 assert.equal(E("entryDisplayDescription({desc:'CAFE BRAZ LEM',inboxId:'x'})"),'Cafe Braz Lem');
 assert.equal(E("entryDisplayDescription({desc:'Compra Manual'})"),'Compra Manual');
 assert.equal(E("importedDescription('ÉPOCA COSMÉTICOS')"),'Época Cosméticos');
 assert.equal(E("importedDescription('99PAY')"),'99Pay');
 assert.equal(E("importedDescription('GRAN ROYALLE')"),'Gran Royalle');
 assert.equal(E("entryDisplayDescription({desc:'LOJA CSV',importOrigin:'c6-linda-csv'})"),'Loja Csv');
 E(`update(()=>{db.wifeCardFinal='1397'});csvReview([{desc:'LOJA CSV',v:1234,first:1,total:1,line:2,purchaseDate:''}],[],db.cards[0].id,'2027-01',{others:0,unknown:0},'1397');globalThis.values={take0:'on',dest0:'own'}`);
 assert.equal(E(`submit({has:k=>Object.hasOwn(values,k),get:k=>values[k]??null})`),true,JSON.stringify(alerts));
 assert.equal(E("db.purchases[0].desc"),'Loja Csv');
 assert.equal(E("csvCompare([{desc:'LOJA CSV',v:1234,first:1,total:1,purchaseDate:''}],db.cards[0].id,'2027-01')[0].status"),'match');
 E('undoLastOperation()');
 E(`db.purchases.push({id:'test-layout',card:db.cards[0].id,kind:'one',start:'2027-01',end:'',n:1,value:300,desc:'LOJA IMPORTADA OSASCO BRA',inboxId:'old',over:{}});filterMonth='2027-01'`);
 assert.match(E('entryView()'),/Loja Importada<\/span><small class="entry-mobile-meta">C6 · 1\/1 · Importada/);
 assert.equal(E("db.purchases.find(p=>p.id==='test-layout').desc"),'LOJA IMPORTADA OSASCO BRA');
 console.log('PASS: modal imediato, consulta compartilhada, filtro, erro/retry, offline, fechar sem reabrir, nenhuma importação automática');
})().catch(e=>{console.error(e);process.exitCode=1})
