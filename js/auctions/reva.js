export default {
  name:'リバオク', variants:{bag:'バッグ',wallet:'財布',small:'小物',apparel:'アパレル'},
  bands:mode=>[[1,0,mode==='apparel'?10:3]]
}
