const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(async()=>{
 const {E,ctx}=setup();
 for(const [i,abbr] of ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'].entries()){
  const ref='2027-'+String(i+1).padStart(2,'0');
  assert.equal(E('sharedPdfFilename('+JSON.stringify(ref)+')'),'Demonstrativo '+abbr+'-27.pdf');
 }
 assert.equal(E("sharedPdfFilename('2028-01')"),'Demonstrativo Jan-28.pdf');
 assert.equal(E("sharedPdfFilename('2027-01','mae')"),'Compras_mae_2027-01.pdf');
 E(`offerSharedPdf=(blob,name,auto)=>{globalThis.offered={name,auto,type:blob.type}};month='2027-01'`);
 await E('saveSharedPdf()');assert.equal(E('offered.name'),'Demonstrativo Jan-27.pdf');assert.equal(E('offered.type'),'application/pdf');
 E(`globalThis.File=class extends Blob{constructor(parts,name,opts){super(parts,opts);this.name=name}};navigator.canShare=()=>true;navigator.share=async data=>{globalThis.sharedFile=data.files[0];globalThis.sharedTitle=data.title};month='2027-02'`);
 await E('saveSharedPdf()');assert.equal(E('sharedFile.name'),'Demonstrativo Fev-27.pdf');assert.equal(E('sharedTitle'),'Demonstrativo Mensal');
 await E("saveSharedPdf('mae')");assert.equal(E('sharedFile.name'),'Compras_mae_2027-02.pdf');
 console.log('PASS: nomes do PDF nos 12 meses, troca de ano, download, compartilhamento e relatórios de terceiros preservados');
})().catch(e=>{console.error(e);process.exitCode=1})
