import {markets} from './auctions/registry.js'
import {parseValue,required,margin,selling,purchase,limit,divide} from './calculator.js'
import {fresh,restore,save} from './settings.js'

const $=id=>document.getElementById(id)
const yen=n=>Number.isFinite(n)?'¥'+n.toLocaleString('ja-JP'):'—'
const number=id=>parseValue($(id).value.replace(/^([0-9]{1,3})((?:,[0-9]{3})+)$/,v=>v.replaceAll(',','')))
for(const id of ['sale','bid']){
  $(id).onfocus=()=>{
    if(Number.isFinite(number(id))) $(id).value=number(id)
    $(id).select()
  }
  $(id).onblur=()=>{
    if(Number.isFinite(number(id))) $(id).value=number(id).toLocaleString('ja-JP')
  }
  $(id).onkeydown=e=>{
    if(e.key==='Enter') id==='sale'?$('bid').focus():$(id).blur()
  }
}
const common={selling:'販売手数料（%）',out:'発送送料',material:'販売梱包資材費',other:'その他販売経費',saleRound:'販売手数料の端数'}
const local={incoming:'仕入れ送料',pack:'仕入れ梱包費',count:'按分点数（点）',extra:'その他仕入れ経費／点',unit:'入札単位',origin:'入札起点',taxRound:'商品消費税の端数',feeRound:'落札手数料の端数',feeTaxRound:'手数料消費税の端数'}
const rounding={ceil:'切り上げ',floor:'切り捨て',round:'四捨五入'}
const taxes={excluded:'税抜',included:'税込',free:'税対象外'}
let state=restore(), temp=null
const profile=()=>temp??{...state.shared,...state.profiles[state.market]}
function persist(){
  $('notice').textContent=save(state)?'':'端末に保存できません。'
}
function options(id,items){
  $(id).replaceChildren(...Object.entries(items).map(([k,v])=>new Option(v,k)))
}
function fields(container,labels){
  for(const [id,name] of Object.entries(labels)){
    const label=document.createElement('label')
    const round=id.endsWith('Round')
    label.textContent=name+(round||name.includes('（')?'':'（円）')
    const input=document.createElement(round?'select':'input')
    input.id=id
    label.append(input)
    $(container).append(label)
    if(round) options(id,rounding)
    else input.inputMode=id==='selling'?'decimal':'numeric'
  }
}
fields('shared',common)
fields('specific',local)
for(const [key,m] of Object.entries(markets)){
  const b=document.createElement('button')
  b.innerHTML='<span>'+m.name+'</span><span>'+(m.short??m.name)+'</span>'
  b.dataset.market=key
  b.title=m.name
  b.onclick=()=>{
    if(key===state.market) return
    state.market=key
    temp=null
    $('bid').value=''
    load()
    persist()
  }
  $('markets').append(b)
}
const keys=[...Object.keys(common),...Object.keys(local),'tax','variant']
function load(){
  const m=markets[state.market], c=profile()
  for(const b of $('markets').children) b.setAttribute('aria-pressed',b.dataset.market===state.market)
  $('variant').hidden=!m.variants
  options('variant',m.variants??{})
  options('tax',state.market==='yahoo'?{included:'税込入力',excluded:'税抜 ＋10%',free:'税対象外'}:{excluded:'税抜 ＋10%',free:'税対象外'})
  for(const k of keys) $(k).value=c[k]
  $('company').textContent=m.name+' ｜ 仕入れ費用・入札条件'
  $('temporary').setAttribute('aria-pressed',!!temp)
  $('temporary').textContent=temp?'一時変更を解除':'この商品だけ'
  $('scope').textContent=temp?'変更は次の商品・市場切替・解除で破棄されます。':'変更は端末に自動保存されます。一時変更は先に「この商品だけ」を選択してください。'
  document.body.classList.toggle('compact',state.compact)
  $('compact').textContent=state.compact?'通常表示':'コンパクト'
  $('settings').open=c.out===''||c.incoming===''
  render()
}
function config(){
  const c={...profile(),market:state.market}
  for(const k of keys){
    if($(k).tagName==='SELECT') continue
    c[k]=parseValue($(k).value,k==='selling',['unit','count'].includes(k)?1:0)
    $(k).setAttribute('aria-invalid',!Number.isFinite(c[k]))
  }
  return c
}
function render(){
  const c=config(), sale=number('sale'), bid=number('bid')
  const m=markets[c.market], basis=taxes[c.tax]
  const ready=Object.keys(common).every(k=>!Number.isNaN(c[k]))
  const valid=Object.keys(local).every(k=>!Number.isNaN(c[k]))
  const {net,commission}=selling(sale,c)
  const cost=valid?purchase(bid,c):null
  const gain=ready&&sale>0&&cost?net-cost.total:NaN
  $('basis').textContent=basis
  $('note').textContent=m.note??''
  $('step').textContent=basis+' ｜ '+(c.unit?yen(c.unit)+' 刻み':'単位未設定')
  const notices=[]
  if(c.origin>0) notices.push('入札起点 '+yen(c.origin))
  if(c.variant==='campaign') notices.push('キャンペーン期間・資格は未確認です。')
  if(c.migrated) notices.push('旧版の送料は梱包費込みです。内訳を確認してください。')
  if(!ready||!valid){
    const missing=Object.entries({...common,...local}).filter(([k])=>Number.isNaN(c[k])).map(([,name])=>name)
    notices.push(missing.join('・')+'を費用設定で入力してください。負担なしは0円です。')
  }
  if($('sale').value && !(sale>0)) notices.push('販売価格は1〜1億円の整数で入力してください。')
  if($('bid').value && valid && !cost) notices.push('落札価格は'+yen(m.bands(c.variant)[0][0])+'〜1億円の整数で入力してください。')
  if(cost && (bid<c.origin||(bid-c.origin)%c.unit)) notices.push('入札刻み外の提示価格で試算しています。')
  $('warn').textContent=notices.join(' ')
  $('profit').textContent=(gain>0?'+':'')+yen(gain)
  $('profit').parentNode.dataset.sign=gain>0?'plus':gain<0?'minus':''
  $('margin').textContent=Number.isFinite(gain)?margin(gain,sale).toFixed(1)+'%':'—'
  $('status').textContent=!Number.isFinite(gain)?'':gain<0?'赤字':gain>=required(sale,250)?'✓ 25% 達成':'25% 未達'
  function result(goal,card=false){
    const r=ready&&sale>0&&Number.isFinite(goal)?limit(net,goal,c):null
    const amount=!r||!valid?'—':r.bid?yen(r.bid):'仕入れ不可'
    const gap=r?.gaps.map(([a,b])=>yen(a)+'〜'+yen(b)+' は目標未達').join('、')
    const budget=r?.budget>=0?yen(r.budget):'—'
    const ref=r?.budget>=0?yen(r.reference):'—'
    return '<strong>'+amount+'</strong>'+(card?'<small>入札上限（'+basis+'）</small>':'')+
      '<div class="budget"><span>仕入れ可能額</span><span>税込 '+budget+'</span><span>税抜 '+ref+'</span></div>'+
      (gap?'<em>注意 '+gap+'</em>':'')
  }
  $('targets').innerHTML=[20,25,30].map(rate=>'<article><b>利益率 '+rate+'%</b>'+
    result(required(sale,rate*10),true)+'<small class="goal">目標利益 '+yen(sale>0?required(sale,rate*10):NaN)+'</small></article>').join('')
  $('zero').innerHTML=result(0)
  for(const id of ['custom','goal']){
    const value=parseValue($(id).value,id==='custom')
    $(id+'Result').innerHTML=$(id).value&&!Number.isFinite(value)?'入力を確認':result(id==='custom'?required(sale,value):value)
  }
  const lines=[['落札価格',cost?bid:NaN],['商品消費税（追加分）',cost?.tax],['落札手数料',cost?.fee],
    ['手数料消費税',cost?.feeTax],['仕入れ送料＋梱包費／点',cost?.share],['その他仕入れ経費',c.extra],
    ['総仕入れ原価',cost?.total],['販売手数料',sale>0?commission:NaN],['発送送料',c.out],['販売梱包資材費',c.material],['その他販売経費',c.other]]
  $('breakdown').innerHTML=lines.map(([label,value])=>'<div>'+label+'<b>'+yen(value)+'</b></div>').join('')
  $('incResult').textContent='税込 '+yen(number('ex')+divide(number('ex'),10,c.taxRound))
  $('exResult').textContent='税抜概算 '+yen(Math.floor(number('inc')*10/11))
}
document.querySelector('main').oninput=e=>{
  const {id,value}=e.target
  if(keys.includes(id)){
    const dst=temp??(id in common?state.shared:state.profiles[state.market])
    dst[id]=value
    if(['incoming','pack'].includes(id)) delete dst.migrated
    if(!temp) persist()
  }
  render()
}
$('compact').onclick=()=>{
  state.compact=!state.compact
  document.body.classList.toggle('compact',state.compact)
  $('compact').textContent=state.compact?'通常表示':'コンパクト'
  persist()
}
$('temporary').onclick=()=>{temp=temp?null:profile();load()}
$('next').onclick=()=>{
  temp=null
  $('sale').value=$('bid').value=''
  load()
  $('sale').focus()
}
$('gear').onclick=()=>{
  $('settings').open=true
  $('settings').scrollIntoView()
}
$('reset').onclick=()=>{
  if(confirm('保存した設定を初期化しますか？')){state=fresh();temp=null;persist();load()}
}
load()
if(state.readError) $('notice').textContent='設定を読み込めませんでした。'
if('serviceWorker' in navigator && isSecureContext){
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{$('offline').textContent=' オフライン準備失敗'})
}
