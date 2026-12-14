import {markets} from './auctions/registry.js'
const key='nagomi-auction-v2'
export function initial(market){
  const m=markets[market]
  return {tax:m.tax??'excluded',variant:Object.keys(m.variants??{})[0]??'',
    incoming:m.incoming??'',pack:m.pack??0,count:1,extra:0,origin:0,unit:1,
    taxRound:'ceil',feeTaxRound:'ceil',feeRound:'ceil'}
}
export function fresh(){
  return {market:'eco',compact:false,shared:{selling:10,out:'',material:0,other:0,saleRound:'ceil'},
    profiles:Object.fromEntries(Object.keys(markets).map(k=>[k,initial(k)]))}
}
export function restore(){
  const s=fresh()
  try {
    const saved=JSON.parse(localStorage.getItem(key))
    if(saved?.profiles && markets[saved.market]) return saved
    const old=JSON.parse(localStorage.getItem('nagomi-auction-v1'))
    if(!old) return s
    if(Object.hasOwn(markets,old.market)) s.market=old.market
    s.compact=!!old.compact
    for(const k of ['selling','out']) s.shared[k]=old[k]??s.shared[k]
    for(const [k,p] of Object.entries(s.profiles)){
      const v=old[k]
      if(!v) continue
      if(v.incoming!=null && v.incoming!==''){
        p.incoming=v.incoming
        p.pack=0
        p.migrated=true
      }
      p.unit=v.unit||1
      p.extra=v.extra??0
      if(v.tax!=null) p.tax=Number(v.tax)?'excluded':k==='yahoo'?'included':'free'
      const variant=k==='jba'?v.jbaMode:k==='reva'?v.revaMode:null
      if(variant && Object.hasOwn(markets[k].variants,variant)) p.variant=variant
    }
  } catch {s.readError=true}
  return s
}
export function save(s){
  try {localStorage.setItem(key,JSON.stringify(s));return true}
  catch {return false}
}
