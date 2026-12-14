import {markets} from './auctions/registry.js'

export const max=100000000
export function parseValue(input,rate=false,min=0){
  const raw=String(input).trim()
  if (!(rate ? /^\d+(\.\d)?$/ : /^\d+$/).test(raw)) return NaN
  const n=rate ? Math.round(Number(raw)*10) : Number(raw)
  return n>=min && n<=(rate?1000:max) ? n : NaN
}
export const divide=(n,d,mode='ceil')=>Math[mode](n/d)
export const required=(sale,tenths)=>divide(sale*tenths,1000)
export const margin=(profit,sale)=>Math.trunc(profit*1000/sale)/10
export function selling(sale,c){
  const commission=divide(sale*c.selling,1000,c.saleRound)
  return {commission,net:sale-commission-c.out-c.material-c.other}
}
export function purchase(bid,c){
  const bands=markets[c.market].bands(c.variant)
  const band=bands.findLast(([start])=>bid>=start)
  if(!band || !Number.isInteger(bid) || bid>max) return null
  const [,flat,percent=0]=band
  const tax=c.tax==='excluded'?divide(bid,10,c.taxRound):0
  const fee=flat+divide(bid*percent,100,c.feeRound)
  const feeTax=divide(fee,10,c.feeTaxRound)
  const share=divide(c.incoming+c.pack,c.count)
  return {tax,fee,feeTax,share,total:bid+tax+fee+feeTax+share+c.extra}
}

// Only a single band is monotone. Search the allowed grid in every band.
export function limit(net,goal,c){
  const budget=net-goal
  const result={budget,reference:Math.floor(budget*10/11),bid:null,gaps:[]}
  const {unit,origin}=c
  if(![budget,unit,origin,c.pack,c.incoming,c.count,c.extra].every(Number.isSafeInteger)
    || unit<1 || c.count<1) return result
  const bands=markets[c.market].bands(c.variant)
  let next
  for(const [i,[start]] of bands.entries()){
    const end=Math.min(budget,(bands[i+1]?.[0]??max+1)-1)
    const first=Math.max(0,Math.ceil((start-origin)/unit))
    let low=first,high=Math.floor((end-origin)/unit)
    next??=origin+first*unit
    while(low<=high){
      const mid=Math.floor((low+high)/2)
      if(purchase(origin+mid*unit,c).total<=budget) low=mid+1
      else high=mid-1
    }
    if(high<first) continue
    const bid=origin+high*unit
    if(purchase(bid,c).total>budget) throw Error('入札上限の検算エラー')
    if(next<origin+first*unit) result.gaps.push([next,origin+(first-1)*unit])
    result.bid=bid
    next=bid+unit
  }
  return result
}
