'use strict';
const APP_VERSION='2.5.30';
// Presentation only: preserve the original installment identifier for matching and editing.
function displayPart(part){return /^1\s*\/\s*1$/.test(String(part??'').trim())?'-':String(part??'')}
const extraIncome=['Resgate','Comissão','Streaming','Mãe','Gaby','Linda ❤️','IRPF'];
function migrateIncome21(obj){if(obj.income21===true)return false;const normalize=s=>String(s).normalize('NFC').trim().toLocaleLowerCase('pt-BR').replace(/[\uFE0E\uFE0F]/g,'');for(const name of extraIncome){if(!obj.cats.some(c=>c.g==='income'&&normalize(c.name)===normalize(name))){let i=obj.cats.map(c=>c.g).lastIndexOf('income');obj.cats.splice(i+1,0,{id:uid(),g:'income',name})}}obj.income21=true;return true;}
const extraExpenses22=[['fixed','Aluguel'],['fixed','Condomínio'],['variable','Energia'],['fixed','Vivo'],['fixed','TV'],['variable','Mercado'],['fixed','IPVA'],['fixed','Clube'],['variable','Barbeiro'],['variable','Café Seção'],['variable','Farmácia'],['variable','Carro'],['variable','Hospital'],['variable','Viagem'],['variable','Outros']];
function migrateExpenses22(obj){if(obj.expenses22===true)return false;const normalize=s=>String(s).normalize('NFC').trim().toLocaleLowerCase('pt-BR');for(const [g,name] of extraExpenses22){if(!obj.cats.some(c=>(c.g==='fixed'||c.g==='variable')&&normalize(c.name)===normalize(name))){let i=obj.cats.map(c=>c.g).lastIndexOf(g);if(i===-1){obj.cats.push({id:uid(),g,name})}else{obj.cats.splice(i+1,0,{id:uid(),g,name})}}}obj.expenses22=true;return true;}
function migrateCategories(obj){const income=migrateIncome21(obj),expenses=migrateExpenses22(obj);if(obj.categories24===true){const integration=migrateIntegration(obj),cash=migrateCash244(obj),rounding=migrateShared246(obj),third=migrateThird2411(obj),open=migrateOpen2412(obj);return integration||cash||rounding||third||open||income||expenses;}
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f\uFE0E\uFE0F]/g,'').trim().toLocaleLowerCase('pt-BR');
const wanted={income:['Salário','Outras receitas','Resgate','Comissão','Streaming','Mãe','Gaby','Linda ❤️','IRPF','Auxílio Pré','Férias','13º Salário'],invest:['Reserva'],fixed:['Aluguel','Condomínio','Energia','Vivo','TV','Mercado','IPVA','Clube','Barbeiro','Café Seção'],variable:['Farmácia','Carro','Hospital','Viagem','Outros']};
for(const [g,names] of Object.entries(wanted))for(const name of names){let c=obj.cats.find(x=>norm(x.name)===norm(name)&&(x.g===g||['fixed','variable'].includes(x.g)&&['fixed','variable'].includes(g)));if(!c)obj.cats.push({id:uid(),g,name});else if(c.g!==g)c.g=g;}
obj.sharedAdjustments??={};obj.categories24=true;migrateIntegration(obj);migrateCash244(obj);migrateShared246(obj);migrateThird2411(obj);migrateOpen2412(obj);return true;}
function migrateIntegration(obj){
 if(obj.integration25)return false;
 const normalize=n=>String(n).normalize('NFC').replace(/[\uFE0E\uFE0F]/g,'').trim().toLowerCase();
 const ensure=(g,name)=>{let c=obj.cats.find(c=>c.g===g&&normalize(c.name)===normalize(name));if(!c){c={id:uid(),g,name};obj.cats.push(c)}return c.id};
 obj.lindaId=ensure('income','Linda ❤️');obj.reserveId=ensure('invest','Reserva');obj.redemptionId=ensure('income','Resgate');
 obj.directEntries??=[];obj.receiptLedger??={};obj.lindaLegacy??={};obj.lindaHistoric??={};
 for(const [k,x] of Object.entries(obj.cells)){if(k.startsWith(obj.lindaId+'|')){let m=k.split('|')[1];if(x.v)obj.lindaLegacy[m]=x.v}}
 for(const m of Object.keys(obj.closed))if(obj.closed[m])obj.lindaHistoric[m]=true;
 obj.reserve??={initial:0,includeInAssets:obj.assets.length===0,yields:{}};
 obj.integration25=true;return true;
}
function migrateCash244(obj){
 let changed=false;const norm=n=>String(n??'').trim().toLocaleLowerCase('pt-BR');
 let c=obj.cats.find(c=>c.id===obj.cashId&&c.g==='variable'&&norm(c.name)==='dinheiro')||obj.cats.find(c=>c.g==='variable'&&norm(c.name)==='dinheiro')||obj.cats.find(c=>c.g==='fixed'&&norm(c.name)==='dinheiro');
 if(!c){c={id:uid(),g:'variable',name:'Dinheiro'};obj.cats.push(c);changed=true}
 if(c.g!=='variable'||c.name!=='Dinheiro'){c.g='variable';c.name='Dinheiro';changed=true}
 if(obj.cashId!==c.id){obj.cashId=c.id;changed=true}
 if(!Array.isArray(obj.directEntries)){obj.directEntries=[];changed=true}
 for(const d of obj.directEntries){if(d.cat!==c.id||d.method!=='cash'){if(!d.originalCat&&d.cat!==c.id)d.originalCat=d.cat;if(!d.originalMethod&&d.method!=='cash')d.originalMethod=d.method;d.cat=c.id;d.method='cash';changed=true}}
 return changed;
}
function isRoundingAdjustment(a){return String(a?.desc??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()==='ajuste de arredondamento'}
function migrateShared246(obj){let changed=false;for(const [m,list] of Object.entries(obj.sharedAdjustments||{})){if(!Array.isArray(list))continue;let kept=list.filter(a=>!isRoundingAdjustment(a));if(kept.length===list.length)continue;obj.sharedAdjustments[m]=kept;if(obj.lindaLegacy&&Object.hasOwn(obj.lindaLegacy,m)&&!(obj.closed[m]&&obj.lindaHistoric?.[m]))delete obj.lindaLegacy[m];changed=true}return changed}
function migrateThird2411(obj){let changed=false;for(let [person,name] of [['mae','Mãe'],['gaby','Gaby']]){let prop=person+'Id',c=obj.cats.find(c=>c.g==='income'&&c.id===obj[prop])||obj.cats.find(c=>c.g==='income'&&c.name.normalize('NFC').trim().toLowerCase()===name.toLowerCase());if(!c){c={id:uid(),g:'income',name};obj.cats.push(c);changed=true}if(obj[prop]!==c.id){obj[prop]=c.id;changed=true}}return changed}
function migrateOpen2412(obj){if(!Object.keys(obj.closed||{}).length)return false;obj.archivedClosed={...obj.archivedClosed,...obj.closed};obj.closed={};return true}
let db=fresh(),baseReadError=false;try{let raw=localStorage.getItem(key);let candidate=raw?validateBase(JSON.parse(raw)):db;if(migrateCategories(candidate)){validateBase(candidate);localStorage.setItem(key,JSON.stringify(candidate))}db=candidate}catch{baseReadError=true;db=fresh();migrateCategories(db);alert('Não foi possível validar os dados locais. Gravações e backups bloqueados. Preserve os dados originais.');}let initialView=current<db.start?db.start:current;try{let remembered=localStorage.getItem('financas-view-month');if(/^\d{4}-(0[1-9]|1[0-2])$/.test(remembered)&&remembered>=db.start)initialView=remembered}catch{}let year=Number(initialView.slice(0,4)),month=initialView,page='overview',filterMonth='',filterCard='',filterKind='',filterDestination='',filterWife=false,filterDescription='',filterValue=null;const tabs={overview:'Visão Geral',entries:'Lançamentos',shared:'Despesas Compartilhadas',third:'Compras para terceiros',invest:'Investimentos',simulator:'Simulador',settings:'Configurações'};
const overviewBoxIds=new Set(['forecast','result',...Object.keys(groups),'cards','invest-reserve-table','invest-purchase-reserves','third-mae','third-gaby','entries-manual','entries-linda-csv','shared-manual','shared-linda-csv']),overviewCollapsed=new Set();
function entryCardBoxId(id){return 'entries-card-'+id}
function validOverviewBoxId(id){return overviewBoxIds.has(id)||typeof id==='string'&&id.startsWith('entries-card-')&&db.cards.some(c=>entryCardBoxId(c.id)===id)||id==='entries-other-card'}
try{let saved=JSON.parse(localStorage.getItem('financas-overview-collapsed')||'[]');if(Array.isArray(saved))for(let id of saved)if(validOverviewBoxId(id))overviewCollapsed.add(id)}catch{}
// Start the new CSV section collapsed once; thereafter remember the user's choice.
try{if(localStorage.getItem('financas-entry-sections-v1')!=='1'){overviewCollapsed.add('entries-linda-csv');localStorage.setItem('financas-overview-collapsed',JSON.stringify([...overviewCollapsed]));localStorage.setItem('financas-entry-sections-v1','1')}}catch{}
// On first use, retain the old collapsed preference and initially open only the first card.
try{if(localStorage.getItem('financas-entry-sections-v2')!=='1'){
 let collapsed=overviewCollapsed.has('entries-manual');db.cards.forEach((c,i)=>{if(collapsed||i>0)overviewCollapsed.add(entryCardBoxId(c.id))});
 overviewCollapsed.delete('entries-manual');localStorage.setItem('financas-overview-collapsed',JSON.stringify([...overviewCollapsed]));localStorage.setItem('financas-entry-sections-v2','1')
}}catch{}
// Start the shared CSV section collapsed once, then persist its own toggle preference.
try{if(localStorage.getItem('financas-shared-sections-v1')!=='1'){overviewCollapsed.add('shared-linda-csv');localStorage.setItem('financas-overview-collapsed',JSON.stringify([...overviewCollapsed]));localStorage.setItem('financas-shared-sections-v1','1')}}catch{}
function overviewBoxAttr(id){return 'data-overview-box="'+esc(id)+'"'+(overviewCollapsed.has(id)?'':' open')}
function rememberOverviewBox(box){let id=box?.dataset?.overviewBox;if(!validOverviewBoxId(id))return;let closed=!box.open;if(closed===overviewCollapsed.has(id))return;if(closed)overviewCollapsed.add(id);else overviewCollapsed.delete(id);try{localStorage.setItem('financas-overview-collapsed',JSON.stringify([...overviewCollapsed]))}catch{}}
function rememberOverviewBoxes(){for(let box of $('view')?.querySelectorAll?.('details[data-overview-box]')||[])rememberOverviewBox(box)}
function collapsibleAmount(v){return '<strong class="overview-summary-value '+style(v)+'">'+money(v)+'</strong>'}
function overviewPanel(id,title,body,summaryValue='',extraClass=''){return '<details class="panel overview-box '+extraClass+'" '+overviewBoxAttr(id)+'><summary><span class="overview-heading">'+esc(title)+'</span>'+summaryValue+'</summary>'+body+'</details>'}
const undoStorageKey='financas-v2-undo-last';
function undoSignature(raw){let h=2166136261,h2=5381;for(let i=0;i<raw.length;i++){let c=raw.charCodeAt(i);h=Math.imul(h^c,16777619);h2=Math.imul(h2,33)^c}return raw.length+':'+(h>>>0).toString(16)+':'+(h2>>>0).toString(16)}
// Guardar apenas o trecho necessário para reverter cada gravação.
function undoStep(before,after){
 let i=0,j=0,n=Math.min(before.length,after.length);
 while(i<n&&before[i]===after[i])i++;
 while(i+j<n&&before[before.length-1-j]===after[after.length-1-j])j++;
 return {i,j,value:before.slice(i,before.length-j),after:undoSignature(after),prior:undoSignature(before)}
}
function undoSteps(raw){
 try{
  let saved=JSON.parse(localStorage.getItem(undoStorageKey)||'null');
  if(!saved||!raw)return [];
  let steps=Array.isArray(saved)?saved:typeof saved.before==='string'&&saved.after===undoSignature(raw)?[undoStep(saved.before,raw)]:[];
  return steps.length&&steps[0].after===undoSignature(raw)?steps.slice(0,10):[]
 }catch{return []}
}
function currentUndo(){
 try{
  let raw=localStorage.getItem(key);if(!raw||raw!==JSON.stringify(db))return null;
  let steps=undoSteps(raw),step=steps[0];if(!step)return null;
  let {i,j,value,after,prior}=step,before=raw.slice(0,i)+value+raw.slice(raw.length-j);
  return undoSignature(before)===prior?{before,after,steps}:null
 }catch{return null}
}
function refreshUndoButton(){
 let b=$('undoLast');if(!b)return;
 let n=currentUndo()?.steps.length||0;
 b.disabled=!n;b.textContent='↶ Desfazer ('+n+')';b.setAttribute?.('aria-label','Desfazer última operação. Disponíveis: '+n)
}
function save(previous=null){
 if(baseReadError){alert('Base local bloqueada para recuperação.');return false}
 let oldUndo=null,staged=false;
 try{
  let raw=JSON.stringify(db),stored=localStorage.getItem(key);
  if(previous!==null&&stored!==null&&stored!==previous)throw Error('Os dados mudaram em outra janela. Reabra o aplicativo antes de alterar.');
  if(previous===null&&stored!==null&&stored!==raw)throw Error('Os dados mudaram em outra janela. Reabra o aplicativo antes de atualizar.');
  if(stored===raw)return true;
  if(previous!==null&&previous!==raw){
   oldUndo=localStorage.getItem(undoStorageKey);
   let steps=[undoStep(previous,raw),...undoSteps(stored)].slice(0,10);
   localStorage.setItem(undoStorageKey,JSON.stringify(steps));staged=true;
  }
  localStorage.setItem(key,raw);return true
 }catch(e){
  if(staged)try{if(oldUndo===null)localStorage.removeItem(undoStorageKey);else localStorage.setItem(undoStorageKey,oldUndo)}catch{}
  alert(e?.message?.includes('outra janela')?e.message:'Falha ao salvar os dados e a cópia de desfazer. Nenhuma alteração foi gravada. Faça um backup e libere espaço no navegador.');return false
 }
}
function undoLastOperation(){
 if(baseReadError)return;
 let info=currentUndo();if(!info){refreshUndoButton();return}
 if(!confirm('Desfazer a última operação salva neste aparelho? Os dados voltarão ao estado anterior.'))return;
 try{
  let latest=currentUndo();if(!latest||latest.after!==info.after||latest.before!==info.before)throw Error('A última operação mudou. Tente novamente.');
  let previous=JSON.parse(info.before);
  if(previous.version!==2||!Array.isArray(previous.cats)||!Array.isArray(previous.cards)||!Array.isArray(previous.purchases)||!Array.isArray(previous.assets)||!previous.cells||!previous.closed||!previous.payments)throw Error('Cópia de desfazer incompatível.');
  let original=localStorage.getItem(undoStorageKey),remaining=latest.steps.slice(1);
  if(remaining.length)localStorage.setItem(undoStorageKey,JSON.stringify(remaining));else localStorage.removeItem(undoStorageKey);
  try{localStorage.setItem(key,info.before)}catch(e){localStorage.setItem(undoStorageKey,original);throw e}
  db=previous;
  if(month<db.start)month=db.start;filterMonth=month;year=Number(month.slice(0,4));resetEntryFilters();render();$('notice').textContent='Última operação desfeita.'
 }catch(e){alert('Não foi possível desfazer: '+e.message);refreshUndoButton()}
}
function update(fn,msg='Salvo.'){let old=JSON.stringify(db);try{ensureCategoryParcelPlans();clearLindaFallback();fn();clearLindaFallback();if(!save(old)){db=JSON.parse(old);refreshUndoButton();return false}render();$('notice').textContent=msg;return true}catch(e){db=JSON.parse(old);alert(e.message);refreshUndoButton();return false}}
function guard(m){if(m<db.start)throw Error('Mês anterior ao início do controle.');let locked=Object.keys(db.closed).filter(x=>x>=m).sort()[0];if(locked)throw Error('Reabra '+monthLabel(locked)+' e os meses fechados posteriores/afetados antes de alterar.');}function range(y){return Array.from({length:12},(_,i)=>ym(y,i))}function rawCell(id,m){return db.cells[id+'|'+m]||{v:0,done:false,date:''}}
function directRows(m,id){return (db.directEntries||[]).filter(x=>x.m===m&&(!id||x.cat===id))}
function categoryEligible(id){let c=db.cats.find(c=>c.id===id);return !!c&&['income','fixed','variable'].includes(c.g)&&![db.lindaId,db.maeId,db.gabyId,db.redemptionId,db.reserveId,db.cashId].includes(id)}
function categoryRows(m,id){return (Array.isArray(db.categoryEntries)?db.categoryEntries:[]).filter(r=>(!m||r.m===m)&&(!id||r.cat===id)&&categoryEligible(r.cat))}
function categoryOptions(){return Object.entries(groups).flatMap(([g,n])=>db.cats.filter(c=>c.g===g&&categoryEligible(c.id)).map(c=>[c.id,n+' · '+c.name]))}
function categoryExpense(id){return categoryEligible(id)&&db.cats.some(c=>c.id===id&&['fixed','variable'].includes(c.g))}
function categoryShareFields(r,cat){
 let share=r?.share||0,fixed=typeof share==='object',kind=r?.rateType||(fixed?'amount':share&&share!==10000?'pct':'total'),expense=categoryExpense(cat),active=expense&&!!share;
 return '<div data-category-sharing '+(expense?'':'hidden')+'>'+check('Despesa compartilhada','categoryShared',active)+
 '<fieldset class="share-fields" data-category-rate '+(active?'':'hidden disabled')+'><legend>Rateio com a esposa</legend>'+
 sel('Tipo de rateio','shareType',[['total','Valor total'],['pct','Percentual'],['amount','Valor em reais']],kind)+
 '<div data-category-rate-kind="pct" '+(kind==='pct'?'':'hidden')+'>'+field('Percentual da esposa (%)','share',kind==='pct'&&!fixed?share/100:50,'number','min="0.01" max="100" step="0.01" '+(active&&kind==='pct'?'required':'disabled'))+'</div>'+
 '<div data-category-rate-kind="amount" '+(kind==='amount'?'':'hidden')+'>'+field('Valor da esposa (R$)','shareAmount',fixed?fmt(share.amount):'','text',active&&kind==='amount'?'required':'disabled')+'</div></fieldset></div>'
}
function syncCategoryShareForm(form){
 let section=form?.querySelector('[data-category-sharing]');if(!section)return;
 let expense=categoryExpense(form.elements.cat.value),checkbox=form.elements.categoryShared,rate=section.querySelector('[data-category-rate]');
 section.hidden=!expense;checkbox.disabled=!expense;
 let active=expense&&checkbox.checked;rate.hidden=!active;rate.disabled=!active;
 for(let group of rate.querySelectorAll('[data-category-rate-kind]')){
  let visible=active&&group.dataset.categoryRateKind===form.elements.shareType.value;group.hidden=!visible;
  for(let control of group.querySelectorAll('input')){control.disabled=!visible;control.required=visible}
 }
}
function categoryCanEdit(m){return m>=db.start&&!Object.keys(db.closed||{}).some(t=>t>=m)}
function parcelMonthIndex(m,start){return (Number(m.slice(0,4))-Number(start.slice(0,4)))*12+Number(m.slice(5))-Number(start.slice(5))}
function validCategoryParcelPlan(p){return p&&/^\d{4}-(0[1-9]|1[0-2])$/.test(p.start)&&Number.isInteger(p.total)&&p.total>=2&&p.total<=600}
function categoryPlanLabel(plan,m){
 if(!validCategoryParcelPlan(plan)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(m))return '';
 let n=parcelMonthIndex(m,plan.start)+1;return n>=1&&n<=plan.total?n+'/'+plan.total:''
}
function categoryReservePlan(r){
 if(!r?.categorySeries)return null;
 if(validCategoryParcelPlan(r.categoryParcelPlan))return r.categoryParcelPlan;
 let source=categoryRows().filter(x=>x.seriesId===r.categorySeries),saved=source.find(x=>validCategoryParcelPlan(x.categoryParcelPlan));
 if(saved)return saved.categoryParcelPlan;
 // Old versions did not store numbering. Use known reference months, including confirmed withdrawals.
 // The contribution month can precede the first installment and is not a valid substitute.
 let refs=[...source.map(x=>x.m),...(r.withdrawals||[]).filter(x=>!x.extra).map(x=>x.ref)].filter(m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)).sort();
 if(!refs.length)return null;
 let plan={start:refs[0],total:parcelMonthIndex(refs.at(-1),refs[0])+1};
 return validCategoryParcelPlan(plan)?plan:null
}
function categoryParcelLabel(r){
 if(!categoryExpense(r.cat))return '';
 return categoryPlanLabel(validCategoryParcelPlan(r.categoryParcelPlan)?r.categoryParcelPlan:categoryReservePlan(linkedCategoryReserve(r.seriesId)),r.m)
}
function storeCategoryParcelPlan(r){
 let plan=categoryReservePlan(r);if(!plan)return;
 if(!validCategoryParcelPlan(r.categoryParcelPlan))r.categoryParcelPlan={...plan};
 for(let x of categoryRows().filter(x=>x.seriesId===r.categorySeries))if(!validCategoryParcelPlan(x.categoryParcelPlan))x.categoryParcelPlan={...plan}
}
// Persist legacy metadata within the next normal write, so the existing undo snapshot stays valid.
function ensureCategoryParcelPlans(){for(let r of purchaseReserves())if(r.categorySeries)storeCategoryParcelPlan(r)}
function categoryItemActions(r,locked=false){return rowMenuTrigger('editCategoryEntry','deleteCategoryEntry',r.id,r.m,r.desc,locked)}
function categoryDetails(id,m){
 if(!categoryEligible(id)||m<db.start)return;
 closeRowMenu();let c=db.cats.find(c=>c.id===id),x=rawCell(id,m),rows=categoryRows(m,id),old=directRows(m,id),locked=!categoryCanEdit(m),d=$('modal');
 let body='<h2 tabindex="-1">'+esc(c.name)+' · '+esc(monthLabel(m))+'</h2><div class="category-total"><small>Total do mês</small><strong class="'+(c.g==='income'?'pos':'')+'">'+money(cell(id,m).v)+'</strong></div>';
 if(x.v||x.done||x.share)body+='<div class="category-detail-row"><span>'+esc(c.name)+(x.share?'<small>Dividida</small>':'')+'</span><strong>'+money(x.v)+'</strong>'+rowMenuTrigger('editLegacyCategory','deleteLegacyCategory',id,m,c.name,locked)+'</div>';
 body+=old.map(r=>'<div class="category-detail-row"><span>'+esc(r.desc)+'<small>Lançamento anterior</small></span><strong>'+money(r.v)+'</strong></div>').join('');
 body+=rows.slice().reverse().map(r=>'<div class="category-detail-row"><span>'+esc(r.desc)+(categoryParcelLabel(r)?'<small>Parcela '+esc(categoryParcelLabel(r))+'</small>':r.seriesId?'<small>Recorrente</small>':'')+(r.share&&categoryExpense(r.cat)?'<small>Dividida</small>':'')+(linkedCategoryReserve(r.seriesId)&&categoryExpense(r.cat)?'<small>Valor reservado</small>':'')+'</span><strong>'+money(r.v)+'</strong>'+categoryItemActions(r,locked)+'</div>').join('');
 if(!x.v&&!old.length&&!rows.length)body+='<p class="muted">Nenhum valor lançado neste mês.</p>';
 body+='<div class="actions category-detail-toolbar"><button type="button" class="primary" data-act="newCategoryEntry" data-id="'+esc(id)+'" data-m="'+esc(m)+'" '+(locked?'disabled':'')+'>+ Novo lançamento</button>'+(x.v||x.done||x.share?'':'<button type="button" data-act="editManualCell" data-id="'+esc(id)+'" data-m="'+esc(m)+'" '+(locked?'disabled':'')+'>Editar valor manual</button>')+'<button type="button" data-act="dismiss">Fechar</button></div>';
 if(d.open)d.close();d.innerHTML='<div class="category-details">'+body+'</div>';d.showModal();d.querySelector('h2').focus({preventScroll:true});
}
// O mês faz parte da identidade da ocorrência, inclusive em séries antigas que reutilizem o ID.
function categoryEntryAt(id,ref){
 let matches=categoryRows(ref).filter(x=>x.id===id);
 if(matches.length>1)throw Error('Mais de um lançamento com o mesmo identificador neste mês. Nenhum dado foi alterado.');
 return matches[0]||null;
}
function categorySeriesTargets(r,scope){
 if(!r.seriesId||scope==='one')return [r];
 if(!['future','all'].includes(scope))throw Error('Escolha o período da alteração.');
 return categoryRows().filter(z=>z.seriesId===r.seriesId&&(scope==='all'||z.m>=r.m));
}
function categoryRepeatMonths(m,n){
 if(!Number.isSafeInteger(n)||n<2||n>600)throw Error('Informe uma quantidade de 2 a 600 meses, incluindo o mês de referência.');
 let ms=Array.from({length:n},(_,i)=>shift(m,i));
 if(ms.some(t=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(t)))throw Error('Período inválido.');
 return ms;
}
function categorySeriesScope(){return sel('Aplicar alteração','scope',[['one','Somente este lançamento'],['future','Este e os seguintes da série'],['all','Todos os lançamentos da série']],'one')}
function categoryRepeatFields(){return check('Repetir lançamento mensalmente','repeatCategory',false)+'<div data-category-repeat-fields hidden>'+field('Quantidade de meses','repeatMonths','','number','min="2" max="600" step="1" required disabled')+'<p class="muted">Inclui o mês de referência. Os lançamentos existentes nos demais meses serão preservados.</p></div>'}
function categoryReserveAmount(v,share,basis){return basis==='total'?v:Math.max(0,v-wifeAmount(v,share))}
function categoryReserveFields(r,ref){
 let linked=linkedCategoryReserve(r?.seriesId);
 if(linked)return '<p class="muted">Investimento vinculado · '+(linked.basis==='total'?'Valor integral da despesa':'Somente minha parte')+'. Gerencie em Investimentos.</p>';
 let rows=r?.seriesId?categorySeriesTargets(r,'all'):[],first=rows.map(x=>x.m).sort()[0]||ref;
 return '<div data-category-reserve data-series-count="'+rows.length+'" hidden>'+check('Reservar valor em investimento','categoryReserve',false)+
 '<fieldset class="share-fields" data-category-reserve-options hidden disabled><legend>Investimento vinculado</legend><div data-category-reserve-basis hidden>'+
 sel('Valor a reservar','categoryReserveBasis',[['own','Somente minha parte'],['total','Valor integral da despesa']],'own')+'</div>'+
 '<div data-category-reserve-preview aria-live="polite"></div>'+field('Instituição','categoryReserveBank')+field('Mês do aporte','categoryReserveMonth',first,'month','required')+'</fieldset></div>'
}
function syncCategoryReserveForm(form){
 let group=form?.querySelector?.('[data-category-reserve]');if(!group)return;
 let count=Number(group.dataset.seriesCount),e=form.elements,enabled=categoryExpense(e.cat.value)&&(count?count>=2&&e.scope?.value==='all':!!e.repeatCategory?.checked),active=enabled&&e.categoryReserve.checked;
 group.hidden=!enabled;e.categoryReserve.disabled=!enabled;
 let opts=group.querySelector('[data-category-reserve-options]');opts.hidden=!active;opts.disabled=!active;
 let shared=!!e.categoryShared?.checked,basisGroup=group.querySelector('[data-category-reserve-basis]');basisGroup.hidden=!shared;e.categoryReserveBasis.disabled=!shared;
 let preview=group.querySelector('[data-category-reserve-preview]'),amount=0,per=0,n=count||Number(e.repeatMonths?.value),basis=shared?e.categoryReserveBasis.value:'own';
 try{let v=cents(e.amount.value),share=shared?readManualSharedRate(v,e.shareType.value,e.share.value,e.shareAmount.value):0;if(v>0&&Number.isInteger(n)&&n>=2&&n<=600){per=categoryReserveAmount(v,share,basis);amount=per*n;if(!Number.isSafeInteger(amount))throw Error('Valor inválido')}}catch{amount=0;per=0}
 preview.innerHTML='<div class="line"><strong>Valor total a reservar</strong><strong class="pos">'+money(amount)+'</strong></div><div class="line"><span>Resgate mensal previsto</span><strong>'+money(per)+'</strong></div>';
}
function guardCategoryEntry(r){guard(r.m);if(r.done&&r.date)guard(r.date.slice(0,7))}
function manualCategoryEntry(cat,m){
 let c=db.cats.find(c=>c.id===cat),x=rawCell(cat,m);
 if(!categoryEligible(cat)||!(x.v||x.done||x.share))return null;
 return {...x,cat,m,desc:c.name}
}
function removeManualCategory(r,dest=null){
 let live=manualCategoryEntry(r.cat,r.m);
 if(!live||JSON.stringify(live)!==JSON.stringify(r))throw Error('O lançamento mudou. Reabra a categoria.');
 guardCategoryEntry(live);
 delete db.cells[r.cat+'|'+r.m];
 if(dest!==r.cat&&db.visualChecks&&!categoryRows(r.m,r.cat).length&&!directRows(r.m,r.cat).length)delete db.visualChecks[movementKey('cell',r.cat,r.m)];
}
function deleteLegacyCategory(cat,m){
 let r=manualCategoryEntry(cat,m);
 if(!r||guarded(m)||!confirm('Excluir este lançamento por categoria?'))return;
 if(update(()=>removeManualCategory(r),'Lançamento excluído.'))categoryDetails(cat,m)
}
function editCategoryEntry(id='',cat='',ref=filterMonth||month,manual=false){
 let r=manual?manualCategoryEntry(cat,ref):null;if(manual&&!r)return;try{if(id)r=categoryEntryAt(id,ref)}catch(e){alert(e.message);return}
 if(id&&!r)return;
 let m=r?.m||ref,selected=r?.cat||cat,opts=categoryOptions();
 if(guarded(m))return;
 if(!opts.length){alert('Cadastre uma categoria manual de receita ou despesa.');return}
 if(selected&&!categoryEligible(selected))return;
 let d=$('modal'),fromDetails=!!d.querySelector('.category-details')&&d.open;
 if(d.open)d.close();
 let form='<p class="muted">Mês de referência: <strong>'+esc(monthLabel(m))+'</strong></p>'+sel('Categoria','cat',[['','Selecione a categoria'],...opts],selected)+field('Valor (R$)','amount',r?fmt(r.v):'','text','required')+field('Descrição','desc',r?.desc||'','text','required maxlength="240"');
 if(!r)form+='<p class="muted" data-category-existing></p>'+check('Detalhar parte do valor manual já cadastrado, sem aumentar o total','split',false);
 if(r&&categoryParcelLabel(r))form+='<p class="muted">Parcela '+esc(categoryParcelLabel(r))+'</p>';
 form+=categoryShareFields(r,selected);
 if(r?.seriesId)form+=categorySeriesScope();else form+=categoryRepeatFields();
 form+=categoryReserveFields(r,m);
 modal(r?'Editar lançamento por categoria':'Novo lançamento por categoria',form,f=>{
  let dest=String(f.get('cat')||''),desc=String(f.get('desc')||'').trim(),v=cents(f.get('amount')),split=!r&&f.has('split'),repeat=!r?.seriesId&&f.has('repeatCategory');
  if(!categoryEligible(dest)||!desc||v<=0)throw Error('Selecione uma categoria, informe a descrição e um valor positivo.');
  let shared=categoryExpense(dest)&&f.has('categoryShared'),rateType=shared?String(f.get('shareType')||'total'):'',share=shared?readManualSharedRate(v,rateType,f.get('share'),f.get('shareAmount')):0;
  if(split&&repeat)throw Error('O detalhamento de um valor manual existente é exclusivo deste mês. Para repetir, desmarque essa opção.');
  let ms=repeat?categoryRepeatMonths(m,Number(f.get('repeatMonths'))):[m];
  const result=update(()=>{
   if(manual)removeManualCategory(r,dest);
   let old=manual?r:r&&categoryEntryAt(r.id,m);if(r&&!old)throw Error('Lançamento não encontrado neste mês.');
   let scope=String(f.get('scope')||'one'),selectedRows=old?categorySeriesTargets(old,scope):[];
   for(const t of ms)guard(t);for(const z of selectedRows)guardCategoryEntry(z);
   let x=rawCell(dest,m),done=!!old?.done,date=old?.date||'';
   if(split){
    if(!x.v||x.v<v)throw Error('O valor manual disponível é insuficiente. Desmarque a opção para acrescentar ao total.');
    if(x.share)throw Error('O valor manual possui rateio. Edite-o primeiro para preservar as despesas compartilhadas.');
    if(x.done&&x.date)guard(x.date.slice(0,7));done=!!x.done;date=x.date||'';
    db.cells[dest+'|'+m]={...x,v:x.v-v};
   }
   db.categoryEntries??=[];
   let seriesId=old?.seriesId||(repeat?uid():undefined);
   if(old&&!manual){
    let targets=new Set(selectedRows);
    db.categoryEntries=db.categoryEntries.map(z=>targets.has(z)?{...z,cat:dest,desc,v,share,rateType,...(seriesId?{seriesId}:{})}:z);
   }else db.categoryEntries.push({...(manual&&r.due?{due:r.due}:{}),id:uid(),cat:dest,m,desc,v,done,date,share,rateType,...(seriesId?{seriesId}:{})});
   if(repeat)for(const t of ms.slice(1))db.categoryEntries.push({id:uid(),cat:dest,m:t,desc,v,done:false,date:'',share,rateType,seriesId});
   if(seriesId){
    if(linkedCategoryReserve(seriesId))reconcileCategoryReserve(seriesId);
    else if(f.has('categoryReserve')){
     if(!categoryExpense(dest)||!(repeat||old?.seriesId&&scope==='all'))throw Error('A reserva exige uma série mensal de despesas.');
     createCategoryReserve(seriesId,desc,f,shared);
    }
   }else if(f.has('categoryReserve'))throw Error('Selecione a repetição mensal para vincular um investimento.');
  },repeat?'Lançamentos mensais salvos.':'Lançamento salvo.');
  if(result&&fromDetails)setTimeout(()=>categoryDetails(dest,m),0);
  return result;
 });
 let formEl=$('dialogForm'),repeatInput=formEl.elements.repeatCategory,repeatMonths=formEl.elements.repeatMonths,splitInput=formEl.elements.split;
 if(formEl.elements.categoryShared){const refreshShare=()=>syncCategoryShareForm(formEl);for(let control of [formEl.elements.cat,formEl.elements.categoryShared,formEl.elements.shareType])control.addEventListener('change',refreshShare);refreshShare()}
 if(repeatInput){
  let section=formEl.querySelector('[data-category-repeat-fields]'),hint=formEl.querySelector('[data-category-existing]');
  const refresh=()=>{
   let value=formEl.elements.cat.value,x=rawCell(value,m),repeat=repeatInput.checked;
   if(section){section.hidden=!repeat;repeatMonths.disabled=!repeat}
   if(hint)hint.textContent=!value?'':x.v?'Valor manual existente: '+money(x.v)+(x.share?' (possui rateio).':' — novos valores serão somados.'):'Não há valor manual cadastrado para esta categoria.';
   if(splitInput){splitInput.disabled=repeat||!value||!x.v||!!x.share;if(splitInput.disabled)splitInput.checked=false}
  };
  formEl.elements.cat.addEventListener('change',refresh);repeatInput.addEventListener('change',refresh);refresh();
 }
 syncCategoryReserveForm(formEl);
}
function deleteCategoryEntry(id,ref=filterMonth||month){
 let r;try{r=categoryEntryAt(id,ref)}catch(e){alert(e.message);return}if(!r)return;
 let d=$('modal'),reopen=d.open&&!!d.querySelector('.category-details');
 function remove(scope){
  let ok=update(()=>{
   let live=categoryEntryAt(id,ref);if(!live)throw Error('Lançamento não encontrado neste mês.');
   let rows=categorySeriesTargets(live,scope),targets=new Set(rows);
   for(const z of rows)guardCategoryEntry(z);
   db.categoryEntries=db.categoryEntries.filter(z=>!targets.has(z));
   if(live.seriesId)reconcileCategoryReserve(live.seriesId);
  },'Lançamento(s) excluído(s).');
  return ok;
 }
 if(!r.seriesId){if(!confirm('Excluir este lançamento por categoria?'))return;if(remove('one')&&reopen)categoryDetails(r.cat,r.m);return}
 if(d.open)d.close();
 modal('Excluir lançamento recorrente','<p>'+esc(r.desc)+' · '+esc(monthLabel(r.m))+'</p>'+categorySeriesScope()+'<p class="muted">Somente os lançamentos desta série serão afetados.</p>',f=>{if(!confirm('Confirma a exclusão dos lançamentos selecionados?'))return false;let ok=remove(String(f.get('scope')||'one'));if(ok&&reopen)setTimeout(()=>categoryDetails(r.cat,r.m),0);return ok},'Excluir');
}
function categoryEntriesPanel(m){let rows=categoryRows(m);if(!rows.length)return '';let locked=!categoryCanEdit(m);return '<div class="panel category-entries-panel"><h2>Lançamentos por categoria · '+esc(monthLabel(m))+'</h2>'+['income','fixed','variable'].map(g=>{let cats=db.cats.filter(c=>c.g===g&&rows.some(r=>r.cat===c.id));return cats.length?'<h3>'+esc(groups[g])+'</h3>'+cats.map(c=>'<div class="category-list-heading"><strong>'+esc(c.name)+'</strong><strong>'+money(rows.filter(r=>r.cat===c.id).reduce((sum,r)=>sum+r.v,0))+'</strong></div>'+rows.filter(r=>r.cat===c.id).slice().reverse().map(r=>'<div class="category-detail-row"><span>'+esc(r.desc)+(categoryParcelLabel(r)?'<small>Parcela '+esc(categoryParcelLabel(r))+'</small>':r.seriesId?'<small>Recorrente</small>':'')+(r.share&&categoryExpense(r.cat)?'<small>Dividida</small>':'')+(linkedCategoryReserve(r.seriesId)&&categoryExpense(r.cat)?'<small>Valor reservado</small>':'')+'</span><strong>'+money(r.v)+'</strong>'+categoryItemActions(r,locked)+'</div>').join('')).join(''):''}).join('')+'</div>'}

function legacyClosed(m){return !!((db.closed[m]||db.archivedClosed?.[m])&&db.lindaHistoric?.[m])}
function receipts(m){if(Object.hasOwn(db.receiptLedger||{},m))return db.receiptLedger[m];let x=rawCell(db.lindaId,m),old=db.sharedReceipts?.[m]||0,dated=x.done&&x.date&&x.v>0?x.v:0,list=[];if(dated)list.push({id:'legacy-paid',v:dated,date:x.date});if(old>dated)list.push({id:'legacy-unconfirmed',v:old-dated,date:''});return list}
function receiptTotal(m){return receipts(m).reduce((sum,x)=>sum+x.v,0)}
function datedReceiptTotal(m){return receipts(m).filter(x=>x.date).reduce((sum,x)=>sum+x.v,0)}
function receiptMonths(){return [...new Set([...Object.keys(db.receiptLedger||{}),...Object.keys(db.sharedReceipts||{}),...Object.keys(db.cells).filter(k=>k.startsWith(db.lindaId+'|')).map(k=>k.split('|')[1])])]}
function clearLindaFallback(){for(const m of Object.keys(db.lindaLegacy||{}))if(!legacyClosed(m)&&sharedRows(m).length)delete db.lindaLegacy[m]}
function lindaPlan(m){if(legacyClosed(m))return rawCell(db.lindaId,m).v;let rows=sharedRows(m);return rows.length?rows.reduce((a,r)=>a+r.wife,0):db.lindaLegacy?.[m]||0}
function thirdName(person){return person==='mae'?'Mãe':person==='gaby'?'Gaby':''}
function thirdPerson(id){return id===db.maeId?'mae':id===db.gabyId?'gaby':''}
function wifeCardFinal(){return typeof db.wifeCardFinal==='string'&&/^\d{4}$/.test(db.wifeCardFinal)?db.wifeCardFinal:''}
function editWifeCardFinal(){modal('Final do cartão C6 Linda','<label>Últimos quatro dígitos<input name="last4" type="text" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" value="'+esc(wifeCardFinal())+'"></label><p class="muted">Cadastre somente o final do cartão. Deixe vazio para apagar a configuração e bloquear a importação. A informação fica no aparelho e no backup JSON.</p>',f=>{let v=String(f.get('last4')??'').trim();if(v&&!/^\d{4}$/.test(v))throw Error('Informe exatamente quatro dígitos.');return update(()=>{if(v)db.wifeCardFinal=v;else delete db.wifeCardFinal},'Final do cartão atualizado.')})}
function isC6(id){return /^c6(?:\s*bank)?$/i.test(db.cards.find(c=>c.id===id)?.name.trim()||'')}
function allocationFields(card,person='',share=0,wifeCard=false){let dest=person|| (share?'shared':'own');return '<div data-allocation data-card="'+esc(card)+'">'+sel('Compra para','destination',[['own','Uso próprio'],['shared','Compartilhada com a esposa'],['mae','Mãe'],['gaby','Gaby']],dest)+'<div data-wife-card '+(isC6(card)?'':'hidden')+'>'+check('Compra no cartão C6 Linda','wifeCard',wifeCard)+'</div><div data-rate '+(dest==='shared'?'':'hidden')+'>'+shareFields(share).replace(check('Despesa compartilhada','shared',typeof share==='object'&&share!==null?share.amount>0:share>0),'')+'</div></div>'}
function syncPurchaseFields(form){
 if(!form)return;
 syncReservedFields(form);
 let series=form.querySelector('[data-edit-series]'),scope=form.elements.scope?.value,whole=scope==='all',shares=scope==='shares';
 if(series){
  series.hidden=!whole;
  for(let control of series.querySelectorAll('input,select'))control.disabled=!whole;
  for(let group of form.querySelectorAll('[data-edit-single],[data-edit-description]')){
   let active=group.hasAttribute('data-edit-single')?!whole&&!shares:!shares;
   group.hidden=!active;
   for(let control of group.querySelectorAll('input,select,button'))control.disabled=!active;
   if(!active){let list=group.querySelector('.description-suggestions');if(list){list.hidden=true;list.replaceChildren()}}
  }
 }
 let typeFields=form.querySelector('[data-purchase-type]');
 if(typeFields){let kind=form.elements.kind.value,enabled=!series||whole;for(let group of typeFields.querySelectorAll('[data-kind]')){let active=enabled&&group.dataset.kind===kind;group.hidden=!active;for(let control of group.querySelectorAll('input,select'))control.disabled=!active}form.elements.n.required=enabled&&kind==='part';if(series){let label=form.elements.seriesValue.closest('label'),caption=kind==='rec'?'Valor mensal (R$)':kind==='part'?(form.elements.valueMode.value==='unit'?'Valor de cada parcela (R$)':'Valor total das parcelas cadastradas (R$)'):'Valor total da compra (R$)';if(label?.firstChild)label.firstChild.nodeValue=caption}}
 let location=form.querySelector('[data-edit-location]');if(location){location.hidden=shares;for(let control of location.querySelectorAll('input,select'))control.disabled=shares}let a=form.querySelector('[data-allocation]');if(!a)return;let dest=form.elements.destination.value,card=shares?a.dataset.card:(form.elements.card?.value||a.dataset.card);a.querySelector('[data-rate]').hidden=dest!=='shared';a.querySelector('[data-wife-card]').hidden=!isC6(card);if(!isC6(card))form.elements.wifeCard.checked=false
}
function purchaseAllocation(f,card){let dest=f.get('destination')||'own',person=thirdName(dest)?dest:'',share=dest==='shared'?readShare(f,true):0;if(!['own','shared','mae','gaby'].includes(dest))throw Error('Destinatário inválido.');if(dest==='shared'&&!share)throw Error('Informe um rateio positivo.');return {third:person,thirdLegacy:false,share,wifeCard:isC6(card)&&f.has('wifeCard')}}
function thirdReceipts(person,m){return db.thirdReceipts?.[person+'|'+m]||[]}
function thirdTotals(person,m){let rows=entries(m).filter(r=>r.third===person),id=db[person+'Id'],manual=rawCell(id,m),linked=rows.filter(r=>r.thirdLegacy).reduce((a,r)=>a+r.v,0),auto=rows.reduce((a,r)=>a+r.v,0),manualRemaining=Math.max(0,manual.v-linked),total=auto+manualRemaining,received=(manual.done?manual.v:0)+thirdReceipts(person,m).reduce((a,r)=>a+r.v,0);return {rows,manual:manual.v,manualRemaining,linked,auto,total,received,remaining:total-received}}
function manualLabel(person,m){let x=db.thirdManualLabels?.[person+'|'+m];return x&&typeof x.desc==='string'?{desc:x.desc,part:x.part||''}:{desc:'Receita anterior',part:'—'}}
function thirdView(){let m=month;return '<h1>Compras para terceiros</h1>'+monthNav(m)+['mae','gaby'].map(person=>{let t=thirdTotals(person,m),locked=m<db.start||db.closed[m];return overviewPanel('third-'+person,thirdName(person),'<div class="tiles">'+tile('Valor Total',t.total)+tile('Já recebido',t.received)+tile(t.remaining<0?'Excesso recebido':'Falta receber',Math.abs(t.remaining))+'</div><div class="list"><table><thead><tr><th>Descrição</th><th>Parcela</th><th>Valor</th></tr></thead><tbody>'+t.rows.map(r=>'<tr><td>'+esc(r.desc)+'</td><td>'+esc(displayPart(r.part))+'</td><td>'+money(r.v)+'</td></tr>').join('')+(t.manualRemaining?'<tr><td>'+esc(manualLabel(person,m).desc)+'</td><td>'+esc(displayPart(manualLabel(person,m).part))+'</td><td>'+money(t.manualRemaining)+'</td></tr>':'')+(!t.rows.length&&!t.manualRemaining?'<tr><td colspan="3">Nenhuma compra.</td></tr>':'')+'</tbody><tfoot><tr><td colspan="2">Total</td><td>'+money(t.total)+'</td></tr></tfoot></table></div>'+thirdReceipts(person,m).map(r=>'<div class="line"><span>Recebimento: '+money(r.v)+'</span><button data-act="thirdDeleteReceipt" data-id="'+person+'" data-m="'+esc(r.id)+'" '+(locked?'disabled':'')+'>Excluir</button></div>').join('')+'<div class="actions"><button data-act="thirdReceipt" data-id="'+person+'" '+(locked?'disabled':'')+'>Registrar recebimento</button><button data-act="thirdPdf" data-id="'+person+'">Salvar PDF</button></div>',collapsibleAmount(t.total),'shared-report')}).join('')+annualTable('third',m)+''}
function editThirdReceipt(person){let m=month;if(!thirdName(person)||guarded(m))return;modal('Recebimento · '+thirdName(person),field('Valor recebido (R$)','v','','text','required'),f=>update(()=>{guard(m);let v=cents(f.get('v'));if(v<=0)throw Error('Informe valor positivo.');((db.thirdReceipts??={})[person+'|'+m]??=[]).push({id:uid(),v})}))}
function deleteThirdReceipt(person,id){let m=month;if(!thirdName(person)||!confirm('Excluir este recebimento?'))return;update(()=>{guard(m);(db.thirdReceipts??={})[person+'|'+m]=thirdReceipts(person,m).filter(r=>r.id!==id)})}
function cell(id,m){let x=rawCell(id,m);let person=thirdPerson(id);if(person){let t=thirdTotals(person,m);return {...x,v:t.total,auto:!!t.rows.length,done:t.total>0&&t.received>=t.total,partial:t.received>0&&t.received<t.total}}if(id===db.lindaId&&!legacyClosed(m)){let v=lindaPlan(m),received=datedReceiptTotal(m);return {...x,v,done:v>0&&received>=v,date:'',partial:received>0&&received<v,auto:true}}
 let rows=directRows(m,id).concat(categoryRows(m,id));if(!rows.length)return x;let v=x.v+rows.reduce((sum,r)=>sum+r.v,0);return {...x,v,done:(!x.v||x.done)&&rows.every(r=>r.done),partial:(!!x.v&&x.done||rows.some(r=>r.done))&&(!(!x.v||x.done)||rows.some(r=>!r.done))}}
function pay(id,m){return db.payments[id+'|'+m]||{done:false,date:''}}
let renderCardTotals=null;
function entries(m){return db.purchases.map(p=>occurrence(p,m)).filter(Boolean)}function cardTotal(id,m){if(!renderCardTotals)return entries(m).filter(p=>p.card===id).reduce((s,p)=>s+p.v,0);let totals=renderCardTotals.get(m);if(!totals){totals=new Map();for(const p of entries(m))totals.set(p.card,(totals.get(p.card)||0)+p.v);renderCardTotals.set(m,totals)}return totals.get(id)||0}function activeCats(){return db.cats.filter(c=>c.id!==db.cashId)}function plan(m){if(m<db.start)return 0;return activeCats().reduce((s,c)=>s+sign(c.g)*cell(c.id,m).v,0)-db.cards.reduce((s,c)=>s+cardTotal(c.id,m),0)+reservedFlow(m,'resgate')-reservedFlow(m,'aporte')}function actual(m){if(m<db.start)return 0;let a=0;for(const [k,x] of Object.entries(db.cells)){if(x.done&&x.date){let [id,ref]=k.split('|'),c=db.cats.find(c=>c.id===id),investment=ref>=db.start&&(id===db.redemptionId||c?.g==='invest');if((investment?investmentCashMonth(x.date):x.date.slice(0,7))===m&&c&&(c.id!==db.lindaId||legacyClosed(k.split('|')[1])))a+=sign(c.g)*x.v}}for(const [k,x] of Object.entries(db.payments)){if(x.done&&x.date?.slice(0,7)===m){let [id,ref]=k.split('|');a-=cardTotal(id,ref)}}for(const ref of receiptMonths())if(!legacyClosed(ref))for(const r of receipts(ref))if(r.date?.slice(0,7)===m)a+=r.v;for(const r of db.directEntries||[])if(r.done&&r.date?.slice(0,7)===m)a-=r.v;for(const r of categoryRows())if(r.done&&r.date?.slice(0,7)===m){let c=db.cats.find(c=>c.id===r.cat);a+=sign(c.g)*r.v}return a+reservedFlow(m,'resgate',true)-reservedFlow(m,'aporte',true)}function balances(m){if(m<db.start)return {p:0,a:0,pi:0,ai:0};let p=db.initial,a=db.initial;for(let t=db.start;t<m;t=shift(t,1)){p+=plan(t);a+=actual(t)}return {pi:p,ai:a,p:p+plan(m),a:a+actual(m)}}function pending(m){return activeCats().filter(c=>{let x=overviewCell(c.id,m);return x.v&&!movementMarked('cell',c.id,m,x)}).length+db.cards.filter(c=>cardTotal(c.id,m)&&!movementMarked('card',c.id,m,pay(c.id,m))).length}function style(v){return v<0?'neg':'pos'}function status(x,m){return x.done?'✓ Realizado':x.partial?'Parcial':x.due&&x.due<now()?'Atrasado':m>current?'Planejado':'Pendente'}function sc(x,m){return x.done?'pos':x.due&&x.due<now()?'neg':m<=current?'pending':'muted'}function tile(label,v){return `<div class="tile"><small>${label}</small><strong class="${style(v)}">${money(v)}</strong></div>`}function selectMonth(m){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m))return;month=m;filterMonth=m;year=Number(m.slice(0,4));render()}function render(){renderCardTotals=new Map();try{cancelCategoryDrag();closeRowMenu();rememberOverviewBoxes();try{localStorage.setItem('financas-view-month',month)}catch{} $('nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<button data-tab="${k}" class="${page===k?'active':''}">${v}</button>`).join('');$('view').innerHTML=({overview,entries:entryView,cards:cardView,shared:sharedView,third:thirdView,invest:investView,simulator:simulatorView,settings})[page]();refreshUndoButton();if(page==='simulator'&&payrollTab)payrollRestoreDraft();}finally{renderCardTotals=null}}function movementKey(kind,id,m){return kind+'|'+id+'|'+m}
function automaticReceipt(kind,id){return kind==='cell'&&(id===db.lindaId||!!thirdPerson(id))}
function receiptVisualState(id,m,x=cell(id,m)){if(thirdPerson(id))return {done:!!x.done,partial:!!x.partial};if(id!==db.lindaId)return null;let t=sharedTotals(m);if(!t.rows.length&&legacyClosed(m))return {done:!!x.done,partial:!!x.partial};let total=t.rows.length?t.wife:x.v,received=t.received;return {done:total>0&&received>=total,partial:total>0&&received>0&&received<total}}
function reserveMovement(kind,id){return kind==='cell'&&(id===db.reserveId||id===db.redemptionId)}
function movementMarked(kind,id,m,x){if(kind==='cell'&&db.cats.some(c=>c.id===id&&c.g==='invest'))return !!x.done;if(reserveMovement(kind,id)&&x.linkedReserveMovement)return !!x.done;if(reserveMovement(kind,id))return !!rawCell(id,m).done;if(automaticReceipt(kind,id))return receiptVisualState(id,m,x).done;let key=movementKey(kind,id,m);return Object.hasOwn(db.visualChecks||{},key)?db.visualChecks[key]===true:!!x.done}
function movementCheck(kind,id,m,v,x,locked,label){if(!v)return '';let checked=movementMarked(kind,id,m,x),auto=automaticReceipt(kind,id),aggregate=reserveMovement(kind,id)&&x.linkedReserveMovement;return `<input type="checkbox" class="movement-check" ${auto?'data-auto-receipt aria-disabled="true" tabindex="-1"':''} data-movement="${kind}" data-id="${esc(id)}" data-m="${m}" data-checked="${checked?'1':'0'}" aria-label="${esc(label+' · '+monthLabel(m))}" ${checked?'checked':''} ${locked?'disabled':''}${aggregate?' title="Marque para efetivar as movimentações do mês. Toque no valor para conferir os detalhes."':''}>`}
function btnCell(c,m,partialUnderValue=false){let x=overviewCell(c.id,m),locked=m<db.start||db.closed[m],checked=movementMarked('cell',c.id,m,x),partial=x.linkedReserveMovement?x.partial:automaticReceipt('cell',c.id)&&receiptVisualState(c.id,m,x).partial;return `<span class="movement-value"><button class="cell ${x.v?(checked?'pos':partial?'pending':''):'muted'}" data-act="cell" data-id="${c.id}" data-m="${m}" ${m<db.start||locked&&!categoryEligible(c.id)?'disabled':''}>${x.v?money(x.v):'—'}${x.v&&x.share?'<span class="status">Dividida</span>':''}${partialUnderValue&&partial?'<small class="entry-note">Parcial</small>':''}</button>${movementCheck('cell',c.id,m,x.v,x,locked,(c.g==='income'?'Recebimento: ':'Pagamento: ')+c.name)}</span>`}
function btnCard(c,m){let v=cardTotal(c.id,m),x=pay(c.id,m),locked=m<db.start||db.closed[m],checked=movementMarked('card',c.id,m,x);return `<span class="movement-value"><button class="cell ${v?(checked?'pos':''):'muted'}" data-act="pay" data-id="${c.id}" data-m="${m}" ${locked||!v?'disabled':''}>${v?money(v):'—'}</button>${movementCheck('card',c.id,m,v,x,locked,'Pagamento: '+c.name)}</span>`}
// Uma gravação por toque. O valor consolidado nunca é copiado para a célula manual.
function setInvestmentDone(id,m,checked){
 let manual=rawCell(id,m),rows=reserveLinkedRows(id,m),deposit=id!==db.redemptionId;
 let changeManual=manual.v!==0&&!!manual.done!==checked;
 let pending=rows.filter(row=>!row.extra&&!!row.date!==checked);
 if(!changeManual&&!pending.length){
  if(!checked&&rows.some(row=>row.extra))alert('Para reverter um resgate livre, toque no valor e abra os detalhes do investimento.');
  return false
 }
 return update(()=>{
  guard(m);
  let date=checked?reservedDate(now()):'';
  if(changeManual){
   if(manual.date&&manual.done)guard(investmentCashMonth(manual.date));
   db.cells[id+'|'+m]={...manual,done:checked,date}
  }
  for(let row of pending){
   let r=purchaseReserves().find(item=>item.id===row.reserveId);
   if(!r)throw Error('Investimento vinculado não encontrado.');
   if(row.date)guard(investmentCashMonth(row.date));
   if(deposit){
    if(!checked&&(r.withdrawals?.length||r.yields?.length))throw Error('Reverta os resgates e rendimentos de '+reservedTitle(r)+' antes de desmarcar o aporte.');
    r.date=date
   }else if(checked){
    if(!r.date)throw Error('Confirme primeiro o aporte de '+reservedTitle(r)+'. Nenhum resgate foi efetivado.');
    r.withdrawals??=[];
    if(r.withdrawals.some(x=>!x.extra&&x.ref===m))throw Error('Resgate já confirmado.');
    r.withdrawals.push({id:uid(),ref:m,v:row.v,date,extra:false})
   }else{
    r.withdrawals=r.withdrawals.filter(x=>x.extra||x.ref!==m||x.id!==row.id)
   }
   validateReservedLedger(r)
  }
  if(db.visualChecks)delete db.visualChecks[movementKey('cell',id,m)]
 },checked?(deposit?'Aportes efetivados.':'Resgates efetivados.'):'Efetivação revertida.')
}
function changeMovement(kind,id,m,checked){
 if(automaticReceipt(kind,id))return false;
 if(m<db.start||db.closed[m])return false;
 if(kind==='card'){if(!db.cards.some(c=>c.id===id)||!cardTotal(id,m))return false}
 else if(kind==='cell'){
  let c=db.cats.find(c=>c.id===id);if(!c)return false;
  if(reserveMovement(kind,id)||c.g==='invest')return setInvestmentDone(id,m,!!checked);
  if(!cell(id,m).v)return false
 }else return false;
 return update(()=>{db.visualChecks={...db.visualChecks,[movementKey(kind,id,m)]:!!checked}},checked?'Marcado. Controle visual.':'Desmarcado. Controle visual.')
}
function sumGroup(g,m){return activeCats().filter(c=>c.g===g).reduce((s,c)=>s+cell(c.id,m).v,0)+reservedGroupValue(g,m)}
function forecastBalance(m){return plan(m)}
function forecastPanel(){let v=forecastBalance(month);return overviewPanel('forecast','Saldo previsto · '+monthLabel(month),`<strong class="forecast-amount ${style(v)}">${money(v)}</strong>`,`<strong class="overview-summary-value ${style(v)}">${money(v)}</strong>`,'overview-forecast')}
function overviewCategoryLabel(c,m){return esc(c.name)+((reserveMovement('cell',c.id)&&overviewCell(c.id,m).partial||automaticReceipt('cell',c.id)&&receiptVisualState(c.id,m).partial)?'<small class="entry-note">Parcial</small>':'')}
function overview(){let totalCards=m=>db.cards.reduce((s,c)=>s+cardTotal(c.id,m),0);return `<h1>Visão Geral</h1>${monthNav(month)}${forecastPanel()}${overviewAnalysisPanels()}<div class="monthly">${Object.entries(groups).map(([g,n])=>`<details ${overviewBoxAttr(g)}><summary>${n}<span>${money(sumGroup(g,month))}</span></summary>${activeCats().filter(c=>c.g===g).map(c=>`<div class="line"><span>${overviewCategoryLabel(c,month)}</span>${btnCell(c,month)}</div>`).join('')}</details>`).join('')}<details ${overviewBoxAttr('cards')}><summary>Cartões de crédito <span>${money(totalCards(month))}</span></summary>${db.cards.map(c=>`<div class="line"><span>${esc(c.name)}</span>${btnCard(c,month)}</div>`).join('')}</details></div>`}
function modal(title,body,fn,submitLabel='Salvar'){let d=$('modal');d.innerHTML=`<form id="dialogForm"><h2 tabindex="-1" autofocus>${title}</h2>${body}<div class="actions"><button type="submit" class="primary">${esc(submitLabel)}</button><button type="button" data-act="dismiss">Cancelar</button></div></form>`;d.showModal();d.querySelector('h2').focus({preventScroll:true});syncPurchaseFields($('dialogForm'));bindPurchaseDescription($('dialogForm'));$('dialogForm').onsubmit=async e=>{e.preventDefault();let form=e.target,submit=form.querySelector('[type=submit]');if(submit.disabled)return;submit.disabled=true;try{if(await fn(new FormData(form)))d.close()}catch(e){alert(e.message)}finally{submit.disabled=false}}}function maskMoney(raw,signed=false,deleting=false){let source=String(raw??''),digits=source.replace(/\D/g,'').replace(/^0+(?=\d)/,''),negative=signed&&source.includes('-');if(!digits||deleting&&Number(digits)===0)return negative&&!deleting?'-':'';if(digits.length>13)digits=digits.slice(0,13);let v=Number(digits);return money(negative?-v:v)}
function field(label,name,value='',type='text',extra=''){if(type==='text'&&label.includes('R$')){let signed=name==='initial'||name==='capital'||name==='purchaseSearchValue'||name==='filterValue'||label.startsWith('Rendimento');let display=value===''||value==null?'':money(cents(value));return `<label>${label}<span class="money-wrap"><input name="${name}" type="text" inputmode="numeric" data-money="1" data-signed="${signed?'1':'0'}" autocomplete="off" value="${esc(display)}" ${extra}>${signed?'<button type="button" class="money-sign" data-money-sign aria-label="Alternar sinal positivo ou negativo">±</button>':''}</span></label>`}return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`}
function check(label,name,v){return `<label style="flex-direction:row;align-items:center"><input type="checkbox" name="${name}" ${v?'checked':''}>${label}</label>`}function options(arr,val){return arr.map(([k,n])=>`<option value="${esc(k)}" ${k===val?'selected':''}>${esc(n)}</option>`).join('')}function sel(label,name,arr,val){return `<label>${label}<select name="${name}">${options(arr,val)}</select></label>`}function editCell(id,m){if(reserveLinkedRows(id,m).length){reserveMovementDetails(id,m);return}if(categoryEligible(id)){categoryDetails(id,m);return}editManualCell(id,m)}function editManualCell(id,m){let person=thirdPerson(id);if(person){month=m;year=Number(m.slice(0,4));page='third';render();return}if(id===db.cashId&&!rawCell(id,m).v){filterMonth=m;resetEntryFilters();month=m;year=Number(m.slice(0,4));page='entries';render();return}if(id===db.lindaId&&!legacyClosed(m)){if(guarded(m))return;sharedReceipt(m);return}let c=db.cats.find(c=>c.id===id),x=rawCell(id,m),expense=['fixed','variable'].includes(c.g);let until=expense?`${Number(m.slice(0,4))+1}-12`:`${m.slice(0,4)}-12`;
modal(esc(c.name)+' · '+monthLabel(m),field('Valor manual (R$)','v',fmt(x.v))+(directRows(m,id).concat(categoryRows(m,id)).length?`<p class="muted">Além deste valor, a categoria já inclui ${money(directRows(m,id).concat(categoryRows(m,id)).reduce((a,r)=>a+r.v,0))} de lançamentos detalhados. O valor manual será somado ao total; não repita valores já detalhados.</p>`:'')+check('Movimentação realizada','done',x.done)+field('Data de pagamento/recebimento','date',x.date||(c.g==='invest'||id===db.redemptionId?now():m+'-01'),'date')+field('Vencimento opcional','due',x.due||'','date')+(expense?shareFields(x.share):'')+check('Repetir valor até '+monthLabel(until),'repeat',false),f=>{let v=cents(f.get('v')),done=f.has('done'),date=f.get('date'),share=expense?readShare(f):0;let targets=[];if(f.has('repeat'))for(let t=shift(m,1);t<=until;t=shift(t,1))targets.push(t);
if(targets.some(t=>Object.hasOwn(db.cells,id+'|'+t)&&rawCell(id,t).v!==v)&&!confirm('Já existem valores nos meses seguintes. Substituir os valores planejados até '+monthLabel(until)+'?'))return false;
return update(()=>{guard(m);if(v<0)throw Error('Informe valor positivo.');if(c.g==='invest'||id===db.redemptionId){
 if(x.done)guard(investmentCashMonth(x.date));
 if(done&&!(x.done&&date===x.date))reservedDate(date)
}else{if(done&&(!date||date.slice(0,7)<db.start||date>now()))throw Error('Informe uma data realizada válida.');if(x.done)guard(x.date.slice(0,7));if(done)guard(date.slice(0,7));}for(let t of targets){guard(t);if(rawCell(id,t).done)throw Error('Existe movimentação já realizada nos meses seguintes. Nenhum valor foi alterado.');}db.cells[id+'|'+m]={...x,v,done,date:done?date:'',due:f.get('due'),share};for(let t of targets){let old=rawCell(id,t);db.cells[id+'|'+t]={...old,v,...(expense?{share}:{})}}})})}
function editPay(id,m){let c=db.cards.find(c=>c.id===id),x=pay(id,m);modal('Fatura '+esc(c.name)+' · '+monthLabel(m),`<p>Total: <strong>${money(cardTotal(id,m))}</strong></p>`+check('Fatura integralmente paga','done',x.done)+field('Data do pagamento','date',x.date||m+'-01','date'),f=>update(()=>{guard(m);if(x.done)guard(x.date.slice(0,7));let done=f.has('done'),date=f.get('date');if(done&&(!date||date>now()||date.slice(0,7)<db.start))throw Error('Data inválida.');if(done)guard(date.slice(0,7));db.payments[id+'|'+m]={done,date:done?date:''}}))}
const methods={cash:'Dinheiro',pix:'Dinheiro',debit:'Dinheiro'};
function guarded(m){try{guard(m);return false}catch(e){alert(e.message);return true}}
function cashDate(m){return m===current?now():m+'-01'}
function editDirect(id){let x=(db.directEntries||[]).find(r=>r.id===id),m=x?.m||filterMonth||month;if(guarded(m))return;modal(x?'Editar lançamento em dinheiro':'Novo lançamento em dinheiro','<p class="muted">Mês de referência: <strong>'+monthLabel(m)+'</strong></p>'+field('Descrição','desc',x?.desc||'','text','required')+field('Valor (R$)','v',x?fmt(x.v):'','text','required')+(x?.share?'<p class="muted">Rateio anterior preservado no histórico.</p>':'')+(!x&&m<current?'<p class="muted">A despesa será considerada paga no mês selecionado (dia 1 como referência).</p>':!x&&m>current?'<p class="muted">Mês futuro: lançamento previsto. Confirme o pagamento quando ocorrer.</p>':''),f=>update(()=>{let v=cents(f.get('v')),desc=f.get('desc').trim();if(v<=0||!desc)throw Error('Informe descrição e valor positivo.');guard(m);if(x?.done)guard(x.date.slice(0,7));let done=x?x.done:m<=current,date=x?x.date:done?cashDate(m):'';if(done)guard(date.slice(0,7));let next={...x,id:x?.id||uid(),m,v,desc,done,date,method:'cash',cat:db.cashId,share:x?.share||0};if(x)db.directEntries=db.directEntries.map(r=>r.id===id?next:r);else db.directEntries.push(next);filterMonth=m;month=m;year=Number(m.slice(0,4))}))}
function confirmCash(id){let x=db.directEntries.find(r=>r.id===id);if(!x||x.done||x.m>current)return;if(!confirm('Confirmar pagamento em '+monthLabel(x.m)+'?'))return;update(()=>{guard(x.m);let date=cashDate(x.m);guard(date.slice(0,7));x.done=true;x.date=date})}
function directTable(m){let rows=directRows(m).slice().reverse();return `<div class="panel"><h2>Dinheiro · ${money(rows.reduce((a,r)=>a+r.v,0))}</h2><div class="list"><table><thead><tr><th>Descrição</th><th>Valor</th><th>Situação</th><th>Ações</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.desc)}</td><td>${money(r.v)}</td><td>${r.done?'Pago':r.m>current?'Previsto':'Pendente'}</td><td>${!r.done&&r.m<=current?`<button data-act="confirmCash" data-id="${esc(r.id)}">Confirmar pagamento</button> `:''}<button data-act="editDirect" data-id="${esc(r.id)}">Editar</button> <button class="danger" data-act="deleteDirect" data-id="${esc(r.id)}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="4">Nenhum lançamento em dinheiro.</td></tr>'}</tbody></table></div></div>`}
function csvGrid(raw,sep){let out=[],row=[],v='',quoted=false;raw=String(raw).replace(/^\uFEFF/,'');for(let i=0;i<raw.length;i++){let c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){v+='"';i++}else quoted=false}else v+=c}else if(c==='"'&&!v)quoted=true;else if(c===sep){row.push(v.trim());v=''}else if(c==='\r'||c==='\n'){if(c==='\r'&&raw[i+1]==='\n')i++;row.push(v.trim());if(row.some(Boolean))out.push(row);row=[];v=''}else v+=c}if(quoted)throw Error('CSV com aspas não fechadas.');row.push(v.trim());if(row.some(Boolean))out.push(row);return out}
function csvNorm(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function csvParse(raw){let variants=[';',',','\t'].map(sep=>csvGrid(raw,sep));let score=g=>{let c=g[0]?.length||0;return c>1?g.slice(0,20).filter(r=>r.length===c).length*100+c:0};let g=variants.sort((a,b)=>score(b)-score(a))[0];if(!g||g.length<2||g[0].length<2)throw Error('CSV sem cabeçalho ou colunas reconhecíveis.');if(g.length>3001)throw Error('Máximo de 3.000 linhas por arquivo.');return g}
function csvValue(v){let a=String(v??'').replace(/R\$/gi,'').replace(/\s/g,'').trim();if(/^\(.+\)$/.test(a))a='-'+a.slice(1,-1);if(a.includes(',')&&a.includes('.')){if(a.lastIndexOf(',')>a.lastIndexOf('.'))a=a.replace(/\./g,'').replace(',','.');else a=a.replace(/,/g,'')}else if(a.includes(','))a=a.replace(',','.');if(!/^[+-]?\d+(?:\.\d{1,2})?$/.test(a))throw Error('Valor inválido');let v2=Math.round(Number(a)*100);if(!Number.isSafeInteger(v2)||Math.abs(v2)>1e12)throw Error('Valor fora do limite');return v2}
function csvPart(desc,raw){let d=String(desc).trim(),p=String(raw??'').trim();let single=/^(?:1|unica|a vista|avista|unico|single)$/.test(csvNorm(p));let a=p.match(/^\s*(\d{1,3})\s*(?:\/|de)\s*(\d{1,3})\s*$/i),b=d.match(/\s*(?:[-–]\s*)?(?:parcela\s*)?\(?(\d{1,3})\s*(?:\/|de)\s*(\d{1,3})\)?\s*$/i);if(p&&!a&&!single)throw Error('Parcela inválida');if(!p&&b)a=b;if(b&&a&&Number(b[1])===Number(a[1])&&Number(b[2])===Number(a[2]))d=d.slice(0,b.index).trim();let first=a?Number(a[1]):1,total=a?Number(a[2]):1;if(first<1||total<first||total>600||!d)throw Error('Descrição ou parcela inválida');return {desc:d,first,total}}
function csvPurchaseDate(raw){let v=String(raw??'').trim();if(!v)return '';let b=v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/),a=v.match(/^(\d{4})-(\d{2})-(\d{2})$/);if(b)a=[v,b[3],b[2],b[1]];if(!a)throw Error('Data da compra inválida');let y=Number(a[1]),m=Number(a[2]),d=Number(a[3]),iso=a[1]+'-'+a[2]+'-'+a[3];if(y<1900||m<1||m>12||d<1||d>31||new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10)!==iso)throw Error('Data da compra inválida');return iso}
function csvHeaderMap(header){let find=patterns=>{let hits=header.map((x,i)=>patterns.some(p=>p.test(csvNorm(x)))?i:-1).filter(i=>i>=0);if(hits.length>1)throw Error('CSV com colunas ambíguas: '+hits.map(i=>header[i]).join(', ')+'. Nenhuma compra importada.');return hits[0]??-1};return {d:find([/^descricao$/, /^estabelecimento$/, /^merchant$/, /^title$/, /^description$/, /^historico$/, /^lancamento$/, /^compra$/]),v:find([/^valor em r$/, /^valor em reais$/, /^valor brl$/, /^valor r$/, /^valor$/, /^amount$/, /^valor da compra$/, /^valor da parcela$/]),p:find([/^parcela$/, /^parcelas$/, /^installment$/, /^numero da parcela$/]),date:find([/^data de compra$/, /^data da compra$/, /^data compra$/, /^data da transacao$/, /^data$/, /^purchase date$/, /^transaction date$/, /^date$/]),cc:find([/^cartao$/, /^final$/, /^final (?:do )?cartao$/, /^cartao final$/, /^ultimos (?:4|quatro) digitos(?: do cartao)?$/, /^numero (?:do )?cartao$/, /^cartao (?:mascarado|numero)$/, /^card(?: number| last 4| last4)?$/, /^last ?4$/, /^masked card(?: number)?$/, /^final (?:4|quatro) digitos$/])}}
function csvReadWifeRows(grid,cols,last4){let {d,v,p,date,cc}=cols,indices=[d,v,cc,...(p<0?[]:[p]),...(date<0?[]:[date])];if(cc<0)throw Error('CSV sem identificação dos cartões. Nenhuma compra importada.');if(indices.some(i=>!Number.isInteger(i)||i<0||i>=grid[0].length)||new Set(indices).size!==indices.length)throw Error('CSV fora do padrão: faltam colunas válidas de descrição, valor ou cartão.');let filtered=csvWifeRows(grid,cc,last4);if(!filtered.rows.length)throw Error('Nenhuma compra com o final cadastrado foi encontrada. Nenhuma compra importada.');let rows=[],errors=[];for(let {line,index} of filtered.rows){try{let value=csvValue(line[v]);if(!value)throw Error('Valor zero');let a=csvPart(line[d]||'',p<0?'':line[p]);let purchaseDate=date<0?'':csvPurchaseDate(line[date]);rows.push({...a,v:value,purchaseDate,line:index})}catch(e){errors.push('Linha '+index+': '+e.message)}}if(!rows.length)throw Error('Nenhuma linha válida do cartão cadastrado. '+errors.slice(0,3).join('; '));return {rows,errors,filtered}}
function csvCardLast4(value){let x=String(value??'').trim();if(/^\d{4}$/.test(x))return x;let masked=x.match(/^(?:cart[aã]o\s*)?[\d*Xx•●.\s-]*[*Xx•●][\d*Xx•●.\s-]*?(\d{4})$/i);if(masked)return masked[1];let labelled=x.match(/^(?:cart[aã]o\s*)?(?:final|terminado em|last\s*4|ending in)\s*[:#-]?\s*(\d{4})$/i);if(labelled)return labelled[1];let pan=x.replace(/[\s-]/g,'');if(/^\d{13,19}$/.test(pan))return pan.slice(-4);return ''}
function csvWifeRows(grid,col,last4){if(!/^\d{4}$/.test(last4)||!Number.isInteger(col)||col<0||col>=grid[0].length)throw Error('Identificação do cartão indisponível.');let rows=[],others=0,unknown=0;for(let i=1;i<grid.length;i++){let line=grid[i],id=csvCardLast4(line[col]);if(id===last4)rows.push({line,index:i+1});else if(id)others++;else unknown++}return {rows,others,unknown}}
function csvImport(){let last4=wifeCardFinal(),cards=db.cards.filter(c=>isC6(c.id));if(!last4){alert('Cadastre o final do cartão C6 Linda em Configurações > Cartões.');return}if(!cards.length)return alert('Cadastre o cartão C6 em Configurações.');let card=cards[0].id;modal('Importar fatura C6 Linda','<p>C6 Linda · final <strong>'+esc(last4)+'</strong></p>'+field('Mês de referência','ref',filterMonth||month,'month','required')+'<label>Arquivo CSV<input name="file" type="file" accept=".csv,text/csv,text/plain" required></label>',async f=>{let file=f.get('file'),ref=f.get('ref');if(!file?.size||file.size>5e6)throw Error('Selecione um CSV de até 5 MB.');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(ref))throw Error('Informe o mês da fatura.');guard(ref);let bytes=await file.arrayBuffer(),raw;try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{raw=new TextDecoder('windows-1252').decode(bytes)}let grid=csvParse(raw);if(last4!==wifeCardFinal())throw Error('O final cadastrado mudou. Reinicie a importação.');let parsed=csvReadWifeRows(grid,csvHeaderMap(grid[0]),last4);$('modal').close();csvReview(parsed.rows,parsed.errors,card,ref,parsed.filtered,last4);return false})}
function csvCompare(rows,card,ref){let existing=entries(ref).filter(p=>p.card===card),used=new Set(),keyOf=p=>{try{return csvNorm(csvPart(p.desc,'').desc)}catch{return csvNorm(p.desc)}},sameKey=(r,p)=>csvNorm(r.desc)===keyOf(p),samePart=(r,p)=>p.part===r.first+'/'+r.total||r.total===1&&p.kind==='rec',sameAmount=(r,p)=>p.v===r.v&&samePart(r,p),compatibleDate=(r,p)=>!r.purchaseDate||!p.purchaseDate||r.purchaseDate===p.purchaseDate;
let result=rows.map(r=>({...r,status:'new'}));
// Reserva primeiro as correspondências exatas por data, inclusive compras idênticas distintas.
for(let r of result){if(!r.purchaseDate)continue;let p=existing.find(p=>!used.has(p.id)&&p.wifeCard&&p.purchaseDate===r.purchaseDate&&sameKey(r,p)&&sameAmount(r,p));if(p){used.add(p.id);r.status='match';r.match=p.id}}
// Registros antigos sem data continuam compatíveis, sem duplicação automática.
for(let r of result){if(r.status==='match')continue;let p=existing.find(p=>!used.has(p.id)&&p.wifeCard&&compatibleDate(r,p)&&sameKey(r,p)&&sameAmount(r,p));if(p){used.add(p.id);r.status='match';r.match=p.id;r.legacyDate=!r.purchaseDate||!p.purchaseDate}}
for(let r of result){if(r.status==='match')continue;let p=existing.find(p=>!used.has(p.id)&&compatibleDate(r,p)&&sameKey(r,p));if(p){used.add(p.id);r.status='review'}}
return result}
function csvReview(rows,errors,card,ref,filtered,last4){
 let list=csvCompare(rows,card,ref),csvTotal=list.reduce((a,r)=>a+r.v,0),ex=entries(ref).filter(p=>p.card===card&&p.wifeCard).reduce((a,p)=>a+p.v,0),count=status=>list.filter(r=>r.status===status).length;
 let makeRow=(r,i)=>'<tr'+(r.status==='review'?' class="csv-divergence"':'')+'><td>'+esc(importedDescription(r.desc))+'<small class="entry-note">'+displayPart(r.first+'/'+r.total)+(r.purchaseDate?' · '+r.purchaseDate.split('-').reverse().join('/'):'')+'</small><small class="entry-note'+(r.status==='review'?' pending':'')+'">'+(r.status==='match'?(r.legacyDate?'Já lançado (sem data anterior)':'Já lançado no C6 Linda'):r.status==='review'?'Possível divergência/duplicidade':'Novo')+(r.v<0?' · Estorno':'')+'</small></td><td>'+money(r.v)+'</td><td>'+(r.status==='match'?'<small>Já cadastrado</small>':check('Importar','take'+i,true))+'</td></tr>';
 modal('Conferir fatura C6 Linda · '+monthLabel(ref),'<p>Final '+esc(last4)+' · '+rows.length+' lançamento(s) válido(s). Outros cartões ignorados: '+filtered.others+'. Sem identificação válida: '+filtered.unknown+'.</p><p>Novos: <strong>'+count('new')+'</strong> · <strong class="pending">Possíveis divergências: '+count('review')+'</strong> · Já cadastrados: <strong>'+count('match')+'</strong> · Estornos: <strong>'+list.filter(r=>r.v<0).length+'</strong></p><p>CSV do C6 Linda: <strong>'+money(csvTotal)+'</strong> · Já lançado nesse cartão: <strong>'+money(ex)+'</strong> · Diferença: <strong>'+money(csvTotal-ex)+'</strong></p><p class="muted">Os lançamentos selecionados serão atribuídos integralmente a Linda, sem divisão. Estornos reduzem o valor a pagar. Compras já reconhecidas não serão importadas novamente.</p>'+(errors.length?'<p class="neg">'+errors.length+' linha(s) ignorada(s): '+esc(errors.slice(0,10).join('; '))+'</p>':'')+'<div class="list csv-review"><table><thead><tr><th>Descrição</th><th>Valor</th><th>Ação</th></tr></thead><tbody>'+list.map(makeRow).join('')+'</tbody></table></div>',f=>{
  if(last4!==wifeCardFinal()||!isC6(card))throw Error('A configuração mudou. Reinicie a importação.');
  let selected=list.filter((r,i)=>r.status!=='match'&&f.has('take'+i));if(!selected.length){alert('Nenhuma nova compra selecionada.');return false}
  if(selected.some(r=>r.status==='review')&&!confirm('Há possíveis divergências selecionadas. Importar como novos lançamentos?'))return false;
  return update(()=>{guard(ref);assertUnpaid(card,ref);for(let r of selected){
   // Créditos constam apenas na fatura importada: não prever outros estornos sem confirmação.
   let n=r.v<0?1:r.total-r.first+1,total=r.v*n;if(!Number.isSafeInteger(total))throw Error('Valor fora do limite');
   let purchase={id:uid(),card,kind:r.total>1?'part':'one',start:ref,end:'',n,firstPart:r.first,totalParts:r.total,value:total,desc:importedDescription(r.desc),purchaseDate:r.purchaseDate||'',over:{},third:'',thirdLegacy:false,share:10000,wifeCard:true,importOrigin:'c6-linda-csv'};
   guardSeries(purchase,ref);db.purchases.push(purchase)
  }resetEntryFilters();filterMonth=ref;filterCard=card;month=ref;year=Number(ref.slice(0,4));page='entries'},selected.length+' lançamento(s) do C6 Linda importado(s).')
 })
}
function optionalPurchaseValue(raw){let text=String(raw??'').trim();if(!text)return null;return cents(text)}
function purchaseSearchRows(query,ref='',through=month,value=null){let q=purchaseDescriptionKey(query),valid=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m);if(!q&&!valid(ref)&&value===null)return [];if(ref&&!valid(ref)||value!==null&&!Number.isSafeInteger(value))return [];let result=[];for(let [index,p] of db.purchases.entries()){if(!valid(p.start))continue;if(q&&!purchaseDescriptionKey(p.desc).includes(q)&&!Object.values(p.over||{}).some(o=>!o?.skip&&purchaseDescriptionKey(o?.desc).includes(q)))continue;let add=m=>{let o=occurrence(p,m);if(o&&(!q||purchaseDescriptionKey(o.desc).includes(q))&&(value===null||o.v===value))result.push({...o,index})};if(ref){add(ref);continue}let last;if(p.kind==='rec'){last=valid(p.end)?p.end:[current,through,p.start,...Object.keys(p.over||{}).filter(valid)].filter(valid).sort().at(-1)}else{if(!Number.isInteger(p.n)||p.n<1)continue;last=shift(p.start,p.n-1);if(valid(p.end)&&p.end<last)last=p.end}for(let m=p.start;m<=last;m=shift(m,1))add(m)}return result.sort((a,b)=>b.m.localeCompare(a.m)||b.index-a.index)}
function openPurchaseSearchResult(id,m){let p=db.purchases.find(p=>p.id===id),o=p&&occurrence(p,m);if(!o){alert('O lançamento não está mais disponível.');return}let d=$('modal');if(d.open)d.close();page='entries';resetEntryFilters();filterCard=o.card;selectMonth(m);let row=[...$('view').querySelectorAll('[data-entry-id]')].find(r=>r.dataset.entryId===id);if(row){let box=row.closest('details[data-overview-box]');if(box){box.open=true;rememberOverviewBox(box)}row.classList.add('search-hit');row.scrollIntoView({block:'nearest'})}}
function searchPurchases(){let d=$('modal');d.innerHTML='<div class="purchase-search"><h2 tabindex="-1">Buscar compras</h2><label>Descrição<input id="purchaseSearchQuery" type="search" autocomplete="off" placeholder="Digite uma descrição"></label>'+field('Valor exato do lançamento (R$)','purchaseSearchValue','','text','id="purchaseSearchValue" placeholder="Qualquer valor"')+'<label>Mês da fatura (opcional)<input id="purchaseSearchMonth" type="month" value=""></label><div id="purchaseSearchResults" aria-live="polite"></div><div class="actions"><button type="button" data-act="dismiss">Fechar</button></div></div>';d.showModal();let query=$('purchaseSearchQuery'),ref=$('purchaseSearchMonth'),amount=$('purchaseSearchValue'),results=$('purchaseSearchResults'),rows=[],limit=50;function draw(){if(!purchaseDescriptionKey(query.value)&&!ref.value&&!amount.value){results.innerHTML='<p class="muted">Informe uma descrição, um valor ou um mês.</p>';return}results.innerHTML='<p class="muted search-count">'+rows.length+' lançamento(s) encontrado(s)</p>'+rows.slice(0,limit).map(r=>'<button type="button" class="search-result" data-search-id="'+esc(r.id)+'" data-search-month="'+esc(r.m)+'"><span><strong>'+esc(entryDisplayDescription(r))+'</strong><small>'+esc(db.cards.find(c=>c.id===r.card)?.name||'Cartão')+' · '+esc(monthLabel(r.m))+' · '+esc(displayPart(r.part))+'</small></span><strong class="search-value">'+esc(money(r.v))+'</strong></button>').join('')+(rows.length>limit?'<button type="button" data-search-more>Mostrar mais</button>':'')+(!ref.value?'<p class="muted search-count">Recorrências sem fim: até o mês atual ou selecionado. Para consultar um mês futuro, informe o mês da fatura.</p>':'')}function refresh(){limit=50;try{rows=purchaseSearchRows(query.value,ref.value,month,optionalPurchaseValue(amount.value));draw()}catch{results.innerHTML='<p class="muted">Informe um valor válido.</p>'}}query.addEventListener('input',refresh);ref.addEventListener('change',refresh);amount.addEventListener('input',e=>{amount.value=maskMoney(amount.value,true,String(e.inputType||'').startsWith('delete'));refresh()});results.addEventListener('click',e=>{let more=e.target.closest('[data-search-more]');if(more){limit+=50;draw();return}let b=e.target.closest('[data-search-id]');if(b)openPurchaseSearchResult(b.dataset.searchId,b.dataset.searchMonth)});draw();query.focus({preventScroll:true})}
const entryKindOptions=[['','Todos'],['one','Compra única'],['part','Parcelada'],['rec','Recorrente mensal']],entryDestinationOptions=[['','Todos'],['own','Uso próprio'],['shared','Compartilhada'],['mae','Mãe'],['gaby','Gaby']];
function resetEntryFilters(){filterCard='';filterKind='';filterDestination='';filterWife=false;filterDescription='';filterValue=null}
function entryDestination(p){return thirdName(p.third)?p.third:((typeof p.share==='object'&&p.share!==null?p.share.amount>0:p.share>0)?'shared':'own')}
function entryMatchesFilter(p){return !!p&&(!filterCard||p.card===filterCard)&&(!filterKind||p.kind===filterKind)&&(!filterDestination||entryDestination(p)===filterDestination)&&(!filterWife||p.wifeCard&&isC6(p.card))&&(!filterDescription||purchaseDescriptionKey(p.desc).includes(purchaseDescriptionKey(filterDescription)))&&(filterValue===null||p.v===filterValue)}
function entryFilterLabels(){let labels=[];if(filterCard)labels.push(db.cards.find(c=>c.id===filterCard)?.name||'Cartão');if(filterKind)labels.push(entryKindOptions.find(([k])=>k===filterKind)?.[1]||filterKind);if(filterDestination)labels.push(entryDestinationOptions.find(([k])=>k===filterDestination)?.[1]||filterDestination);if(filterWife)labels.push('C6 Linda');if(filterDescription)labels.push('Descrição: '+filterDescription);if(filterValue!==null)labels.push('Valor: '+money(filterValue));return labels}
function entryFilters(){modal('Filtrar lançamentos',sel('Cartão','card',[['','Todos'],...db.cards.map(c=>[c.id,c.name])],filterCard)+sel('Tipo de compra','kind',entryKindOptions,filterKind)+sel('Compra para','dest',entryDestinationOptions,filterDestination)+purchaseDescriptionField('descriptionFilter',filterDescription,false,'Descrição da compra')+field('Valor exato do lançamento (R$)','filterValue',filterValue===null?'':money(filterValue),'text','placeholder="Qualquer valor"')+check('Somente compras no C6 Linda','wifeOnly',filterWife)+'<div class="actions"><button type="button" data-act="clearEntryFilters">Limpar filtros</button></div>',f=>{let card=f.get('card')||'',kind=f.get('kind')||'',dest=f.get('dest')||'',value=optionalPurchaseValue(f.get('filterValue'));if(card&&!db.cards.some(c=>c.id===card)||!entryKindOptions.some(([k])=>k===kind)||!entryDestinationOptions.some(([k])=>k===dest))throw Error('Filtro inválido.');filterCard=card;filterKind=kind;filterDestination=dest;filterWife=f.has('wifeOnly');filterDescription=String(f.get('descriptionFilter')??'').trim();filterValue=value;render();return true},'Aplicar filtros')}
function clearEntryFilters(){resetEntryFilters();let d=$('modal');if(d.open)d.close();render()}
let activeRowMenu=null;
function rowMenuTrigger(edit,remove,id,ref,description,locked=false){
 return '<button type="button" class="row-menu-trigger" data-row-menu data-edit="'+esc(edit)+'" data-remove="'+esc(remove)+'" data-id="'+esc(id)+'" data-m="'+esc(ref)+'" aria-label="Ações: '+esc(description)+'" aria-haspopup="menu" aria-controls="rowActionMenu" aria-expanded="false" '+(locked?'disabled':'')+'><span aria-hidden="true">⋮</span></button>'
}
function closeRowMenu(restoreFocus=false){
 if(!activeRowMenu)return;
 let trigger=activeRowMenu;activeRowMenu=null;trigger.setAttribute('aria-expanded','false');let menu=$('rowActionMenu');menu.hidden=true;if(menu.parentElement!==document.body)document.body.appendChild(menu);
 if(restoreFocus&&trigger.isConnected)trigger.focus({preventScroll:true})
}
function openRowMenu(trigger){
 if(trigger.disabled)return;
 if(activeRowMenu===trigger){closeRowMenu(true);return}
 closeRowMenu();let menu=$('rowActionMenu'),{edit,remove,id,m}=trigger.dataset;let parent=trigger.closest('dialog')||document.body;if(menu.parentElement!==parent)parent.appendChild(menu);
 menu.innerHTML='<button type="button" role="menuitem" data-act="'+esc(edit)+'" data-id="'+esc(id)+'" data-m="'+esc(m)+'">Editar</button><button type="button" role="menuitem" class="danger" data-act="'+esc(remove)+'" data-id="'+esc(id)+'" data-m="'+esc(m)+'">Excluir</button>';
 menu.hidden=false;activeRowMenu=trigger;trigger.setAttribute('aria-expanded','true');
 let r=trigger.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight,vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight,gap=6,edge=8;
 let left=Math.max(edge,Math.min(r.right-w,vw-w-edge)),top=r.bottom+gap;
 if(top+h>vh-edge&&r.top-h-gap>=edge)top=r.top-h-gap;
 menu.style.left=left+'px';menu.style.top=Math.max(edge,Math.min(top,vh-h-edge))+'px';
 menu.querySelector('button').focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
 if(!activeRowMenu)return;
 let menu=$('rowActionMenu');
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeRowMenu(true);return}
 if(e.key==='Tab'){closeRowMenu(true);return}
 if(!menu.contains(e.target))return;
 let items=[...menu.querySelectorAll('button')],i=items.indexOf(e.target),next;
 if(e.key==='ArrowDown')next=(i+1)%items.length;
 else if(e.key==='ArrowUp')next=(i+items.length-1)%items.length;
 else if(e.key==='Home')next=0;
 else if(e.key==='End')next=items.length-1;
 else return;
 e.preventDefault();items[next].focus({preventScroll:true})
});
document.addEventListener('scroll',()=>closeRowMenu(),true);
$('modal').addEventListener('close',()=>closeRowMenu());
window.addEventListener('resize',()=>closeRowMenu());

function categorySettingsList(){
 return Object.entries(groups).map(([g,n])=>'<h3>'+esc(n)+'</h3><div class="category-sort-group" data-category-group="'+esc(g)+'">'+activeCats().filter(c=>c.g===g).map(c=>'<div class="category-sort-row" data-category-id="'+esc(c.id)+'"><button type="button" class="category-grip" data-category-grip aria-label="Mover '+esc(c.name)+' (arraste ou use as setas do teclado)" title="Arraste para reorganizar"><span aria-hidden="true">⠿</span></button><span class="category-sort-name">'+esc(c.name)+'</span>'+rowMenuTrigger('category','removeCat',c.id,'',c.name)+'</div>').join('')+'</div>').join('')
}
function reorderCategoryGroup(g,ids){
 let visible=activeCats().filter(c=>c.g===g),original=visible.map(c=>c.id),byId=new Map(visible.map(c=>[c.id,c]));
 if(ids.length!==original.length||new Set(ids).size!==ids.length||ids.some(id=>!byId.has(id)))return false;
 if(original.every((id,i)=>id===ids[i]))return true;
 return update(()=>{let i=0;db.cats=db.cats.map(c=>byId.has(c.id)?byId.get(ids[i++]):c)},'Ordem das categorias salva.')
}
let categoryDrag=null;
function categoryDragRows(group){return Array.from(group.children).filter(el=>el.matches('[data-category-id]'))}
function categoryPlaceDrag(s,y){
 if(!s.active||!s.group.isConnected)return;
 let others=categoryDragRows(s.group).filter(r=>r!==s.row),before=others.find(r=>{let b=r.getBoundingClientRect();return y<b.top+b.height/2});
 if(before){if(s.row.nextElementSibling!==before)s.group.insertBefore(s.row,before)}else if(s.group.lastElementChild!==s.row)s.group.appendChild(s.row)
}
function categoryDragScroll(s){
 if(categoryDrag!==s||!s.active)return;
 let edge=82,b=s.group.getBoundingClientRect(),vh=document.documentElement.clientHeight,delta=0;
 if(s.y<edge&&b.top<edge)delta=-Math.min(16,Math.max(2,(edge-s.y)/4));
 else if(s.y>vh-edge&&b.bottom>vh-edge)delta=Math.min(16,Math.max(2,(s.y-(vh-edge))/4));
 if(delta)window.scrollBy(0,delta);
 categoryPlaceDrag(s,s.y);s.raf=requestAnimationFrame(()=>categoryDragScroll(s))
}
function restoreCategoryDrag(s){if(s.group.isConnected)for(let row of s.original)s.group.appendChild(row)}
function finishCategoryDrag(commit=false){
 let s=categoryDrag;if(!s)return;
 categoryDrag=null;if(s.raf)cancelAnimationFrame(s.raf);
 s.row.classList.remove('category-dragging');s.group.classList.remove('category-is-sorting');
 try{if(s.group.hasPointerCapture(s.pointer))s.group.releasePointerCapture(s.pointer)}catch{}
 if(!commit||!s.active){restoreCategoryDrag(s);return}
 let ids=categoryDragRows(s.group).map(r=>r.dataset.categoryId);
 if(!reorderCategoryGroup(s.group.dataset.categoryGroup,ids))restoreCategoryDrag(s)
}
function cancelCategoryDrag(){finishCategoryDrag(false)}
document.addEventListener('pointerdown',e=>{
 let grip=e.target.closest?.('[data-category-grip]');if(!grip||e.button!==0||e.isPrimary===false||categoryDrag)return;
 let row=grip.closest('[data-category-id]'),group=row?.closest('[data-category-group]');if(!row||!group)return;
 e.preventDefault();closeRowMenu();categoryDrag={pointer:e.pointerId,row,group,original:categoryDragRows(group),startY:e.clientY,y:e.clientY,active:false,raf:0};
 try{group.setPointerCapture(e.pointerId)}catch{}
},{passive:false});
document.addEventListener('pointermove',e=>{
 let s=categoryDrag;if(!s||e.pointerId!==s.pointer)return;if(e.cancelable)e.preventDefault();s.y=e.clientY;
 if(!s.active&&Math.abs(s.y-s.startY)>=5){s.active=true;s.row.classList.add('category-dragging');s.group.classList.add('category-is-sorting');s.raf=requestAnimationFrame(()=>categoryDragScroll(s))}
 if(s.active)categoryPlaceDrag(s,s.y)
},{passive:false});
document.addEventListener('pointerup',e=>{let s=categoryDrag;if(s&&e.pointerId===s.pointer){if(s.active)categoryPlaceDrag(s,e.clientY);finishCategoryDrag(true)}});
document.addEventListener('pointercancel',e=>{if(categoryDrag&&e.pointerId===categoryDrag.pointer)cancelCategoryDrag()});
document.addEventListener('lostpointercapture',e=>{if(categoryDrag&&e.pointerId===categoryDrag.pointer)cancelCategoryDrag()});
window.addEventListener('blur',cancelCategoryDrag);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&categoryDrag){e.preventDefault();cancelCategoryDrag();return}
 let grip=e.target.closest?.('[data-category-grip]');if(!grip||!['ArrowUp','ArrowDown'].includes(e.key))return;
 let row=grip.closest('[data-category-id]'),group=row?.closest('[data-category-group]');if(!group)return;
 e.preventDefault();let ids=categoryDragRows(group).map(r=>r.dataset.categoryId),id=row.dataset.categoryId,i=ids.indexOf(id),next=i+(e.key==='ArrowUp'?-1:1);
 if(next<0||next>=ids.length)return;[ids[i],ids[next]]=[ids[next],ids[i]];
 if(reorderCategoryGroup(group.dataset.categoryGroup,ids)){let item=Array.from(document.querySelectorAll('[data-category-id]')).find(r=>r.dataset.categoryId===id);item?.querySelector('[data-category-grip]')?.focus({preventScroll:true})}
});
function entrySection(id,title,rows,m){
 let total=rows.reduce((sum,p)=>sum+p.v,0);
 return overviewPanel(id,title,`<div class="list"><table class="entry-expenses-table"><thead><tr><th class="entry-card-col">Cartão</th><th>Descrição</th><th class="entry-part-col">Parcela</th><th>Valor</th><th scope="col" class="row-action-cell"><span class="sr-only">Ações</span></th></tr></thead><tbody>${rows.map(p=>`<tr data-entry-id="${esc(p.id)}"><td class="entry-card-col">${esc(db.cards.find(c=>c.id===p.card)?.name)}</td><td class="entry-description"><span class="entry-description-text">${esc(entryDisplayDescription(p))}</span><small class="entry-mobile-meta">${esc(db.cards.find(c=>c.id===p.card)?.name||'Cartão')} · ${esc(displayPart(p.part))}${p.inboxId||p.importOrigin==='c6-linda-csv'?' · Importada':''}</small>${p.purchaseDate?'<small class="entry-note">'+esc(p.purchaseDate.split('-').reverse().join('/'))+'</small>':''}${p.share&&!isFullLindaPurchase(p)?'<small class="entry-note">Dividida</small>':''}${p.third?'<small class="entry-note">'+esc(thirdName(p.third))+'</small>':''}${p.wifeCard?'<small class="entry-note">C6 Linda</small>':''}${p.inboxId||p.importOrigin==='c6-linda-csv'?'<small class="entry-note entry-import-note">Importada</small>':''}${linkedReserve(p.id)?'<small class="entry-note">Valor reservado</small>':''}</td><td class="entry-part-col">${esc(displayPart(p.part))}</td><td class="entry-value">${money(p.v)}</td><td class="row-action-cell">${rowMenuTrigger('editPurchase','deletePurchase',p.id,m,entryDisplayDescription(p))}</td></tr>`).join('')||'<tr><td colspan="5">Nenhum lançamento nesta caixa.</td></tr>'}</tbody></table></div>`,collapsibleAmount(total),'entry-section')
}
function entryView(){
 let m=filterMonth||month,rows=entries(m).filter(entryMatchesFilter).reverse(),labels=entryFilterLabels();
 let manual=rows.filter(p=>p.importOrigin!=='c6-linda-csv'),imported=rows.filter(p=>p.importOrigin==='c6-linda-csv');
 let cards=db.cards.filter(c=>!filterCard||c.id===filterCard),sections=cards.map(c=>entrySection(entryCardBoxId(c.id),c.name,manual.filter(p=>p.card===c.id),m));
 let others=manual.filter(p=>!db.cards.some(c=>c.id===p.card));if(others.length)sections.push(entrySection('entries-other-card','Outros cartões',others,m));
 if(!filterCard||isC6(filterCard)||imported.length)sections.push(entrySection('entries-linda-csv','C6 Linda',imported,m));
 return `<h1>Lançamentos</h1>${monthNav(m,'entryStep')}<div class="toolbar"><button class="primary" data-act="newPurchase">+ Nova compra no cartão</button><button data-act="csvImport">Importar CSV · C6 Linda</button><button id="inboxButton" data-act="inboxOpen">${esc(inboxButtonText())}</button><button data-act="searchPurchases">⌕ Buscar compras</button><button data-act="entryFilters" class="${labels.length?'filter-active':''}">Filtrar${labels.length?' ('+labels.length+')':''}</button></div>${labels.length?'<p class="muted entry-filter-summary">'+esc(labels.join(' · '))+' · '+rows.length+' lançamento(s)</p>':''}<div class="panel entry-month-total"><h2>${monthLabel(m)} · ${labels.length?'Total filtrado: ':'Total do mês: '}${money(rows.reduce((sum,p)=>sum+p.v,0))}</h2></div>${sections.join('')}`
}function assertUnpaid(id,m){if(pay(id,m).done)throw Error('Desmarque o pagamento da fatura antes de alterar seus lançamentos.')}function guardSeries(p,from){guard(from);for(let [k,x] of Object.entries(db.payments)){let [id,m]=k.split('|');if(x.done&&id===p.card&&m>=from&&occurrence(p,m))throw Error('Existe fatura paga na série. Desmarque antes de alterar.')}}function purchaseDescriptionKey(value){return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')}
function purchaseDescriptionMatches(query,purchases){let q=purchaseDescriptionKey(query);if(!q)return [];let counts=new Map();for(let p of purchases){let perPurchase=new Map(),add=(value,date)=>{let desc=importedDescription(entryDisplayDescription({...p,desc:String(value??'').trim()})),key=purchaseDescriptionKey(desc);if(!key||!key.includes(q))return;let previous=perPurchase.get(key);if(!previous||date>=previous.date)perPurchase.set(key,{desc,date})};let firstOverride=p.over?.[p.start],single=p.kind!=='rec'&&p.n===1;if(!single||!firstOverride?.skip&&firstOverride?.desc==null)add(p.desc,p.purchaseDate||p.start||'');for(let [m,o] of Object.entries(p.over||{}))if(!o?.skip&&(!p.end||m<=p.end))add(o?.desc,m);for(let [key,item] of perPurchase){let old=counts.get(key);if(!old)counts.set(key,{...item,count:1});else{old.count++;if(item.date>=old.date){old.desc=item.desc;old.date=item.date}}}}return [...counts.values()].sort((a,b)=>b.count-a.count||b.date.localeCompare(a.date)||a.desc.localeCompare(b.desc,'pt-BR')).slice(0,5).map(x=>x.desc)}
function purchaseDescriptionField(name='desc',value='',required=true,label='Descrição'){return '<div data-description-autocomplete><label>'+esc(label)+'<input name="'+esc(name)+'" type="text" value="'+esc(value)+'" autocomplete="off" '+(required?'required':'placeholder="Todas as descrições"')+' data-description-input aria-controls="purchaseDescriptionSuggestions"></label><div id="purchaseDescriptionSuggestions" class="description-suggestions" role="group" aria-label="Sugestões de descrição" hidden></div></div>'}
function bindPurchaseDescription(form){
 let wrap=form?.querySelector('[data-description-autocomplete]');if(!wrap)return;
 let input=wrap.querySelector('[data-description-input]'),list=wrap.querySelector('.description-suggestions'),pending=null,choosing=false,discardClick=false;
 function hide(){list.hidden=true;list.replaceChildren();pending=null}
 function choose(button){if(!button||!list.contains(button)||input.disabled)return;choosing=true;input.value=button.textContent;hide();input.focus({preventScroll:true});try{input.setSelectionRange(input.value.length,input.value.length)}catch{}choosing=false}
 function refresh(){if(choosing||input.disabled)return;let matches=purchaseDescriptionMatches(input.value,db.purchases);list.replaceChildren();for(let desc of matches){if(desc===input.value.trim()&&matches.length===1)continue;let button=document.createElement('button');button.type='button';button.textContent=desc;list.appendChild(button)}list.hidden=!list.childElementCount;pending=null}
 function target(event){let button=event.target.closest?.('button');return button&&list.contains(button)?button:null}
 function begin(button,id,x,y){discardClick=false;pending=button?{button,id,x,y,moved:false}:null}
 function move(id,x,y){if(pending&&pending.id===id&&Math.hypot(x-pending.x,y-pending.y)>12)pending.moved=true}
 function finish(id,x,y,event){if(!pending||pending.id!==id)return;move(id,x,y);let tap=pending;pending=null;discardClick=tap.moved;if(!tap.moved&&target(event)===tap.button){if(event.cancelable)event.preventDefault();choose(tap.button)}}
 if('PointerEvent'in window){
  list.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;let button=target(e);if(!button)return;begin(button,e.pointerId,e.clientX,e.clientY);if(e.cancelable)e.preventDefault()});
  list.addEventListener('pointermove',e=>move(e.pointerId,e.clientX,e.clientY));
  list.addEventListener('pointerup',e=>finish(e.pointerId,e.clientX,e.clientY,e));
  list.addEventListener('pointercancel',()=>{pending=null;discardClick=true});
 }else{
  list.addEventListener('touchstart',e=>{let t=e.changedTouches[0];if(t)begin(target(e),t.identifier,t.clientX,t.clientY)},{passive:true});
  list.addEventListener('touchmove',e=>{let t=e.changedTouches[0];if(t)move(t.identifier,t.clientX,t.clientY)},{passive:true});
  list.addEventListener('touchend',e=>{let t=e.changedTouches[0];if(t)finish(t.identifier,t.clientX,t.clientY,e)},{passive:false});
  list.addEventListener('touchcancel',()=>{pending=null;discardClick=true});
  list.addEventListener('mousedown',e=>{if(target(e))e.preventDefault()});
 }
 list.addEventListener('click',e=>{let button=target(e);if(button&&(e.detail===0||!discardClick))choose(button)});
 input.addEventListener('input',refresh);input.addEventListener('focus',refresh);
 form.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))hide()});
 form.addEventListener('click',e=>{if(!wrap.contains(e.target))hide()});
 wrap.addEventListener('focusout',e=>{if(!choosing&&!pending&&e.relatedTarget&&!wrap.contains(e.relatedTarget))hide()});
 wrap.addEventListener('keydown',e=>{if(list.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();choosing=true;input.focus({preventScroll:true});hide();choosing=false}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){let buttons=[...list.children],i=buttons.indexOf(e.target);if(!buttons.length)return;e.preventDefault();let next=e.key==='ArrowDown'?i+1:i<0?buttons.length-1:i-1;if(next<0)input.focus({preventScroll:true});else buttons[Math.min(next,buttons.length-1)].focus({preventScroll:true})}})
}
function newPurchase(){if(!db.cards.length)return alert('Cadastre um cartão.');let start=filterMonth||month;modal('Nova compra',sel('Cartão','card',db.cards.map(c=>[c.id,c.name]),filterCard||db.cards[0].id)+field('Valor total da compra ou mensal da recorrência (R$)','v','','text','required')+purchaseDescriptionField()+sel('Tipo','kind',[['one','Compra única'],['part','Parcelada'],['rec','Recorrente mensal']],'one')+'<div data-purchase-type><div data-kind="part" hidden>'+field('Número total de parcelas','n','','number','min="2" max="600" step="1" disabled')+sel('Valor informado','valueMode',[['total','Total da compra'],['unit','Valor de cada parcela']],'total')+'</div><div data-kind="rec" hidden>'+field('Última fatura (deixe em branco para indeterminada)','end','','month','disabled')+'</div></div>'+reservedFields(start)+allocationFields(filterCard||db.cards[0].id),f=>update(()=>{let kind=f.get('kind'),end=kind==='rec'?f.get('end'):'',v=cents(f.get('v')),totalParts=kind==='part'?Number(f.get('n')):1,firstPart=1,n=totalParts,desc=f.get('desc').trim();if(!desc||v<=0||!start||!Number.isInteger(n)||!Number.isInteger(firstPart)||!Number.isInteger(totalParts)||firstPart<1||n<(kind==='part'?2:1)||totalParts>600||end&&end<start)throw Error('Verifique os dados da compra.');let remaining=v;if(kind==='part'){if(f.get('valueMode')==='unit')remaining=v*n;else remaining=Math.floor(v/totalParts)*n+v%totalParts;}if(!Number.isSafeInteger(remaining)||remaining<n)throw Error('Valor insuficiente ou fora do limite.');let p={id:uid(),kind,start,end,value:remaining,n,firstPart,totalParts,card:f.get('card'),desc,purchaseDate:'',over:{},...purchaseAllocation(f,f.get('card'))};guardSeries(p,start);db.purchases.push(p);createPurchaseReserve(p,f);filterMonth=start;month=start;year=Number(start.slice(0,4))}))}function legacyForDestination(allocation,original){return {...allocation,thirdLegacy:!!allocation.third&&allocation.third===original.third&&!!original.thirdLegacy}}
function historicalLegacyOverrides(p,base,from=p.start){let result={};for(let [m,o] of Object.entries(p.over||{})){if(m<from||!o||o.skip)continue;let legacy=legacyForDestination(base,{third:o.third??p.third,thirdLegacy:o.thirdLegacy??p.thirdLegacy}).thirdLegacy;if(legacy!==base.thirdLegacy)result[m]={thirdLegacy:legacy}}return result}
function editedPurchaseShape(p,kind,totalInput,endInput){
 if(!['one','part','rec'].includes(kind))throw Error('Tipo de compra inválido.');
 let firstPart=1,totalParts=1,n=1,end='';
 if(kind==='part'){
  totalParts=Number(totalInput);firstPart=p.kind==='part'?Number(p.firstPart||1):1;
  if(!Number.isInteger(totalParts)||totalParts<2||totalParts>600||totalParts<firstPart)throw Error('Informe um número total de parcelas válido, incluindo a primeira parcela registrada ('+firstPart+').');
  n=totalParts-firstPart+1;
  // An imported or truncated record may intentionally contain only part of its original schedule.
  if(p.kind==='part'&&totalParts===(p.totalParts||p.n)){n=p.n;end=p.end||''}
 }else if(kind==='rec'){
  end=String(endInput||'');if(end&&(!/^\d{4}-(0[1-9]|1[0-2])$/.test(end)||end<p.start))throw Error('A última fatura deve ser igual ou posterior à primeira.');
 }
 return {kind,n,firstPart,totalParts,end}
}
function purchaseScheduleContains(p,m){if(m<p.start||p.end&&m>p.end)return false;return p.kind==='rec'||m<=shift(p.start,p.n-1)}
function purchaseMonthDelta(from,to){let [a,b]=from.split('-').map(Number),[c,d]=to.split('-').map(Number);return (c-a)*12+d-b}
function purchaseLocation(f,p,m,scope){
 let card=scope==='shares'?p.card:String(f.get('card')??p.card),ref=scope==='shares'?m:String(f.get('invoiceMonth')??m);
 if(!db.cards.some(c=>c.id===card)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(ref))throw Error('Selecione um cartão e um mês de fatura válidos.');
 guard(ref);return {card,ref,delta:purchaseMonthDelta(m,ref),changed:card!==p.card||ref!==m}
}
function shiftedPurchaseMonth(m,delta){if(!m)return '';let ref=shift(m,delta);if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(ref))throw Error('Mês fora do intervalo permitido.');return ref}
function shiftPurchaseSchedule(p,location){
 let {delta,card}=location;
 return {...p,card,wifeCard:isC6(card)&&!!p.wifeCard,start:shiftedPurchaseMonth(p.start,delta),end:shiftedPurchaseMonth(p.end,delta),over:Object.fromEntries(Object.entries(p.over||{}).map(([m,o])=>[shiftedPurchaseMonth(m,delta),{...o,...(!isC6(card)&&o?.wifeCard?{wifeCard:false}:{})}]))}
}
function guardReservedRelocation(p,location,scope){
 let r=linkedReserve(p.id);if(!r||!location.changed)return;
 if(scope!=='all')throw Error('Esta compra possui investimento vinculado. Selecione Toda a compra para alterar o cartão ou a fatura sem separar a reserva.');
 if(location.delta&&((r.withdrawals||[]).length||shiftedPurchaseMonth(p.start,location.delta)<r.month))throw Error('Não é possível deslocar a compra para outro mês com resgates registrados ou antes do aporte. Gerencie a reserva em Investimentos.');
}
function moveSinglePurchase(p,o,m,location,v,desc,allocation){
 let part=p.kind==='part'?Number(o.part.split('/')[0]):1,base=legacyForDestination(allocation,o);
 let next={...p,card:location.card,start:location.ref,end:p.kind==='rec'?location.ref:'',kind:p.kind,n:1,firstPart:part,totalParts:p.kind==='part'?p.totalParts||p.n:1,value:v,desc,purchaseDate:o.purchaseDate,over:{},...base};
 guard(location.ref);assertUnpaid(p.card,m);assertUnpaid(location.card,location.ref);
 if(p.kind!=='rec'&&p.n===1){Object.assign(p,next);return}
 // Split only the selected occurrence; original installment distribution stays intact.
 p.over={...p.over,[m]:{skip:true}};next.id=uid();db.purchases.push(next)
}
function samePurchaseAllocation(allocation,o,card){
 return allocation.third===(o.third||'')&&JSON.stringify(allocation.share)===JSON.stringify(o.share||0)&&allocation.wifeCard===(isC6(card)&&!!o.wifeCard)
}
function wholePurchaseEdit(p,f,desc,allocation,location={card:p.card,delta:0,ref:p.start,changed:false},selected=occurrence(p,p.start)){
 let shape=editedPurchaseShape(p,f.get('kind'),f.get('n'),f.get('end'));
 let v=cents(f.get('seriesValue')),value=shape.kind==='part'&&f.get('valueMode')==='unit'?v*shape.n:v;
 if(v<=0||!Number.isSafeInteger(value)||value<shape.n)throw Error('Informe um valor positivo e suficiente para as parcelas.');
 let base=legacyForDestination(allocation,p),next={...p,...shape,value,desc,...base,over:{}};
 let sameSchedule=next.kind===p.kind&&next.n===p.n&&next.firstPart===(p.firstPart||1)&&next.totalParts===(p.totalParts||p.n)&&(next.end||'')===(p.end||'');
 // A location-only change must not silently overwrite previously customized installments.
 if(location.changed&&sameSchedule&&value===p.value&&selected&&desc===selected.desc&&samePurchaseAllocation(allocation,selected,location.card)){
  let relocated=shiftPurchaseSchedule(p,location);guardSeries(p,p.start);guardSeries(relocated,relocated.start);Object.assign(p,relocated);return
 }
 // Keep deliberately skipped installments for the same purchase type. Preserve amount overrides
 // if neither the base amount nor schedule changed, and keep dates and historic receipt linkage.
 for(let [m,o] of Object.entries(p.over||{})){
  if(!o||!purchaseScheduleContains(next,m))continue;
  let kept={};
  if(next.kind===p.kind&&o.skip)kept.skip=true;
  if(sameSchedule&&value===p.value&&o.v!=null)kept.v=o.v;
  if(o.purchaseDate!=null)kept.purchaseDate=o.purchaseDate;
  let legacy=legacyForDestination(base,{third:o.third??p.third,thirdLegacy:o.thirdLegacy??p.thirdLegacy}).thirdLegacy;
  if(legacy!==base.thirdLegacy)kept.thirdLegacy=legacy;
  if(Object.keys(kept).length)next.over[m]=kept;
 }
 guardSeries(p,p.start);let relocated=shiftPurchaseSchedule(next,location);guardSeries(relocated,relocated.start);
 Object.assign(p,relocated)
}
function editPurchase(id,m){
 let p=db.purchases.find(p=>p.id===id),o=p&&occurrence(p,m);if(!o)return;
 let scopes=p.kind==='rec'?[['one','Somente esta fatura'],['future','Esta e as futuras'],['all','Toda a compra']]:[['one','Somente esta parcela'],['shares','Somente destinatário/rateio da compra inteira'],['all','Toda a compra']];
 let isolated=p.kind==='part'&&p.n<(p.totalParts||p.n)-(p.firstPart||1)+1;
 let info='<p class="muted">Primeira fatura registrada: <strong>'+monthLabel(p.start)+'</strong>. O valor informado considera as parcelas cadastradas. Alterações de valor ou do tipo podem recalcular as parcelas. Alterar o mês desloca toda a série e sua última fatura. Faturas pagas são protegidas.</p>';
 if(isolated)info+='<p class="muted">Este registro contém apenas parte da compra original. Outros registros importados separadamente não serão alterados. Verifique se há lançamentos já cadastrados antes de ampliar o número de parcelas.</p>';
 let body=sel('Aplicar alteração','scope',scopes,'one')+'<div data-edit-location>'+sel('Cartão','card',db.cards.map(c=>[c.id,c.name]),o.card)+field('Mês da fatura','invoiceMonth',m,'month','required')+'</div>'+
 '<div data-edit-series hidden>'+sel('Tipo de compra','kind',[['one','Compra única'],['part','Parcelada'],['rec','Recorrente mensal']],p.kind)+
 '<div data-purchase-type><div data-kind="part" hidden>'+field('Número total de parcelas','n',p.kind==='part'?(p.totalParts||p.n):'','number','min="2" max="600" step="1" disabled')+sel('Valor informado','valueMode',[['total','Total das parcelas cadastradas'],['unit','Valor de cada parcela']],'total')+'</div>'+
 '<div data-kind="rec" hidden>'+field('Última fatura (deixe em branco para indeterminada)','end',p.kind==='rec'?(p.end||''):'','month','disabled')+'</div></div>'+
 field('Valor total da compra ou mensal da recorrência (R$)','seriesValue',fmt(p.value),'text','required')+info+'</div>'+(linkedReserve(p.id)?'<p class="muted">Investimento vinculado: gerencie em Investimentos. Resgates confirmados serão preservados.</p>':reservedFields(p.start))+
 '<div data-edit-single>'+field('Valor desta parcela/mensalidade (R$)','v',fmt(o.v),'text','required')+'</div>'+
 '<div data-edit-description>'+purchaseDescriptionField('desc',o.desc)+'</div>'+allocationFields(p.card,o.third,o.share,o.wifeCard);
 modal('Editar lançamento',body,f=>update(()=>{
  let scope=f.get('scope');if(!scopes.some(([k])=>k===scope))throw Error('Opção de alteração inválida.');
  let location=purchaseLocation(f,p,m,scope),allocation=purchaseAllocation(f,location.card),base=legacyForDestination(allocation,p);guard(m);guardReservedRelocation(p,location,scope);
  const follow=()=>{if(location.changed){filterMonth=location.ref;month=location.ref;year=Number(month.slice(0,4));if(filterCard)filterCard=location.card}};
  if(scope==='all'){let desc=String(f.get('desc')||'').trim();if(!desc)throw Error('Informe a descrição.');wholePurchaseEdit(p,f,desc,allocation,location,o);reconcilePurchaseReserve(p);createPurchaseReserve(p,f);follow();return}
  p.over=p.over||{};
  if(scope==='shares'){if(o.v<=0)throw Error('Dados inválidos.');guard(p.start);for(let a of Object.values(p.over))if(a){let legacy=legacyForDestination(base,{third:a.third??p.third,thirdLegacy:a.thirdLegacy??p.thirdLegacy}).thirdLegacy;delete a.share;delete a.third;delete a.thirdLegacy;delete a.wifeCard;if(legacy!==base.thirdLegacy)a.thirdLegacy=legacy}Object.assign(p,base);return}
  let v=cents(f.get('v')),desc=String(f.get('desc')||'').trim();if(v<=0||!desc)throw Error('Dados inválidos.');
  if(scope==='one'){if(location.changed){moveSinglePurchase(p,o,m,location,v,desc,allocation);follow();return}if(v!==o.v||desc!==o.desc)assertUnpaid(p.card,m);p.over[m]={...p.over[m],v,desc,...legacyForDestination(allocation,o)};reconcilePurchaseReserve(p)}
  else if(scope==='future'&&p.kind==='rec'){guardSeries(p,m);let locationOnly=location.changed&&v===o.v&&desc===o.desc&&samePurchaseAllocation(allocation,o,location.card),kept=locationOnly?Object.fromEntries(Object.entries(p.over||{}).filter(([ref])=>ref>=m)):historicalLegacyOverrides(p,base,m),next=shiftPurchaseSchedule(locationOnly?{...p,start:m,over:kept}:{...p,start:m,value:v,desc,...base,over:kept},location);guardSeries(next,next.start);if(m===p.start)Object.assign(p,next);else{p.end=shift(m,-1);db.purchases.push({...next,id:uid()})}follow()}
  else throw Error('Opção de alteração inválida.')
 }));
 let form=$('dialogForm'),mode=form.elements.valueMode,conversion=null;
 mode.addEventListener('change',()=>{try{
  let shape=editedPurchaseShape(p,form.elements.kind.value,form.elements.n.value,form.elements.end.value),input=form.elements.seriesValue,v=cents(input.value);
  if(v>0&&shape.kind==='part'){
   if(conversion&&conversion.n===shape.n&&conversion.mode!==mode.value&&conversion.after===input.value){input.value=conversion.before;conversion=null}
   else{let adjusted=mode.value==='unit'?Math.round(v/shape.n):v*shape.n;if(Number.isSafeInteger(adjusted)){let before=input.value;input.value=money(adjusted);conversion={n:shape.n,mode:mode.value,before,after:input.value}}}
  }
 }catch{}finally{syncPurchaseFields(form)}})
}
function deletePurchase(id,m){let p=db.purchases.find(p=>p.id===id);modal('Excluir lançamento',`<p>${esc(p.desc)} · ${monthLabel(m)}</p>`+sel('Excluir','scope',[['one','Somente este lançamento'],['future','Este e os futuros'],['all','Toda a compra/recorrência']],'one'),f=>{if(!confirm('Confirma a exclusão?'))return false;return update(()=>{let s=f.get('scope');if(s==='one'){guard(m);assertUnpaid(p.card,m);p.over=p.over||{};p.over[m]={skip:true}}else{let from=s==='all'?p.start:m;guardSeries(p,from);if(from===p.start)db.purchases=db.purchases.filter(x=>x.id!==id);else p.end=shift(m,-1)}reconcilePurchaseReserve(p)})})}function monthInputSupported(){let i=document.createElement('input');i.type='month';return i.type==='month'}
// Keep the month selector immediately below the real (responsive) tab bar.
function syncStickyNavHeight(){let nav=$('nav'),root=document.documentElement;if(!nav?.getBoundingClientRect||!root?.style)return;let height=nav.getBoundingClientRect().height;if(height>0)root.style.setProperty('--sticky-nav-height',height+'px')}
function initStickyNav(){let nav=$('nav');if(!nav?.getBoundingClientRect)return;syncStickyNavHeight();window.addEventListener('resize',syncStickyNavHeight,{passive:true});if(typeof ResizeObserver==='function'){let observer=new ResizeObserver(syncStickyNavHeight);observer.observe(nav)}}
function monthNav(m=month,act='month'){let label=fullMonths[Number(m.slice(5))-1].toLocaleLowerCase('pt-BR')+' de '+m.slice(0,4),id=act==='entryStep'?'entryMonth':'pickMonth',picker=monthInputSupported()?'<label class="date-picker-slot"><span aria-hidden="true">'+esc(label)+'</span><input id="'+id+'" type="month" value="'+esc(m)+'" aria-label="Mês de referência"></label>':'<button type="button" class="date-picker-slot date-picker-fallback" data-act="chooseMonth" aria-label="Selecionar mês de referência">'+esc(label)+'</button>';return `<div class="toolbar date-nav no-print"><button type="button" data-act="${act}" data-n="-1" aria-label="Mês anterior">‹</button>${picker}<button type="button" data-act="${act}" data-n="1" aria-label="Próximo mês">›</button></div>`}
function chooseReferenceMonth(){let m=month;modal('Selecionar mês',sel('Mês','mo',fullMonths.map((name,i)=>[String(i+1).padStart(2,'0'),name]),m.slice(5))+field('Ano','yr',m.slice(0,4),'number','min="1900" max="9999" required'),f=>{let next=String(f.get('yr'))+'-'+f.get('mo');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(next)||Number(next.slice(0,4))<1900)throw Error('Informe o mês e ano.');selectMonth(next);return true})}
function cardView(){return `<h1>Cartões</h1>${monthNav(month)}<div class="tiles">${db.cards.map(c=>tile(c.name+' · '+monthLabel(month),cardTotal(c.id,month))).join('')}</div><div class="panel"><h2>Faturas do ano</h2><div class="scroll"><table class="annual"><thead><tr><th>Cartão</th>${range(year).map(m=>`<th>${monthLabel(m)}</th>`).join('')}</tr></thead><tbody>${db.cards.map(c=>`<tr><td>${esc(c.name)}</td>${range(year).map(m=>`<td>${btnCard(c,m)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div><button data-act="openEntries">Consultar lançamentos de ${monthLabel(month)}</button>`}
// Purchase-linked investments are independent of generic Reserve/Redemption cells.
function purchaseReserves(){return Array.isArray(db.purchaseReserves)?db.purchaseReserves:[]}
function linkedReserve(id){return purchaseReserves().find(r=>!r.categorySeries&&r.purchase===id)}
function linkedCategoryReserve(series){return series?purchaseReserves().find(r=>r.categorySeries===series):undefined}
function reservedCategoryRows(r){return r.categorySeries?categoryRows().filter(x=>x.seriesId===r.categorySeries&&categoryExpense(x.cat)).sort((a,b)=>a.m.localeCompare(b.m)):[]}
function reservedPurchase(r){return r.categorySeries?undefined:db.purchases.find(p=>p.id===r.purchase)}
function reservedTitle(r){return r.categorySeries?reservedCategoryRows(r)[0]?.desc||r.desc:reservedPurchase(r)?.desc||r.desc}
function reservedObligations(r){
 if(r.categorySeries){let sums=new Map(),plan=categoryReservePlan(r);for(let x of reservedCategoryRows(r))sums.set(x.m,(sums.get(x.m)||0)+categoryReserveAmount(x.v,x.share,r.basis));return [...sums].map(([m,v])=>({m,v,part:categoryPlanLabel(plan,m)}))}
 let p=reservedPurchase(r);return p?.kind==='part'?Array.from({length:p.n},(_,i)=>occurrence(p,shift(p.start,i))).filter(Boolean):[]
}
function reservedFirstMonth(r){if(r.categorySeries)return reservedCategoryRows(r)[0]?.m;let p=reservedPurchase(r);return p?.kind==='part'?p.start:undefined}
function categoryReserveCapital(r){return reservedObligations(r).filter(o=>o.m>=r.month).reduce((sum,o)=>sum+o.v,0)}
function createCategoryReserve(series,desc,f,shared){
 if(linkedCategoryReserve(series))throw Error('Esta série já possui investimento vinculado.');
 let basis=shared?String(f.get('categoryReserveBasis')||'own'):'own',m=String(f.get('categoryReserveMonth')||''),r={id:uid(),categorySeries:series,basis,autoCapital:true,desc,bank:String(f.get('categoryReserveBank')||'').trim(),month:m,capital:0,date:'',withdrawals:[],yields:[]};
 let source=reservedCategoryRows(r),first=source[0]?.m;
 if(source.length<2||!['own','total'].includes(basis)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||m>first)throw Error('Confira a série, o tipo de reserva e o mês do aporte (até o primeiro lançamento).');
 for(let x of source)guardCategoryEntry(x);
 r.capital=categoryReserveCapital(r);
 if(!Number.isSafeInteger(r.capital)||r.capital<=0)throw Error('O valor a reservar deve ser positivo. Se a parte da esposa é integral, escolha Valor integral da despesa.');
 guardReservedMonth(m);storeCategoryParcelPlan(r);db.purchaseReserves??=[];db.purchaseReserves.push(r)
}
function reconcileCategoryReserve(series){
 let r=linkedCategoryReserve(series);if(!r)return;
 let source=reservedCategoryRows(r),capital=categoryReserveCapital(r);
 if(!Number.isSafeInteger(capital)||capital<0)throw Error('Valor reservado fora do limite.');
 // Confirmed capital and movements are historical: recalculate only the outstanding schedule.
 if(r.date||r.withdrawals?.length||r.yields?.length)return;
 if(!capital){guard(r.month);db.purchaseReserves=db.purchaseReserves.filter(x=>x.id!==r.id);return}
 if(r.autoCapital&&capital!==r.capital){guard(r.month);r.capital=capital}
 if(source.length)r.desc=source[0].desc
}
function reserveConfirmed(r){return !!r.date}
function reservedEvents(r){
 let rows=[{kind:'aporte',ref:r.month,v:r.capital,date:r.date||''}];
 for(let y of r.yields||[])rows.push({kind:'rendimento',ref:y.date.slice(0,7),v:y.v,date:y.date,id:y.id});
 for(let x of r.withdrawals||[])rows.push({kind:'resgate',ref:x.ref,v:x.v,date:x.date,id:x.id,extra:!!x.extra,...(r.categorySeries&&!x.extra?{part:categoryPlanLabel(categoryReservePlan(r),x.ref)}:{})});
 return rows
}
function reservedSchedule(r){
 let rows=reservedEvents(r);
 // Deduct confirmed withdrawals first, so a changed installment never overwrites or consumes their capital twice.
 let principal=r.capital-rows.filter(x=>x.kind==='resgate').reduce((s,x)=>s+x.v,0),yieldRows=rows.filter(x=>x.kind==='rendimento').sort((a,b)=>a.ref.localeCompare(b.ref)),yieldTotal=yieldRows.reduce((s,x)=>s+x.v,0),allocated=0;
 // Returns are only available beginning with their reference month; later losses also reduce the safe budget.
 function budget(m){let cumulative=0,minimum=Infinity;for(let y of yieldRows){if(y.ref>m)minimum=Math.min(minimum,cumulative);cumulative+=y.v}return Math.max(0,principal+Math.min(cumulative,minimum)-allocated)}
 for(let o of reservedObligations(r)){
  let m=o.m;
  if(m<r.month||rows.some(x=>x.kind==='resgate'&&!x.extra&&x.ref===m))continue;
  let v=Math.min(budget(m),o.v);if(v>0){rows.push({kind:'resgate',ref:m,v,date:'',...(r.categorySeries?{part:o.part}:{})});allocated+=v}
 }
 let available=Math.max(0,principal+yieldTotal-allocated);
 return {rows,free:available}
}
function reservedFlow(m,kind,actualOnly=false){
 let total=0;
 for(let r of purchaseReserves())for(let x of (actualOnly?reservedEvents(r):reservedSchedule(r).rows)){
  if(x.kind===kind&&(actualOnly?investmentCashMonth(x.date):x.ref)===m)total+=x.v
 }
 return total
}
function reservedBalance(r,m,actualOnly=true){
 let sum=0;for(let x of (actualOnly?reservedEvents(r):reservedSchedule(r).rows)){
  let ref=actualOnly?x.date?.slice(0,7):x.ref;
  if(ref&&ref<=m)sum+=(x.kind==='resgate'?-1:1)*x.v
 }return sum
}
function reservedTotal(m){return purchaseReserves().reduce((s,r)=>s+reservedBalance(r,m),0)}
function reservedActualAt(r,date){return reservedEvents(r).filter(x=>x.date&&x.date<=date).reduce((s,x)=>s+(x.kind==='resgate'?-1:1)*x.v,0)}
function validateReservedLedger(r){
 let events=reservedEvents(r).filter(x=>x.date);
 if(events.some(x=>x.kind!=='aporte'&&(!r.date||x.date<r.date)))throw Error('O aporte precisa estar efetivado antes dos resgates e rendimentos.');
 for(let date of new Set(events.map(x=>x.date)))if(reservedActualAt(r,date)<0)throw Error('Saldo reservado insuficiente na data informada.');
}
// Antecipações entram no primeiro mês do controle sem mudar a data real.
function investmentCashMonth(date){
 let m=date?.slice(0,7);
 return m&&m<db.start?db.start:m
}
function reservedDate(date,advance=true){
 if(!simValidDate(date)||date>now()||date.slice(0,7)<db.start&&(!advance||date!==now()))throw Error('Informe uma data realizada válida.');
 guard(investmentCashMonth(date));return date
}
function reserveDefaultMonth(start){return start}
function guardReservedMonth(m){if(m<db.start){if(!confirm('O aporte é anterior ao início do controle ('+monthLabel(db.start)+'). Antecipar o início para '+monthLabel(m)+'? O saldo inicial existente passará a ser considerado nesse mês. Os lançamentos existentes serão mantidos.'))throw Error('Escolha um mês a partir do início do controle.');guard(db.start);db.start=m}guard(m)}
function reservedFields(start){
 return '<div data-reserved-fields>'+check('Reservar valor em investimento','reservePurchase',false)+'<div data-reserved-options hidden>'+field('Valor a reservar (R$)','reserveCapital','','text','placeholder="Total da compra"')+field('Instituição','reserveBank')+field('Mês do aporte','reserveMonth',reserveDefaultMonth(start),'month')+'<p class="muted">O aporte e os resgates serão registrados separadamente. Não repita estes valores na Reserva ou nos ativos manuais.</p></div></div>'
}
function syncReservedFields(form){
 let group=form.querySelector('[data-reserved-fields]');if(!group)return;
 let enabled=form.elements.kind?.value==='part'&&(!form.elements.scope||form.elements.scope.value==='all');
 group.hidden=!enabled;form.elements.reservePurchase.disabled=!enabled;
 let active=enabled&&form.elements.reservePurchase.checked;
 let opts=group.querySelector('[data-reserved-options]');opts.hidden=!active;
 for(let input of opts.querySelectorAll('input'))input.disabled=!active;
 if(active){let value=0;try{value=cents((form.elements.seriesValue||form.elements.v).value);if(form.elements.valueMode.value==='unit')value*=Number(form.elements.n.value)||0}catch{}form.elements.reserveCapital.placeholder=value>0?money(value):'Total da compra'}
}
function createPurchaseReserve(p,f){
 if(p.kind!=='part'||!f.has('reservePurchase')||linkedReserve(p.id))return;
 let m=String(f.get('reserveMonth')||''),raw=String(f.get('reserveCapital')||'').trim(),capital=raw?cents(raw):p.value;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||m>p.start||!Number.isSafeInteger(capital)||capital<=0)throw Error('Informe valor reservado positivo e mês de aporte até a primeira fatura.');
 guardReservedMonth(m);db.purchaseReserves??=[];db.purchaseReserves.push({id:uid(),purchase:p.id,desc:p.desc,bank:String(f.get('reserveBank')||'').trim(),month:m,capital,date:'',withdrawals:[],yields:[]})
}
function reconcilePurchaseReserve(p){
 let r=linkedReserve(p.id);if(!r)return;guard(r.month);r.desc=p.desc;
 let active=reservedPurchase(r);if(!r.date&&(!active||active.kind!=='part'||!Array.from({length:active.n},(_,i)=>occurrence(active,shift(active.start,i))).some(Boolean)))db.purchaseReserves=db.purchaseReserves.filter(x=>x.id!==r.id)
}
// Only presentation is consolidated. The ordinary reserve and purchase reserve ledgers stay independent.
function reserveLinkedRows(id,m){
 if(!reserveMovement('cell',id))return [];
 let kind=id===db.reserveId?'aporte':'resgate';
 return purchaseReserves().flatMap(r=>reservedSchedule(r).rows.filter(x=>x.kind===kind&&x.ref===m).map(x=>({...x,reserveId:r.id,desc:reservedTitle(r)})))
}
function overviewCell(id,m){
 let x=cell(id,m);
 let rows=reserveLinkedRows(id,m);if(!rows.length)return x;
 let total=x.v+rows.reduce((sum,r)=>sum+r.v,0),confirmed=(x.done?x.v:0)+rows.filter(r=>r.date).reduce((sum,r)=>sum+r.v,0);
 return {...x,v:total,done:total>0&&confirmed>=total,partial:confirmed>0&&confirmed<total,linkedReserveMovement:true}
}
function reserveMovementDetails(id,m){
 let deposit=id===db.reserveId,label=deposit?'Reserva':'Resgate',ordinary=deposit?'Aporte para a reserva financeira':'Resgate da reserva financeira',heading=deposit?'Aportes de compras reservadas':'Resgates de compras reservadas';
 let x=rawCell(id,m),linked=reserveLinkedRows(id,m),total=x.v+linked.reduce((sum,r)=>sum+r.v,0),locked=m<db.start||!!db.closed[m];
 let body='<div class="line"><span>'+ordinary+(x.v?'<small class="entry-note">'+(x.done?'Efetivado':'Previsto')+'</small>':'')+'</span><strong>'+money(x.v)+'</strong><button type="button" data-act="editManualCell" data-id="'+esc(id)+'" data-m="'+esc(m)+'" '+(locked?'disabled':'')+'>Editar</button></div><h3>'+heading+'</h3>'+
 linked.map(r=>'<div class="line"><span>'+esc(r.desc)+'<small class="entry-note">'+(r.part?'Parcela '+esc(r.part)+' · ':'')+(r.date?'Efetivado · '+esc(r.date.split('-').reverse().join('/')):'Previsto')+'</small></span><strong>'+money(r.v)+'</strong><button type="button" data-act="reserveMovementDetailsOpen" data-id="'+esc(r.reserveId)+'">Detalhar</button></div>').join('')+'<div class="line"><strong>Total</strong><strong>'+money(total)+'</strong></div><p class="muted">A caixa na Visão Geral confirma as movimentações previstas do mês. Resgates livres são gerenciados nos detalhes.</p>';
 modal(label+' · '+monthLabel(m),body,()=>true,'Fechar')
}
function reservedGroupValue(g,m){return g==='income'?reservedFlow(m,'resgate'):g==='invest'?reservedFlow(m,'aporte'):0}
function reservedOpen(m){if(m)selectMonth(m);page='invest';render()}
function reservedPanel(){
 let list=purchaseReserves();return overviewPanel('invest-purchase-reserves','Compras com valor reservado',(!list.length?'<p class="muted">Nenhuma compra ou despesa mensal com investimento vinculado.</p>':tile('Saldo reservado efetivo · '+monthLabel(month),reservedTotal(month))+list.map(r=>{
  let p=reservedPurchase(r),s=reservedSchedule(r),redeemed=reservedEvents(r).filter(x=>x.kind==='resgate'&&x.date.slice(0,7)<=month).reduce((a,x)=>a+x.v,0),yielded=(r.yields||[]).filter(x=>x.date.slice(0,7)<=month).reduce((a,x)=>a+x.v,0),pending=s.rows.filter(x=>x.kind==='resgate'&&!x.date),count=r.categorySeries?reservedCategoryRows(r).filter(x=>x.m<=month&&x.done&&x.date?.slice(0,7)<=month).length:p?.kind==='part'?Array.from({length:p.n},(_,i)=>shift(p.start,i)).filter(m=>m<=month&&occurrence(p,m)&&pay(p.card,m).done&&pay(p.card,m).date?.slice(0,7)<=month).length:0;
  return '<div class="panel"><h3>'+esc(reservedTitle(r))+'</h3><p class="muted">'+esc(r.bank||'Instituição não informada')+(r.categorySeries?' · '+(reservedCategoryRows(r).length?'Despesa por categoria · '+(r.basis==='total'?'Valor integral':'Minha parte'):'Série excluída'):p?' · '+esc(db.cards.find(c=>c.id===p.card)?.name||''):' · Compra excluída')+'</p><div class="line">Capital reservado<strong>'+money(r.capital)+'</strong></div><div class="line">Saldo reservado efetivo<strong>'+money(reservedBalance(r,month))+'</strong></div><div class="line">Total resgatado até o mês<strong>'+money(redeemed)+'</strong></div><div class="line">Rendimentos líquidos até o mês<strong>'+money(yielded)+'</strong></div><div class="line">'+(r.categorySeries?'Lançamentos pagos até o mês':'Parcelas com fatura paga até o mês')+'<strong>'+count+'</strong></div><div class="line">Resgates pendentes<strong>'+pending.length+'</strong></div><div class="actions"><button data-act="reservedDetails" data-id="'+esc(r.id)+'">Detalhar / movimentar</button></div></div>'
 }).join(''))+'<p class="muted">Não duplique valores na Reserva ou em ativos manuais. Confirme as movimentações reais.</p>',collapsibleAmount(reservedTotal(month)))
}
function reservedDetails(id){
 let r=purchaseReserves().find(r=>r.id===id);if(!r)return;let s=reservedSchedule(r);
 let rows=s.rows.slice().sort((a,b)=>a.ref.localeCompare(b.ref)||({aporte:0,rendimento:1,resgate:2}[a.kind]-{aporte:0,rendimento:1,resgate:2}[b.kind]));
 let body='<p>'+esc(reservedTitle(r))+' · '+esc(r.bank||'')+'</p><div class="line">Saldo efetivo atual<strong>'+money(reservedBalance(r,current))+'</strong></div><div class="line">Saldo sem resgate previsto<strong>'+money(s.free)+'</strong></div><div class="actions"><button type="button" data-act="reservedDeposit" data-id="'+esc(id)+'">'+(r.date?'Editar aporte':'Confirmar / editar aporte')+'</button>'+(r.date?'<button type="button" data-act="reservedYield" data-id="'+esc(id)+'">Registrar rendimento</button>'+(s.free>0?'<button type="button" data-act="reservedExtra" data-id="'+esc(id)+'">Resgatar saldo livre</button>':''):'<button type="button" data-act="reservedCancel" data-id="'+esc(id)+'">Cancelar reserva</button>')+'</div><div class="list"><table><thead><tr><th>Mês / tipo</th><th>Valor</th><th>Situação</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(monthLabel(x.ref))+'<small class="entry-note">'+(x.kind==='aporte'?'Aporte':x.kind==='rendimento'?'Rendimento':x.extra?'Resgate livre':r.categorySeries?(x.part?'Resgate da parcela '+esc(x.part):'Resgate da despesa'):'Resgate da parcela')+'</small></td><td>'+money(x.v)+'</td><td>'+(x.date?esc(x.date.split('-').reverse().join('/')):'Previsto')+(x.kind==='resgate'?(x.date?'<br><button type="button" data-act="reservedReverse" data-id="'+esc(id)+'" data-m="'+esc(x.id)+'">Reverter</button>':'<br><button type="button" data-act="reservedWithdraw" data-id="'+esc(id)+'" data-m="'+esc(x.ref)+'" '+(!r.date?'disabled':'')+'>Confirmar</button>'):x.kind==='rendimento'?'<br><button type="button" data-act="reservedReverseYield" data-id="'+esc(id)+'" data-m="'+esc(x.id)+'">Reverter</button>':'')+'</td></tr>').join('')+'</tbody></table></div>';
 modal('Investimento vinculado',body,()=>true,'Fechar')
}
function reservedDeposit(id){
 let r=purchaseReserves().find(x=>x.id===id);if(!r)return;$('modal').close();
 modal('Aporte da compra',field('Valor reservado (R$)','capital',fmt(r.capital),'text','required')+field('Instituição','bank',r.bank)+field('Mês de referência','month',r.month,'month','required')+check('Aporte efetivado','done',!!r.date)+field('Data efetiva','date',r.date||now(),'date')+'<p class="muted">Se ainda não aplicou o dinheiro, deixe a caixa desmarcada.</p>',f=>update(()=>{
  let m=String(f.get('month')),v=cents(f.get('capital')),first=reservedFirstMonth(r);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||first&&m>first||v<=0||!Number.isSafeInteger(v))throw Error('Confira valor e mês do aporte.');
  guard(r.month);guardReservedMonth(m);let date=f.has('done')?(r.date&&f.get('date')===r.date?r.date:reservedDate(f.get('date'))):'';if(r.date)guard(investmentCashMonth(r.date));
  if((r.withdrawals?.length||r.yields?.length)&&(v!==r.capital||m!==r.month||date!==r.date))throw Error('Reverta os resgates e rendimentos antes de alterar um aporte com histórico.');
  if(r.categorySeries&&v!==r.capital)r.autoCapital=false;Object.assign(r,{capital:v,month:m,bank:String(f.get('bank')||'').trim(),date});validateReservedLedger(r)
 }))
}
function reservedCancel(id){let r=purchaseReserves().find(x=>x.id===id);if(!r||r.date||!confirm('Cancelar somente o investimento vinculado? A compra será mantida.'))return;$('modal').close();update(()=>{guard(r.month);db.purchaseReserves=db.purchaseReserves.filter(x=>x.id!==id)})}
function reservedWithdraw(id,ref,extra=false){
 let r=purchaseReserves().find(x=>x.id===id);if(!r?.date)return;let s=reservedSchedule(r),max=extra?s.free:s.rows.find(x=>x.kind==='resgate'&&!x.date&&x.ref===ref)?.v;
 if(!max)return;$('modal').close();
 modal(extra?'Resgatar saldo livre':'Confirmar resgate · '+monthLabel(ref)+(r.categorySeries&&categoryPlanLabel(categoryReservePlan(r),ref)?' · Parcela '+esc(categoryPlanLabel(categoryReservePlan(r),ref)):''),field('Valor líquido resgatado (R$)','v',fmt(max),'text','required')+field('Data efetiva','date',now(),'date','required')+'<p class="muted">Registre somente o dinheiro efetivamente resgatado. O pagamento da compra ou despesa é independente.</p>',f=>update(()=>{
  let date=reservedDate(f.get('date')),v=cents(f.get('v'));if(v<=0||v>max)throw Error('Informe um valor até '+money(max)+'.');
  let m=extra?investmentCashMonth(date):ref;guard(m);r.withdrawals??=[];if(!extra&&r.withdrawals.some(x=>!x.extra&&x.ref===ref))throw Error('Resgate já confirmado.');r.withdrawals.push({id:uid(),ref:m,v,date,extra});validateReservedLedger(r)
 }))
}
function reservedYield(id){
 let r=purchaseReserves().find(x=>x.id===id);if(!r?.date)return;$('modal').close();modal('Rendimento líquido',field('Rendimento líquido (R$; negativo se perda)','v','','text','required')+field('Data efetiva','date',now(),'date','required'),f=>update(()=>{let v=cents(f.get('v')),date=reservedDate(f.get('date'),false);if(!v)throw Error('Informe o rendimento ou a perda.');r.yields??=[];r.yields.push({id:uid(),v,date});validateReservedLedger(r)}))
}
function reservedReverse(id,xid,yieldRow=false){
 let r=purchaseReserves().find(x=>x.id===id),key=yieldRow?'yields':'withdrawals',x=r?.[key]?.find(x=>x.id===xid);if(!x||!confirm('Reverter esta movimentação?'))return;$('modal').close();update(()=>{guard(investmentCashMonth(x.date));if(x.ref)guard(x.ref);r[key]=r[key].filter(x=>x.id!==xid);validateReservedLedger(r)})
}
function reservedExcel(ms){
 let rows=[['Compra','Instituição','Referência','Movimentação','Valor (R$)','Situação','Data efetiva']];
 for(let r of purchaseReserves())for(let x of reservedSchedule(r).rows)if(ms.includes(x.ref)||x.date&&ms.includes(x.date.slice(0,7)))rows.push([reservedTitle(r),r.bank,x.ref,x.kind,x.v/100,x.date?'Realizado':'Previsto',x.date]);
 return rows
}

function reserveBalances(m){if(m<db.start)return {planned:0,effective:0};let planned=db.reserve.initial,effective=db.reserve.initial;for(let t=db.start;t<=m;t=shift(t,1)){let y=db.reserve.yields[t];planned+=rawCell(db.reserveId,t).v-rawCell(db.redemptionId,t).v+(y?.v||0);if(y?.done)effective+=y.v}
 for(const [k,x] of Object.entries(db.cells)){if(!x.done||!x.date||investmentCashMonth(x.date)>m||x.date.slice(0,7)<db.start&&k.split('|')[1]<db.start)continue;let id=k.split('|')[0];if(id===db.reserveId)effective+=x.v;if(id===db.redemptionId)effective-=x.v}return {planned,effective}}
function reserveSetup(){if(guarded(db.start))return;modal('Configurar reserva',field('Saldo da reserva no início do controle (R$)','initial',fmt(db.reserve.initial))+check('Somar reserva ao patrimônio dos ativos (não está cadastrada nos ativos manuais)','include',db.reserve.includeInAssets)+ '<p class="muted">O saldo inicial é independente do saldo disponível. Use a opção de soma apenas se a mesma reserva não estiver nos investimentos cadastrados manualmente.</p>',f=>update(()=>{guard(db.start);let initial=cents(f.get('initial'));if(initial<0)throw Error('Saldo inicial não pode ser negativo.');db.reserve.initial=initial;db.reserve.includeInAssets=f.has('include')}))}
function reserveYield(){let m=month,x=db.reserve.yields[m]||{v:0,done:false};if(guarded(m))return;modal('Rendimento da reserva · '+monthLabel(m),field('Rendimento líquido (R$; negativo se perda)','v',fmt(x.v))+check('Rendimento efetivamente incorporado','done',x.done),f=>update(()=>{guard(m);if(f.has('done')&&m>current)throw Error('Não confirme rendimento de mês futuro.');db.reserve.yields[m]={v:cents(f.get('v')),done:f.has('done')}}))}
function reservePanel(){let b=reserveBalances(month),x=db.reserve.yields[month];return `<div class="panel"><h2>Reserva financeira automática</h2><div class="tiles">${tile('Reserva efetiva',b.effective)}${tile('Reserva prevista',b.planned)}</div><div class="line">Aporte previsto<strong>${money(rawCell(db.reserveId,month).v)}</strong></div><div class="line">Resgate previsto<strong>${money(rawCell(db.redemptionId,month).v)}</strong></div><div class="line">Rendimento do mês<strong>${money(x?.v||0)} ${x?.done?'· Realizado':''}</strong></div><div class="actions"><button data-act="reserveSetup">Configurar reserva inicial</button><button data-act="reserveYield">Registrar rendimento</button></div><p class="muted">Somente movimentações confirmadas afetam a reserva efetiva. ${db.reserve.includeInAssets?'Reserva somada ao patrimônio.':'Reserva separada dos ativos manuais para evitar duplicidade.'}</p>${b.effective<0||b.planned<0?'<p class="danger">Reserva negativa: confira o saldo inicial e os resgates.</p>':''}</div>`}
function reserveForecastTable(ref=month){
 let y=Number(ref.slice(0,4)),rows=range(y).map((m,i)=>{
  let v=reserveBalances(m).planned;return '<tr data-total-month="'+m+'" '+(m===ref?'class="selected-month"':'')+'><th scope="row">'+fullMonths[i]+'</th><td class="'+style(v)+'">'+money(v)+'</td></tr>'
 }).join('');
 return overviewPanel('invest-reserve-table','Reserva prevista · '+y,'<div class="list"><table><thead><tr><th scope="col">Mês</th><th scope="col">Saldo previsto</th></tr></thead><tbody>'+rows+'</tbody></table></div>',collapsibleAmount(reserveBalances(ym(y,11)).planned),'annual-totals')
}
function investView(){let total=db.assets.reduce((s,a)=>s+a.balance,0)+(db.reserve.includeInAssets?reserveBalances(month).effective:0)+reservedTotal(month);return `<h1>Investimentos</h1>${monthNav(month)}<div class="tiles">${tile('Patrimônio investido (reservas + ativos selecionados)',total)}${tile('Saldo disponível efetivo · '+monthLabel(month),balances(month).a)}${tile('Patrimônio financeiro bruto',total+balances(month).a)}</div>${reservePanel()}${reserveForecastTable(month)}${reservedPanel()}<div class="toolbar"><button class="primary" data-act="asset">+ Investimento</button></div><div class="panel"><div class="list"><table><thead><tr><th>Ativo</th><th>Instituição</th><th>Capital informado</th><th>Saldo atualizado</th><th>Data</th><th></th></tr></thead><tbody>${db.assets.map(a=>`<tr><td>${esc(a.name)}</td><td>${esc(a.bank)}</td><td>${money(a.capital)}</td><td>${money(a.balance)}</td><td>${esc(a.date)}</td><td><button data-act="asset" data-id="${a.id}">Atualizar</button> <button data-act="assetHistory" data-id="${a.id}">Histórico</button></td></tr>`).join('')||'<tr><td colspan="6">Nenhum investimento cadastrado.</td></tr>'}</tbody></table></div></div><p class="muted">Não registre a mesma reserva em ativos manuais.</p>`}function editAsset(id){let a=db.assets.find(x=>x.id===id)||{id:uid(),name:'',bank:'',capital:0,balance:0,date:now(),history:[]};modal(id?'Atualizar investimento':'Novo investimento',field('Ativo','name',a.name,'text','required')+field('Instituição','bank',a.bank)+field('Capital líquido aportado (R$)','capital',fmt(a.capital))+field('Saldo atualizado (R$)','balance',fmt(a.balance))+field('Data da posição','date',a.date,'date','required'),f=>update(()=>{let name=f.get('name').trim(),capital=cents(f.get('capital')),balance=cents(f.get('balance')),date=f.get('date');if(!name||balance<0||!date||date>now()||id&&date<a.date)throw Error('Dados inválidos ou anteriores à última posição.');let next={...a,name,capital,balance,date,bank:f.get('bank'),history:[...(a.history||[]),{date,capital,balance}]};if(id)db.assets=db.assets.map(x=>x.id===id?next:x);else db.assets.push(next)}))}function assetHistory(id){let a=db.assets.find(x=>x.id===id);modal('Histórico · '+esc(a.name),`<div class="list"><table><tr><th>Data</th><th>Capital</th><th>Saldo</th></tr>${a.history.map(x=>`<tr><td>${esc(x.date)}</td><td>${money(x.capital)}</td><td>${money(x.balance)}</td></tr>`).join('')}</table></div>`,()=>true)}function overviewAnalysisPanels(){
 let ms=range(year),vals=ms.map(m=>plan(m)),max=Math.max(1,...vals.map(Math.abs));
 let monthly=ms.map((m,i)=>`<div class="line"><span>${months[i]}</span><div style="flex:1;background:var(--line);border-radius:5px;overflow:hidden;height:12px"><div style="width:${Math.abs(vals[i])/max*100}%;height:100%;background:var(--${vals[i]<0?'red':'accent'})"></div></div><strong class="${style(vals[i])}">${money(vals[i])}</strong></div>`).join('');
 return overviewPanel('result','Resultado mensal previsto',monthly)
}function settings(){return `<h1>Configurações</h1><div class="panel"><h2>Aparência</h2><button data-act="theme" aria-label="Alternar tema">◐ Tema</button></div><div class="panel"><h2>Atualização do aplicativo</h2><p>Versão instalada: <strong>${APP_VERSION}</strong></p><button data-act="updateApp" class="primary">↻ Atualizar aplicativo</button></div><div class="panel"><h2>Categorias</h2><button data-act="category">+ Categoria</button>${categorySettingsList()}</div><div class="panel"><h2>Cartões</h2><button data-act="card">+ Cartão</button>${db.cards.map(c=>`<div class="line">${esc(c.name)} <button data-act="card" data-id="${c.id}">Renomear</button></div>`).join('')}<div class="line"><span>Final do cartão C6 Linda<br><strong>${wifeCardFinal()?'•••• '+esc(wifeCardFinal()):'Não cadastrado'}</strong></span><button data-act="wifeCardFinal">${wifeCardFinal()?'Alterar':'Cadastrar'}</button></div><p class="muted">Somente compras desse cartão serão importadas pelo CSV.</p></div>${inboxSettingsPanel()}${cloudBackupPanel()}<div class="panel"><h2>Dados e exportação</h2><div class="actions"><button data-act="export">Exportar Excel · ${year}</button></div></div><div class="panel"><h2>Backup e restauração</h2><p>Salve uma cópia completa dos lançamentos no iCloud Drive pelo menu Compartilhar → Salvar em Arquivos. O arquivo JSON não tem senha; mantenha-o em pasta privada.</p><div class="actions"><button class="primary" data-act="backupCloud">Salvar backup no iCloud Drive</button><button data-act="backup">Baixar backup JSON</button><button data-act="restore">Restaurar backup</button></div><p class="muted">Salvamento manual. Confira o arquivo no iCloud Drive após compartilhar. As chaves de integração deste dispositivo não fazem parte do backup.</p><div style="margin-top:12px"><label for="restoreFile">Selecionar arquivo de dados (JSON ou TXT)</label><input id="restoreFile" type="file" accept=".json,.txt,application/json,text/plain" style="display:block;width:100%;margin:8px 0"><small>Se o iPhone não abrir o seletor de arquivos, cole o conteúdo do backup abaixo.</small><textarea id="restoreText" rows="3" style="width:100%;margin:8px 0" placeholder="Cole aqui o conteúdo do arquivo JSON"></textarea><button data-act="restoreText">Carregar dados colados</button><button data-act="previousBackup">Recuperar cópia anterior à última importação</button></div><p class="muted">Dados locais: faça backups periódicos.</p></div>`}function editCategory(id){let c=db.cats.find(c=>c.id===id);modal(c?'Editar categoria':'Nova categoria',field('Nome','name',c?.name||'','text','required')+(c?'':sel('Grupo','g',Object.entries(groups),'fixed')),f=>update(()=>{let name=f.get('name').trim();if(!name)throw Error('Informe um nome.');if((c&&[db.lindaId,db.reserveId,db.redemptionId,db.cashId,db.maeId,db.gabyId].includes(c.id)&&c.name!==name)||(!c||c.id!==db.cashId)&&name.toLowerCase()==='dinheiro')throw Error('Categoria vinculada ao controle automático; mantenha o nome.');if(c)c.name=name;else db.cats.push({id:uid(),name,g:f.get('g')})}))}function editCard(id){let c=db.cards.find(c=>c.id===id);modal(c?'Renomear cartão':'Novo cartão',field('Nome','name',c?.name||'','text','required'),f=>update(()=>{let name=f.get('name').trim();if(!name||db.cards.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Nome inválido ou duplicado.');if(c)c.name=name;else db.cards.push({id:uid(),name})}))}function editInitial(){modal('Saldo inicial',field('Primeiro mês','start',db.start,'month','required')+field('Saldo disponível consolidado (R$)','initial',fmt(db.initial)),f=>update(()=>{guard(db.start);let start=f.get('start');if(!start)throw Error('Informe o mês.');if(start>db.start&&(Object.keys(db.cells).some(k=>k.split('|')[1]<start)||db.purchases.some(p=>p.start<start)||db.directEntries.some(r=>r.m<start||r.date&&r.date.slice(0,7)<start)||categoryRows().some(r=>r.m<start||r.date&&r.date.slice(0,7)<start)||purchaseReserves().some(r=>r.categorySeries&&(r.month<start||reservedEvents(r).some(x=>x.date&&x.date.slice(0,7)<start)))||receiptMonths().some(m=>m<start)||Object.keys(db.sharedManualExpenses||{}).some(m=>m<start&&manualSharedExpenses(m).length)))throw Error('Já existem dados anteriores ao novo início.');db.start=start;db.initial=cents(f.get('initial'));month=start;year=Number(start.slice(0,4))}))}
function backupFileData(data,date=new Date()){let stamp=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')+'_'+[date.getHours(),date.getMinutes(),date.getSeconds()].map(n=>String(n).padStart(2,'0')).join('-');return {name:'Minhas_Financas_'+stamp+'.json',blob:new Blob([JSON.stringify(data,null,2)],{type:'application/json'})}}
async function shareBackup(){try{let b=backupFileData(db),file=typeof File==='function'?new File([b.blob],b.name,{type:'application/json'}):null,data=file?{files:[file]}:null,can=false;try{can=!!(data&&navigator.share&&navigator.canShare?.(data))}catch{}if(can){try{await navigator.share(data);$('notice').textContent='Compartilhamento concluído. Confira o arquivo no iCloud Drive.';return}catch(e){if(e.name==='AbortError'){$('notice').textContent='Compartilhamento cancelado.';return}}}download(b.blob,b.name);$('notice').textContent='Backup gerado. Mova o arquivo baixado para o iCloud Drive pelo app Arquivos.'}catch(e){alert('Não foi possível gerar o backup: '+e.message)}}
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}function exportX(){let ms=range(year),val=fn=>ms.map(m=>fn(m)/100),rows=[['Descrição',...ms.map(monthLabel)],['Saldo inicial efetivo',...val(m=>balances(m).ai)]];for(let [g,n] of Object.entries(groups)){rows.push([n,...val(m=>sumGroup(g,m))]);for(let c of activeCats().filter(c=>c.g===g))rows.push([c.name,...val(m=>overviewCell(c.id,m).v)]);}rows.push(['Total cartões',...val(m=>db.cards.reduce((s,c)=>s+cardTotal(c.id,m),0))]);for(let c of db.cards)rows.push([c.name,...val(m=>cardTotal(c.id,m))]);rows.push(['Resultado mensal',...val(plan)],['Saldo efetivo',...val(m=>balances(m).a)]);let er=[['Mês da fatura / referência','Cartão ou forma','Descrição','Parcela','Valor','Categoria','Realizado','Data efetiva']];for(let m of ms)for(let p of entries(m))er.push([m,db.cards.find(c=>c.id===p.card)?.name,p.desc,p.part,p.v/100,'',pay(p.card,m).done?'Sim':'Não',pay(p.card,m).date]);for(let m of ms)for(let p of directRows(m))er.push([m,methods[p.method],p.desc,'',p.v/100,db.cats.find(c=>c.id===p.cat)?.name,p.done?'Sim':'Não',p.date]);for(let m of ms)for(let p of categoryRows(m))er.push([m,'Categoria',p.desc,categoryParcelLabel(p),p.v/100,db.cats.find(c=>c.id===p.cat)?.name,p.done?'Sim':'Não',p.date||'']);let ir=[['Ativo','Instituição','Capital','Saldo','Data'],...db.assets.map(a=>[a.name,a.bank,a.capital/100,a.balance/100,a.date])],sr=[['Mês','Descrição','Valor','Realizado','Data efetiva'],...ms.flatMap(m=>[...db.cats.map(c=>{let x=cell(c.id,m);return [m,c.name,x.v/100,x.done?'Sim':'Não',x.date]}),...db.cards.map(c=>{let x=pay(c.id,m);return [m,c.name,cardTotal(c.id,m)/100,x.done?'Sim':'Não',x.date]})])];download(makeXlsx([['Visão Geral',rows],['Lançamentos',er],['Investimentos',ir],['Compras reservadas',reservedExcel(ms)],['Pagamentos',sr],['Despesas Compartilhadas',sharedSheet(ms)],['Recebimentos Linda',[['Referência','Valor','Data efetiva'],...receiptMonths().filter(m=>m.startsWith(String(year))).flatMap(m=>receipts(m).map(r=>[m,r.v/100,r.date]))]],['Reserva',[['Mês','Saldo previsto','Saldo efetivo','Rendimento'],...ms.map(m=>[m,reserveBalances(m).planned/100,reserveBalances(m).effective/100,(db.reserve.yields[m]?.v||0)/100])]]]),`Minhas_Financas_${year}.xlsx`)}
function shareFields(share=0){let fixed=typeof share==='object'&&share!==null;return `<fieldset class="share-fields"><legend>Rateio com a esposa</legend>${check('Despesa compartilhada','shared',fixed?share.amount>0:share>0)}${sel('Tipo de rateio','shareType',[['pct','Percentual'],['amount','Valor em reais']],fixed?'amount':'pct')}${field('Percentual da esposa (%)','share',fixed?50:share?share/100:50,'number','min="0" max="100" step="0.01"')}${field('Valor da esposa por lançamento/parcela (R$)','shareAmount',fixed?fmt(share.amount):'')}<small>O valor integral permanece no planejamento. O rateio por valor aplica-se a cada parcela.</small></fieldset>`}
function readShare(f,force=false){if(!force&&!f.has('shared'))return 0;if(f.get('shareType')==='amount'){let amount=cents(f.get('shareAmount'));if(amount<0)throw Error('Informe valor de rateio não negativo.');return amount?{amount}:0}let v=Number(f.get('share')),bp=Math.round(v*100);if(!Number.isFinite(v)||bp<0||bp>10000)throw Error('Informe um percentual entre 0 e 100.');return bp;}
function wifeAmount(v,share){return typeof share==='object'&&share!==null?Math.min(v,share.amount):Math.round(v*(share||0)/10000)}
function manualSharedExpenses(m){let list=db.sharedManualExpenses?.[m];return Array.isArray(list)?list:[]}
function readManualSharedRate(v,kind,pct,amount){
 if(!Number.isSafeInteger(v)||v<=0)throw Error('Informe um valor total positivo.');
 let share;if(kind==='total')share=10000;
 else if(kind==='pct'){let raw=Number(pct),bp=Math.round(raw*100);if(!Number.isFinite(raw)||raw<=0||raw>100||bp<=0||bp>10000)throw Error('Informe um percentual entre 0,01 e 100.');share=bp}
 else if(kind==='amount'){let value=cents(amount);if(!Number.isSafeInteger(value)||value<=0||value>v)throw Error('Informe um valor a receber positivo, de até o valor total da despesa.');share={amount:value}}
 else throw Error('Tipo de rateio inválido.');
 if(wifeAmount(v,share)<=0)throw Error('O valor a receber deve ser positivo.');
 return share
}
function manualSharedForm(ref,a){
 let kind=a?.rateType||'total',pct=kind==='pct'&&typeof a.share==='number'?a.share/100:50,amount=kind==='amount'&&typeof a.share==='object'?fmt(a.share.amount):'';
 return '<div data-shared-manual><p class="muted">Mês de referência: <strong>'+esc(monthLabel(ref))+'</strong></p>'+
 field('Valor total (R$)','v',a?fmt(a.v):'','text','required')+
 field('Descrição','desc',a?.desc||'','text','required')+
 sel('Tipo de rateio','shareType',[['total','Valor total'],['pct','Percentual'],['amount','Valor em reais']],kind)+
 '<div data-manual-rate="pct" '+(kind==='pct'?'':'hidden')+'>'+field('Percentual da Linda (%)','share',pct,'number','min="0.01" max="100" step="0.01" '+(kind==='pct'?'required':'disabled'))+'</div>'+
 '<div data-manual-rate="amount" '+(kind==='amount'?'':'hidden')+'>'+field('Parte da Linda (R$)','shareAmount',amount,'text',kind==='amount'?'required':'disabled')+'</div>'+
 '<div class="line manual-shared-preview"><strong>Valor a receber</strong><strong class="pos" data-manual-preview aria-live="polite">'+money(a?wifeAmount(a.v,a.share):0)+'</strong></div>'+
 '<p class="muted">O rateio será incluído no demonstrativo e na receita Linda ❤️. Não gera lançamento de cartão nem altera os saldos bancários.</p></div>'
}
function syncManualSharedForm(form){
 if(!form?.querySelector('[data-shared-manual]'))return;
 let kind=form.elements.shareType.value;
 for(let group of form.querySelectorAll('[data-manual-rate]')){let active=group.dataset.manualRate===kind;group.hidden=!active;for(let control of group.querySelectorAll('input')){control.disabled=!active;control.required=active}}
 let preview=form.querySelector('[data-manual-preview]'),v=0;
 try{v=cents(form.elements.v.value);preview.textContent=v>0?money(wifeAmount(v,readManualSharedRate(v,kind,form.elements.share.value,form.elements.shareAmount.value))):money(0)}catch{preview.textContent='—'}
}
function editManualSharedExpense(id='',ref=month){
 if(guarded(ref))return;
 let a=id?manualSharedExpenses(ref).find(x=>x.id===id):null;if(id&&!a)return;
 modal(a?'Editar despesa compartilhada':'Nova despesa compartilhada',manualSharedForm(ref,a),f=>update(()=>{
  guard(ref);
  let desc=String(f.get('desc')??'').trim(),v=cents(f.get('v')),rateType=f.get('shareType');
  if(!desc)throw Error('Informe a descrição.');
  let share=readManualSharedRate(v,rateType,f.get('share'),f.get('shareAmount'));
  let record={id:id||uid(),desc,v,rateType,share},list=manualSharedExpenses(ref);
  if(id){let index=list.findIndex(x=>x.id===id);if(index<0)throw Error('Despesa não encontrada.');list[index]=record}
  else (db.sharedManualExpenses??={})[ref]=[...list,record]
 }));
 syncManualSharedForm($('dialogForm'))
}
function deleteManualSharedExpense(id,ref=month){
 if(guarded(ref)||!manualSharedExpenses(ref).some(x=>x.id===id)||!confirm('Excluir esta despesa compartilhada?'))return false;
 return update(()=>{guard(ref);db.sharedManualExpenses[ref]=manualSharedExpenses(ref).filter(x=>x.id!==id)})
}
function adjustmentPart(a){return typeof a.part==='string'&&/^\d+\/\d+$/.test(a.part)?a.part:''}
function isFullLindaPurchase(p){return p.importOrigin==='c6-linda-csv'&&p.wifeCard&&p.share===10000}
function isFullLindaRefund(p){return isFullLindaPurchase(p)&&p.v<0}
function sharedRows(m){let rows=[];for(let c of db.cats.filter(c=>['fixed','variable'].includes(c.g))){let x=rawCell(c.id,m);if(x.v>0&&x.share)rows.push({desc:c.name,source:groups[c.g],part:'',v:x.v,share:x.share});}for(let p of entries(m))if(p.share&&(p.v>0||isFullLindaRefund(p)))rows.push({desc:p.desc,source:db.cards.find(c=>c.id===p.card)?.name||'Cartão',part:p.part,v:p.v,share:p.share,purchaseDate:p.purchaseDate,importedLinda:p.importOrigin==='c6-linda-csv',isRefund:isFullLindaRefund(p)});for(const r of directRows(m))if(r.share&&r.v>0)rows.push({desc:r.desc,source:methods[r.method],part:'',v:r.v,share:r.share});for(const r of categoryRows(m))if(categoryExpense(r.cat)&&r.v>0&&r.share)rows.push({desc:r.desc,source:'Categoria',part:categoryParcelLabel(r),v:r.v,share:r.share});for(const r of manualSharedExpenses(m))if(r.v>0&&r.share)rows.push({manualId:r.id,desc:r.desc,source:'Despesa sem cartão',part:'',v:r.v,share:r.share});return rows.map(r=>{let wife=wifeAmount(r.v,r.share);return {...r,wife,mine:r.v-wife}}).concat((db.sharedAdjustments?.[m]||[]).filter(a=>!isRoundingAdjustment(a)).map(a=>({id:a.id,desc:a.desc,source:a.amount<0?'Ajuste':'Abatimento',part:adjustmentPart(a),v:0,share:0,wife:-a.amount,mine:a.amount})))}
function sharedTotals(m){let rows=sharedRows(m),total=rows.reduce((a,r)=>a+r.v,0),wife=rows.reduce((a,r)=>a+r.wife,0),received=legacyClosed(m)?db.sharedReceipts?.[m]||0:receiptTotal(m);return {rows,total,wife,mine:total-wife,received,remaining:wife-received}}
function pct(bp){if(typeof bp==='object')return 'Valor fixo';return (bp/100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%'}
function syncAdjustmentForm(form){
 let fields=form?.querySelector('[data-adjustment-part]');if(!fields)return;
 let active=form.elements.adjustmentKind.value==='part';fields.hidden=!active;
 for(let c of fields.querySelectorAll('input,select'))c.disabled=!active;
 form.elements.adjustmentCount.required=active;
}
function editAdjustment(id='',ref=month){
 if(guarded(ref))return;
 let a=id?(db.sharedAdjustments?.[ref]||[]).find(x=>x.id===id):null;if(id&&!a)return;
 let part=a&&adjustmentPart(a),body=field('Descrição','desc',a?.desc||'','text','required')+field(part?'Valor desta parcela (R$)':'Valor a descontar (R$)','amount',a?fmt(a.amount):'','text','required');
 if(part)body+='<p class="muted">Parcela '+esc(part)+'. A alteração será aplicada somente a esta parcela.</p>';
 else body+=sel('Tipo','adjustmentKind',[['one','Único'],['part','Parcelado']],'one')+'<div data-adjustment-part hidden>'+field('Número de parcelas','adjustmentCount','','number','min="2" max="600" step="1" disabled')+sel('Valor informado','adjustmentValueMode',[['total','Valor total'],['unit','Valor de cada parcela']],'total')+'</div>';
 modal(a?'Editar abatimento':'Novo abatimento',body,f=>update(()=>{
  guard(ref);let desc=String(f.get('desc')??'').trim(),amount=Math.abs(cents(f.get('amount')));
  if(!desc||!amount)throw Error('Informe descrição e valor.');
  if(isRoundingAdjustment({desc}))throw Error('Esta descrição é reservada ao ajuste de arredondamento antigo.');
  let kind=part?'one':f.get('adjustmentKind'),n=kind==='part'?Number(f.get('adjustmentCount')):1;
  if(!['one','part'].includes(kind)||kind==='part'&&(!Number.isInteger(n)||n<2||n>600))throw Error('Informe o número de parcelas, entre 2 e 600.');
  let amounts=adjustmentAmounts(amount,n,kind==='part'?f.get('adjustmentValueMode'):'total');
  let refs=amounts.map((v,i)=>shift(ref,i));for(let m of refs)guard(m);
  if(a&&part){Object.assign(a,{desc,amount});return}
  let seriesId=n>1?uid():'';
  for(let i=0;i<n;i++){
   let m=refs[i],list=(db.sharedAdjustments??={})[m]??=[],record={id:i===0&&a?a.id:uid(),desc,amount:amounts[i],...(n>1?{seriesId,part:(i+1)+'/'+n}:{})};
   if(i===0&&a){let j=list.findIndex(x=>x.id===a.id);if(j<0)throw Error('Abatimento não encontrado.');list[j]=record}else list.push(record)
  }
 }));
 syncAdjustmentForm($('dialogForm'))
}
function deleteAdjustment(id,ref=month){
 let a=(db.sharedAdjustments?.[ref]||[]).find(x=>x.id===id);if(!a||guarded(ref)||!confirm(adjustmentPart(a)?'Excluir somente a parcela '+adjustmentPart(a)+' deste abatimento?':'Excluir abatimento?'))return false;
 return update(()=>{guard(ref);db.sharedAdjustments[ref]=db.sharedAdjustments[ref].filter(x=>x.id!==id)})
}
function c6WifeForecast(ref){return [1,2].map(n=>{let m=shift(ref,n);return {m,v:entries(m).filter(p=>p.kind==='part'&&p.wifeCard&&isC6(p.card)&&p.share).reduce((a,p)=>a+wifeAmount(p.v,p.share),0)}})}
function fullMonthLabel(ref,separator=' de '){return fullMonths[Number(ref.slice(5))-1]+separator+ref.slice(0,4)}
function monthlyPdfTitle(ref){return 'Demonstrativo Mensal - '+fullMonths[Number(ref.slice(5))-1]+'/'+ref.slice(2,4)}
function sharedPdfGroups(t){
 let groups=[{label:'Lançamentos manuais e demais',rows:[],kind:'manual'},{label:'Compras Cartão C6 Linda ❤️',rows:[],kind:'imported'},{label:'Abatimentos',rows:[],kind:'abatement'}];
 for(let r of t.rows)groups[r.source==='Abatimento'&&r.wife<0?2:r.importedLinda?1:0].rows.push(r);
 // Only the PDF's imported section is sorted; undated rows and same-date ties retain their original order.
 const dateKey=r=>simValidDate(r.purchaseDate)?r.purchaseDate:'';
 groups[1].rows.sort((a,b)=>{let x=dateKey(a),y=dateKey(b);return x<y?1:x>y?-1:0});
 return groups.filter(g=>g.rows.length).map(g=>({...g,subtotal:g.rows.reduce((sum,r)=>sum+(r.wife||0),0)}))
}
function sharedAbatementTotal(t){return t.rows.filter(r=>r.source==='Abatimento'&&r.wife<0).reduce((sum,r)=>sum+r.wife,0)}
function buildSharedPdf(t,ref,title='Demonstrativo Mensal',forecast=[]){
 // PDF ASCII, texto WinAnsi em hexadecimal: offsets e comprimentos em bytes são exatos.
 const hex=v=>Array.from(String(v??'').normalize('NFC').replace(/\s+/g,' '),c=>{let n=c.codePointAt(0);if(n===0x2013||n===0x2014)n=45;else if(n===0x2019||n===0x2018)n=39;else if(n===0x201c||n===0x201d)n=34;else if(n<32||n>255||n>=127&&n<160)n=63;return n.toString(16).padStart(2,'0')}).join('').toUpperCase();
 const width=(v,size)=>Array.from(String(v)).reduce((n,c)=>n+(/[ilI.,:;!|']/u.test(c)?.31:/[MW@%&]/u.test(c)?1.02:/\s/u.test(c)?.31:/[A-Z0-9]/u.test(c)?.72:.66),0)*size;
 function wrap(v,max,size){let out=[],line='';for(let word of String(v??'').normalize('NFC').replace(/\s+/g,' ').trim().split(' ')){if(!word)continue;if(line&&width(line+' '+word,size)<=max){line+=' '+word;continue}if(line){out.push(line);line=''}for(let c of word){if(line&&width(line+c,size)>max){out.push(line);line=''}line+=c}}if(line)out.push(line);return out.length?out:['']}
 const W=595,H=842,left=43,right=552,valueX=540,pages=[];let partX=363;
 let ops=[],y=0,isShared=title==='Demonstrativo Mensal',bodySize=isShared?15:11,sectionSize=isShared?17:13,footerSize=isShared?13:9;
 if(isShared){let widestValue=width('Valor',bodySize),widestPart=width('Parcela',bodySize);for(let r of t.rows){if(r.wife!==null)widestValue=Math.max(widestValue,width(money(r.wife),bodySize));widestPart=Math.max(widestPart,width(displayPart(r.part),bodySize))}partX=Math.min(partX,valueX-widestValue-widestPart-12)}
 const text=(v,x,yy,size=11,bold=false,color='0.12 0.17 0.18')=>ops.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+color+' rg 1 0 0 1 '+x.toFixed(2)+' '+yy.toFixed(2)+' Tm <'+hex(v)+'> Tj ET');
 const aligned=(v,x,yy,size=11,bold=false,color='0.12 0.17 0.18')=>text(v,x-width(v,size),yy,size,bold,color);
 const rule=yy=>ops.push('0.80 0.85 0.84 RG 0.5 w '+left+' '+yy+' m '+right+' '+yy+' l S');
 const rect=(x,yy,w,h,color)=>ops.push(color+' rg '+x+' '+yy+' '+w+' '+h+' re f');
 function totalBox(yy){rect(left,yy-(isShared?14:12),right-left,isShared?39:31,'0.90 0.95 0.93');text('Total a pagar',left+9,yy,sectionSize,true);aligned(money(t.wife),valueX,yy,sectionSize,true)}
 const cardGap=10,cardWidth=(right-left-cardGap)/2;
 function summaryCard(x,top,label,v,fill,ink,large=false){let h=large?70:54,labelSize=Math.min(bodySize+(large?4:0),(cardWidth-20)/Math.max(1,width(label,1))),amount=money(v),amountSize=Math.min(sectionSize+(large?4:0),(cardWidth-20)/Math.max(1,width(amount,1)));rect(x,top-h,cardWidth,h,fill);text(label,x+10,top-(large?23:19),labelSize,true,ink);text(amount,x+10,top-(large?51:40),amountSize,true,ink)}
 function sharedTotalBoxes(){summaryCard(left,774,'Valor total a pagar',t.wife,'0.89 0.95 0.92','0.086 0.306 0.271',true);summaryCard(left+cardWidth+cardGap,774,'Total dos abatimentos',sharedAbatementTotal(t),'0.988 0.91 0.91','0.72 0.16 0.18',true)}
 // The two forecast cards belong on the first page beneath the totals.
 function sharedForecastBoxes(top){
  rect(left,top-29,right-left,29,'0.933 0.898 0.980');text('Compras parceladas futuras - C6 Linda',left+9,top-20,sectionSize,true,'0.376 0.267 0.529');
  let cardTop=top-35;for(let [i,item] of forecast.entries()){if(i>0&&i%2===0)cardTop-=64;summaryCard(left+(i%2)*(cardWidth+cardGap),cardTop,fullMonthLabel(item.m,'/'),item.v,'0.956 0.937 0.984','0.376 0.267 0.529')}
  return cardTop-54
 }
 function newPage(withTable=true){if(ops.length)finishPage();ops=[];let first=pages.length===0,headerY=isShared?737:716,heading=isShared?monthlyPdfTitle(ref):title,headingSize=isShared?27:Math.min(23,(right-left)/width(heading,1));text(heading,left,788,headingSize,true,'0.086 0.306 0.271');if(!isShared)text('Demonstrativo mensal - '+monthLabel(ref),left,763,12);if(isShared&&first){sharedTotalBoxes();headerY=forecast.length?sharedForecastBoxes(694)-44:665}if(withTable){rect(left,headerY,right-left,isShared?34:27,'0.90 0.95 0.93');let headerTextY=headerY+(isShared?10:9);text('Descrição',left+9,headerTextY,bodySize,true);text('Parcela',partX,headerTextY,bodySize,true);aligned('Valor',valueX,headerTextY,bodySize,true);y=headerY-(isShared?22:17)}else y=isShared?754:729}
 function finishPage(){rule(52);text('Minhas Finanças',left,isShared?32:35,footerSize);aligned('Página '+(pages.length+1),right,isShared?32:35,footerSize);pages.push(ops.join('\n')+'\n')}
 newPage();
 function groupHeader(g,continued=false){
  let fill=g.kind==='abatement'?'0.988 0.91 0.91':g.kind==='imported'?'0.91 0.94 0.98':'0.90 0.95 0.93',ink=g.kind==='abatement'?'0.72 0.16 0.18':g.kind==='imported'?'0.19 0.31 0.47':'0.086 0.306 0.271';
  let label=g.label+(continued?' (continuação)':''),limit=right-left-20,size=Math.min(bodySize,limit/Math.max(1,width(label,1)));
  rect(left,y-6,right-left,22,fill);
  if(g.kind==='imported'){
   // Helvetica WinAnsi cannot render emoji. Draw the red heart as vector artwork
   // at the exact Helvetica-Bold advance of 'Compras Cartão C6 Linda'.
   const name='Compras Cartão C6 Linda',x=left+9,h=size*.85,hx=x+size*12.28+size*.25,hy=y-1;
   text(name,x,y,size,true,ink);
   ops.push('/Span << /ActualText <FEFF2764FE0F> >> BDC','q '+h.toFixed(3)+' 0 0 '+h.toFixed(3)+' '+hx.toFixed(3)+' '+hy.toFixed(3)+' cm','0.84 0.16 0.23 rg','0.5 0.04 m 0.39 0.17 0.02 0.39 0.02 0.66 c 0.02 0.97 0.34 1.04 0.5 0.79 c 0.66 1.04 0.98 0.97 0.98 0.66 c 0.98 0.39 0.61 0.17 0.5 0.04 c h f','Q','EMC');
   if(continued)text('(continuação)',hx+h+size*.3,y,size,true,ink)
  }else text(label,left+9,y,size,true,ink);
  y-=25
 }
 function groupSubtotal(g){if(y<83){newPage();groupHeader(g,true)}let fill=g.kind==='abatement'?'0.988 0.91 0.91':g.kind==='imported'?'0.91 0.94 0.98':'0.90 0.95 0.93',ink=g.kind==='abatement'?'0.72 0.16 0.18':g.kind==='imported'?'0.19 0.31 0.47':'0.086 0.306 0.271';rect(left,y-6,right-left,22,fill);text('Subtotal',left+9,y,bodySize,true,ink);aligned(money(g.subtotal),valueX,y,bodySize,true,ink);y-=29}
 function drawRow(r,g=null){
  let color=isShared&&r.isRefund?'0.06 0.43 0.24':isShared&&r.source==='Abatimento'&&r.wife<0?'0.72 0.16 0.18':'0.12 0.17 0.18',lines=wrap(r.desc,partX-left-24,bodySize),first=true;
  for(let i=0;i<lines.length;i++){if(y<83){newPage();if(g)groupHeader(g,true)}text(lines[i],left+9,y,bodySize,false,color);if(first){text(displayPart(r.part),partX,y,bodySize,false,color);if(r.wife!==null)aligned(money(r.wife),valueX,y,bodySize,false,color);first=false}y-=isShared?21:15}rule(y+(isShared?10:5));y-=isShared?5:11
 }
 if(isShared&&t.rows.length){
  for(let g of sharedPdfGroups(t)){if(y<108)newPage();groupHeader(g);for(let [i,r] of g.rows.entries()){if(i===g.rows.length-1&&y<114){newPage();groupHeader(g,true)}drawRow(r,g)}groupSubtotal(g)}
 }else{for(let r of (t.rows.length?t.rows:[{desc:'Nenhuma despesa compartilhada.',part:'',wife:null}]))drawRow(r)}
 if(!isShared){if(y<100)newPage(false);totalBox(y)}
 if(forecast.length&&!isShared){let spacing=25;y-=51;if(y<100+forecast.length*spacing)newPage(false);rect(left,y-9,right-left,27,'0.933 0.898 0.980');text('Compras parceladas futuras - C6 Linda',left+9,y,sectionSize,true,'0.376 0.267 0.529');y-=30;for(let item of forecast){text(fullMonthLabel(item.m,'/'),left+9,y,bodySize);aligned(money(item.v),valueX,y,bodySize,true);rule(y-8);y-=spacing}}finishPage();
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const kids=[];for(let stream of pages){let pageId=objects.length+1,streamId=pageId+1;kids.push(pageId+' 0 R');objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamId+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')}
 objects[1]='<< /Type /Pages /Count '+pages.length+' /Kids ['+kids.join(' ')+'] >>';
 let out='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(out.length);out+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n'}
 let xref=out.length;out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return out
}
function offerSharedPdf(blob,name,auto){let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.textContent='Baixar PDF';a.className='primary';let notice=$('notice');notice.textContent='PDF gerado. ';notice.appendChild(a);let preview=document.createElement('a');preview.href=url;preview.target='_blank';preview.rel='noopener';preview.textContent='Abrir PDF';notice.append(' · ',preview);if(auto)a.click();setTimeout(()=>URL.revokeObjectURL(url),300000)}
function sharedPdfFilename(ref,person=''){return person?'Compras_'+person+'_'+ref+'.pdf':'Demonstrativo '+months[Number(ref.slice(5))-1]+'-'+ref.slice(2,4)+'.pdf'}
async function saveSharedPdf(person=''){try{let t=person?thirdTotals(person,month):sharedTotals(month),title=person?'Compras para '+thirdName(person):'Demonstrativo Mensal',name=sharedPdfFilename(month,person),report=person?{rows:[...t.rows.map(r=>({...r,wife:r.v})),...(t.manualRemaining?[{...manualLabel(person,month),wife:t.manualRemaining}]:[])],wife:t.total}:t,blob=new Blob([buildSharedPdf(report,month,title,person?[]:c6WifeForecast(month))],{type:'application/pdf'});let file=typeof File==='function'?new File([blob],name,{type:'application/pdf'}):null;let data=file?{files:[file],title}:null;let can=false;try{can=!!(data&&navigator.share&&navigator.canShare?.(data))}catch{}if(can){try{await navigator.share(data);$('notice').textContent='PDF gerado.'}catch(e){if(e.name==='AbortError'){$('notice').textContent='Compartilhamento cancelado.';return}offerSharedPdf(blob,name,false)}return}offerSharedPdf(blob,name,true)}catch(e){alert('Não foi possível gerar o PDF: '+e.message)}}
function printReport(t){return `<section class="print-only print-report"><h1>${esc(monthlyPdfTitle(month))}</h1><div class="print-card-grid"><div class="print-summary-card print-summary-total"><strong>Valor total a pagar</strong><b>${money(t.wife)}</b></div><div class="print-summary-card print-summary-abatements"><strong>Total dos abatimentos</strong><b>${money(sharedAbatementTotal(t))}</b></div></div><div class="print-future-group"><h2 class="print-future-heading">Compras parceladas futuras — C6 Linda</h2><div class="print-card-grid">${c6WifeForecast(month).map(r=>`<div class="print-summary-card print-summary-future"><strong>${esc(fullMonthLabel(r.m,'/'))}</strong><b>${money(r.v)}</b></div>`).join('')}</div></div><table><thead><tr><th>Descrição</th><th>Parcela</th><th>Valor</th></tr></thead><tbody>${sharedPdfGroups(t).map(g=>`<tr class="print-pdf-group print-pdf-${g.kind}"><th colspan="3">${esc(g.label)}</th></tr>`+g.rows.map(r=>`<tr${r.isRefund?' style="color:#106e3d"':r.source==='Abatimento'&&r.wife<0?' class="print-abatement"':''}><td>${esc(r.desc)}</td><td>${esc(displayPart(r.part))}</td><td>${money(r.wife)}</td></tr>`).join('')+`<tr class="print-pdf-group print-pdf-subtotal print-pdf-${g.kind}"><th colspan="2">Subtotal</th><th>${money(g.subtotal)}</th></tr>`).join('')||'<tr><td colspan="3">Nenhuma despesa compartilhada.</td></tr>'}</tbody></table></section>`}

const annualTableOpen={shared:true,third:true};
const fullMonths=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
function annualTableValues(kind,m){if(kind==='shared')return [sharedTotals(m).wife];let mae=thirdTotals('mae',m).total,gaby=thirdTotals('gaby',m).total;return [mae,gaby,mae+gaby]}
function annualTable(kind,ref){let y=Number(ref.slice(0,4)),headers=kind==='shared'?['Valor Total']:['Mãe','Gaby','Total'],ms=range(y);return '<details class="panel annual-totals no-print" data-annual-table="'+kind+'" '+(annualTableOpen[kind]?'open':'')+'><summary>Totais mensais · '+y+'</summary><div class="list"><table><thead><tr><th scope="col">Mês</th>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+ms.map((m,i)=>'<tr data-total-month="'+m+'" '+(m===ref?'class="selected-month"':'')+'><th scope="row">'+fullMonths[i]+'</th>'+annualTableValues(kind,m).map(v=>'<td'+(v<0?' class="neg"':'')+'>'+esc(money(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>'}
function sharedRowActions(r,ref,locked){
 if(!r.manualId&&!r.id)return '';
 let manual=!!r.manualId;
 return rowMenuTrigger(manual?'editManualShared':'editAdjustment',manual?'deleteManualShared':'deleteAdjustment',manual?r.manualId:r.id,ref,r.desc,locked)
}
function sharedSection(id,title,items,ref,locked){
 let subtotal=items.reduce((sum,r)=>sum+r.wife,0),hasActions=items.some(r=>r.manualId||r.id),columns=hasActions?4:3;
 let rows=items.map(r=>`<tr${r.source==='Abatimento'&&r.wife<0?' class="shared-abatement"':''}><td>${esc(r.desc)}</td><td>${esc(displayPart(r.part))}</td><td>${money(r.wife)}</td>${hasActions?'<td class="row-action-cell">'+sharedRowActions(r,ref,locked)+'</td>':''}</tr>`).join('')||'<tr><td colspan="'+columns+'">Nenhuma despesa nesta caixa.</td></tr>';
 return overviewPanel(id,title,`<div class="list"><table class="shared-expenses-table"><thead><tr><th>Descrição</th><th>Parcela</th><th>Valor</th>${hasActions?'<th class="row-action-cell" scope="col"><span class="sr-only">Ações</span></th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`,collapsibleAmount(subtotal),'shared-section shared-report no-print')
}
function sharedView(){
 let t=sharedTotals(month),locked=month<db.start||!!db.closed[month],disabled=locked?'disabled':'';
 let actions=`<div class="actions no-print shared-toolbar"><button class="primary" data-act="editManualShared" ${disabled}>+ Nova despesa compartilhada</button><button data-act="editAdjustment" ${disabled}>+ Abatimento</button><button data-act="sharedReceipt" ${disabled}>Registrar recebimento</button><button data-act="sharedPdf">Salvar PDF</button></div>`;
 let manual=t.rows.filter(r=>!r.importedLinda),imported=t.rows.filter(r=>r.importedLinda);
 return `${printReport(t)}<h1 class="no-print">Despesas Compartilhadas</h1>${monthNav(month)}${actions}<div class="panel shared-report no-print"><h2>Demonstrativo · ${monthLabel(month)}</h2><div class="tiles">${tile('Valor Total',t.wife)}${tile('Já recebido',t.received)}${tile(t.remaining<0?'Saldo a devolver (excesso)':'Falta receber',Math.abs(t.remaining))}</div></div>${sharedSection('shared-manual','Lançamentos manuais',manual,month,locked)}${sharedSection('shared-linda-csv','Compras C6 Linda ❤️',imported,month,locked)}${annualTable('shared',month)}`
}
function sharedReceipt(ref=month){if(guarded(ref))return;let list=receipts(ref),t=sharedTotals(ref);modal('Recebimentos · '+monthLabel(ref),`<p>Valor previsto: <strong>${money(lindaPlan(ref))}</strong> · Recebido com data: <strong>${money(datedReceiptTotal(ref))}</strong></p><p class="muted">Registre cada transferência separadamente. Não é necessário lançar a receita na Visão Geral.</p>${db.lindaLegacy?.[ref]&&!sharedRows(ref).length?'<p class="muted">Previsão manual anterior preservada por não haver despesas compartilhadas neste mês. Ao cadastrar rateios, o total passará a ser automático.</p>':''}${list.map(r=>`<div class="line"><span>${money(r.v)} · ${esc(r.date||'Sem data — confirmar')}</span><span><button type="button" data-act="editReceipt" data-m="${ref}" data-id="${esc(r.id)}">Editar</button> <button type="button" data-act="deleteReceipt" data-m="${ref}" data-id="${esc(r.id)}">Excluir</button></span></div>`).join('')}`+field('Novo recebimento (R$)','v','','text','required')+field('Data efetiva','date',now(),'date','required'),f=>storeReceipt(ref,null,f));}
function storeReceipt(ref,id,f){return update(()=>{guard(ref);let list=receipts(ref).map(r=>({...r})),old=list.find(r=>r.id===id),v=cents(f.get('v')),date=f.get('date');if(v<=0||!date||date>now())throw Error('Informe valor positivo e data válida.');guard(date.slice(0,7));if(old?.date)guard(old.date.slice(0,7));if(old)Object.assign(old,{v,date});else list.push({id:uid(),v,date});(db.receiptLedger??={})[ref]=list})}
function editReceipt(ref,id){let r=receipts(ref).find(x=>x.id===id);if(!r)return;$('modal').close();modal('Editar recebimento',field('Valor (R$)','v',fmt(r.v),'text','required')+field('Data efetiva','date',r.date||now(),'date','required'),f=>storeReceipt(ref,id,f))}
function deleteReceipt(ref,id){if(!confirm('Excluir recebimento?'))return;if(update(()=>{guard(ref);let list=receipts(ref),r=list.find(x=>x.id===id);if(r?.date)guard(r.date.slice(0,7));(db.receiptLedger??={})[ref]=list.filter(x=>x.id!==id)})){$('modal').close();sharedReceipt(ref)}}
function sharedSheet(ms){let rows=[['Mês','Descrição','Parcela','Valor']];for(let m of ms){let t=sharedTotals(m);for(let r of t.rows)rows.push([m,r.desc,r.part,r.wife/100]);rows.push([m,'TOTAL','',t.wife/100],[m,'Já recebido','',t.received/100],[m,'Saldo a receber (negativo = excesso)','',t.remaining/100]);}return rows}
function readBackupFile(file){return new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Falha na leitura'));reader.readAsText(file,'UTF-8')})}

/* Importação local de XLSX: nenhuma planilha ou informação financeira é enviada ao servidor. */
const importNorm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f\uFE0E\uFE0F]/g,'').trim().toLocaleLowerCase('pt-BR');
const importMonths=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function importMonthNumber(v){let n=importNorm(v);let i=importMonths.findIndex(x=>x===n||x.slice(0,3)===n);if(i>=0)return i+1;let iso=/^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.exec(n);return iso?Number(iso[1]):/^(?:[1-9]|1[0-2])$/.test(n)?Number(n):0}
function importCents(v){if(v===undefined||v===null||v==='')return 0;if(typeof v==='object')throw Error('Uma fórmula necessária não tem valor salvo. Recalcule e salve o Excel antes de importar.');if(typeof v==='string'){v=v.replace(/R\$\s*/g,'').replace(/\s/g,'');if(v.includes(',')&&v.includes('.'))v=v.lastIndexOf(',')>v.lastIndexOf('.')?v.replace(/\./g,'').replace(',','.'):v.replace(/,/g,'');else if(v.includes(','))v=v.replace(',','.');}let n=Number(v);if(!Number.isFinite(n)||Math.abs(n)>1e10)throw Error('Valor monetário inválido na planilha.');return Math.sign(n)*Math.round((Math.abs(n)+1e-9)*100)}
function importPart(v){let m=/^(\d+)\s*\/\s*(\d+)$/.exec(String(v??'').trim());if(!m){if(!v||String(v).trim()==='-'||importNorm(v)==='recorrente')return [1,1];throw Error('Parcela inválida: '+String(v));}let k=Number(m[1]),n=Number(m[2]);if(k<1||n<k||n>600)throw Error('Número de parcela inválido.');return [k,n]}
async function readLocalXlsx(file){
 let bytes=new Uint8Array(await (file.arrayBuffer?file.arrayBuffer():new Promise((ok,fail)=>{let f=new FileReader();f.onload=()=>ok(f.result);f.onerror=()=>fail(Error('Não foi possível abrir o arquivo.'));f.readAsArrayBuffer(file)})));
 if(bytes.length>25*1024*1024)throw Error('Planilha maior que 25 MB.');let d=new DataView(bytes.buffer),u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true),end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===bytes.length){end=i;break}
 if(end<0||u16(end+4)||u16(end+6))throw Error('Arquivo XLSX inválido ou ZIP dividido.');let count=u16(end+10),p=u32(end+16),items=new Map(),decoder=new TextDecoder('utf-8');
 if(count>5000)throw Error('Planilha com muitos arquivos internos.');
 for(let i=0;i<count;i++){if(p+46>bytes.length||u32(p)!==0x02014b50)throw Error('Diretório XLSX inválido.');let nameLen=u16(p+28),extra=u16(p+30),comment=u16(p+32),name=decoder.decode(bytes.subarray(p+46,p+46+nameLen));items.set(name,{flags:u16(p+8),method:u16(p+10),size:u32(p+20),raw:u32(p+24),offset:u32(p+42)});p+=46+nameLen+extra+comment}
 let budget=0;
 async function get(name,optional=false){let e=items.get(name);if(!e){if(optional)return '';throw Error('Componente XLSX ausente: '+name)}if(e.flags&1||e.raw>32*1024*1024||(budget+=e.raw)>64*1024*1024)throw Error('Arquivo protegido ou grande demais.');let q=e.offset;if(q+30>bytes.length||u32(q)!==0x04034b50)throw Error('Arquivo XLSX corrompido.');let off=q+30+u16(q+26)+u16(q+28);if(off+e.size>bytes.length)throw Error('Arquivo XLSX incompleto.');let data=bytes.slice(off,off+e.size);
 if(e.method===8){if(typeof DecompressionStream==='undefined')throw Error('Este navegador não oferece descompactação XLSX. Atualize o iOS ou importe o backup JSON.');let stream;try{stream=new DecompressionStream('deflate-raw')}catch{throw Error('Este navegador não suporta XLSX compactado. Atualize o iOS ou importe o backup JSON.')}let reader=new Blob([data]).stream().pipeThrough(stream).getReader(),chunks=[],len=0;try{while(true){let next=await reader.read();if(next.done)break;len+=next.value.length;if(len>e.raw||len>32*1024*1024)throw Error('Tamanho de descompactação inválido.');chunks.push(next.value)}}finally{await reader.cancel().catch(()=>{})}data=new Uint8Array(len);let i=0;for(let c of chunks){data.set(c,i);i+=c.length}}
 else if(e.method!==0)throw Error('Compressão XLSX não suportada.');if(data.length!==e.raw)throw Error('Tamanho XLSX inválido.');return decoder.decode(data)}
 function xml(s){let x=new DOMParser().parseFromString(s,'application/xml');if(x.getElementsByTagName('parsererror').length)throw Error('XML inválido dentro da planilha.');return x}
 const tags=(node,n)=>Array.from(node.getElementsByTagNameNS('*',n));
 const textOf=(node,n)=>tags(node,n).map(x=>x.textContent).join('');
 const resolve=t=>{if(t.startsWith('/'))return t.slice(1);let a=['xl'];for(let p of t.split('/')){if(p==='..')a.pop();else if(p&&p!=='.')a.push(p)}return a.join('/')};
 let book=xml(await get('xl/workbook.xml')),rels=xml(await get('xl/_rels/workbook.xml.rels')),rel=new Map(tags(rels,'Relationship').map(x=>[x.getAttribute('Id'),x.getAttribute('Target')])),sharedRaw=await get('xl/sharedStrings.xml',true),shared=sharedRaw?tags(xml(sharedRaw),'si').map(x=>textOf(x,'t')):[],out={};
 for(let sh of tags(book,'sheet')){let name=sh.getAttribute('name'),key=importNorm(name);if(!['visao geral','lancamentos'].includes(key))continue;let id=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');let target=rel.get(id);if(!target)throw Error('Aba não localizada: '+name);let sheet=xml(await get(resolve(target))),rows=[];
 for(let row of tags(sheet,'row')){let arr=[];for(let c of tags(row,'c')){let col=/^[A-Z]+/.exec(c.getAttribute('r')||'');if(!col)continue;let i=0;for(let l of col[0])i=i*26+l.charCodeAt(0)-64;i--;if(i>2000)continue;let type=c.getAttribute('t'),vv=tags(c,'v')[0],v=vv?.textContent;if(type==='s')arr[i]=shared[Number(v)]??'';else if(type==='inlineStr')arr[i]=textOf(c,'t');else if(type==='str'||type==='d')arr[i]=v??'';else if(type==='e')arr[i]={error:true};else if(v!==undefined&&v!=='')arr[i]=Number(v);else if(tags(c,'f').length)arr[i]={formula:true};else arr[i]=''}rows.push(arr)}
 out[key]=rows}
 if(!out['visao geral']||!out['lancamentos'])throw Error('São necessárias as abas Visão Geral e Lançamentos.');return out
}
function buildExcelImport(sheets,y){
 if(!Number.isInteger(y)||y<1900||y>2200)throw Error('Informe o ano da planilha.');let overview=sheets['visao geral'],entries=sheets['lancamentos'],obj={version:2,start:ym(y,0),initial:0,cats:[],cards:[],cells:{},purchases:[],payments:{},closed:{},assets:[],sharedReceipts:{},sharedAdjustments:{},directEntries:[]},notes=[],count=0,matched=0,adjustments=0;
 let header=overview.findIndex(r=>r.some((v,i)=>i>0&&importMonths.every((_,j)=>importMonthNumber(r[i+j])===j+1)));if(header<0)throw Error('Não encontrei os 12 meses consecutivos na Visão Geral.');let start=overview[header].findIndex((v,i)=>i>0&&importMonths.every((_,j)=>importMonthNumber(overview[header][i+j])===j+1)),catCol=start-1;
 let map=new Map(),cardMap=new Map(),declaredCards=new Map(),expectedLinda={},expectedReserve={},directExpected={};const groupsByName={income:['Salário','Auxílio Pré','Férias','13º Salário','Resgate','Comissão','Streaming','Mãe','Gaby','Linda ❤️','IRPF','Outras receitas'],invest:['Reserva','Aportes'],fixed:['Aluguel','Condomínio','Energia','Vivo','TV','Mercado','IPVA','Clube','Barbeiro','Café Seção'],variable:['Farmácia','Carro','Hospital','Viagem','Outros','Outras despesas']};
 const known=new Map(Object.entries(groupsByName).flatMap(([g,ns])=>ns.map(n=>[importNorm(n),g])));let knownCards=new Set(['c6','inter','xp']),eh=entries.findIndex(r=>r.some(v=>['mes','mes da fatura','mes da fatura / referencia'].includes(importNorm(v)))&&r.some(v=>['cartao','cartao ou forma'].includes(importNorm(v)))&&r.some(v=>importNorm(v)==='descricao')&&r.some(v=>importNorm(v)==='valor'));if(eh<0)throw Error('Cabeçalho de Lançamentos não reconhecido.');
 let ehead=entries[eh].map(importNorm),ci=n=>ehead.findIndex(v=>n.includes(v)),cols={m:ci(['mes','mes da fatura','mes da fatura / referencia']),card:ci(['cartao','cartao ou forma']),desc:ci(['descricao']),part:ci(['parcela']),v:ci(['valor'])};if(cols.part<0)throw Error('Coluna Parcela não localizada.');
 for(let r of entries.slice(eh+1)){let card=String(r[cols.card]??'').trim(),desc=String(r[cols.desc]??'').trim();if(desc&&card&&!['dinheiro','pix','debito','cartao de debito'].includes(importNorm(card)))knownCards.add(importNorm(card))}
 function getCat(name,g){let norm=importNorm(name),c=map.get(norm);if(!c){c={id:uid(),name:String(name).trim(),g};obj.cats.push(c);map.set(norm,c)}return c}
 function getCard(name){let k=importNorm(name);if(!cardMap.has(k)){let c={id:uid(),name:String(name).trim()};obj.cards.push(c);cardMap.set(k,c)}return cardMap.get(k)}
 let section=0,sectionGroups=['income','invest','fixed','variable'];let validRows=overview.slice(header+1);
 for(let r of validRows){let name=String(r[catCol]??'').trim(),norm=importNorm(name),prior=importNorm(r[catCol-1]);if(!name){if(prior==='reserva')for(let j=0;j<12;j++)if(r[start+j]!==undefined&&r[start+j]!=='')expectedReserve[ym(y,j)]=importCents(r[start+j]);continue}
 if(norm==='total'){section++;continue}if(['saldo','receitas','investimentos','gastos fixos','gastos variaveis','despesas fixas','despesas variaveis','saldo efetivo','resultado mensal','total cartoes'].includes(norm)||section>=4&&!knownCards.has(norm)&&!known.has(norm))continue;
 if(knownCards.has(norm)){let c=getCard(name);for(let j=0;j<12;j++)declaredCards.set(c.id+'|'+ym(y,j),importCents(r[start+j]));continue}
 if(norm==='dinheiro'){for(let j=0;j<12;j++)directExpected[ym(y,j)]=importCents(r[start+j]);continue}
 let group=known.get(norm)||sectionGroups[section];if(!group)continue;let c=getCat(name,group);for(let j=0;j<12;j++){let v=importCents(r[start+j]);if(v===0)continue;let m=ym(y,j);obj.cells[c.id+'|'+m]={v,done:false,date:'',share:0};count++;if(norm===importNorm('Linda ❤️'))expectedLinda[m]=v}}
 let imported=[];for(let r of entries.slice(eh+1)){let desc=String(r[cols.desc]??'').trim(),cardName=String(r[cols.card]??'').trim();if(!desc&&!r[cols.v])continue;let mo=importMonthNumber(r[cols.m]);if(!mo||!desc||!cardName)throw Error('Lançamento incompleto: '+desc);let m=ym(y,mo-1),v=importCents(r[cols.v]);if(!v)continue;let [k,n]=importPart(r[cols.part]);let method=({dinheiro:'cash',pix:'pix',debito:'debit','cartao de debito':'debit'})[importNorm(cardName)];if(method){let c=getCat('Dinheiro','variable'),d={id:uid(),m,method:'cash',cat:c.id,desc,v,done:false,date:'',share:0};obj.directEntries.push(d);imported.push({m,desc,k,n,v,ref:d,method});continue}
 let card=getCard(cardName),p={id:uid(),kind:n===1?'one':'part',start:m,end:m,value:v,n:1,firstPart:k,totalParts:n,card:card.id,desc,over:{},share:0};obj.purchases.push(p);imported.push({m,desc,k,n,v,raw:typeof r[cols.v]==='number'?r[cols.v]*100:v,ref:p})}
 if(!obj.purchases.length&&!obj.directEntries.length&&!count)throw Error('Nenhum dado identificado.');for(let [key,expected] of declaredCards){let [id,m]=key.split('|'),actual=obj.purchases.filter(p=>p.card===id&&p.start===m).reduce((a,p)=>a+p.value,0);let diff=expected-actual;if(diff){let candidates=imported.filter(p=>p.m===m&&p.ref.card===id&&Math.sign(p.raw-p.v)===Math.sign(diff)&&Math.abs(p.raw-p.v)>1e-5&&p.v+Math.sign(diff)>0).sort((a,b)=>Math.abs(b.raw-b.v)-Math.abs(a.raw-a.v));if(Math.abs(diff)<=candidates.length&&Math.abs(diff)<=10){for(let p of candidates.slice(0,Math.abs(diff))){p.v+=Math.sign(diff);p.ref.value=p.v}notes.push('Fatura '+obj.cards.find(c=>c.id===id).name+' '+monthLabel(m)+': distribuído ajuste de '+money(diff)+' entre lançamentos com frações de centavo para conferir com o total do Excel.')}else notes.push('Fatura '+obj.cards.find(c=>c.id===id).name+' '+monthLabel(m)+': planilha '+money(expected)+', lançamentos '+money(actual)+'.')}}
 for(let [m,v] of Object.entries(directExpected)){let a=obj.directEntries.filter(x=>x.m===m).reduce((s,x)=>s+x.v,0);if(v>a){let c=getCat('Dinheiro','variable');obj.cells[c.id+'|'+m]={v:v-a,done:false,date:'',share:0};count++;notes.push('Dinheiro '+monthLabel(m)+': saldo do resumo sem detalhamento preservado ('+money(v-a)+').')}else if(a>v)notes.push('Dinheiro '+monthLabel(m)+': resumo '+money(v)+', lançamentos '+money(a)+'; mantidos os lançamentos.')}
 let sharedHeader=validRows.findIndex(r=>r.some((v,i)=>i>=start+12&&importNorm(v)==='janeiro')&&r.some(v=>importNorm(v)==='dezembro')),used=new Set();
 if(sharedHeader>=0){let h=validRows[sharedHeader];for(let j=0;j<12;j++){let col=h.findIndex((v,i)=>i>=start+12&&importNorm(v)===importMonths[j]);if(col<0)continue;let m=ym(y,j),total=0,expected=null,listed=0;
 for(let r of validRows.slice(sharedHeader+1)){let desc=String(r[col]??'').trim(),norm=importNorm(desc);if(!desc||r[col+2]===undefined||r[col+2]==='')continue;if(norm==='total'){expected=importCents(r[col+2]);break}let v=importCents(r[col+2]);if(!v||isRoundingAdjustment({desc}))continue;listed++;total+=v;if(v<0){(obj.sharedAdjustments[m]??=[]).push({id:uid(),desc,amount:-v});adjustments++;continue}let [k,n]=importPart(r[col+1]),options=imported.filter(p=>p.m===m&&importNorm(p.desc)===norm&&p.k===k&&p.n===n&&!used.has(p.ref.id)&&p.v>=v);let target=options.sort((a,b)=>Math.abs(a.v/2-v)-Math.abs(b.v/2-v))[0];if(!target){let fallback=imported.filter(p=>p.m===m&&importNorm(p.desc)===norm&&p.k===k&&!used.has(p.ref.id)&&p.v>=v);if(fallback.length===1){target=fallback[0];notes.push('Rateio '+desc+' '+monthLabel(m)+': parcela '+k+'/'+n+' no demonstrativo, '+target.k+'/'+target.n+' nos lançamentos; preservado o número dos lançamentos.')}}if(target){target.ref.share={amount:v};used.add(target.ref.id);matched++;continue}let c=map.get(norm),x=c&&obj.cells[c.id+'|'+m];if(x&&x.v>=v&&!x.share&&['fixed','variable'].includes(c.g)){x.share={amount:v};matched++;continue}throw Error('Não foi possível vincular o rateio '+desc+' ('+monthLabel(m)+'). Confira a descrição e parcela na planilha.')}
 if(listed){let target=expected??expectedLinda[m]??total,diff=target-total;if(diff){if(Math.abs(diff)>Math.max(5,listed))throw Error('Total de rateio divergente em '+monthLabel(m)+': '+money(diff)+'.');notes.push('Rateio '+monthLabel(m)+': diferença de '+money(diff)+' em relação ao Excel, sem ajuste automático.')}if(expectedLinda[m]!==undefined&&expectedLinda[m]!==total)notes.push('Receita Linda '+monthLabel(m)+': soma dos rateios individuais e abatimentos prevalece sobre o valor manual.')}
 }}
 migrateCategories(obj);let opening=expectedReserve[obj.start];if(opening!==undefined){let a=obj.cells[obj.reserveId+'|'+obj.start]?.v||0,b=obj.cells[obj.redemptionId+'|'+obj.start]?.v||0;let initial=opening-a+b;if(initial>=0){obj.reserve.initial=initial;notes.push('Saldo inicial da reserva calculado pelo primeiro saldo da planilha menos aportes, mais resgates: '+money(initial)+'.')}else notes.push('Saldo inicial da reserva não identificado; revise em Investimentos.')}
 return {obj,count,entries:imported.length,matched,adjustments,notes}
}
async function importExcelFile(file){try{let fromName=/(?:^|\D)(19\d{2}|20\d{2}|21\d{2}|2200)(?:\D|$)/.exec(file.name),y=fromName?Number(fromName[1]):Number($('excelYear')?.value||year);$('notice').textContent='Lendo a planilha localmente…';let sheets=await readLocalXlsx(file),x=buildExcelImport(sheets,y);let info='<p><strong>'+esc(file.name)+'</strong></p><p>'+x.count+' valores da Visão Geral · '+x.entries+' lançamentos · '+x.matched+' rateios vinculados · '+x.adjustments+' abatimentos/ajustes.</p><p>Os dados anteriores deste dispositivo serão substituídos. Uma cópia anterior será mantida. Nenhum valor será marcado como realizado.</p>'+ (x.notes.length?'<h3>Conferência</h3><ul>'+x.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'');modal('Confirmar importação de '+y,info,()=>restoreBackup(JSON.stringify(x.obj),true));$('dialogForm').querySelector('[type=submit]').textContent='Substituir e importar';$('notice').textContent='Confira a prévia de importação.'}catch(e){$('notice').textContent='Importação não realizada.';alert('Não foi possível importar o Excel: '+e.message)}}

function restoreBackup(raw,confirmed=false){try{let obj=JSON.parse(String(raw).replace(/^\uFEFF/,'').trim());if(obj.version!==2||!Array.isArray(obj.cats)||!Array.isArray(obj.cards)||!Array.isArray(obj.purchases)||!Array.isArray(obj.assets)||!obj.cells||!obj.payments||!obj.closed||!/^\d{4}-(0[1-9]|1[0-2])$/.test(obj.start)||!Number.isSafeInteger(obj.initial))throw Error('Backup incompatível.');validateBase(obj);let count=Object.keys(obj.cells).length, purchases=obj.purchases.length;if(!confirmed&&!confirm('Substituir TODOS os dados deste dispositivo?\nInício: '+monthLabel(obj.start)+'\nValores: '+count+'\nRegistros de compras: '+purchases+'\nOs dados atuais serão substituídos, não mesclados.'))return false;let prev=db; migrateCategories(obj);validateBase(obj);try{localStorage.setItem('financas-before-restore',JSON.stringify(prev))}catch{throw Error('Não foi possível guardar a cópia de segurança anterior. Libere espaço antes de restaurar.')}db=obj;clearLindaFallback();if(!save(JSON.stringify(prev))){db=prev;refreshUndoButton();return false}month=db.start;year=Number(month.slice(0,4));filterMonth='';resetEntryFilters();page='overview';render();$('notice').textContent='Importação concluída: '+count+' valores e '+purchases+' registros de compras. Dados anteriores substituídos.';alert('Importação concluída. Visão Geral aberta em '+monthLabel(month)+'.');return true}catch(e){alert('Não foi possível restaurar: '+e.message);return false}}
function action(a){let {act,id,m,n}=a.dataset;switch(act){case 'payrollAddDiscount':{let el=$('payrollDiscounts');if(el){let row=document.createElement('div');row.className='line';row.innerHTML='<input name="payrollDiscountName" placeholder="Descrição" aria-label="Descrição do desconto"><input name="payrollDiscountValue" type="number" min="0" step="0.01" placeholder="R$ 0,00" aria-label="Valor do desconto"><button type="button" data-act="payrollRemoveDiscount">Excluir</button>';el.appendChild(row);payrollRefresh()}break}case 'payrollRemoveDiscount':a.closest('.line')?.remove();payrollRefresh();break;case 'payrollSaveProfile':payrollSaveProfile();break;case 'payrollDeleteProfile':{let v=$('payrollForm').elements.namedItem('payrollProfile').value;if(v!==''&&confirm('Excluir perfil salvo?')){let a=payrollProfiles();a.splice(Number(v),1);localStorage.setItem('financas-payroll-profiles',JSON.stringify(a));payrollDraft=payrollSnapshot();render()}break}case 'payrollOpen':if(payrollTab)payrollDraft=payrollSnapshot();payrollTab=true;render();break;case 'payrollInvest':payrollDraft=payrollSnapshot();payrollTab=false;render();break;case 'cloudVerify':void cloudVerify(id);break;case 'simRateRefresh':void simUpdateDI(true);break;case 'simUseReserve':simUseReserve();break;case 'simSave':simSave();break;case 'simLoad':simLoad(id);break;case 'simDelete':simDelete(id);break;case 'simReset':simReset();break;case 'undoLast':undoLastOperation();break;case 'theme':toggleTheme();break;case 'inboxOpen':void inboxOpen();break;case 'inboxActivate':inboxActivate();break;case 'inboxConnect':inboxConnect();break;case 'inboxKeys':inboxKeys();break;case 'inboxDisconnect':inboxDisconnect();break;case 'inboxFinals':inboxEditFinals(id);break;case 'inboxApplyMonth':inboxApplyMonth();break;case 'inboxReload':void inboxReload();break;case 'wifeCardFinal':editWifeCardFinal();break;case 'csvImport':csvImport();break;case 'thirdReceipt':editThirdReceipt(id);break;case 'thirdDeleteReceipt':deleteThirdReceipt(id,m);break;case 'thirdPdf':saveSharedPdf(id);break;case 'updateApp':updateApp(a);break;case 'editDirect':editDirect(id);break;case 'confirmCash':confirmCash(id);break;case 'deleteDirect':if(confirm('Excluir despesa?'))update(()=>{let x=db.directEntries.find(r=>r.id===id);guard(x.m);if(x.done)guard(x.date.slice(0,7));db.directEntries=db.directEntries.filter(r=>r.id!==id)});break;case 'editReceipt':editReceipt(m,id);break;case 'deleteReceipt':deleteReceipt(m,id);break;case 'reserveMovementDetailsOpen':$('modal').close();reservedDetails(id);break;case 'reservedOpen':reservedOpen(m);break;case 'reservedDetails':reservedDetails(id);break;case 'reservedDeposit':reservedDeposit(id);break;case 'reservedCancel':reservedCancel(id);break;case 'reservedWithdraw':reservedWithdraw(id,m);break;case 'reservedExtra':reservedWithdraw(id,'',true);break;case 'reservedYield':reservedYield(id);break;case 'reservedReverse':reservedReverse(id,m);break;case 'reservedReverseYield':reservedReverse(id,m,true);break;case 'reserveSetup':reserveSetup();break;case 'reserveYield':reserveYield();break;case 'editManualShared':editManualSharedExpense(id,m||month);break;case 'deleteManualShared':deleteManualSharedExpense(id,m||month);break;case 'editAdjustment':editAdjustment(id,m||month);break;case 'deleteAdjustment':deleteAdjustment(id,m||month);break;case 'sharedReceipt':sharedReceipt();break;case 'sharedPdf':saveSharedPdf();break;case 'year':year+=Number(n);month=ym(year,Number(month.slice(5))-1);render();break;case 'month':selectMonth(shift(month,Number(n)));break;case 'chooseMonth':chooseReferenceMonth();break;case 'entryStep':filterMonth=shift(filterMonth||month,Number(n));selectMonth(filterMonth);break;case 'cell':editCell(id,m);break;case 'editManualCell':if(!guarded(m)){$('modal').close();editManualCell(id,m)}break;case 'editLegacyCategory':editCategoryEntry('',id,m,true);break;case 'deleteLegacyCategory':deleteLegacyCategory(id,m);break;case 'newCategoryEntry':editCategoryEntry('',id,m||filterMonth||month);break;case 'editCategoryEntry':editCategoryEntry(id,'',m||filterMonth||month);break;case 'deleteCategoryEntry':deleteCategoryEntry(id,m||filterMonth||month);break;case 'pay':editPay(id,m);break;case 'close':if(db.closed[month]){if(confirm('Reabrir este mês?'))update(()=>{delete db.closed[month];delete db.lindaHistoric[month]});}else{if(confirm(`Fechar ${monthLabel(month)}? ${pending(month)} pendência(s). Confira os pagamentos e recebimentos antes de fechar.`))update(()=>{db.closed[month]=true})}break;case 'newPurchase':newPurchase();break;case 'searchPurchases':searchPurchases();break;case 'entryFilters':entryFilters();break;case 'clearEntryFilters':clearEntryFilters();break;case 'editPurchase':editPurchase(id,m);break;case 'deletePurchase':deletePurchase(id,m);break;case 'openEntries':filterMonth=month;page='entries';render();break;case 'asset':editAsset(id);break;case 'assetHistory':assetHistory(id);break;case 'initial':editInitial();break;case 'category':editCategory(id);break;case 'card':editCard(id);break;case 'moveCat':update(()=>{let i=db.cats.findIndex(c=>c.id===id),c=db.cats[i],same=db.cats.map((x,j)=>x.g===c.g?j:-1).filter(j=>j>=0),j=same[same.indexOf(i)+Number(n)];if(j!==undefined)[db.cats[i],db.cats[j]]=[db.cats[j],db.cats[i]]});break;case 'removeCat':if([db.lindaId,db.reserveId,db.redemptionId,db.cashId,db.maeId,db.gabyId].includes(id)||db.directEntries.some(r=>r.cat===id)||categoryRows(null,id).length||Object.keys(db.cells).some(k=>k.startsWith(id+'|')))alert('Categoria com histórico não pode ser excluída.');else if(confirm('Excluir categoria?'))update(()=>db.cats=db.cats.filter(c=>c.id!==id));break;case 'export':exportX();break;case 'cloudConnect':cloudConnect();break;case 'cloudNow':void cloudTick(true);break;case 'cloudHistory':void cloudHistory();break;case 'cloudRestore':void cloudRestore(id);break;case 'cloudDisconnect':cloudDisconnect();break;case 'backupCloud':void shareBackup();break;case 'backup':{let b=backupFileData(db);download(b.blob,b.name);break;}case 'restore':$('restoreFile').click();break;case 'restoreText':restoreBackup($('restoreText').value);break;case 'previousBackup':{let raw=localStorage.getItem('financas-before-restore');if(!raw)alert('Nenhuma cópia anterior disponível.');else restoreBackup(raw);break;}case 'dismiss':$('modal').close();break;}}
async function workerVersion(worker){if(!worker)return null;return new Promise(resolve=>{let channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null)},1500);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.version||null)};try{worker.postMessage({type:'GET_VERSION'},[channel.port2])}catch{clearTimeout(timer);channel.port1.close();resolve(null)}})}
async function updateApp(button){if(button.disabled)return;if(navigator.onLine===false){$('notice').textContent='Sem internet. Seus dados continuam disponíveis offline.';return}if(!navigator.serviceWorker){$('notice').textContent='Atualização automática indisponível neste navegador.';return}
 button.disabled=true;let say=t=>{$('notice').textContent=t};say('Verificando atualizações…');try{let reg=await navigator.serviceWorker.getRegistration();if(!reg)reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});await reg.update();let deadline=Date.now()+30000,stable=0;
 const newer=v=>{let a=String(v).split('.').map(Number),b=APP_VERSION.split('.').map(Number);return a.some((x,i)=>x>b[i]&&a.slice(0,i).every((y,j)=>y===b[j]))};
 while(Date.now()<deadline){let worker=navigator.serviceWorker.controller;let v=await workerVersion(worker);if(v&&newer(v)){if(!save()){say('Atualização interrompida: não foi possível salvar os dados.');return}say('Nova versão '+v+' pronta. Recarregando…');location.reload();return}
 if(reg.waiting){reg.waiting.postMessage({type:'SKIP_WAITING'});stable=0}else if(reg.installing||reg.active?.state==='activating'||!worker){stable=0}else if(v===APP_VERSION){if(++stable>=2){say('Você já está na versão mais recente ('+APP_VERSION+').');return}}else if(++stable>=2){say('Não foi possível confirmar a versão do cache. Tente novamente com internet.');return}
 await new Promise(r=>setTimeout(r,450))}
 say('A atualização não foi concluída. Tente novamente. Seus dados foram preservados.')}catch(e){say(navigator.onLine===false?'Sem internet. Seus dados continuam disponíveis offline.':'Não foi possível verificar a atualização. Verifique a conexão e tente novamente.')}finally{button.disabled=false}}
document.addEventListener('input',e=>{let t=e.target;if(t.matches?.('[data-money]')){t.value=maskMoney(t.value,t.dataset.signed==='1',String(e.inputType||'').startsWith('delete'));try{t.setSelectionRange(t.value.length,t.value.length)}catch{}}if(t.form?.id==='simForm')simRefreshResult();if(t.form?.querySelector('[data-category-reserve]'))syncCategoryReserveForm(t.form);if(t.form?.querySelector('[data-shared-manual]'))syncManualSharedForm(t.form);if(t.form?.querySelector('[data-reserved-fields]')&&['v','seriesValue','n'].includes(t.name))syncReservedFields(t.form)});
document.addEventListener('toggle',e=>{let t=e.target;if(!t.isConnected)return;if(t.matches?.('details[data-annual-table]'))annualTableOpen[t.dataset.annualTable]=t.open;if(t.matches?.('details[data-overview-box]'))rememberOverviewBox(t)},true);
document.addEventListener('click',e=>{let trigger=e.target.closest('[data-row-menu]');if(trigger){openRowMenu(trigger);return}if(activeRowMenu){let menu=$('rowActionMenu'),inside=menu.contains(e.target);if(inside&&!e.target.closest('[data-act]'))return;closeRowMenu(inside)}let picker=e.target.closest('.date-picker-slot input[type=month]');if(picker){if(typeof picker.showPicker==='function'){try{picker.showPicker();e.preventDefault()}catch{}}return}let sign=e.target.closest('[data-money-sign]');if(sign){let input=sign.parentElement.querySelector('input');if(input){let raw=input.value;input.value=raw.includes('-')?raw.replace('-',''):raw?maskMoney('-'+raw,true):'-';if(input.name==='purchaseSearchValue')input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();try{input.setSelectionRange(input.value.length,input.value.length)}catch{}}return}let t=e.target.closest('[data-tab],[data-act]');if(!t||t.disabled)return;if(t.dataset.tab){page=t.dataset.tab;if(page==='entries')filterMonth=month;render();if(page==='simulator')void simUpdateDI()}else action(t)});document.addEventListener('change',async e=>{let t=e.target;if(t.form?.id==='simForm')simRefreshResult();if(t.form?.id==='dialogForm'&&['destination','card','kind','scope','reservePurchase','valueMode','n','v','seriesValue'].includes(t.name))syncPurchaseFields(t.form);if(t.form?.querySelector('[data-category-reserve]'))syncCategoryReserveForm(t.form);if(t.name==='shareType'&&t.form?.querySelector('[data-shared-manual]'))syncManualSharedForm(t.form);if(t.name==='adjustmentKind')syncAdjustmentForm(t.form);if(t.matches?.('[data-movement]')){let checked=t.checked;t.checked=t.dataset.checked==='1';changeMovement(t.dataset.movement,t.dataset.id,t.dataset.m,checked);return}if(t.id==='importExcel'&&t.files?.[0]){let f=t.files[0];t.value='';await importExcelFile(f);return}if(t.id==='pickMonth'&&t.value)selectMonth(t.value);if(t.id==='entryMonth'&&t.value){filterMonth=t.value;selectMonth(t.value)}if(t.id==='restoreFile'&&t.files&&t.files[0]){try{let file=t.files[0];let raw=await readBackupFile(file);restoreBackup(raw)}catch(e){alert('Não foi possível ler o arquivo: '+e.message+'. Tente colar o conteúdo do backup.')}finally{t.value=''}}});try{document.body.classList.toggle('dark',localStorage.getItem('financas-theme')==='dark')}catch{}function toggleTheme(){document.body.classList.toggle('dark');try{localStorage.setItem('financas-theme',document.body.classList.contains('dark')?'dark':'light')}catch{}}window.addEventListener('storage',e=>{if(e.key===key||e.key===undoStorageKey)refreshUndoButton()});

/* Compras recebidas: fila remota somente de leitura; confirmação e lançamentos permanecem locais. */
const inboxUrl='https://qslawbgnfppjpkvifdmc.supabase.co/functions/v1/compras-cartao';
const inboxReadStorage='financas-inbox-read',inboxSendStorage='financas-inbox-send',inboxStageStorage='financas-inbox-stage';
const inboxHex=/^[a-f0-9]{64}$/,inboxUUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
let inboxRows=[],inboxLast='',inboxError='',inboxBusy=false,inboxFlight=null,inboxFlightToken='';
function inboxRead(){try{return localStorage.getItem(inboxReadStorage)||''}catch{return ''}}
function inboxSend(){try{return localStorage.getItem(inboxSendStorage)||''}catch{return ''}}
function inboxRandom(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')}
async function inboxRequest(token,body,after=0){if(!inboxHex.test(token))throw Error('Informe uma chave válida.');let controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{let res=await fetch(inboxUrl+(body?'':'?after='+encodeURIComponent(after)),{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:controller.signal});let data;try{data=await res.json()}catch{throw Error('Resposta inválida do servidor.')}if(!res.ok)throw Error(data.error||'Falha HTTP '+res.status);return data}finally{clearTimeout(timer)}}
function inboxKnown(id){return Object.hasOwn(db.inboxImported||{},id)||db.purchases.some(p=>p.inboxId===id)}
function inboxPending(){return inboxRows.filter(r=>!inboxKnown(r.id)&&inboxCardMatches(r.final_cartao).length>0)}
function inboxButtonText(){let n=inboxPending().length;return 'Compras recebidas'+(n?' ('+n+')':'')}
function inboxRefreshLabel(){let b=$('inboxButton');if(b){b.textContent=inboxButtonText();b.title=inboxError|| (inboxLast?'Última consulta: '+inboxLast:'Consultar compras recebidas')}}
function inboxRowValid(r){return r&&inboxUUID.test(String(r.id))&&/^\d{4}$/.test(r.final_cartao)&&Number.isSafeInteger(Number(r.seq))&&Number(r.seq)>0&&Number.isSafeInteger(Number(r.valor_centavos))&&Number(r.valor_centavos)>0&&r.tipo==='crédito'&&typeof r.descricao==='string'&&r.descricao.trim().length>0}
function inboxRefresh(){let token=inboxRead();if(!token)return Promise.resolve(false);if(inboxFlight){if(inboxFlightToken===token)return inboxFlight;return inboxFlight.then(()=>inboxRead()===token?inboxRefresh():false)}inboxFlightToken=token;inboxFlight=inboxFetch(token).finally(()=>{inboxFlight=null;inboxFlightToken=''});return inboxFlight}
async function inboxFetch(token){if(navigator.onLine===false){inboxError='Sem internet. Os lançamentos locais continuam disponíveis.';inboxRefreshLabel();return false}inboxBusy=true;try{let rows=[],after=0;for(let i=0;i<1000;i++){let data=await inboxRequest(token,null,after);if(inboxRead()!==token)return false;if(!Array.isArray(data.compras)||!data.compras.every(inboxRowValid))throw Error('Registros recebidos inválidos.');rows.push(...data.compras);if(!data.mais){inboxRows=rows;inboxLast=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});inboxError='';return true}let next=Number(data.compras.at(-1)?.seq);if(!Number.isSafeInteger(next)||next<=after)throw Error('Paginação inválida.');after=next}throw Error('Limite de consulta excedido.')}catch(e){if(inboxRead()===token)inboxError=e.name==='AbortError'?'Tempo de conexão excedido.':(e.message||'Falha na consulta.');return false}finally{inboxBusy=false;inboxRefreshLabel()}}
function inboxCardMatches(final){if(typeof final!=='string'||!/^\d{4}$/.test(final))return [];return db.cards.filter(c=>Array.isArray(c.inboxFinals)&&c.inboxFinals.includes(final))}
function importedDescription(text){return String(text??'').trim().toLocaleLowerCase('pt-BR').replace(/[\p{L}\p{M}\p{N}]+/gu,word=>word.replace(/\p{L}/u,c=>c.toLocaleUpperCase('pt-BR')))}
function inboxDescription(text){let raw=String(text??'').trim(),clean=raw.replace(/\s+(?:(?:S[AÃ]O\s+PAULO|SAOPAULO|OSASCO)\s+)?BRA(?:,?\s+em\s+\d{1,2}\/\d{1,2}\/\d{4},?\s+[àa]s\s+\d{1,2}:\d{2}(?::\d{2})?)?\s*$/i,'').trim();return importedDescription(clean||raw)}
function entryDisplayDescription(p){return p.inboxId?inboxDescription(p.desc):p.importOrigin==='c6-linda-csv'?importedDescription(p.desc):p.desc}
function inboxSettingsPanel(){return '<div class="panel"><h2>Compras recebidas · Supabase</h2><p class="muted">'+(inboxRead()?'Chave de leitura configurada neste dispositivo.':'Integração ainda não ativada neste dispositivo.')+' Os lançamentos continuam locais.</p><div class="actions">'+(inboxRead()?'<button data-act="inboxKeys">Ver chaves</button><button data-act="inboxDisconnect">Desconectar</button>':'<button class="primary" data-act="inboxActivate">Ativar integração</button><button data-act="inboxConnect">Usar chave de leitura</button>')+'</div><h3>Finais dos cartões</h3>'+db.cards.map(c=>'<div class="line"><span>'+esc(c.name)+'<br><small>'+esc((Array.isArray(c.inboxFinals)?c.inboxFinals:[]).map(x=>'•••• '+x).join(', ')||'Não cadastrado')+'</small></span><button data-act="inboxFinals" data-id="'+esc(c.id)+'">Configurar</button></div>').join('')+'<p class="muted">Informe apenas os quatro últimos dígitos. O cadastro CSV é independente.</p></div>'}
function inboxEditFinals(id){let card=db.cards.find(c=>c.id===id);if(!card)return;modal('Finais · '+esc(card.name),field('Finais (separados por vírgula)','finals',(card.inboxFinals||[]).join(', '))+'<p class="muted">Ex.: 1234, 5678. Use apenas os quatro últimos dígitos.</p>',f=>update(()=>{let raw=String(f.get('finals')||'').trim(),list=raw?Array.from(new Set(raw.split(/[\s,;]+/))):[];if(list.some(x=>!/^\d{4}$/.test(x)))throw Error('Informe finais de quatro dígitos.');if(list.some(x=>db.cards.some(c=>c.id!==id&&Array.isArray(c.inboxFinals)&&c.inboxFinals.includes(x))))throw Error('Já existe outro cartão com esse final.');card.inboxFinals=list},'Finais cadastrados.'))}
function inboxActivate(){modal('Ativar integração',field('Código de ativação','setup','','password','required autocomplete="off"')+'<p class="muted">O código de uso único cria chaves exclusivas para leitura e envio. Nenhuma chave administrativa será usada no aplicativo.</p>',async f=>{let code=String(f.get('setup')||'').trim().toLowerCase();if(!inboxHex.test(code))throw Error('Código de ativação inválido.');let staged;try{staged=JSON.parse(localStorage.getItem(inboxStageStorage)||'null')}catch{}if(!inboxHex.test(staged?.read||'')||!inboxHex.test(staged?.send||''))staged={read:inboxRandom(),send:inboxRandom()};localStorage.setItem(inboxStageStorage,JSON.stringify(staged));try{let res=await inboxRequest(code,{action:'activate',read_token:staged.read,ingest_token:staged.send});if(res.ok!==true)throw Error('Ativação não confirmada.')}catch(e){try{await inboxRequest(staged.read)}catch{throw e}}localStorage.setItem(inboxReadStorage,staged.read);localStorage.setItem(inboxSendStorage,staged.send);localStorage.removeItem(inboxStageStorage);render();$('notice').textContent='Integração ativada. Abra Ver chaves para configurar o Atalhos.';void inboxRefresh();return true},'Ativar')}
function inboxConnect(){modal('Conectar leitura',field('Chave de leitura','read','','password','required autocomplete="off"')+'<p class="muted">Use a chave de leitura gerada na ativação.</p>',async f=>{let token=String(f.get('read')||'').trim().toLowerCase();await inboxRequest(token);if(inboxRead()!==token)localStorage.removeItem(inboxSendStorage);localStorage.setItem(inboxReadStorage,token);inboxRows=[];render();$('notice').textContent='Leitura conectada.';void inboxRefresh();return true},'Conectar')}
function inboxKeys(){let read=inboxRead(),send=inboxSend();if(!read)return;modal('Chaves da integração','<p class="danger">Mantenha estas chaves privadas. Não as coloque no GitHub.</p>'+field('Chave de leitura','read',read,'text','readonly autocomplete="off"')+(send?field('Chave exclusiva de envio (Atalhos)','send',send,'text','readonly autocomplete="off"'):'<p class="muted">A chave de envio está disponível no dispositivo que ativou a integração.</p>')+'<p class="muted">Copie a chave de envio e use Authorization: Bearer seguido da chave no Atalhos.</p>',()=>true,'Fechar')}
function inboxDisconnect(){if(!confirm('Remover as chaves deste dispositivo? Guarde-as antes de continuar. Nenhum lançamento será apagado.'))return;localStorage.removeItem(inboxReadStorage);localStorage.removeItem(inboxSendStorage);localStorage.removeItem(inboxStageStorage);inboxRows=[];inboxLast='';inboxError='';render()}
function inboxReview(){if(!inboxRead()){modal('Compras recebidas','<p>Integração não configurada neste dispositivo.</p>',()=>{page='settings';render();return true},'Abrir Configurações');return}let rows=inboxPending(),defaultMonth=now().slice(0,7);let initial=defaultMonth>=db.start?defaultMonth:db.start;
 let body=(inboxError?'<p class="danger" role="alert">'+esc(inboxError)+'</p>':'')+'<p class="muted">'+(inboxLast?'Última consulta: '+esc(inboxLast):'Nenhuma consulta concluída')+'</p><button type="button" data-act="inboxReload">Consultar novamente</button>';
 if(inboxError){modal('Compras recebidas',body+'<p>Não foi possível atualizar as compras. Tente novamente.</p>',()=>true,'Fechar');return}
 if(!rows.length){modal('Compras recebidas',body+'<p>Nenhuma compra pendente dos cartões cadastrados. Confira os finais nas Configurações.</p>',()=>true,'Fechar');return}
 body+='<p>'+rows.length+' compra(s) pendente(s). Confira cartão, fatura e parcelas antes de confirmar.</p><div class="formgrid">'+field('Fatura padrão','batchMonth',initial,'month','data-inbox-batch')+'</div><button type="button" data-act="inboxApplyMonth">Aplicar mês a todas</button>';
 rows.forEach((r,i)=>{let matched=inboxCardMatches(r.final_cartao),card=matched.length===1?matched[0].id:'',v=Number(r.valor_centavos);body+='<fieldset class="share-fields"><legend>'+esc(money(v))+' · •••• '+esc(r.final_cartao)+'</legend>'+check('Importar esta compra','pick'+i,!!card)+field('Descrição','desc'+i,inboxDescription(r.descricao))+sel('Cartão','card'+i,[['','Selecione o cartão'],...matched.map(c=>[c.id,c.name])],card)+(!card?'<small class="danger">Final associado a mais de um cartão. Selecione o cartão e marque a compra.</small>':'')+field('Fatura','month'+i,initial,'month','data-inbox-month')+field('Parcelas','parts'+i,'1','number','min="1" max="600" step="1"')+'</fieldset>'});
 modal('Compras recebidas',body,f=>{let selected=rows.map((r,i)=>({r,i})).filter(x=>f.has('pick'+x.i)&&!inboxKnown(x.r.id));if(!selected.length)throw Error('Selecione pelo menos uma compra nova.');return update(()=>{let prepared=selected.map(({r,i})=>{let card=String(f.get('card'+i)||''),start=String(f.get('month'+i)||''),n=Number(f.get('parts'+i)),desc=importedDescription(f.get('desc'+i)),value=Number(r.valor_centavos);if(!inboxCardMatches(r.final_cartao).some(c=>c.id===card)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)||!Number.isInteger(n)||n<1||n>600||value<n||!desc)throw Error('Confira todos os campos de '+r.descricao+'.');let p={id:uid(),inboxId:r.id,inboxOriginalDescription:r.descricao,kind:n===1?'one':'part',start,end:'',value,n,firstPart:1,totalParts:n,card,desc,purchaseDate:'',over:{},third:'',thirdLegacy:false,share:0,wifeCard:isC6(card)&&wifeCardFinal()===r.final_cartao};guardSeries(p,start);return p});db.inboxImported??={};for(let p of prepared){db.purchases.push(p);db.inboxImported[p.inboxId]=true}filterMonth=prepared[0].start;month=filterMonth;year=Number(month.slice(0,4))},selected.length+' compra(s) importada(s).')},'Confirmar importação')}
async function inboxOpen(){let d=$('modal');if(d.open)return;if(!inboxRead()){inboxReview();return}modal('Compras recebidas','<p id="inboxLoading" role="status">Consultando compras recebidas…</p>',()=>true,'Fechar');let marker=d.querySelector('#inboxLoading');await inboxRefresh();if(d.open&&d.querySelector('#inboxLoading')===marker&&page==='entries'){d.close();inboxReview()}}
function inboxApplyMonth(){let form=$('dialogForm'),v=form?.querySelector('[data-inbox-batch]')?.value;if(v)form.querySelectorAll('[data-inbox-month]').forEach(x=>x.value=v)}
async function inboxReload(){let d=$('modal');if(d.open)d.close();await inboxOpen()}
function inboxTick(){if(!document.hidden&&inboxRead())void inboxRefresh()}
document.addEventListener('visibilitychange',inboxTick);
window.addEventListener('online',inboxTick);
setInterval(inboxTick,60000);


// Standalone investment simulator. Projections never enter the financial ledger.
const simRateKey='financas-di-reference',simRateSeed={rate:13.65,date:'2026-12-18',source:'B3'};
function simReadRate(){try{let x=JSON.parse(localStorage.getItem(simRateKey)||'null');if(x&&Number.isFinite(x.rate)&&x.rate>=0&&x.rate<=100&&simValidDate(x.date)&&x.date>=simRateSeed.date&&['BCB','B3'].includes(x.source))return x}catch{}return {...simRateSeed}}
let simReference=simReadRate(),simRateBusy=false,simRateStatus='',simRateAttempt=0;
let simState={kind:'cdi',initial:0,contribution:0,withdrawal:0,percent:105,di:simReference.rate,rateMode:'auto',refDate:simReference.date,period:12,unit:'months',start:now(),tax:0};
function simSaved(){return Array.isArray(db.simulations)?db.simulations.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&x.params&&typeof x.params==='object'):[]}
function simFormValues(form){
 let e=form.elements,number=k=>e[k].value.trim()===''?NaN:Number(e[k].value.replace(',','.'));
 return {kind:e.simKind.value,initial:cents(e.simInitial.value),contribution:cents(e.simContribution.value),withdrawal:cents(e.simWithdrawal.value),percent:number('simPercent'),di:e.simRateMode.value==='auto'?simReference.rate:number('simDI'),rateMode:e.simRateMode.value,refDate:e.simRateMode.value==='auto'?simReference.date:(simState.refDate||''),period:number('simPeriod'),unit:e.simUnit.value,start:e.simStart.value,tax:e.simKind.value==='99pay'?0:number('simTax')}
}
function simPercent(v,digits=2){return (v*100).toLocaleString('pt-BR',{minimumFractionDigits:digits,maximumFractionDigits:digits})+'%'}
function simNetFactor(p){return p.kind==='99pay'?1:1-p.tax/100}
function simRateValue(v,n,factor){
 return '<strong class="pos">'+simPercent(v*factor,n)+'</strong><small class="entry-note">Bruta: '+simPercent(v,n)+'</small>'
}
function simRatesTable(p){
 let a=simRate(p.di,p.percent,252),b=simRate(p.di,p.percent,365),c=simRate(p.di,80,365),factor=simNetFactor(p);
 let rateRows=[['Diária','daily',6],['Mensal equivalente','month',4],['Anual','annual',4]];
 return '<div class="list"><table><thead><tr><th>Taxa líquida</th><th>252 dias</th><th>365 dias</th></tr></thead><tbody>'+rateRows.map(([label,k,n])=>'<tr><td>'+label+'</td><td>'+simRateValue(a[k],n,factor)+'</td><td>'+simRateValue(b[k],n,factor)+'</td></tr>').join('')+'</tbody></table></div>'+
 (p.kind==='99pay'?'<h3>Excedente a R$ 5.000 · 80% do CDI</h3><div class="list"><table><thead><tr><th>Taxa</th><th>365 dias</th></tr></thead><tbody>'+rateRows.map(([label,k,n])=>'<tr><td>'+label+'</td><td>'+simRateValue(c[k],n,1)+'</td></tr>').join('')+'</tbody></table></div>':'')
}
function simPeriodGain(label,v,factor){
 return '<div class="line"><span>'+label+'</span><span><strong class="pos">'+money(Math.round(v*factor))+'</strong>'+(factor!==1?'<small class="entry-note">Bruto: '+money(Math.round(v))+'</small>':'')+'</span></div>'
}
function simResults(p){
 let r=simCalculate(p),factor=simNetFactor(p);
 return '<div class="panel"><h2>Resultado da simulação</h2><div class="tiles">'+tile('Saldo final bruto',Math.round(r.balance))+tile('Total aportado',r.invested)+tile('Rendimento bruto',Math.round(r.gain))+'</div>'+simPeriodGain('Rendimento diário estimado (líquido)',r.firstDayGain,factor)+simPeriodGain('Rendimento mensal estimado (líquido)',r.firstMonthGain,factor)+'<p class="muted">Estimativas do primeiro '+(p.kind==='99pay'?'dia corrido':'dia útil')+' e do primeiro mês, sobre o saldo inicial, antes dos aportes e resgates mensais.</p><div class="line">Total resgatado<strong>'+money(Math.round(r.withdrawn))+'</strong></div><div class="line">IR estimado<strong>'+money(Math.round(r.tax))+'</strong></div><div class="line">Rendimento líquido estimado<strong>'+money(Math.round(r.gain-r.tax))+'</strong></div>'+(r.unmet>.005?'<p class="danger">Resgates sem saldo suficiente: '+money(Math.round(r.unmet))+'. O saldo foi limitado a zero.</p>':'')+'<p class="muted">Aportes e resgates no fim de cada período. Rentabilidade constante, sem garantia de rendimento futuro. IR simulado sobre o ganho total, sem dedução ao longo dos meses.</p></div><div class="panel"><h2>Taxas de rentabilidade</h2>'+simRatesTable(p)+'<p class="muted">IR estimado: '+(p.kind==='99pay'?'0% nesta simulação':p.tax.toLocaleString('pt-BR')+'% sobre os rendimentos')+'. Taxa líquida de cada período após o desconto estimado, sem cobrança diária de IR. Mensal equivalente: 21 dias úteis ou 365/12 dias corridos. A projeção usa '+(p.kind==='99pay'?'os dias corridos de cada período e duas faixas de saldo.':'21 dias úteis por mês.')+'</p></div><details class="panel annual-totals" open><summary>Evolução mensal</summary><div class="list"><table><thead><tr><th>Período</th><th>Rendimento</th><th>Resgate</th><th>Saldo</th></tr></thead><tbody>'+r.rows.map(x=>'<tr><th scope="row">'+esc(monthLabel(x.date.slice(0,7)))+' · '+x.i+'</th><td>'+money(Math.round(x.interest))+'</td><td>'+money(Math.round(x.withdrawn))+'</td><td>'+money(Math.round(x.balance))+'</td></tr>').join('')+'</tbody></table></div></details>'
}
function simRefText(){return 'Referência: '+simReference.rate.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:4})+'% a.a. · '+simReference.date.split('-').reverse().join('/')+' · '+(simReference.source==='BCB'?'Banco Central (SGS 4389)':'B3')+(simRateStatus?' · '+simRateStatus:'')}
let payrollTab=false;
const payrollMoney=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const payrollOld=[0,13471,12912,12490,11451,11250,11088,9135,8245,7490,7315,6169,5483,4770,3825,2627,1078,2627,2325,2210,1926,1765,1078],payrollApr=[0,14077,13493,13052,11966,11756,11587,9546,8616,7827,7644,6447,5730,4985,3997,2745,1127,2745,2430,2309,2013,1844,1127];
let payrollDraft=null;
function payrollProfiles(){try{let a=JSON.parse(localStorage.getItem('financas-payroll-profiles')||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function payrollSnapshot(){let f=$('payrollForm');if(!f)return null;return {values:Object.fromEntries(Array.from(new FormData(f)).filter(([k])=>!k.startsWith('payrollDiscount'))),discounts:Array.from(f.querySelectorAll('#payrollDiscounts .line')).map(e=>[e.querySelector('[name=payrollDiscountName]').value,e.querySelector('[name=payrollDiscountValue]').value])}}
function payrollApplyRank(){let f=$('payrollForm'),i=Number(f.elements.namedItem('payrollRank').value),y=f.elements.namedItem('payrollYear').value,r=Number(f.elements.namedItem('payrollRaise').value||0);if(i>0){let b=y==='2025-01'?payrollOld[i]:y==='2025-04'||y==='2025-05'?payrollApr[i]:payrollRanks[i][1];f.elements.namedItem('soldo').value=(b*(1+r/100)).toFixed(2);f.elements.namedItem('disp').value=payrollAvailability[i]}payrollRefresh()}
function payrollDiscountRow(n='',v=''){let el=$('payrollDiscounts');if(!el)return;let row=document.createElement('div');row.className='line';row.innerHTML='<input name="payrollDiscountName" placeholder="Descrição" aria-label="Descrição do desconto"><input name="payrollDiscountValue" type="number" min="0" step="0.01" placeholder="R$ 0,00" aria-label="Valor do desconto"><button type="button" data-act="payrollRemoveDiscount">Excluir</button>';row.querySelector('[name=payrollDiscountName]').value=n;row.querySelector('[name=payrollDiscountValue]').value=v;el.appendChild(row)}
function payrollRestoreDraft(){let f=$('payrollForm');if(!f)return;if(payrollDraft){for(let [k,v] of Object.entries(payrollDraft.values||{})){let e=f.elements.namedItem(k);if(e)e.value=v}for(let [n,v] of payrollDraft.discounts||[])payrollDiscountRow(n,v)}payrollRefresh()}
function payrollSaveProfile(){let name=prompt('Nome do perfil');if(!name?.trim())return;let a=payrollProfiles(),i=a.findIndex(x=>x.name===name.trim());if(i>=0&&!confirm('Substituir perfil existente?'))return;let item={name:name.trim(),draft:payrollSnapshot()};if(i>=0)a[i]=item;else a.push(item);try{localStorage.setItem('financas-payroll-profiles',JSON.stringify(a));payrollDraft=item.draft;render();alert('Perfil salvo neste aparelho.')}catch{alert('Não foi possível salvar o perfil.')}}

const payrollRanks=[['Manual',0],['Tenente-Brigadeiro',14711],['Major-Brigadeiro',14100],['Brigadeiro',13639],['Coronel',12505],['Tenente-Coronel',12285],['Major',12108],['Capitão',9976],['1º Tenente',9004],['2º Tenente',8179],['Aspirante a Oficial',7988],['Suboficial',6737],['1º Sargento',5988],['2º Sargento',5209],['3º Sargento',4177],['Cabo engajado',2869],['Cabo não engajado',1177],['Taifeiro-Mor',2869],['Taifeiro 1ª classe',2539],['Taifeiro 2ª classe',2413],['Soldado especializado',2103],['Soldado engajado',1927],['Soldado não engajado',1177]];
const payrollAvailability=[0,41,38,35,32,26,20,12,6,5,5,32,20,12,6,6,6,5,5,5,5,5,5];
const payrollFields=[['soldo','Soldo (R$)',0],['hab','Habilitação (%)',0],['mil','Adicional militar (%)',16],['disp','Disponibilidade (%)',0],['organic','Compensação orgânica (%)',0],['extra','Outros rendimentos tributáveis (R$)',0],['exempt','Rendimentos isentos (R$)',0],['pension','Pensão militar (%)',10.5],['health','FUNSA (%)',1.3],['healthDep','Dependentes FUNSA',0],['healthRate','FUNSA por dependente (%)',0.55],['irDep','Dependentes IRRF',0],['legal','Outras deduções legais do IR descontadas em folha (R$)',0]];
function payrollRead(){let f=$('payrollForm');return {year:f.elements.namedItem('payrollYear').value,...Object.fromEntries(payrollFields.map(([k])=>[k,Number(f.elements.namedItem(k).value)])),other:Array.from(f.querySelectorAll('[name=payrollDiscountValue]')).reduce((sum,e)=>sum+Math.round(Number(e.value||0)*100),0)/100}}
function payrollRefresh(){let el=$('payrollResult');if(!el)return;let f=$('payrollForm'),h=f.elements.namedItem('hab'),selHab=f.elements.namedItem('payrollHab');if(selHab&&selHab.value!=='manual'&&Number(selHab.value)!==Number(h.value))selHab.value=['0','12','27','45','68','73'].includes(String(Number(h.value)))?String(Number(h.value)):'manual';try{let p=payrollRead(),x=payrollCalc(p);for(let [k,v] of Object.entries({hab:x.hab,mil:x.mil,disp:x.disp,organic:x.organic,pension:x.pension,health:x.gross*p.health/100,healthRate:x.gross*p.healthDep*p.healthRate/100})){let out=$('payrollAmount_'+k);if(out)out.textContent=payrollMoney(v)}el.innerHTML='<h2>Líquido estimado: '+payrollMoney(x.net)+'</h2>'+[['Bruto',x.gross],['Habilitação',x.hab],['Adicional militar',x.mil],['Disponibilidade',x.disp],['Compensação orgânica',x.organic],['Pensão militar',x.pension],['FUNSA',x.health],['Base IRRF',x.base],['IRRF',x.ir],['Outros descontos',p.other],['Total de descontos',x.discount]].map(([k,v])=>'<div class="line">'+k+' <strong>'+payrollMoney(v)+'</strong></div>').join('')}catch(e){el.textContent=e.message}}
function payrollView(){return '<h1>Simulador de contracheque</h1><div class="panel" id="payrollResult"></div><div class="panel"><form id="payrollForm">'+sel('Perfil salvo','payrollProfile',[['','Selecionar perfil'],...payrollProfiles().map((x,i)=>[String(i),x.name])],'')+'<div class="actions"><button type="button" data-act="payrollSaveProfile">Salvar perfil</button><button type="button" data-act="payrollDeleteProfile">Excluir perfil</button></div>'+sel('Referência','payrollYear',[['2025-01','2025 · janeiro a março'],['2025-04','2025 · abril'],['2025-05','2025 · maio a dezembro'],['2026','2026'],['2027','2027 · projeção'],['2028','2028 · projeção'],['2029','2029 · projeção'],['2030','2030 · projeção']],'2026')+field('Reajuste hipotético do soldo (%)','payrollRaise',0,'number','min="0" max="1000" step="any"')+sel('Posto ou graduação','payrollRank',payrollRanks.map(([n,v],i)=>[String(i),n]),'0')+payrollFields.map(([k,n,v])=>(k==='hab'?sel('Tipo de habilitação','payrollHab',[['0','Sem habilitação — 0%'],['12','Formação — 12%'],['27','Especialização — 27%'],['45','Aperfeiçoamento — 45%'],['68','Altos Estudos II — 68%'],['73','Altos Estudos I — 73%'],['manual','Percentual manual']],'0'):'')+field(n,k,v,'number','min="0" step="any"')+(['hab','mil','disp','organic','pension','health','healthRate'].includes(k)?'<small class="muted" id="payrollAmount_'+k+'"></small>':'')).join('')+'<h2>Outros descontos</h2><div id="payrollDiscounts"></div><button type="button" data-act="payrollAddDiscount">Adicionar desconto</button>'+'<p class="muted">Estimativa mensal. Projeções após 2026 mantêm a tabela de 2026, com reajuste informado; não são previsão legal. Pensão e FUNSA sobre a remuneração bruta, conforme parâmetros desta simulação. Disponibilidade conforme posto, editável. IRRF usa a dedução mais vantajosa, incluindo FUNSA por opção de simulação. Não altera lançamentos.</p><button type="submit">Calcular</button></form></div>'}
function simulatorView(){return '<div class="actions"><button data-act="payrollInvest">Investimentos</button><button data-act="payrollOpen">Contracheque</button></div>'+(payrollTab?payrollView():simView())}

function simView(){
 let p=simState,manual=p.rateMode==='manual',is99=p.kind==='99pay',res='';try{res=simResults(p)}catch(e){res='<p class="danger">'+esc(e.message)+'</p>'}
 return '<h1>Simulador de investimento</h1><div class="panel"><form id="simForm">'+sel('Modalidade','simKind',[['cdi','Investimento CDI · 252 dias úteis'],['99pay','99Pay · 365 dias corridos']],p.kind)+
 '<div class="line"><small id="simRateStatus">'+esc(simRefText())+'</small><button type="button" data-act="simRateRefresh" '+(simRateBusy?'disabled':'')+'>Atualizar DI</button></div>'+
 sel('Taxa DI','simRateMode',[['auto','Referência automática'],['manual','Informar manualmente']],p.rateMode)+field('Taxa DI anual (%)','simDI',manual?p.di:simReference.rate,'number','min="0" max="100" step="any" '+(manual?'':'readonly'))+
 field('Percentual do CDI (%)','simPercent',p.percent,'number','min="0" max="1000" step="any"')+
 '<p id="sim99Info" class="muted" '+(is99?'':'hidden')+'>99Pay: percentual informado até R$ 5.000; excedente a 80% do CDI. Capitalização diária inclusive fins de semana. Sem desconto de IR nesta simulação; condições reais podem mudar.</p>'+
 field('Investimento inicial (R$)','simInitial',fmt(p.initial))+'<button type="button" data-act="simUseReserve">Usar saldo efetivo da reserva · '+monthLabel(month)+'</button>'+
 field('Aporte mensal (R$)','simContribution',fmt(p.contribution))+field('Resgate mensal (R$)','simWithdrawal',fmt(p.withdrawal))+
 '<div class="formgrid">'+field('Prazo','simPeriod',p.period,'number','min="1" max="600" step="1"')+sel('Unidade','simUnit',[['months','Meses'],['years','Anos']],p.unit)+'</div>'+
 field('Data inicial','simStart',p.start,'date','required')+
 '<div id="simTaxGroup" '+(is99?'hidden':'')+'>'+field('IR estimado sobre o rendimento (%)','simTax',p.tax,'number','min="0" max="100" step="any"')+'<small class="muted">Percentual informado manualmente; não aplica automaticamente a tabela tributária.</small></div>'+
 '<div class="actions"><button type="button" class="primary" data-act="simSave">Salvar simulação</button><button type="button" data-act="simReset">Limpar</button></div></form></div><div id="simResults">'+res+'</div><div class="panel"><h2>Simulações salvas</h2>'+ (simSaved().map(x=>'<div class="line"><span>'+esc(x.name)+'<small class="entry-note">'+esc(x.params.kind==='99pay'?'99Pay':'CDI')+' · '+esc(String(x.params.percent))+'% do CDI</small></span><div class="actions"><button data-act="simLoad" data-id="'+esc(x.id)+'">Abrir</button><button data-act="simDelete" data-id="'+esc(x.id)+'">Excluir</button></div></div>').join('')||'<p class="muted">Nenhuma simulação salva.</p>')+'</div>'
}
function simRefreshResult(){
 let form=$('simForm');if(!form||page!=='simulator')return;
 let e=form.elements,manual=e.simRateMode.value==='manual',is99=e.simKind.value==='99pay',status=$('simRateStatus');
 e.simDI.readOnly=!manual;if(!manual)e.simDI.value=simReference.rate;
 $('sim99Info').hidden=!is99;$('simTaxGroup').hidden=is99;if(status)status.textContent=simRefText();let refresh=form.querySelector('[data-act="simRateRefresh"]');if(refresh)refresh.disabled=simRateBusy;
 try{let p=simFormValues(form);let html=simResults(p);simState=p;$('simResults').innerHTML=html}catch(err){$('simResults').innerHTML='<p class="danger">'+esc(err.message)+'</p>'}
}
function simRateRecord(rows){
 if(!Array.isArray(rows))throw Error('Resposta DI inválida.');
 let records=rows.map(x=>{let d=String(x.data||'').split('/').reverse().join('-'),v=String(x.valor??'').trim();return {date:d,rate:v?Number(v.replace(',','.')):NaN,source:'BCB'}}).filter(x=>simValidDate(x.date)&&x.date<=now()&&Number.isFinite(x.rate)&&x.rate>=0&&x.rate<=100).sort((a,b)=>b.date.localeCompare(a.date));
 if(!records.length)throw Error('Taxa DI indisponível.');return records[0]
}
async function simUpdateDI(force=false){
 if(simRateBusy||(!force&&Date.now()-simRateAttempt<300000))return;
 if(navigator.onLine===false){simRateStatus='Offline · última referência';simRefreshResult();return}
 simRateAttempt=Date.now();simRateBusy=true;simRateStatus='Consultando…';simRefreshResult();
 let controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{let response=await fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/5?formato=json',{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('Consulta indisponível.');let x=simRateRecord(await response.json());
  if(x.date>=simReference.date){simReference=x;try{localStorage.setItem(simRateKey,JSON.stringify(x))}catch{}simRateStatus='Consultada'}else simRateStatus='Mantida a referência mais recente';
 }catch{simRateStatus='Consulta indisponível · última referência'}finally{clearTimeout(timeout);simRateBusy=false;if(simState.rateMode==='auto'){simState.di=simReference.rate;simState.refDate=simReference.date}simRefreshResult()}
}
function simUseReserve(){let f=$('simForm');if(!f)return;f.elements.simInitial.value=money(Math.max(0,reserveBalances(month).effective));simRefreshResult()}
function simReset(){simState={kind:'cdi',initial:0,contribution:0,withdrawal:0,percent:105,di:simReference.rate,rateMode:'auto',refDate:simReference.date,period:12,unit:'months',start:now(),tax:0};render()}
function simSave(){let p;try{p=simFormValues($('simForm'));simCalculate(p)}catch(e){alert(e.message);return}modal('Salvar simulação',field('Nome','name','','text','required maxlength="100"'),f=>update(()=>{let name=String(f.get('name')||'').trim();if(!name)throw Error('Informe o nome.');db.simulations??=[];db.simulations.push({id:uid(),name,params:{...p},date:now()})}))}
function simLoad(id){let x=simSaved().find(x=>x.id===id);if(!x)return;try{simCalculate(x.params);simState={...x.params,rateMode:'manual'};render()}catch(e){alert('Simulação inválida: '+e.message)}}
function simDelete(id){if(!simSaved().some(x=>x.id===id)||!confirm('Excluir esta simulação?'))return;update(()=>{db.simulations=simSaved().filter(x=>x.id!==id)})}

document.addEventListener('submit',e=>{if(e.target?.id==='simForm'){e.preventDefault();simRefreshResult()}});window.addEventListener('online',()=>{if(page==='simulator')void simUpdateDI(true)});

const cloudBase='https://qslawbgnfppjpkvifdmc.supabase.co',cloudApi='sb_publishable_2a_hz7-BB9W56k7kvJ2y_Q_TZ7YIhig',cloudStorage='financas-cloud-v1';
let cloudBusy=false,cloudStatus='',cloudAttempt=0;
function cloudRead(){try{return JSON.parse(localStorage.getItem(cloudStorage)||'null')}catch{return null}}
function cloudWrite(c){localStorage.setItem(cloudStorage,JSON.stringify(c))}
function cloudHex(a){return Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('')}
function cloudBytes(s){if(typeof s!=='string'||s.length%2||!/^[0-9a-f]+$/.test(s))throw Error('Backup inválido.');return Uint8Array.from(s.match(/../g),x=>parseInt(x,16))}
async function cloudKey(pass,salt){let k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},true,['encrypt','decrypt'])}
async function cloudEncrypt(raw,c){let iv=crypto.getRandomValues(new Uint8Array(12)),k=await crypto.subtle.importKey('raw',cloudBytes(c.key),'AES-GCM',false,['encrypt']);return {v:1,salt:c.salt,iv:cloudHex(iv),data:cloudHex(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(raw)))}}
async function cloudDecrypt(payload,pass){if(payload.v!==1)throw Error('Versão de backup incompatível.');let k=await cloudKey(pass,cloudBytes(payload.salt));return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:cloudBytes(payload.iv)},k,cloudBytes(payload.data)))}
async function cloudRequest(path,method='GET',body=null,token='',prefer=''){let h={apikey:cloudApi,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;if(prefer)h.Prefer=prefer;let ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),20000);try{let res=await fetch(cloudBase+path,{method,headers:h,body:body===null?undefined:JSON.stringify(body),cache:'no-store',signal:ctrl.signal});if(!res.ok)throw Error('Supabase: '+res.status+'. Verifique a conexão ou reconecte a conta.');let t=await res.text();return t?JSON.parse(t):null}finally{clearTimeout(timer)}}
async function cloudSession(c){if(c.expires>Date.now()+90000)return c;let x=await cloudRequest('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:c.refresh});if(cloudRead()?.refresh!==c.refresh)throw Error('Sessão alterada.');let n={...c,access:x.access_token,refresh:x.refresh_token,expires:Date.now()+x.expires_in*1000};cloudWrite(n);return n}
function cloudBackupPanel(){let c=cloudRead();return '<div class="panel"><h2>Backup automático · Supabase</h2><p id="cloudStatus">'+esc(cloudStatus||(c?'Ativado · último backup: '+(c.last?new Date(c.last).toLocaleString('pt-BR'):'pendente'):'Desativado'))+'</p><div class="actions">'+(c?'<button data-act="cloudNow" class="primary">Realizar backup agora</button><button data-act="cloudHistory">Histórico de backups</button><button data-act="cloudDisconnect">Desativar neste aparelho</button>':'<button data-act="cloudConnect" class="primary">Ativar backup automático</button>')+'</div><p class="muted">AES-256-GCM · até 30 versões · diariamente se houver alterações, com o app ativo e internet. Guarde a senha de criptografia fora do aparelho. A chave fica neste dispositivo para permitir backups automáticos.</p></div>'}
function cloudSay(t){cloudStatus=t;let el=$('cloudStatus');if(el)el.textContent=t}
function cloudConnect(){if(cloudBusy)return;modal('Ativar backup automático',field('E-mail','email','','email','required autocomplete="username"')+field('Senha da conta','password','','password','required autocomplete="current-password"')+field('Senha de criptografia (mínimo 12 caracteres)','secret','','password','required minlength="12" autocomplete="new-password"')+field('Confirmar senha de criptografia','repeat','','password','required minlength="12" autocomplete="new-password"')+'<p>Guarde a senha de criptografia. Ela não será enviada ao servidor. Em outro aparelho, use a mesma senha para restaurar.</p>',async f=>{let pass=String(f.get('secret'));if(pass.length<12||pass!==f.get('repeat'))throw Error('Confira a senha de criptografia.');let x=await cloudRequest('/auth/v1/token?grant_type=password','POST',{email:String(f.get('email')).trim(),password:String(f.get('password'))});let rows=await cloudRequest('/rest/v1/finance_backups?select=id&limit=1','GET',null,x.access_token);let salt=crypto.getRandomValues(new Uint8Array(16)),k=await cloudKey(pass,salt);cloudWrite({access:x.access_token,refresh:x.refresh_token,expires:Date.now()+x.expires_in*1000,salt:cloudHex(salt),key:cloudHex(await crypto.subtle.exportKey('raw',k)),last:0,hash:'',hold:rows.length>0});cloudSay(rows.length?'Histórico existente: restaure ou faça backup manual para ativar os automáticos.':'Ativado · primeiro backup pendente');render();if(!rows.length)void cloudTick(true);return true},'Ativar')}
async function cloudTick(force=false){if(baseReadError){cloudSay('Backup bloqueado: base local inválida.');return;}let c=cloudRead();if(!c||cloudBusy||navigator.onLine===false||(!force&&(c.hold||Date.now()-cloudAttempt<60000||document.visibilityState==='hidden')))return;cloudAttempt=Date.now();cloudBusy=true;try{let raw=localStorage.getItem(key)||JSON.stringify(db),hash=(validateBase(JSON.parse(raw)),cloudHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))));if(!force&&(hash===c.hash||c.last&&new Date(c.last).toDateString()===new Date().toDateString()))return;cloudSay('Enviando backup criptografado…');c=await cloudSession(c);let payload=await cloudEncrypt(raw,c);let rows=await cloudRequest('/rest/v1/finance_backups','POST',{payload},c.access,'return=representation');if(!rows?.[0]?.id)throw Error('Envio não confirmado.');let saved={...c,last:Date.parse(rows[0].created_at)||Date.now(),hash,hold:false};cloudWrite(saved);cloudSay('Último backup: '+new Date(saved.last).toLocaleString('pt-BR'));try{let old=await cloudRequest('/rest/v1/finance_backups?select=id&order=created_at.desc,id.desc&offset=30','GET',null,c.access);for(let row of old||[])await cloudRequest('/rest/v1/finance_backups?id=eq.'+encodeURIComponent(row.id),'DELETE',null,c.access)}catch{cloudSay('Último backup: '+new Date(saved.last).toLocaleString('pt-BR')+' · limpeza de versões pendente')}}catch(e){cloudSay('Backup pendente · '+e.message)}finally{cloudBusy=false}}
async function cloudHistory(){if(cloudBusy)return;let c=cloudRead();if(!c)return;cloudBusy=true;try{c=await cloudSession(c);let rows=await cloudRequest('/rest/v1/finance_backups?select=id,created_at&order=created_at.desc,id.desc&limit=30','GET',null,c.access);modal('Histórico de backups',rows.length?rows.map(r=>'<div class="line">'+esc(new Date(r.created_at).toLocaleString('pt-BR'))+' <button type="button" data-act="cloudRestore" data-id="'+esc(r.id)+'">Restaurar</button><button type="button" data-act="cloudVerify" data-id="'+esc(r.id)+'">Verificar</button></div>').join(''):'<p>Nenhum backup encontrado.</p>',()=>true,'Fechar')}catch(e){alert(e.message)}finally{cloudBusy=false}}
async function cloudRestore(id){if(cloudBusy)return;$('modal').close();modal('Restaurar backup criptografado',field('Senha de criptografia','secret','','password','required autocomplete="off"')+'<p>Os dados atuais só serão substituídos após confirmação.</p>',async f=>{if(cloudBusy)return false;cloudBusy=true;try{let c=await cloudSession(cloudRead()),rows=await cloudRequest('/rest/v1/finance_backups?select=payload&id=eq.'+encodeURIComponent(id),'GET',null,c.access);if(!rows?.length)throw Error('Backup não encontrado.');let raw;try{raw=await cloudDecrypt(rows[0].payload,String(f.get('secret')))}catch{throw Error('Senha incorreta ou backup inválido.')}if(!restoreBackup(raw))return false;let k=await cloudKey(String(f.get('secret')),cloudBytes(rows[0].payload.salt));cloudWrite({...c,key:cloudHex(await crypto.subtle.exportKey('raw',k)),salt:rows[0].payload.salt,hold:false,last:Date.now(),hash:cloudHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(db))))});cloudSay('Backup restaurado.');return true}finally{cloudBusy=false}},'Restaurar')}
async function cloudVerify(id){if(cloudBusy)return;$('modal').close();modal('Verificar integridade do backup',field('Senha de criptografia','secret','','password','required autocomplete="off"')+'<p>Nenhum lançamento será alterado.</p>',async f=>{if(cloudBusy)return false;cloudBusy=true;try{let c=await cloudSession(cloudRead()),rows=await cloudRequest('/rest/v1/finance_backups?select=payload&id=eq.'+encodeURIComponent(id),'GET',null,c.access);if(!rows?.length)throw Error('Backup não encontrado.');let raw=await cloudDecrypt(rows[0].payload,String(f.get('secret')));let obj=validateBase(JSON.parse(raw));migrateCategories(obj);validateBase(obj);alert('Backup íntegro: criptografia e estrutura verificadas. Nenhum dado foi substituído.');return true}catch(e){throw Error('Não foi possível validar o backup: '+e.message)}finally{cloudBusy=false}},'Verificar')}
async function cloudDisconnect(){if(cloudBusy||!confirm('Desativar backups neste aparelho? As cópias na nuvem serão mantidas.'))return;let c=cloudRead();cloudBusy=true;try{if(c&&navigator.onLine!==false){try{c=await cloudSession(c);await cloudRequest('/auth/v1/logout?scope=local','POST',null,c.access)}catch{alert('Não foi possível revogar a sessão no servidor. A conexão local será removida.')}}}finally{localStorage.removeItem(cloudStorage);cloudStatus='';cloudBusy=false;render()}}

render();inboxTick();initStickyNav();setInterval(()=>void cloudTick(),60000);window.addEventListener('online',()=>void cloudTick());document.addEventListener('visibilitychange',()=>{if(!document.hidden)void cloudTick()});void cloudTick();if(location.protocol==='https:'||location.hostname==='localhost')navigator.serviceWorker?.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});

document.addEventListener('input',e=>{if(e.target.form?.id==='payrollForm'){if(e.target.name==='payrollHab'&&e.target.value!=='manual')e.target.form.elements.namedItem('hab').value=e.target.value;if(e.target.name==='payrollRaise')payrollApplyRank();else payrollRefresh();payrollDraft=payrollSnapshot()}});document.addEventListener('change',e=>{if(e.target.form?.id!=='payrollForm')return;if(e.target.name==='payrollProfile'&&e.target.value!==''){let p=payrollProfiles()[Number(e.target.value)];if(p){payrollDraft=p.draft;render();$('payrollForm').elements.namedItem('payrollProfile').value=e.target.value}return}if(e.target.name==='payrollHab'&&e.target.value!=='manual'){e.target.form.elements.namedItem('hab').value=e.target.value;payrollRefresh()}if(['payrollRank','payrollYear'].includes(e.target.name))payrollApplyRank();payrollDraft=payrollSnapshot()});document.addEventListener('submit',e=>{if(e.target.id==='payrollForm'){e.preventDefault();payrollRefresh();payrollDraft=payrollSnapshot()}});