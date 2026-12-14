export default {
  name:'JBAライブ', short:'JBA', variants:{normal:'通常料金',campaign:'キャンペーン'},
  bands:mode=>mode==='normal'
    ? [[1000,500],[5001,0,10],[20001,0,5]]
    : [[1000,500],[10001,0,5],[100000,0,2]]
}
