'use strict';
/* Азариометрия: комнаты без интернета.
   Ноутбук в классе раздаёт сайт и связывает устройства в одной Wi-Fi сети.
   Протокол тот же, что у worker.js, поэтому js/room.js не нужно переписывать.
   Запуск: node local-server/server.js (или двойной щелчок по local-server/start.bat).
   Никаких библиотек ставить не нужно, хватает Node.js 18+. */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),os=require('os');

const PORT=+process.env.PORT||8080;
const MAX_CLIENTS=+process.env.MAX_CLIENTS||40;   // устройств в одной комнате
const MAX_MSG=65536;
const ROOT=path.resolve(__dirname,'..');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.json':'application/json; charset=utf-8',
  '.woff2':'font/woff2','.md':'text/plain; charset=utf-8'};
const rooms=new Map(); // код -> {clients:Set, scene}

/* ---------- сайт ---------- */
const server=http.createServer((req,res)=>{
  const notFound=()=>{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Не найдено');};
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
  let p;
  try{p=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch(_){return notFound();}
  if(p==='/health'){res.end('Azariometriya local rooms: ok');return;}
  if(p.endsWith('/'))p+='index.html';
  const file=path.join(ROOT,p),rel=path.relative(ROOT,file);
  // не отдаём файлы вне проекта, скрытые папки (.git) и сам сервер
  if(!rel||rel.startsWith('..')||path.isAbsolute(rel)||rel.split(path.sep).some(s=>s.startsWith('.'))||rel.split(path.sep)[0]==='local-server')return notFound();
  fs.stat(file,(err,st)=>{
    if(err||!st.isFile())return notFound();
    res.writeHead(200,{'Content-Type':TYPES[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-cache'});
    if(req.method==='HEAD')return res.end();
    fs.createReadStream(file).pipe(res);
  });
});

/* ---------- WebSocket (без библиотек) ---------- */
function sendFrame(c,op,payload){
  if(c.socket.destroyed)return;
  const n=payload.length;let head;
  if(n<126)head=Buffer.from([0x80|op,n]);
  else if(n<65536){head=Buffer.alloc(4);head[0]=0x80|op;head[1]=126;head.writeUInt16BE(n,2);}
  else{head=Buffer.alloc(10);head[0]=0x80|op;head[1]=127;head.writeBigUInt64BE(BigInt(n),2);}
  try{c.socket.write(Buffer.concat([head,payload]));}catch(_){}
}
const sendJson=(c,data)=>sendFrame(c,1,Buffer.from(JSON.stringify(data),'utf8'));
function broadcast(room,data,except){
  const buf=Buffer.from(JSON.stringify(data),'utf8');
  for(const c of room.clients)if(c!==except)sendFrame(c,1,buf);
}
function leave(c){
  if(c.gone)return;c.gone=true;
  const room=c.room;room.clients.delete(c);
  if(!room.clients.size)rooms.delete(c.code);   // все вышли: комната и сцена удаляются
  else broadcast(room,{kind:'peers',count:room.clients.size});
  sendFrame(c,8,Buffer.alloc(0));
  try{c.socket.end();}catch(_){}
  setTimeout(()=>{try{c.socket.destroy();}catch(_){}},1000).unref();
}
function onMessage(c,text){
  if(text.length>MAX_MSG)return;
  let msg;try{msg=JSON.parse(text);}catch(_){return;}
  if(msg?.type!=='scene'||msg.v!==3||!msg.spec||!Array.isArray(msg.points)||msg.points.length>500||!Array.isArray(msg.secIds))return;
  c.room.scene=msg;
  broadcast(c.room,{kind:'scene',scene:msg},c);
}
function onData(c,chunk){
  c.alive=true;
  c.buf=c.buf.length?Buffer.concat([c.buf,chunk]):chunk;
  for(;;){
    const b=c.buf;if(b.length<2)return;
    const fin=b[0]&0x80,op=b[0]&0x0f,masked=b[1]&0x80;
    let len=b[1]&0x7f,off=2;
    if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);off=4;}
    else if(len===127){if(b.length<10)return;const big=b.readBigUInt64BE(2);if(big>BigInt(MAX_MSG))return leave(c);len=Number(big);off=10;}
    if(len>MAX_MSG||!masked)return leave(c);
    if(b.length<off+4+len)return;
    const mask=b.subarray(off,off+4),data=Buffer.from(b.subarray(off+4,off+4+len));
    for(let i=0;i<len;i++)data[i]^=mask[i&3];
    c.buf=b.subarray(off+4+len);
    if(op===8)return leave(c);                         // close
    if(op===9){sendFrame(c,10,data);continue;}          // ping -> pong
    if(op===1){if(fin)onMessage(c,data.toString('utf8'));else c.frag=[data];continue;}
    if(op===0&&c.frag){
      c.frag.push(data);
      const all=Buffer.concat(c.frag);
      if(all.length>MAX_MSG)return leave(c);
      if(fin){c.frag=null;onMessage(c,all.toString('utf8'));}
    }
  }
}
server.on('upgrade',(req,socket)=>{
  const fail=(code,text)=>{socket.end(`HTTP/1.1 ${code} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);};
  let url;try{url=new URL(req.url,'http://local');}catch(_){return fail(400,'Bad Request');}
  const m=/^\/room\/([A-HJ-NP-Z2-9]{12})$/.exec(url.pathname);
  if(!m)return fail(404,'Not Found');
  const key=req.headers['sec-websocket-key'];
  if(!key||String(req.headers.upgrade).toLowerCase()!=='websocket')return fail(426,'Upgrade Required');
  const code=m[1],create=url.searchParams.get('create')==='1';
  const n=rooms.has(code)?rooms.get(code).clients.size:0;
  if(!n&&!create)return fail(404,'Not Found');          // комнаты нет
  if(n&&create)return fail(409,'Conflict');             // такой код уже занят
  if(n>=MAX_CLIENTS)return fail(429,'Too Many Requests');
  if(!n)rooms.set(code,{clients:new Set(),scene:null});
  const room=rooms.get(code);
  const accept=crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  socket.setNoDelay(true);socket.setTimeout(0);
  const c={socket,room,code,buf:Buffer.alloc(0),frag:null,alive:true,gone:false};
  room.clients.add(c);
  sendJson(c,{kind:'welcome',count:n,scene:n?room.scene:null});
  broadcast(room,{kind:'peers',count:room.clients.size});
  socket.on('data',chunk=>onData(c,chunk));
  socket.on('close',()=>leave(c));
  socket.on('error',()=>leave(c));
});

/* телефон уснул или вышел из Wi-Fi: убираем его из комнаты через ~40 секунд */
setInterval(()=>{
  for(const room of rooms.values())for(const c of [...room.clients]){
    if(!c.alive){leave(c);continue;}
    c.alive=false;sendFrame(c,9,Buffer.alloc(0));
  }
},20000).unref();

server.on('error',e=>{
  if(e.code==='EADDRINUSE')console.error(`Порт ${PORT} занят. Закрой другое окно сервера или запусти с другим портом: set PORT=8081`);
  else console.error(e);
  process.exit(1);
});
server.listen(PORT,'0.0.0.0',()=>{
  const ips=Object.values(os.networkInterfaces()).flat()
    .filter(a=>a&&(a.family==='IPv4'||a.family===4)&&!a.internal).map(a=>a.address);
  console.log('Азариометрия: сервер комнат запущен.');
  console.log('  На этом ноутбуке:  http://localhost:'+PORT);
  if(ips.length)for(const ip of ips)console.log('  Для учеников:     http://'+ip+':'+PORT);
  else console.log('  Ноутбук не подключён к Wi-Fi: ученики пока не смогут зайти.');
  console.log('Не закрывай это окно до конца урока. Остановить: Ctrl+C.');
});
