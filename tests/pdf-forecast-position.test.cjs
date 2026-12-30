const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(()=>{
 const {E}=setup();
 E(`month='2027-01';globalThis.forecast=[{m:'2027-02',v:85000},{m:'2027-03',v:62000}];globalThis.sample={wife:90000,rows:[{desc:'Carro',part:'',wife:90000}]};globalThis.many={wife:70000,rows:Array.from({length:70},(_,i)=>({desc:'Compra '+String(i+1).padStart(2,'0'),part:'1/2',wife:1000,importedLinda:true}))}`);
 const hex=s=>'<'+Buffer.from(s,'latin1').toString('hex').toUpperCase()+'>';
 const title=hex('Compras parceladas futuras - C6 Linda');
 const build=(sample)=>E("buildSharedPdf("+sample+",month,'Demonstrativo Mensal',forecast)");
 for(const sample of ['sample','many','{wife:0,rows:[]}']){
  let pdf=build(sample),streams=[...pdf.matchAll(/stream\n([\s\S]*?)endstream/g)].map(m=>m[1]);
  let first=streams[0];assert.ok(first.indexOf(hex('Total dos abatimentos'))<first.indexOf(title));
  assert.ok(first.indexOf(title)<first.indexOf(hex('Fevereiro/2027')));
  assert.ok(first.indexOf(hex('Março/2027'))<first.indexOf(hex('Descrição')));
  assert.equal(pdf.split(title).length-1,1);
  assert.equal(streams.slice(1).some(p=>p.includes(title)),false);
  if(sample==='many'){assert.ok(streams.length>1);for(let i=1;i<=70;i++)assert.equal(pdf.split(hex('Compra '+String(i).padStart(2,'0'))).length-1,1);}
  if(process.env.PDF_TEST_OUTPUT&&sample==='sample')fs.writeFileSync(process.env.PDF_TEST_OUTPUT,pdf);
  if(process.env.PDF_TEST_OUTPUT&&sample==='many')fs.writeFileSync(process.env.PDF_TEST_OUTPUT.replace('.pdf','-long.pdf'),pdf);
 }
 const third=E("buildSharedPdf(sample,month,'Compras para Mãe',[])");
 assert.ok(!third.includes(title));assert.ok(third.includes(hex('Total a pagar')));
 const html=E('printReport(sample)');assert.ok(html.indexOf('Total dos abatimentos')<html.indexOf('print-future-group'));assert.ok(html.indexOf('print-future-group')<html.indexOf('<table>'));
 console.log('PASS: previsão no topo, uma única vez, PDF multipágina sem perder compras, impressão HTML e relatórios de terceiros');
})()
