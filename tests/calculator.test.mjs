import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,fresh} from '../js/settings.js'
import {required,margin,parseValue,selling,purchase,limit} from '../js/calculator.js'

const config=(market,opts={})=>({...fresh().shared,...initial(market),market,out:750,incoming:0,selling:100,...opts})
for(const [market,total] of Object.entries({yahoo:15000,eco:17853,jba:18150,div:16500,reva:16995})){
  test(market+' profit',()=>{
    const c=config(market)
    assert.equal(selling(30000,c).net-purchase(15000,c).total,26250-total)
  })
}
test('指定例',()=>{
  const c=config('eco',{incoming:500,unit:100})
  const {net}=selling(30000,c)
  assert.equal(net,26250)
  assert.equal(net-purchase(15000,c).total,7897)
  for(const [rate,budget,ref,bid] of [[200,20250,18409,16700],[250,18750,17045,15300],[300,17250,15681,13900],[0,26250,23863,22100]]){
    assert.deepEqual(limit(net,required(30000,rate),c),{budget,reference:ref,bid,gaps:[]})
  }
  assert.equal(limit(net,8000,c).bid,14900)
  assert.equal(limit(net,required(30000,270),c).bid,14800)
})
test('tax, rounding, share',()=>{
  const c=config('reva',{incoming:1000,pack:253,count:5})
  assert.deepEqual(purchase(1001,c),{tax:101,fee:31,feeTax:4,share:251,total:1388})
  assert.equal(purchase(1001,{...c,tax:'free'}).total,1287)
  assert.equal(purchase(1001,{...c,taxRound:'floor',feeRound:'round'}).total,1385)
  assert.equal(purchase(1001,config('yahoo')).tax,0)
  assert.equal(purchase(1001,config('yahoo',{tax:'excluded'})).tax,101)
  assert.equal(selling(1001,c).commission,101)
  assert.equal(selling(1001,{...c,saleRound:'floor'}).commission,100)
})
test('input, threshold and sign',()=>{
  for(const bad of ['',-1,1.5,'1e3',100000001]) assert.ok(Number.isNaN(parseValue(bad)))
  assert.equal(parseValue('27.3',true),273)
  assert.equal(required(10001,250),2501)
  assert.equal(margin(2496,10000),24.9)
  const c=config('yahoo')
  for(const delta of [-1,0,1]) assert.equal(selling(30000,c).net-purchase(26250-delta,c).total,delta)
  assert.equal(limit(20,21,c).bid,null)
})
test('JBA discontinuity',()=>{
  const c=config('jba',{variant:'campaign'})
  assert.equal(purchase(97141,c).total,112200)
  assert.equal(purchase(97142,c).total,112201)
  assert.deepEqual(limit(112200,0,c).gaps,[[97142,99999]])
  assert.equal(limit(112200,0,c).bid,100000)
  assert.equal(purchase(999,c),null)
})

// Independent piecewise schedule for the exhaustive oracle.
function fee(p,key){
  switch(key){
    case 'eco': return p<10001?500:p<50000?1000:p<100000?2000:p<500000?4000:p<1000000?8000:10000
    case 'normal':return p<=5000?500:Math.ceil(p/(p<=20000?10:20))
    case 'campaign':return p<=10000?500:Math.ceil(p/(p<100000?20:50))
    case 'bag':return Math.ceil(p*3/100)
    case 'apparel':return Math.ceil(p/10)
    default:return 0
  }
}
for(const [key,points] of Object.entries({eco:[10000,50000,100000,500000,1000000],normal:[5000,20000],campaign:[10000,100000],bag:[10001],apparel:[10001]})){
  for(const point of points) test(key+' boundary '+point,()=>{
    for(const p of [point-1,point,point+1]){
      const market=key==='eco'?key:['bag','apparel'].includes(key)?'reva':'jba'
      assert.equal(purchase(p,config(market,{variant:key})).fee,fee(p,key))
    }
  })
}
for(const [market,variant] of [['eco','eco'],['jba','campaign'],['jba','normal'],['yahoo','personal'],['div','div'],['reva','bag'],['reva','apparel']]){
  for(const unit of [1,100,500,1000]){
    for(const sale of [30001,130907,175000,1450000]){
      test([market,variant,unit,sale].join(' '),()=>{
        const origin=unit===500?123:0
        const c=config(market,{variant,unit,origin,incoming:513,pack:253,count:3,extra:70})
        const net=sale-Math.ceil(sale/10)-750
        const goals=[0,Math.ceil(sale/5),Math.ceil(sale/4),Math.ceil(sale*3/10),Math.ceil(sale*273/1000),8512]
        const best=goals.map(()=>null)
        for(let p=origin||unit;p<=sale;p+=unit){
          if(market==='jba' && p<1000) continue
          const f=fee(p,variant)
          const profit=net-p-(market==='yahoo'?0:Math.ceil(p/10))-f-Math.ceil(f/10)-256-70
          for(let i=0;i<goals.length;i++) if(profit>=goals[i]) best[i]=p
        }
        assert.deepEqual(goals.map(g=>limit(net,g,c).bid),best)
      })
    }
  }
}
