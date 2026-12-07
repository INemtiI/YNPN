'use strict';
/* ===== Азариометрия: отмена и повтор действий (Ctrl+Z / Ctrl+Y) =====
   В историю попадает построение: тело, точки, сечение, цвета, продолжения рёбер.
   Поворот камеры, масштаб и галочки на вкладке «Вид» не отменяются.
   История следит за syncOut(): он уже вызывается после любого изменения сцены. */
const Undo=(()=>{
  const LIMIT=100,WAIT=350;
  let back=[],fwd=[],cur=null,timer=0;
  /* снимок построения без камеры; строка, чтобы его нельзя было испортить позже */
  function take(){
    const s=sceneState();
    return JSON.stringify({spec:s.spec,taskIndex:s.taskIndex,points:s.points,secIds:s.secIds,nextId:s.nextId,
      bodyStyle:s.bodyStyle,faceStyle:s.faceStyle,extEdges:s.extEdges,extSection:s.extSection});
  }
  function ui(){
    const u=$('#undoBtn'),r=$('#redoBtn');
    if(u)u.disabled=!back.length;
    if(r)r.disabled=!fwd.length;
  }
  function commit(){
    clearTimeout(timer);timer=0;
    const k=take();if(k===cur)return;
    if(cur!==null){back.push(cur);if(back.length>LIMIT)back.shift();}
    cur=k;fwd=[];ui();
  }
  /* вызывается из syncOut(); серию мелких изменений и перетаскивание точки считаем одним шагом */
  function note(){
    clearTimeout(timer);
    timer=setTimeout(function wait(){
      if(typeof drag!=='undefined'&&drag){timer=setTimeout(wait,WAIT);return;}
      commit();
    },WAIT);
  }
  /* сцена пришла из комнаты или восстановлена из истории: считаем её текущей */
  function rebase(){clearTimeout(timer);timer=0;cur=take();ui();}
  function restore(k){
    applyScene({...sceneState(),...JSON.parse(k),type:'scene',v:3});
    if(S.activeId&&!ptById(S.activeId))S.activeId=null;
    hideCtx();S.sel=null;S.anglePicks=[];
    renderObjs();recompute();updInspector();
    syncOut(true);
  }
  function move(from,to,empty){
    if(timer)commit();
    if(!from.length){toast(empty,1400);return;}
    to.push(cur);restore(from.pop());ui();
  }
  const undo=()=>move(back,fwd,'Нечего отменять');
  const redo=()=>move(fwd,back,'Нечего возвращать');
  function init(){
    const u=$('#undoBtn'),r=$('#redoBtn');
    if(u)u.onclick=undo;
    if(r)r.onclick=redo;
    rebase();
  }
  /* Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z (на Mac ⌘); по e.code, чтобы работало и в русской раскладке */
  addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
    if(e.target.closest&&e.target.closest('input,select,textarea'))return;
    const z=e.code==='KeyZ',y=e.code==='KeyY';
    if(!z&&!y)return;
    e.preventDefault();
    if(y||e.shiftKey)redo();else undo();
  });
  return {note,rebase,init,undo,redo};
})();
