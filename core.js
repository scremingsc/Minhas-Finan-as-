'use strict';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=x=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(x/100), fmt=x=>x?(x/100).toFixed(2).replace('.',','):'', cents=x=>{let s=String(x??'').replace(/R\$\s*/g,'').trim();if(!s)return 0;if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');let n=Number(s);if(!Number.isFinite(n)||Math.abs(n)>1e10)throw Error('Valor inválido.');return Math.round(n*100)}, uid=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now(), now=()=>{let d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}, current=now().slice(0,7), months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'], groups={income:'Receitas',invest:'Investimentos',fixed:'Despesas fixas',variable:'Despesas variáveis'}, sign=g=>g==='income'?1:-1, ym=(y,m)=>`${y}-${String(m+1).padStart(2,'0')}`, shift=(m,n)=>{let [y,k]=m.split('-').map(Number),i=y*12+k-1+n;return ym(Math.floor(i/12),i%12)}, monthLabel=m=>`${months[Number(m.slice(5))-1]}/${m.slice(0,4)}`, key='financas-v2', fresh=()=>({version:2,start:current,initial:0,cats:[['income','Salário'],['income','Outras receitas'],['invest','Aportes'],['fixed','Moradia'],['fixed','Internet'],['variable','Energia'],['variable','Água'],['variable','Outras despesas']].map(([g,name])=>({id:uid(),g,name})),cards:['C6','Inter','XP'].map(name=>({id:uid(),name})),cells:{},purchases:[],payments:{},closed:{},assets:[],sharedReceipts:{},sharedAdjustments:{},sharedManualExpenses:{}});

function validateBase(o){const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),month=x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x),integer=Number.isSafeInteger;if(!record(o)||o.version!==2||!month(o.start)||!integer(o.initial))throw Error('Base financeira incompatível.');for(const k of ['cats','cards','purchases','assets'])if(!Array.isArray(o[k])||!o[k].every(record))throw Error('Lista inválida: '+k);for(const k of ['cells','payments','closed'])if(!record(o[k]))throw Error('Registro inválido: '+k);for(const k of ['cats','cards','purchases']){let ids=new Set();for(const x of o[k]){if(typeof x.id!=='string'||!x.id||ids.has(x.id))throw Error('Identificador inválido: '+k);ids.add(x.id)}}for(const x of Object.values(o.cells))if(!record(x)||!integer(x.v))throw Error('Valor de categoria inválido.');for(const x of o.purchases)if(!month(x.start)||!integer(x.value)||typeof x.kind!=='string'||x.kind!=='rec'&&(!integer(x.n)||x.n<1))throw Error('Compra inválida.');return o}

function occurrence(p,m){if(m<p.start||p.end&&m>p.end)return null;let [a,b]=m.split('-').map(Number),[c,d]=p.start.split('-').map(Number),i=(a-c)*12+b-d;if(i<0||p.kind!=='rec'&&i>=p.n)return null;let o=p.over?.[m];if(o?.skip)return null;let v=p.kind==='rec'?p.value:Math.floor(p.value/p.n)+(i===p.n-1?p.value%p.n:0);return {id:p.id,m,card:p.card,desc:o?.desc??p.desc,part:p.kind==='rec'?'Recorrente':`${i+(p.firstPart||1)}/${p.totalParts||p.n}`,v:o?.v??v,kind:p.kind,share:o?.share??p.share??0,third:o?.third??p.third??'',thirdLegacy:o?.thirdLegacy??p.thirdLegacy??false,wifeCard:o?.wifeCard??p.wifeCard??false,inboxId:p.inboxId??'',purchaseDate:o?.purchaseDate??p.purchaseDate??'',importOrigin:p.importOrigin??''}}

function adjustmentAmounts(amount,n,mode){
 if(!Number.isSafeInteger(amount)||amount<=0||!Number.isInteger(n)||n<1||n>600||!['total','unit'].includes(mode))throw Error('Informe valor e número de parcelas válidos.');
 if(mode==='unit'){if(!Number.isSafeInteger(amount*n))throw Error('Valor total fora do limite.');return Array(n).fill(amount)}
 if(amount<n)throw Error('O valor total deve permitir pelo menos um centavo por parcela.');
 let base=Math.floor(amount/n),rest=amount%n;return Array.from({length:n},(_,i)=>base+(i<rest?1:0))
}

function simValidDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v)))return false;let d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v}

function simRate(di,percent,base){let daily=Math.expm1(Math.log1p(di/100)/base)*percent/100;return {daily,month:Math.expm1(Math.log1p(daily)*base/12),annual:Math.expm1(Math.log1p(daily)*base)}}
function simNextDate(start,i){let m=shift(start.slice(0,7),i),[y,k]=m.split('-').map(Number),last=new Date(Date.UTC(y,k,0)).getUTCDate();return m+'-'+String(Math.min(Number(start.slice(8)),last)).padStart(2,'0')}
function simDays(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)}
function simCalculate(p){
 let n=p.period*(p.unit==='years'?12:1),base=p.kind==='99pay'?365:252;
 if(!['cdi','99pay'].includes(p.kind)||!['months','years'].includes(p.unit)||!Number.isInteger(n)||n<1||n>600||!simValidDate(p.start)||Number(p.start.slice(0,4))<1900||Number(p.start.slice(0,4))>2200)throw Error('Informe um prazo de 1 a 600 meses e uma data válida.');
 if(![p.initial,p.contribution,p.withdrawal].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1e12)||![p.di,p.percent,p.tax].every(Number.isFinite)||p.di<0||p.di>100||p.percent<0||p.percent>1000||p.tax<0||p.tax>100)throw Error('Verifique os valores e percentuais informados.');
 let top=simRate(p.di,p.percent,base).daily,extra=simRate(p.di,80,base).daily,balance=p.initial,gain=0,firstDayGain=0,contributions=0,withdrawn=0,unmet=0,rows=[],date=p.start,limit=500000;
 for(let i=1;i<=n;i++){
  let next=simNextDate(p.start,i),days=base===365?simDays(date,next):21,interest=0;
  for(let d=0;d<days;d++){
   let inc=p.kind==='99pay'?Math.min(balance,limit)*top+Math.max(0,balance-limit)*extra:balance*top;
   if(i===1&&d===0)firstDayGain=inc;
   balance+=inc;interest+=inc;
   if(!Number.isFinite(balance)||balance>Number.MAX_SAFE_INTEGER/2)throw Error('Resultado muito elevado para simular com precisão. Reduza o prazo ou a taxa.');
  }
  gain+=interest;balance+=p.contribution;contributions+=p.contribution;
  let removal=Math.min(balance,p.withdrawal);balance-=removal;withdrawn+=removal;unmet+=p.withdrawal-removal;
  rows.push({i,date:next,days,interest,balance,contribution:p.contribution,withdrawn:removal,unmet:p.withdrawal-removal});date=next
 }
 let tax=p.kind==='99pay'?0:Math.max(0,gain)*p.tax/100;
 return {rows,balance,gain,tax,firstDayGain,firstMonthGain:rows[0].interest,contributions,withdrawn,unmet,invested:p.initial+contributions,base}
}


function payrollCalc(p){p={organic:0,...p};const round=x=>Math.round(x*100)/100;for(const k of ['soldo','hab','mil','disp','organic','extra','exempt','pension','health','healthDep','healthRate','irDep','other','legal'])if(!Number.isFinite(p[k])||p[k]<0||p[k]>10000000)throw Error('Confira os valores.');let hab=round(p.soldo*p.hab/100),mil=round(p.soldo*p.mil/100),disp=round(p.soldo*p.disp/100),organic=round(p.soldo*p.organic/100),taxable=round(p.soldo+hab+mil+disp+organic+p.extra),gross=round(taxable+p.exempt),pension=round(gross*p.pension/100),health=round(gross*(p.health+p.healthDep*p.healthRate)/100),base=Math.max(0,round(taxable-Math.max(['2025-01','2025-04'].includes(p.year)?564.8:607.2,pension+health+p.irDep*189.59+p.legal))),tax=Math.max(0,round(['2025-01','2025-04'].includes(p.year)?(base<=2259.2?0:base<=2826.65?base*.075-169.44:base<=3751.05?base*.15-381.44:base<=4664.68?base*.225-662.77:base*.275-896):base<=2428.8?0:base<=2826.65?base*.075-182.16:base<=3751.05?base*.15-394.16:base<=4664.68?base*.225-675.49:base*.275-908.73)),reduction=Math.min(tax,Math.max(0,round(String(p.year||'2026').startsWith('2025')?0:taxable<=5000?312.89:taxable<=7350?978.62-.133145*taxable:0))),ir=round(tax-reduction),discount=round(pension+health+ir+p.other+p.legal);return {hab,mil,disp,organic,gross,pension,health,base,ir,discount,net:round(gross-discount)}}
