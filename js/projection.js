'use strict';
const ProjectionPreview=(()=>{
  function hull(points){
    const p=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y)
      .filter((q,i,a)=>!i||Math.hypot(q.x-a[i-1].x,q.y-a[i-1].y)>1e-9);
    if(p.length<3)return p;
    const area=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    const half=list=>{const s=[];for(const q of list){
      while(s.length>1&&area(s[s.length-2],s[s.length-1],q)<=1e-9)s.pop();
      s.push(q);
    }return s.slice(0,-1);};
    return [...half(p),...half(p.slice().reverse())];
  }

  // Project to z = baseZ, not to the rotating camera. At the projection centre
  // the ray is undefined; other points describe the bounded shadow of the solid.
  function geometry(fig,section){
    const apex=fig.proj?.type==='central'?fig.proj.apex:null;
    const project=p=>{
      if(!apex)return {x:p.x,y:p.y};
      const dz=p.z-apex.z;
      if(Math.abs(dz)<=1e-10*Math.max(1,fig.R))return null;
      const k=(fig.baseZ-apex.z)/dz;
      return {x:apex.x+(p.x-apex.x)*k,y:apex.y+(p.y-apex.y)*k};
    };
    const shape=p=>hull(p.map(project).filter(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)));
    const outline=fig.kind==='sph'
      ?Array.from({length:96},(_,i)=>({x:fig.center.x+fig.r*Math.cos(i*Math.PI/48),y:fig.center.y+fig.r*Math.sin(i*Math.PI/48)}))
      :shape(fig.verts);
    return {outline,cut:shape(section),central:Boolean(apex)};
  }

  function draw(cv,{outline,cut}){
    const ctx=cv.getContext('2d'),w=cv.width,h=cv.height;
    ctx.fillStyle='#f4f3ef';ctx.fillRect(0,0,w,h);
    if(!outline.length)return;
    const all=[...outline,...cut],xs=all.map(p=>p.x),ys=all.map(p=>p.y);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const s=Math.min((w-72)/Math.max(x1-x0,1e-9),(h-72)/Math.max(y1-y0,1e-9));
    const screen=p=>[w/2+(p.x-(x0+x1)/2)*s,h/2-(p.y-(y0+y1)/2)*s];
    const path=(pts,line,fill,width)=>{
      if(!pts.length)return;
      ctx.beginPath();
      if(pts.length===1)ctx.arc(...screen(pts[0]),4,0,Math.PI*2);
      else{ctx.moveTo(...screen(pts[0]));for(const p of pts.slice(1))ctx.lineTo(...screen(p));}
      if(pts.length>=3)ctx.closePath();
      if(pts.length!==2){ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=line;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke();
    };
    path(outline,'#19191c','#dddad4',4);
    path(cut,'#a82b17','rgba(228,73,44,.30)',5);
  }

  let dlg;
  function open(fig,section){
    if(!dlg){
      dlg=document.createElement('dialog');dlg.id='projectionDialog';
      dlg.setAttribute('aria-labelledby','projectionTitle');
      dlg.style.cssText='box-sizing:border-box;width:min(640px,calc(100% - 24px));max-height:calc(100% - 24px);padding:16px;border:1px solid #918c84;border-radius:12px;background:#f4f3ef;color:#19191c';
      dlg.innerHTML='<h2 id="projectionTitle">2D-проекция на основание</h2><p data-caption></p><canvas width="840" height="540" role="img" aria-label="Силуэт тела и проекция сечения" style="display:block;width:100%;height:auto;max-height:54vh;object-fit:contain"></canvas><p data-legend></p><form method="dialog" class="row-btns"><button type="button" class="btn btn-accent" data-save>Скачать PNG</button><button class="btn btn-soft" autofocus>Закрыть</button></form>';
      dlg.addEventListener('keydown',e=>e.stopPropagation());
      document.body.append(dlg);
      dlg.querySelector('[data-save]').onclick=()=>{
        const a=document.createElement('a');a.download='azariometriya-proektsiya.png';
        a.href=dlg.querySelector('canvas').toDataURL('image/png');a.click();
      };
    }
    const g=geometry(fig,section);
    dlg.querySelector('[data-caption]').textContent=fig.name+' · '+(g.central?'центральная проекция из вершины':'параллельная проекция вдоль оси z');
    dlg.querySelector('[data-legend]').textContent=!g.cut.length?'Сечение не задано. Показан только силуэт.':
      'Серый: тело. Красный: '+(g.cut.length===2?'сечение проецируется в отрезок.':g.cut.length===1?'сечение проецируется в точку.':'проекция сечения.');
    draw(dlg.querySelector('canvas'),g);
    if(!dlg.open)dlg.showModal();
  }
  return {open,geometry};
})();
