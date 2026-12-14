"""Run against an isolated localhost server with Playwright, Chromium, openpyxl and pdftotext."""
from playwright.sync_api import sync_playwright
from openpyxl import Workbook, load_workbook
from tempfile import TemporaryDirectory
from pathlib import Path
from subprocess import check_output
from datetime import datetime
import sys
with TemporaryDirectory() as tmp, sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':390,'height':844})
 p=ctx.new_page()
 p.set_default_timeout(4000)
 errors=[]
 messages=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def dialog(d):
  messages.append(d.message)
  print(d.message)
  d.accept()
 p.on('dialog',dialog)
 p.goto(sys.argv[1])
 ev=p.evaluate
 def click(action):p.locator('[data-act="'+action+'"]').first.click()
 def tab(t):p.locator('[data-tab="'+t+'"]').click()
 def fill(k,v):p.locator('#modal [name="'+k+'"]').fill(v)
 def submit():
  p.locator('#modal [type=submit]').click()
  assert not ev("$('modal').open"),messages
 assert not errors and not messages,(errors,messages)
 ev('async()=>{await navigator.serviceWorker.ready}')
 ev("""()=>{db.start='2023-11';month='2023-11';year=2023;db.initial=10000;save();render()}""")
 assert ev("cents('1.234,56')===123456&&cents(1.005)===101&&wifeValue(5000,101)===51&&wifeValue({cash:87},100)===87&&wifeValue({bp:0},100)===0&&wifeValue(10000,100)===100")
 ev("editCell(db.cats.find(c=>c.name==='Energia').id,month)")
 fill('v','20,01')
 p.check('[name=shared]');p.check('[name=repeat]');submit()
 assert ev('Object.keys(db.cells).length===14&&plan(month)===-1000')
 tab('entries');click('newPurchase')
 p.select_option('[name=kind]','part')
 for k,v in [('desc','Teste'),('n','24'),('first','22'),('v','240,01')]:fill(k,v)
 p.check('[name=shared]');p.select_option('[name=unit]','cash');fill('share','7,31');submit()
 assert ev("['2023-11','2023-12','2024-01','2024-02'].map(m=>entries(m)[0]?.part)") == ['22/24','23/24','24/24',None]
 assert ev("entries('2024-01')[0].v===1001&&sharedTotals(month).wife===1732")
 click('newPurchase');p.select_option('[name=kind]','rec');p.select_option('[name=method]','PIX')
 fill('desc','Teste PIX');fill('v','5');fill('end','2024-02');p.check('[name=shared]');submit()
 assert ev("entries('2024-02').length===1&&!entries('2024-03').length&&cell(db.purchases[1].cat,month).v===500&&cardTotal(db.cards[0].id,month)===1000")
 click('cash');p.check('[name=done]');fill('date','2023-11-04');submit()
 tab('shared');click('discount');fill('v','-1,50');fill('desc','Crédito');submit()
 assert ev('cell(db.links.linda,month).v===1832')
 click('sharedReceipt');fill('v','4,10');fill('date','2023-11-07');submit()
 assert ev("actual(month)===-90&&balances('2024-01').ai===9910&&sharedTotals(month).remaining===1422")
 ev("editPurchase(db.purchases[0].id,month)");fill('share','7');submit()
 assert ev("cell(db.links.linda,month).v===1801&&actual(month)===-90")
 p.click('#theme')
 path=Path(tmp)/'report.pdf'
 p.pdf(path=path,format='A4',print_background=True)
 txt=check_output(['pdftotext','-layout',str(path),'-']).decode()
 assert 'Total a pagar' in txt and '13,91' in txt and 'Minha parte' not in txt and 'Crédito' in txt,txt
 ev("""()=>{for(let i=0;i<110;i++)db.discounts.push({m:month,v:-1,desc:'Linha '+i,id:uid()});render()}""")
 p.pdf(path=path,format='A4',print_background=True)
 txt=check_output(['pdftotext','-layout',str(path),'-']).decode()
 assert txt.count('Cartão')>=3 and txt.count('Total a pagar')==1 and 'Linha 109' in txt and 'http' not in txt
 ev('db.discounts.splice(1);render()')
 ev("deletePurchase(db.purchases[0].id,month)");submit()
 assert ev("cell(db.links.linda,month).v===1101&&actual(month)===-90")
 ev("""()=>{db.cells[db.links.reserve+'|'+month]={v:500,done:false};db.yields[month]=55}""")
 assert ev("reserve(month,false)===555&&reserve(month,true)===55")
 ev("""()=>{Object.assign(db.cells[db.links.reserve+'|'+month],{done:true,date:month+'-02'});db.cells[db.links.withdraw+'|'+month]={v:200,done:true,date:month+'-03'};save()}""")
 assert ev("reserve(month,true)===355&&actual(month)===-390")
 tab('overview');click('close')
 assert ev("(()=>{try{guard(month)}catch{return true}})()")
 for t in ['settings','overview','entries','cards','invest','analysis','shared']:
  tab(t);assert ev('document.documentElement.scrollWidth<=innerWidth'),t
 tab('settings')
 with p.expect_download() as download:click('export')
 dest=Path(tmp)/'export.xlsx';download.value.save_as(dest)
 assert len(load_workbook(dest).sheetnames)==5
 old=ev("localStorage.getItem(key)")
 ctx.set_offline(True);p.reload()
 assert ev("db.closed[month]&&month==='2023-11'&&actual(month)===-390")
 tab('settings')
 w=Workbook();s=w.active;s.title='Visão Geral'
 s.append(['Categoria','Nov/2027','Dez/2027']);s.append(['Receitas']);s.append(['Salário','1.234,56',300]);s.append(['Total',900,900])
 s=w.create_sheet('Lançamentos')
 s.append(['Mês da fatura','Cartão','Descrição da compra','Número da parcela','Valor da parcela','Compartilhada'])
 for card in ['C6','Inter','XP']:s.append([datetime(2027,11,1),card,'Teste','22/24',10.01,'Sim'])
 s.append(['Total','','Total','',30.03])
 file=Path(tmp)/'Finanças 2027.xlsx';w.save(file)
 p.goto(sys.argv[1]+'?importar=1')
 assert p.locator('#excelFile').get_attribute('accept') is None
 p.set_input_files('#excelFile',{'name':'teste.numbers','mimeType':'application/octet-stream','buffer':b'teste'})
 p.wait_for_selector('#excelStatus:text("Exportar")')
 ev("window.savedDialogs={confirm,alert};window.confirm=()=>false;window.alert=()=>{}")
 p.set_input_files('#excelFile',{'name':'erro.xlsx','mimeType':'application/octet-stream','buffer':b'invalido'})
 p.wait_for_selector('#excelStatus:text("Nenhum registro")')
 assert ev('localStorage.getItem(key)')==old
 for cancel in [True,False]:
  p.set_input_files('#excelFile',{'name':file.name,'mimeType':'application/octet-stream','buffer':file.read_bytes()})
  p.wait_for_selector('dialog[open]')
  if cancel:
   click('dismiss');assert ev('localStorage.getItem(key)')==old
  else:
   p.click('#modal [type=submit]')
   assert ev("$('modal').open && localStorage.getItem(key)") == old
   p.check('[name=replace]');submit()
 ev("Object.assign(window,savedDialogs);history.replaceState(null,'',location.pathname)")
 assert ev("month==='2027-11'&&db.purchases.length===3&&entries(month)[0].part==='22/24'&&sharedTotals(month).wife===1503&&sumGroup('income',month)===124959&&actual(month)===0")
 tab('settings');click('recover')
 assert ev("db.closed[month]&&actual(month)===-390")
 tab('settings')
 p.set_input_files('#restoreFile',{'name':'backup.json','mimeType':'application/json','buffer':('\ufeff'+old).encode()})
 p.wait_for_selector('[data-act=close]')
 assert ev("db.closed[month]&&actual(month)===-390")
 ev("restoreBackup('{}')")
 assert ev("db.closed[month]&&actual(month)===-390")
 ev("""()=>{let d=fresh();d.start='2027-02';d.cells[d.cats[0].id+'|2027-03']={v:100,done:false};restoreBackup(JSON.stringify(d))}""")
 assert ev("month==='2027-03'")
 click('month');p.reload();assert ev("month==='2027-02'")
 p.set_viewport_size({'width':1350,'height':840});p.reload()
 assert p.locator('.annual').count()==1
 # Read a v2 record with no new properties. Existing Linda and receipt refer to the same money.
 ev("""()=>{let d=fresh();d.start='2023-01';let m=d.start
 d.cats.push({id:'old',g:'income',name:'Linda ❤️'})
 d.cells['old|'+m]={v:1500,date:m+'-03',done:true};d.sharedReceipts[m]=1500
 d.cells[d.cats.find(c=>c.name==='Energia').id+'|'+m]={v:3000,share:5000,done:false}
 d.closed[m]=true;localStorage.setItem(key,JSON.stringify(d));localStorage.removeItem(key+'-month')}""")
 p.reload()
 assert ev("actual('2023-01')===1500&&sharedTotals('2023-01').received===1500&&db.cats.find(c=>c.name==='Energia').g==='fixed'&&db.closed['2023-01']")
 assert ev("""()=>{let old=localStorage.getItem(key),set=Storage.prototype.setItem
 Storage.prototype.setItem=function(k,v){if(k===key)throw Error('quota');set.call(this,k,v)}
 restoreBackup(JSON.stringify(fresh()));Storage.prototype.setItem=set
 return old===localStorage.getItem(key)&&actual('2023-01')===1500}""")
 assert ev("""async()=>{let result=await parseBook(makeXlsx([['Visão Geral',[['Categoria','Jan/2027'],['Despesas fixas'],['Mercado',21.55]]],['Lançamentos',[['Mês','Cartão','Descrição','Parcela','Valor'],['01/01/2027','C6','Fictício','2/5',5]]]]));return result.purchases[0].label==='2/5'&&Object.values(result.cells)[0].v===2155}""")
 assert ev("""()=>{let d=parseRows([{name:'lancamentos',rows:[['Mês','Cartão','Descrição','Parcela','Valor total da compra'],['Dez/2027','Inter','Teste','22/24','240,00']]}]);return d.purchases[0].value===1000}""")
 assert ev("""()=>{let d=parseRows([{name:'visao geral',rows:[['Categoria','Jan/2027'],['Mercado',45]]},{name:'lancamentos',rows:[['Mês','Cartão','Descrição','Parcela','Valor','Categoria'],['Jan/2027','PIX','Teste',1,25,'Mercado']]},{name:'despesas compartilhadas',rows:[['Mês','Descrição','Valor','Parte da esposa'],['Jan/2027','Mercado',20,10]]}]);let x=Object.values(d.cells)[0];return x.v===2000&&x.share.cash===1000}""")
 assert not errors,errors
 print('OK')
