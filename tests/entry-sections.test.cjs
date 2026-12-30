const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto').webcrypto;
const code=fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('app.js','utf8').replace(/^render\(\);inboxTick\(\);.*$/m,'');
let data=new Map(),alerts=[],nodes={},date='2027-01-10T12:00:00Z';
const defaultEl=()=>({disabled:false,addEventListener(){},close(){},querySelectorAll(){return[]},classList:{toggle(){}}});
const FakeDate=class extends Date{constructor(...a){super(...(a.length?a:[date]))}static now(){return Date.parse(date)}};
function setup(){let ctx=vm.createContext({Date:FakeDate,Intl,TextEncoder,TextDecoder,Blob,crypto,console,setInterval(){},setTimeout(){},innerWidth:393,navigator:{onLine:true},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},alert:x=>alerts.push(x),confirm:()=>true,document:{getElementById:k=>nodes[k]??=defaultEl(),body:defaultEl(),addEventListener(){},createElement:()=>({type:'month'})},window:{addEventListener(){}}});vm.runInContext(code,ctx);vm.runInContext('render=()=>{};modal=(title,body,fn)=>{globalThis.modalBody=body;globalThis.submit=fn};download=(blob,name)=>{globalThis.blob=blob;globalThis.filename=name}',ctx);return {ctx,E:s=>vm.runInContext(s,ctx)}}


(()=>{
 const {E}=setup();
 E(`globalThis.c6=db.cards[0].id;globalThis.xp=db.cards[2].id;db.purchases=[
 {id:'manual',card:c6,kind:'one',start:'2027-01',n:1,value:10000,desc:'Manual',over:{}},
 {id:'inbox',card:xp,kind:'one',start:'2027-01',n:1,value:5000,desc:'Recebida',inboxId:'x',over:{}},
 {id:'csv',card:c6,kind:'part',start:'2027-01',n:2,value:6000,desc:'Csv Linda',importOrigin:'c6-linda-csv',wifeCard:true,share:10000,over:{}},
 {id:'refund',card:c6,kind:'one',start:'2027-01',n:1,value:-1000,desc:'Estorno',importOrigin:'c6-linda-csv',wifeCard:true,share:10000,over:{}}
 ];filterMonth='2027-01';month=filterMonth`);
 const view=()=>E('entryView()'),section=(html,id)=>html.split('data-overview-box="'+id+'"')[1].split('</details>')[0];
 const c6Id=E('entryCardBoxId(c6)'),xpId=E('entryCardBoxId(xp)'),interId=E('entryCardBoxId(db.cards[1].id)');
 let html=view(),manual=section(html,c6Id),xpSection=section(html,xpId),inter=section(html,interId),csv=section(html,'entries-linda-csv');
 assert.ok(html.indexOf(c6Id)<html.indexOf(interId)&&html.indexOf(interId)<html.indexOf(xpId)&&html.indexOf(xpId)<html.indexOf('entries-linda-csv'));
 assert.match(html,/Total do mês: R\$\s*170,00/);assert.match(manual,/R\$\s*100,00/);assert.match(xpSection,/R\$\s*50,00/);assert.match(inter,/R\$\s*0,00/);assert.match(csv,/R\$\s*20,00/);
 assert.match(manual,/data-entry-id="manual"/);assert.match(xpSection,/data-entry-id="inbox"/);assert.doesNotMatch(manual,/data-entry-id="inbox"|data-entry-id="csv"|data-entry-id="refund"/);
 assert.match(csv,/data-entry-id="csv"/);assert.match(csv,/data-entry-id="refund"/);assert.doesNotMatch(csv,/data-entry-id="manual"|data-entry-id="inbox"/);
 assert.ok(manual.startsWith(' open'));assert.ok(!xpSection.startsWith(' open'));assert.ok(!csv.startsWith(' open'));
 E(`rememberOverviewBox({dataset:{overviewBox:'entries-linda-csv'},open:true});rememberOverviewBox({dataset:{overviewBox:entryCardBoxId(c6)},open:false})`);
 assert.ok(section(view(),'entries-linda-csv').startsWith(' open'));assert.ok(!section(view(),c6Id).startsWith(' open'));
 E("filterCard=c6");html=view();assert.match(html,/Total filtrado: R\$\s*120,00/);assert.doesNotMatch(section(html,c6Id),/data-entry-id="inbox"/);assert.ok(!html.includes(xpId));assert.ok(html.includes('entries-linda-csv'));
 E("filterCard=xp");html=view();assert.match(html,/Total filtrado: R\$\s*50,00/);assert.ok(!html.includes('entries-linda-csv'));assert.ok(!html.includes(c6Id));
 E(`db.cards.push({id:'new-card',name:'Novo'});resetEntryFilters();rememberOverviewBox({dataset:{overviewBox:'entries-card-new-card'},open:false})`);
 assert.ok(!section(view(),'entries-card-new-card').startsWith(' open'));
 E(`resetEntryFilters();filterMonth='2027-02'`);html=view();assert.match(html,/Total do mês: R\$\s*30,00/);assert.match(section(html,'entries-linda-csv'),/data-entry-id="csv"/);
 E(`rememberOverviewBox({dataset:{overviewBox:'entries-linda-csv'},open:false});globalThis.fakeBox={open:false,dataset:{overviewBox:'entries-linda-csv'}};globalThis.fakeRow={dataset:{entryId:'csv'},closest:()=>fakeBox,classList:{add(){globalThis.highlighted=true}},scrollIntoView(){globalThis.scrolled=true}};$('view').querySelectorAll=()=>[fakeRow];openPurchaseSearchResult('csv','2027-02')`);
 assert.equal(E('fakeBox.open&&highlighted&&scrolled'),true);assert.equal(E("overviewCollapsed.has('entries-linda-csv')"),false);
 E(`db.start='2027-01';db.reserve.initial=10000;db.cells[db.reserveId+'|2027-12']={v:1487000,done:false};db.cells[db.reserveId+'|2028-12']={v:20000,done:false}`);
 assert.equal(E("reserveBalances('2027-12').planned"),1497000);
 let reserve=E("reserveForecastTable('2027-02')");assert.match(reserve.split('</summary>')[0],/R\$\s*14\.970,00/);assert.match(reserve,/Dezembro<\/th><td[^>]*>R\$\s*14\.970,00/);
 assert.match(E("reserveForecastTable('2028-01')").split('</summary>')[0],/R\$\s*15\.170,00/);
 console.log('PASS: grupos por cartão/CSV, estornos, subtotal, filtro, pesquisa abre caixa recolhida, previsão de dezembro do ano selecionado');
})()
