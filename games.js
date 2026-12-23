// Juegos extra de la pestaña Juego: ajedrez, serpiente y fútbol de cabezas.
// index.html llama a BB2Games.init(api) con: me(), name(id), players(), online(), save(game,data), esc(s), when(t)
(function(){
const $=id=>document.getElementById(id);
let API=null,REC={};
const SHEET=new Image();SHEET.src='sprites.png';SHEET.onload=()=>{snDraw();fbDraw()};
const sprOk=()=>SHEET.complete&&SHEET.naturalWidth>0;
function drawSpr(c,num,x,y,sz,flip){if(!sprOk()||!num)return false;const q=num-1;c.save();c.imageSmoothingEnabled=false;c.translate(x,y);if(flip)c.scale(-1,1);
  c.drawImage(SHEET,(q%32)*96,Math.floor(q/32)*96,96,96,-sz/2,-sz/2,sz,sz);c.restore();return true}
const sprCss=num=>{const i=num-1;return `background:url(sprites.png) no-repeat;image-rendering:pixelated;background-size:3200% 3300%;background-position:${(i%32)/31*100}% ${Math.floor(i/32)/32*100}%`};
function ball(c,x,y,r,rot){c.save();c.translate(x,y);c.rotate(rot||0);c.fillStyle='#e8392b';c.beginPath();c.arc(0,0,r,Math.PI,0);c.fill();c.fillStyle='#f4f4f4';c.beginPath();c.arc(0,0,r,0,Math.PI);c.fill();
  c.strokeStyle='#111';c.lineWidth=Math.max(1.5,r/6);c.beginPath();c.arc(0,0,r,0,7);c.moveTo(-r,0);c.lineTo(r,0);c.stroke();c.fillStyle='#f4f4f4';c.beginPath();c.arc(0,0,r/3,0,7);c.fill();c.stroke();c.restore()}
const shown=()=>location.hash==='#juego';
const cur=()=>document.querySelector('#gmTabs [aria-pressed="true"]')?.dataset.g;

/* ===================== AJEDREZ ===================== */
const PV={p:100,n:320,b:330,r:500,q:900,k:0};
// piezas: cada tipo es un Pokémon (blancas = equipo de fuego/luz, negras = equipo siniestro)
const CHMON={wk:6,wq:282,wr:95,wb:65,wn:78,wp:25,bk:248,bq:491,br:208,bb:94,bn:229,bp:198};
const GLY={wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
let ch=null;
function chNew(mode){const b=Array(64).fill(null),back='rnbqkbnr';
  for(let i=0;i<8;i++){b[i]='b'+back[i];b[8+i]='bp';b[48+i]='wp';b[56+i]='w'+back[i]}
  ch={b,turn:'w',cast:{wK:1,wQ:1,bK:1,bQ:1},ep:-1,sel:-1,moves:[],last:null,over:'',mode,hist:[]};chDraw()}
const col=p=>p&&p[0],typ=p=>p&&p[1];
function attacked(b,sq,by){// ¿la casilla sq está atacada por el color by?
  const r=sq>>3,c=sq&7,at=(rr,cc)=>rr>=0&&rr<8&&cc>=0&&cc<8?b[rr*8+cc]:undefined;
  const pd=by==='w'?1:-1;for(const dc of[-1,1]){const p=at(r+pd,c+dc);if(p===by+'p')return true}
  for(const[dr,dc]of[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]])if(at(r+dr,c+dc)===by+'n')return true;
  for(const[dr,dc]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    if(at(r+dr,c+dc)===by+'k')return true;
    let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const p=b[rr*8+cc];if(p){if(col(p)===by){const t=typ(p);if(t==='q'||(t==='r'&&(!dr||!dc))||(t==='b'&&dr&&dc))return true}break}rr+=dr;cc+=dc}}
  return false}
function pseudo(s,side){const b=s.b,out=[],en=side==='w'?'b':'w';
  for(let i=0;i<64;i++){const p=b[i];if(!p||col(p)!==side)continue;const r=i>>3,c=i&7,t=typ(p);
    const add=(to,extra)=>out.push({f:i,t:to,...extra});
    if(t==='p'){const d=side==='w'?-1:1,start=side==='w'?6:1,last=side==='w'?0:7,one=i+d*8;
      if(r+d>=0&&r+d<8&&!b[one]){add(one,(r+d)===last?{pr:'q'}:{});if(r===start&&!b[one+d*8])add(one+d*8,{dbl:1})}
      for(const dc of[-1,1]){const cc=c+dc;if(cc<0||cc>7)continue;const to=(r+d)*8+cc;if(r+d<0||r+d>7)continue;
        if(b[to]&&col(b[to])===en)add(to,(r+d)===last?{pr:'q'}:{});else if(to===s.ep)add(to,{epc:1})}}
    else if(t==='n'||t==='k'){const D=t==='n'?[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for(const[dr,dc]of D){const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc;if(!b[to]||col(b[to])===en)add(to)}
      if(t==='k'){const home=side==='w'?60:4;if(i===home&&!attacked(b,i,en)){
        if(s.cast[side+'K']&&!b[i+1]&&!b[i+2]&&b[i+3]===side+'r'&&!attacked(b,i+1,en)&&!attacked(b,i+2,en))add(i+2,{cs:'K'});
        if(s.cast[side+'Q']&&!b[i-1]&&!b[i-2]&&!b[i-3]&&b[i-4]===side+'r'&&!attacked(b,i-1,en)&&!attacked(b,i-2,en))add(i-2,{cs:'Q'})}}}
    else{const D=t==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:t==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for(const[dr,dc]of D){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){const to=rr*8+cc;if(b[to]){if(col(b[to])===en)add(to);break}add(to);rr+=dr;cc+=dc}}}}
  return out}
function apply(s,m){const b=s.b.slice(),p=b[m.f],side=col(p),cast={...s.cast};b[m.t]=m.pr?side+m.pr:p;b[m.f]=null;
  if(m.epc)b[m.t+(side==='w'?8:-8)]=null;
  if(m.cs==='K'){b[m.t-1]=b[m.t+1];b[m.t+1]=null}if(m.cs==='Q'){b[m.t+1]=b[m.t-2];b[m.t-2]=null}
  if(typ(p)==='k'){cast[side+'K']=0;cast[side+'Q']=0}
  for(const[sq,k]of[[63,'wK'],[56,'wQ'],[7,'bK'],[0,'bQ']])if(m.f===sq||m.t===sq)cast[k]=0;
  return {b,turn:side==='w'?'b':'w',cast,ep:m.dbl?(m.f+m.t)/2:-1}}
function legal(s){const side=s.turn,en=side==='w'?'b':'w';return pseudo(s,side).filter(m=>{const n=apply(s,m);return !attacked(n.b,n.b.indexOf(side+'k'),en)})}
function evalB(b){let v=0;for(let i=0;i<64;i++){const p=b[i];if(!p)continue;const r=i>>3,c=i&7;
  let x=PV[typ(p)]+(typ(p)==='p'?(col(p)==='w'?(6-r):(r-1))*8:0)+((typ(p)==='n'||typ(p)==='b')?(3.5-Math.abs(3.5-c))*4+(3.5-Math.abs(3.5-r))*4:0);
  v+=col(p)==='b'?x:-x}return v}// positivo = bueno para negras (la CPU)
function search(s,d,a,bt,max){const L=legal(s);
  if(!L.length){const k=s.b.indexOf(s.turn+'k');return attacked(s.b,k,s.turn==='w'?'b':'w')?(max?-1e5-d:1e5+d):0}
  if(!d)return evalB(s.b);
  L.sort((x,y)=>(s.b[y.t]?PV[typ(s.b[y.t])]:0)-(s.b[x.t]?PV[typ(s.b[x.t])]:0));
  if(max){let v=-1e9;for(const m of L){v=Math.max(v,search(apply(s,m),d-1,a,bt,false));a=Math.max(a,v);if(a>=bt)break}return v}
  let v=1e9;for(const m of L){v=Math.min(v,search(apply(s,m),d-1,a,bt,true));bt=Math.min(bt,v);if(a>=bt)break}return v}
function cpuMove(){const L=legal(ch);let best=null,bv=-1e9;
  for(const m of L.sort(()=>Math.random()-.5)){const v=search(apply(ch,m),2,-1e9,1e9,false);if(v>bv){bv=v;best=m}}
  if(best)doMove(best)}
function doMove(m){if(ch.mode==='online'&&!ch.replaying){onlChessMove(m);return}const n=apply(ch,m);ch.hist.push(m);Object.assign(ch,n,{sel:-1,moves:[],last:m});
  const L=legal(ch);if(!L.length){const k=ch.b.indexOf(ch.turn+'k'),mate=attacked(ch.b,k,ch.turn==='w'?'b':'w');
    ch.over=mate?(ch.turn==='w'?'b':'w'):'=';if(!ch.replaying)chEnd()}
  if(ch.replaying)return;chDraw();if(!ch.over&&ch.mode==='cpu'&&ch.turn==='b')setTimeout(cpuMove,250)}
function chEnd(){if(ch.mode!=='cpu'||!API.me())return;const id=API.me().id,r=REC.chess?.[id]||{w:0,l:0,d:0};
  const n={...r,[ch.over==='w'?'w':ch.over==='b'?'l':'d']:(r[ch.over==='w'?'w':ch.over==='b'?'l':'d']|0)+1,at:Date.now()};API.save('chess',id,n)}
function chDraw(){const B=$('chBoard');if(!B||!ch)return;const flip=ch.mode==='online'&&ch.color==='b',ord=[...Array(64).keys()];if(flip)ord.reverse();const inCheck=attacked(ch.b,ch.b.indexOf(ch.turn+'k'),ch.turn==='w'?'b':'w');
  B.innerHTML=ord.map(i=>{const p=ch.b[i],r=i>>3,c=i&7,dark=(r+c)%2,mv=ch.moves.find(m=>m.t===i),last=ch.last&&(ch.last.f===i||ch.last.t===i);
    return `<button class="cq ${dark?'d':'l'}${ch.sel===i?' sel':''}${last?' last':''}${mv?(p?' cap':' dot'):''}${inCheck&&p===ch.turn+'k'?' chk':''}" data-i="${i}" aria-label="${'abcdefgh'[c]}${8-r}">${p?`<span class="pk ${col(p)}" title="${GLY[p]}"><i style="${sprCss(CHMON[p])}"></i><em>${GLY[p]}</em></span>`:''}</button>`}).join('');
  const who=ch.turn==='w'?'Blancas':'Negras';
  if(ch.mode==='online'){const o=ch.oname,mine=ch.turn===ch.color;
    $('chMsg').textContent=ch.over?(ch.over==='='?'Tablas.':ch.over===ch.color?`¡Ganas a ${o}! 🎉`:`Gana ${o}.`)+(ch.why?' '+ch.why:''):`Online contra ${o} · llevas ${ch.color==='w'?'blancas':'negras'} · ${mine?'¡Te toca!':'Le toca a '+o}${inCheck?' · ¡jaque!':''}`;
    $('chResign').classList.toggle('hidden',!!ch.over);return}
  $('chResign')?.classList.add('hidden');
  $('chMsg').textContent=ch.over?(ch.over==='='?'Tablas (ahogado).':`¡Jaque mate! Ganan las ${ch.over==='w'?'blancas':'negras'}${ch.mode==='cpu'?(ch.over==='w'?' (tú) 🎉':' (Belmonte el del Monte)'):''}.`):`Juegan ${who}${inCheck?' · ¡jaque!':''}${ch.mode==='cpu'&&ch.turn==='b'?' · Belmonte el del Monte está pensando…':''}`}
function chClick(i){if(!ch||ch.over)return;if(ch.mode==='cpu'&&ch.turn==='b')return;if(ch.mode==='online'&&ch.turn!==ch.color)return;
  const mv=ch.moves.find(m=>m.t===i);if(mv){doMove(mv);return}
  if(ch.b[i]&&col(ch.b[i])===ch.turn){ch.sel=i;ch.moves=legal(ch).filter(m=>m.f===i)}else{ch.sel=-1;ch.moves=[]}chDraw()}

/* ===================== SERPIENTE ===================== */
const SN=20;let sn=null;
function snStart(){sn={body:[[10,10],[9,10],[8,10]],dir:[1,0],q:[],food:null,score:0,run:true,t:performance.now(),acc:0};snFood();$('snOver').classList.add('hidden');snStats();requestAnimationFrame(snLoop)}
function snFood(){let f;do f=[Math.floor(Math.random()*SN),Math.floor(Math.random()*SN)];while(sn.body.some(q=>q[0]===f[0]&&q[1]===f[1]));sn.food=f}
const snSpeed=()=>Math.max(55,140-sn.score/10*4);
function snLoop(now){if(!sn||!sn.run)return;sn.acc+=now-sn.t;sn.t=now;while(sn.acc>=snSpeed()&&sn.run){sn.acc-=snSpeed();snStep()}snDraw();if(sn.run)requestAnimationFrame(snLoop)}
function snStep(){if(sn.q.length)sn.dir=sn.q.shift();const h=sn.body[0],n=[h[0]+sn.dir[0],h[1]+sn.dir[1]];
  if(n[0]<0||n[1]<0||n[0]>=SN||n[1]>=SN||sn.body.slice(0,-1).some(q=>q[0]===n[0]&&q[1]===n[1])){snEnd();return}
  sn.body.unshift(n);if(n[0]===sn.food[0]&&n[1]===sn.food[1]){sn.score+=10;snStats();snFood()}else sn.body.pop()}
function snTurn(d){if(!sn||!sn.run)return;const last=sn.q.length?sn.q[sn.q.length-1]:sn.dir;if(d[0]===-last[0]&&d[1]===-last[1])return;if(d[0]===last[0]&&d[1]===last[1])return;if(sn.q.length<3)sn.q.push(d)}
function snDraw(){const cv=$('snCv');if(!cv)return;const c=cv.getContext('2d'),s=cv.width/SN;c.fillStyle='#0b1226';c.fillRect(0,0,cv.width,cv.height);
  for(let y=0;y<SN;y++)for(let x=0;x<SN;x++)if((x+y)%2){c.fillStyle='#0e1730';c.fillRect(x*s,y*s,s,s)}
  if(!sn)return;const f=sn.food;ball(c,f[0]*s+s/2,f[1]*s+s/2,s/2-2);
  sn.body.slice(1).forEach(([x,y],i)=>{c.fillStyle=i%3===1?'#e0c341':'#8a4fbf';c.beginPath();c.roundRect(x*s+1,y*s+1,s-2,s-2,5);c.fill()});
  const [hx,hy]=sn.body[0];c.fillStyle='#8a4fbf';c.beginPath();c.roundRect(hx*s,hy*s,s,s,7);c.fill();
  if(!drawSpr(c,23,hx*s+s/2,hy*s+s/2,s*3.2,sn.dir[0]>0)){c.fillStyle='#111';c.beginPath();c.arc(hx*s+s/2,hy*s+s/2,3,0,7);c.fill()}}
function snStats(){$('snScore').textContent=sn.score}
function snEnd(){sn.run=false;snDraw();const me=API.me(),sc=sn.score,prev=me&&REC.snake?.[me.id];let rec='';
  if(me&&sc>0&&(!prev||sc>prev.s)){rec='<p>🎉 ¡Nuevo récord tuyo!</p>';API.save('snake',me.id,{s:sc,at:Date.now()})}
  $('snOver').innerHTML=`<h3 style="margin:0">¡Chocaste!</h3><p style="margin:0">${sc} puntos · ${sn.body.length} de largo</p>${rec}<button class="primary" data-act="sn">Otra vez</button>`;$('snOver').classList.remove('hidden')}

/* ===================== FÚTBOL DE CABEZAS ===================== */
const FW=800,FH=420,GROUND=370,GOALH=150,GOALW=46,G=0.55;
let fb=null;const keys={};
function fbMk(x,face,colr){return {x,y:GROUND,vx:0,vy:0,face,col:colr,kick:0,onG:true}}
const CPU_MONS=[143,6,448,94,248,130,149,445,25,59];
function fbHead(i){const me=API.me();if(fb.ids){const L=API.team(fb.ids[i]);return L[0]||(i?133:25)}if(i===0){const L=me?API.team(me.id):[];return L.length?L[0]:25}
  if(fb.mode==='2p'){const L=me?API.team(me.id):[];return L[1]||133}return fb.cpuMon}
function fbStart(mode){fb={cpuMon:CPU_MONS[Math.floor(Math.random()*CPU_MONS.length)],mode,p:[fbMk(200,1,'#e8392b'),fbMk(600,-1,'#5fd0ff')],ball:null,sc:[0,0],time:90,run:true,t:performance.now(),pause:0,msg:''};fbKick();$('fbOver').classList.add('hidden');requestAnimationFrame(fbLoop)}
function fbKick(){fb.ball={x:FW/2,y:120,vx:(Math.random()-.5)*4,vy:0,r:16};fb.p[0].x=200;fb.p[1].x=600;fb.p.forEach(p=>{p.y=GROUND;p.vx=p.vy=0})}
function fbLoop(now){if(!fb||!fb.run)return;let dt=Math.min(50,now-fb.t);fb.t=now;
  if(fb.mode==='guest'){fbGuestTick();fbDraw();requestAnimationFrame(fbLoop);return}
  if(fb.mode==='host')fbSend(now);
  if(fb.pause>0){fb.pause-=dt;if(fb.pause<=0){fb.msg='';fbKick()}}else{fb.time-=dt/1000;for(let i=0;i<Math.round(dt/16.7)||i<1;i++)fbPhys()}
  if(fb.time<=0){if(fb.mode==='host')fbSend(now,true);fbEnd();fbDraw();return}fbDraw();requestAnimationFrame(fbLoop)}
function localCtl(arrows){return{l:keys.a||keys.A||keys.tL||(arrows&&keys.ArrowLeft),r:keys.d||keys.D||keys.tR||(arrows&&keys.ArrowRight),j:keys.w||keys.W||keys.tJ||(arrows&&keys.ArrowUp),k:keys.s||keys.S||keys[' ']||keys.tK||(arrows&&keys.ArrowDown)}}
function fbCtl(i){if(i===0)return localCtl(fb.mode==='host');
  if(fb.mode==='host'){const x=fb.remote||{},c={l:!!x.l,r:!!x.r,j:!!x.j||(x.jc|0)!==fb.rjc,k:!!x.k||(x.kc|0)!==fb.rkc};fb.rjc=x.jc|0;fb.rkc=x.kc|0;return c}
  if(fb.mode==='2p')return{l:keys.ArrowLeft,r:keys.ArrowRight,j:keys.ArrowUp,k:keys.ArrowDown};
  const p=fb.p[1],b=fb.ball,tx=b.x+28+(b.vx>0?10:0),c={l:false,r:false,j:false,k:false};// CPU: se coloca a la derecha del balón y lo empuja hacia la izquierda
  if(p.x<tx-8)c.r=true;else if(p.x>tx+8)c.l=true;if(b.x>p.x+10&&b.y>GROUND-120)c.r=true;
  if(Math.abs(b.x-p.x)<90&&b.y<GROUND-70&&b.vy>-2)c.j=true;if(Math.hypot(b.x-(p.x-30),b.y-(p.y-20))<60)c.k=true;return c}
function fbPhys(){const b=fb.ball;
  fb.p.forEach((p,i)=>{const c=fbCtl(i),sp=i===1&&fb.mode==='cpu'?4.3:5;p.vx=c.l?-sp:c.r?sp:0;if(c.j&&p.onG){p.vy=-11.5;p.onG=false}
    if(c.k&&!p.kick)p.kick=14;if(p.kick)p.kick--;
    p.vy+=G;p.x+=p.vx;p.y+=p.vy;if(p.y>=GROUND){p.y=GROUND;p.vy=0;p.onG=true}p.x=Math.max(GOALW+24,Math.min(FW-GOALW-24,p.x))});
  {const [a,c]=fb.p,d=c.x-a.x;if(Math.abs(d)<48&&Math.abs(a.y-c.y)<60){const push=(48-Math.abs(d))/2*Math.sign(d||1);a.x-=push;c.x+=push}}
  b.vy+=G*.75;b.x+=b.vx;b.y+=b.vy;b.vx*=.995;
  if(b.y+b.r>GROUND+28){b.y=GROUND+28-b.r;b.vy*=-.72;b.vx*=.96}if(b.y-b.r<0){b.y=b.r;b.vy*=-.7}
  const goalTop=GROUND+28-GOALH;
  for(const side of[0,1]){const gx=side?FW-GOALW:GOALW;
    if((side?b.x+b.r>gx:b.x-b.r<gx)){
      if(b.y>goalTop+6){if(side?b.x>FW-GOALW+b.r:b.x<GOALW-b.r){fbGoal(side?0:1);return}}
      else if(b.y+b.r>goalTop&&b.y<goalTop+6){b.y=goalTop-b.r;b.vy=-Math.abs(b.vy)*.6}
      else{b.x=side?gx-b.r:gx+b.r;b.vx*=-.8}}
    if(b.x<b.r){b.x=b.r;b.vx=Math.abs(b.vx)}if(b.x>FW-b.r){b.x=FW-b.r;b.vx=-Math.abs(b.vx)}}
  fb.p.forEach(p=>{// cabeza (círculo grande) y bota
    const hx=p.x,hy=p.y-62,hr=30,dx=b.x-hx,dy=b.y-hy,d=Math.hypot(dx,dy);
    if(d<hr+b.r){const nx=dx/d,ny=dy/d,rel=(b.vx-p.vx)*nx+(b.vy-p.vy)*ny;b.x=hx+nx*(hr+b.r);b.y=hy+ny*(hr+b.r);if(rel<0){b.vx-=1.6*rel*nx;b.vy-=1.6*rel*ny}b.vx+=p.vx*.3;b.vy+=Math.min(0,p.vy)*.3}
    const fx=p.x+p.face*22,fy=p.y-8,fd=Math.hypot(b.x-fx,b.y-fy);
    if(fd<b.r+16){if(p.kick>6){b.vx=p.face*13;b.vy=-9}else{const nx=(b.x-fx)/fd,ny=(b.y-fy)/fd;b.x=fx+nx*(b.r+16);b.y=fy+ny*(b.r+16);b.vx+=nx*2+p.vx*.5;b.vy+=ny*2}}
    const bd=Math.hypot(b.x-p.x,b.y-(p.y-20));if(bd<b.r+18){const nx=(b.x-p.x)/bd,ny=(b.y-(p.y-20))/bd;b.x=p.x+nx*(b.r+18);b.y=p.y-20+ny*(b.r+18);b.vx=nx*Math.max(3,Math.abs(b.vx));b.vy=ny*3-1}});
  const v=Math.hypot(b.vx,b.vy);if(v>20){b.vx*=20/v;b.vy*=20/v}}
function fbGoal(who){fb.sc[who]++;fb.msg='¡GOOOL!';fb.pause=1200;fb.ball.vx=fb.ball.vy=0}
function fbDraw(){const cv=$('fbCv');if(!cv)return;const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,0,FH);g.addColorStop(0,'#0b1430');g.addColorStop(1,'#1b2b5a');c.fillStyle=g;c.fillRect(0,0,FW,FH);
  c.fillStyle='#e9f2ff';c.fillRect(0,GROUND+28,FW,FH);c.fillStyle='#cfdcf2';for(let x=0;x<FW;x+=40)c.fillRect(x,GROUND+28,20,4);
  c.strokeStyle='rgba(255,255,255,.25)';c.beginPath();c.moveTo(FW/2,GROUND+28);c.lineTo(FW/2,40);c.stroke();
  const goalTop=GROUND+28-GOALH;for(const side of[0,1]){const x=side?FW-GOALW:0;c.fillStyle='rgba(255,255,255,.08)';c.fillRect(x,goalTop,GOALW,GOALH);
    c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(side?x:x+GOALW,GROUND+28);c.lineTo(side?x:x+GOALW,goalTop);c.lineTo(side?FW:0,goalTop);c.stroke();c.lineWidth=1;
    c.strokeStyle='rgba(255,255,255,.3)';for(let y=goalTop+12;y<GROUND+28;y+=12){c.beginPath();c.moveTo(x,y);c.lineTo(x+GOALW,y);c.stroke()}}
  if(!fb)return;
  fb.p.forEach((p,i)=>{c.fillStyle=p.col;c.fillRect(p.x-14,p.y-34,28,30);
    c.save();c.translate(p.x+p.face*(p.kick>6?28:16),p.y-8);c.rotate(p.kick>6?-p.face*.6:0);c.fillStyle='#222';c.beginPath();c.ellipse(0,0,16,8,0,0,7);c.fill();c.restore();
    c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.arc(p.x,p.y-62,31,0,7);c.fill();c.strokeStyle=p.col;c.lineWidth=3;c.stroke();c.lineWidth=1;
    if(!drawSpr(c,fbHead(i),p.x,p.y-66,140,p.face<0)){c.fillStyle='#f2c79a';c.beginPath();c.arc(p.x,p.y-62,30,0,7);c.fill()}
    c.fillStyle='#fff';c.font='700 13px Rubik,sans-serif';c.textAlign='center';c.fillText(fbName(i),p.x,p.y+22)});
  const b=fb.ball;ball(c,b.x,b.y,b.r,b.x/b.r);
  c.fillStyle='rgba(0,0,0,.45)';c.fillRect(FW/2-110,8,220,44);c.fillStyle='#fff';c.textAlign='center';c.font='700 28px "Pixelify Sans",sans-serif';
  c.fillText(`${fb.sc[0]}  ·  ${fb.sc[1]}`,FW/2,40);c.font='600 14px Rubik,sans-serif';c.fillText(`${Math.max(0,Math.ceil(fb.time))}s`,FW/2+150,36);
  if(fb.msg){c.font='700 64px "Pixelify Sans",sans-serif';c.fillStyle='#ffcb05';c.fillText(fb.msg,FW/2,FH/2)}}
function fbName(i){const me=API.me();if(fb.ids)return API.name(fb.ids[i]);if(i===0)return me?API.name(me.id):'Jugador 1';return fb.mode==='cpu'?'Belmonte el del Monte':'Jugador 2'}
function fbEnd(){fb.run=false;const [a,b]=fb.sc,me=API.me();if(fb.ids){onlFbEnd(a,b);return}let txt=a>b?`¡Gana ${fbName(0)}!`:a<b?`¡Gana ${fbName(1)}!`:'Empate';
  if(fb.mode==='cpu'&&me){const r=REC.futbol?.[me.id]||{w:0,l:0,d:0,gf:0};const k=a>b?'w':a<b?'l':'d';API.save('futbol',me.id,{...r,[k]:(r[k]|0)+1,gf:(r.gf|0)+a,at:Date.now()})}
  $('fbOver').innerHTML=`<h3 style="margin:0">Final: ${a} - ${b}</h3><p style="margin:0">${txt}</p><button class="primary" data-act="fb">Otra vez</button>`;$('fbOver').classList.remove('hidden')}

/* ===================== 4 EN RAYA ===================== */
const CW=7,CR=6;let c4=null;
function c4New(mode){c4={g:Array.from({length:CR},()=>Array(CW).fill(0)),turn:1,mode,over:0,win:[],last:-1,n:0};c4Draw()}
function c4Drop(g,c,who){for(let r=CR-1;r>=0;r--)if(!g[r][c]){g[r][c]=who;return r}return -1}
function c4Line(g,r,c){const w=g[r][c];for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){let L=[[r,c]];
  for(const s of[1,-1]){let rr=r+dr*s,cc=c+dc*s;while(rr>=0&&rr<CR&&cc>=0&&cc<CW&&g[rr][cc]===w){L.push([rr,cc]);rr+=dr*s;cc+=dc*s}}if(L.length>=4)return L}return null}
function c4Play(c){if(!c4||c4.over)return false;const r=c4Drop(c4.g,c,c4.turn);if(r<0)return false;c4.n++;c4.last=r*CW+c;
  const L=c4Line(c4.g,r,c);if(L){c4.over=c4.turn;c4.win=L.map(([a,b])=>a*CW+b)}else if(c4.n>=CW*CR)c4.over=3;c4.turn=3-c4.turn;return true}
function c4Cpu(){const cols=[3,2,4,1,5,0,6].filter(c=>!c4.g[0][c]);const tryW=(c,w)=>{const g=c4.g.map(x=>x.slice()),r=c4Drop(g,c,w);return r>=0&&c4Line(g,r,c)};
  let c=cols.find(c=>tryW(c,2));if(c==null)c=cols.find(c=>tryW(c,1));
  if(c==null){const safe=cols.filter(c=>{const g=c4.g.map(x=>x.slice()),r=c4Drop(g,c,2);if(r<=0)return true;g[r-1][c]=1;return !c4Line(g,r-1,c)});const L=safe.length?safe:cols;c=L[Math.random()<.7?0:Math.floor(Math.random()*L.length)]}
  c4Play(c);c4Draw();c4End()}
function c4Click(c){if(!c4||c4.over)return;if(c4.mode==='cpu'&&c4.turn===2)return;
  if(c4.mode==='online'){if(c4.turn!==c4.color||c4.g[0][c])return;onlC4Move(c);return}
  if(!c4Play(c))return;c4Draw();c4End();if(!c4.over&&c4.mode==='cpu')setTimeout(c4Cpu,350)}
function c4End(){if(!c4.over||c4.mode!=='cpu'||!API.me())return;const id=API.me().id,r=REC.c4?.[id]||{w:0,l:0,d:0},k=c4.over===1?'w':c4.over===2?'l':'d';API.save('c4',id,{...r,[k]:(r[k]|0)+1,at:Date.now()})}
function c4Mon(who){if(c4.ids)return API.team(c4.ids[who-1])[0]||(who===1?25:133);const me=API.me(),L=me?API.team(me.id):[];return who===1?(L[0]||25):(c4.mode==='cpu'?94:(L[1]||133))}
function c4Name(who){if(c4.ids)return API.name(c4.ids[who-1]);if(who===1){const me=API.me();return me?API.name(me.id):'Jugador 1'}return c4.mode==='cpu'?'Belmonte el del Monte':'Jugador 2'}
function c4Draw(){const B=$('c4Board');if(!B||!c4)return;const m=[c4Mon(1),c4Mon(2)];
  B.innerHTML=Array.from({length:CR*CW},(_,i)=>{const r=Math.floor(i/CW),c=i%CW,v=c4.g[r][c];
    return `<button class="c4c" data-c="${c}" aria-label="Columna ${c+1}">${v?`<span class="c4t p${v}${c4.win.includes(i)?' win':''}${c4.last===i?' drop':''}"><i style="${sprCss(m[v-1])}"></i></span>`:''}</button>`}).join('');
  $('c4Msg').textContent=c4.over?(c4.over===3?'Empate: tablero lleno.':`¡4 en raya! Gana ${c4Name(c4.over)}${c4.mode==='online'&&c4.over===c4.color?' 🎉':''}.`)
    :c4.mode==='online'?`Online contra ${c4Name(3-c4.color)} · ${c4.turn===c4.color?'¡Te toca!':'Le toca a '+c4Name(c4.turn)}`
    :`Turno de ${c4Name(c4.turn)}${c4.mode==='cpu'&&c4.turn===2?' · pensando…':''}`}
function c4Replay(moves){const keep={color:c4.color,ids:c4.ids,gid:c4.gid};c4New('online');Object.assign(c4,keep);for(const c of moves)c4Play(c);c4Draw()}
async function onlC4Move(c){const gid=c4.gid,x=LOBBY[gid];if(!x)return;const s=await db().doc('config/onl-'+gid).get(),moves=[...((s.data()||{}).moves||[]),c];
  const g2=c4.g.map(r=>r.slice()),who=c4.color,r=c4Drop(g2,c,who);if(r<0)return;const won=c4Line(g2,r,c),full=moves.length>=CW*CR;
  const st=won||full?'done':'live',res=won?`Gana ${API.name(c4.ids[who-1])} (4 en raya)`:full?'Empate':'';
  try{await db().doc('config/onl-'+gid).set({moves,at:Date.now()});await lobbySet(gid,{...x,turn:who===1?'b':'w',st,res,at:Date.now()})}catch(e){$('c4Msg').textContent='No se pudo enviar la jugada.'}}

/* ===================== DAMAS (reglas españolas sencillas) ===================== */
// Peones: avanzan 1 en diagonal y capturan hacia delante. Damas: vuelan (cualquier distancia en diagonal).
// Capturar es obligatorio y hay que seguir saltando con la misma pieza si se puede.
let dm=null;
function dmNew(mode){const b=Array(64).fill(0);for(let i=0;i<64;i++){const r=i>>3,c=i&7;if((r+c)%2===1){if(r<3)b[i]='b';else if(r>4)b[i]='w'}}
  dm={b,turn:'w',chain:-1,mode,over:'',sel:-1,moves:[],last:null,why:''};dmDraw()}
const dcol=p=>p&&p.toLowerCase(),dking=p=>p&&p===p.toUpperCase();
function dmPieceMoves(b,i,capOnly){const p=b[i],me=dcol(p),en=me==='w'?'b':'w',r=i>>3,c=i&7,out=[],fwd=me==='w'?-1:1;
  for(const[dr,dc]of[[1,1],[1,-1],[-1,1],[-1,-1]]){
    if(dking(p)){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8&&!b[rr*8+cc]){if(!capOnly)out.push({f:i,t:rr*8+cc});rr+=dr;cc+=dc}
      if(rr>=0&&rr<8&&cc>=0&&cc<8&&dcol(b[rr*8+cc])===en){const cap=rr*8+cc;rr+=dr;cc+=dc;while(rr>=0&&rr<8&&cc>=0&&cc<8&&!b[rr*8+cc]){out.push({f:i,t:rr*8+cc,cap});rr+=dr;cc+=dc}}}
    else{const rr=r+dr,cc=c+dc;if(rr<0||rr>7||cc<0||cc>7)continue;const to=rr*8+cc;
      if(!b[to]){if(dr===fwd&&!capOnly)out.push({f:i,t:to})}
      else if(dcol(b[to])===en&&dr===fwd){const r2=rr+dr,c2=cc+dc;if(r2>=0&&r2<8&&c2>=0&&c2<8&&!b[r2*8+c2])out.push({f:i,t:r2*8+c2,cap:to})}}}
  return out}
function dmLegal(s){let all=[];if(s.chain>=0)return dmPieceMoves(s.b,s.chain,true);
  for(let i=0;i<64;i++)if(dcol(s.b[i])===s.turn)all=all.concat(dmPieceMoves(s.b,i,false));const caps=all.filter(m=>m.cap!=null);return caps.length?caps:all}
function dmApply(s,m){const b=s.b.slice(),p=b[m.f];b[m.t]=p;b[m.f]=0;let chain=-1,turn=s.turn,promo=false;
  if(m.cap!=null)b[m.cap]=0;const r=m.t>>3;if(!dking(p)&&((p==='w'&&r===0)||(p==='b'&&r===7))){b[m.t]=p.toUpperCase();promo=true}
  if(m.cap!=null&&!promo&&dmPieceMoves(b,m.t,true).length)chain=m.t;else turn=s.turn==='w'?'b':'w';
  return {b,turn,chain}}
function dmCheckEnd(){if(dmLegal(dm).length)return;dm.over=dm.turn==='w'?'b':'w';dm.why='(el otro no puede mover)'}
function dmDo(m){Object.assign(dm,dmApply(dm,m),{sel:-1,moves:[],last:m});dmCheckEnd();
  if(dm.chain>=0){dm.sel=dm.chain;dm.moves=dmLegal(dm)}}
function dmCpu(){if(dm.over||dm.turn!=='b')return;const L=dmLegal(dm);let best=null,bv=-1e9;
  const mat=b=>b.reduce((v,p)=>v+(!p?0:(dcol(p)==='b'?1:-1)*(dking(p)?3:1)),0);
  for(const m of L.sort(()=>Math.random()-.5)){let s={b:dm.b,turn:dm.turn,chain:dm.chain};s=dmApply(s,m);let v=mat(s.b);
    if(s.turn==='w'){const R=dmLegal(s);let worst=0;for(const q of R){const s2=dmApply(s,q);worst=Math.min(worst,mat(s2.b)-v)}v+=worst}else v+=.5;
    if(v>bv){bv=v;best=m}}
  if(best){dmDo(best);dmDraw();if(dm.over)dmEnd();else if(dm.turn==='b')setTimeout(dmCpu,350)}}
function dmEnd(){if(dm.mode!=='cpu'||!API.me())return;const id=API.me().id,r=REC.damas?.[id]||{w:0,l:0},k=dm.over==='w'?'w':'l';API.save('damas',id,{...r,[k]:(r[k]|0)+1,at:Date.now()})}
function dmClick(i){if(!dm||dm.over)return;if(dm.mode==='cpu'&&dm.turn==='b')return;if(dm.mode==='online'&&dm.turn!==dm.color)return;
  const mv=dm.moves.find(m=>m.t===i);
  if(mv){if(dm.mode==='online'){onlDmMove(mv);return}dmDo(mv);dmDraw();if(dm.over)dmEnd();else if(dm.mode==='cpu'&&dm.turn==='b')setTimeout(dmCpu,400);return}
  if(dm.chain>=0)return;const L=dmLegal(dm).filter(m=>m.f===i);if(dcol(dm.b[i])===dm.turn&&L.length){dm.sel=i;dm.moves=L}else{dm.sel=-1;dm.moves=[]}dmDraw()}
function dmName(c){if(dm.ids)return API.name(dm.ids[c==='w'?0:1]);if(c==='w'){const me=API.me();return me?API.name(me.id):'Jugador 1'}return dm.mode==='cpu'?'Belmonte el del Monte':'Jugador 2'}
function dmMon(c){if(dm.ids)return API.team(dm.ids[c==='w'?0:1])[0]||(c==='w'?25:133);const me=API.me(),L=me?API.team(me.id):[];return c==='w'?(L[0]||25):(dm.mode==='cpu'?94:(L[1]||133))}
function dmDraw(){const B=$('dmBoard');if(!B||!dm)return;const flip=dm.mode==='online'&&dm.color==='b',ord=[...Array(64).keys()];if(flip)ord.reverse();const mw=dmMon('w'),mb=dmMon('b');
  const must=dm.over?[]:[...new Set(dmLegal(dm).map(m=>m.f))];
  B.innerHTML=ord.map(i=>{const p=dm.b[i],r=i>>3,c=i&7,dark=(r+c)%2,mv=dm.moves.find(m=>m.t===i),last=dm.last&&(dm.last.f===i||dm.last.t===i);
    return `<button class="cq ${dark?'d':'l'}${dm.sel===i?' sel':''}${last?' last':''}${mv?' dot':''}${must.includes(i)&&dm.sel<0?' can':''}" data-i="${i}" aria-label="${'abcdefgh'[c]}${8-r}">${p?`<span class="dmp ${dcol(p)}${dking(p)?' k':''}"><i style="${sprCss(dcol(p)==='w'?mw:mb)}"></i></span>`:''}</button>`}).join('');
  const caps=!dm.over&&dmLegal(dm).some(m=>m.cap!=null);
  $('dmMsg').textContent=dm.over?`Gana ${dmName(dm.over)}${dm.mode==='online'&&dm.over===dm.color?' 🎉':''} ${dm.why}`
    :dm.mode==='online'?`Online contra ${dmName(dm.color==='w'?'b':'w')} · llevas ${dm.color==='w'?'rojas':'amarillas'} · ${dm.turn===dm.color?'¡Te toca!':'Le toca a '+dmName(dm.turn)}${caps&&dm.turn===dm.color?' · ¡tienes que comer!':''}`
    :`Turno de ${dmName(dm.turn)} (${dm.turn==='w'?'rojas':'amarillas'})${caps?' · hay que comer':''}${dm.chain>=0?' · sigue saltando':''}`}
function dmReplay(moves,d){const keep={color:dm.color,ids:dm.ids,gid:dm.gid};dmNew('online');Object.assign(dm,keep);
  for(const m of moves){const mm=dmLegal(dm).find(q=>q.f===m.f&&q.t===m.t);if(!mm)break;dmDo(mm)}
  if(dm.turn!==dm.color){dm.sel=-1;dm.moves=[]}if(!dm.over&&d.resign){dm.over=d.resign==='w'?'b':'w';dm.why='(rendición)'}dmDraw()}
async function onlDmMove(m){const gid=dm.gid,x=LOBBY[gid];if(!x)return;const s=await db().doc('config/onl-'+gid).get(),moves=[...((s.data()||{}).moves||[]),{f:m.f,t:m.t}];
  const n=dmApply(dm,m),over=!dmLegal(n).length;const st=over?'done':'live',res=over?`Gana ${API.name(dm.ids[dm.color==='w'?0:1])} (damas)`:'';
  try{await db().doc('config/onl-'+gid).set({moves,at:Date.now()});await lobbySet(gid,{...x,turn:n.turn,st,res,at:Date.now()})}catch(e){$('dmMsg').textContent='No se pudo enviar la jugada.'}}

/* ===================== 2048 navideño ===================== */
// Las fichas son Pokémon que evolucionan al juntarse: 2 Pichu, 4 Pikachu, 8 Raichu… (cadena de 11 Pokémon hasta 2048)
const T48=[172,25,26,175,176,468,446,143,129,130,384];let t48=null;
function t48New(){t48={b:Array(16).fill(0),score:0,over:false,won:false,moved:-1};t48Add();t48Add();t48Draw()}
function t48Add(){const e=t48.b.map((v,i)=>v?-1:i).filter(i=>i>=0);if(!e.length)return;const i=e[Math.floor(Math.random()*e.length)];t48.b[i]=Math.random()<.9?2:4;t48.moved=i}
function t48Line(L){const v=L.filter(Boolean),out=[];let sc=0;for(let i=0;i<v.length;i++){if(v[i]===v[i+1]){out.push(v[i]*2);sc+=v[i]*2;i++}else out.push(v[i])}while(out.length<4)out.push(0);return {out,sc}}
function t48Move(d){if(!t48||t48.over)return;const b=t48.b,nb=b.slice();let sc=0;
  for(let k=0;k<4;k++){const idx=[0,1,2,3].map(j=>d==='L'?k*4+j:d==='R'?k*4+3-j:d==='U'?j*4+k:(3-j)*4+k);const {out,sc:s}=t48Line(idx.map(i=>b[i]));sc+=s;idx.forEach((i,j)=>nb[i]=out[j])}
  if(nb.every((v,i)=>v===b[i]))return;t48.b=nb;t48.score+=sc;t48Add();if(nb.some(v=>v>=2048))t48.won=true;
  const can=t48.b.some(v=>!v)||t48.b.some((v,i)=>(i%4<3&&v===t48.b[i+1])||(i<12&&v===t48.b[i+4]));if(!can){t48.over=true;t48End()}t48Draw()}
function t48End(){const me=API.me(),p=me&&REC.t48?.[me.id];if(me&&t48.score>0&&(!p||t48.score>p.s))API.save('t48',me.id,{s:t48.score,max:Math.max(...t48.b),at:Date.now()})}
function t48Draw(){const B=$('t48Board');if(!B||!t48)return;
  B.innerHTML=t48.b.map((v,i)=>{const k=v?Math.log2(v)-1:0;return `<div class="t48c${v?' v'+Math.min(k,10):''}${t48.moved===i?' pop':''}">${v?`<i style="${sprCss(T48[Math.min(k,10)])}"></i><b>${v}</b>`:''}</div>`}).join('');
  $('t48Score').textContent=t48.score;$('t48Msg').textContent=t48.over?'Sin movimientos: fin de la partida.'+(t48.won?' ¡Llegaste a 2048! 🎉':''):t48.won?'¡2048! Puedes seguir jugando.':''}

/* ===================== MÁS JUEGOS (motor común por turnos) ===================== */
// Cada juego: init(), play(s,mv,who)->estado nuevo o null, info(s)->{turn,over(0|1|2|3 empate)}, view(s,ctx)->html, cpu(s)->mv
const MG={};let mg=null;
const sp=(n,cls)=>`<i class="mgs ${cls||''}" style="${sprCss(n)}"></i>`;
// --- tres en raya
MG.ttt={name:'❌ Tres en raya',help:'Junta 3 en línea antes que el otro.',
  init:()=>({b:Array(9).fill(0),turn:1}),
  play(s,mv,w){if(s.b[mv.i])return null;const b=s.b.slice();b[mv.i]=w;return {b,turn:3-w}},
  win(b){for(const[a,c,d]of[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])if(b[a]&&b[a]===b[c]&&b[a]===b[d])return b[a];return b.every(Boolean)?3:0},
  info(s){return {turn:s.turn,over:this.win(s.b)}},
  view(s,x){return `<div class="mg-grid" style="--n:3">${s.b.map((v,i)=>`<button class="mgc" data-mv='{"i":${i}}' ${v||!x.can?'disabled':''}>${v?sp(x.mon(v),'p'+v):''}</button>`).join('')}</div>`},
  cpu(s){const self=this;function mm(b,w){const o=self.win(b);if(o===2)return 10;if(o===1)return -10;if(o===3)return 0;let best=w===2?-99:99;
      for(let i=0;i<9;i++)if(!b[i]){b[i]=w;const v=mm(b,3-w);b[i]=0;best=w===2?Math.max(best,v):Math.min(best,v)}return best}
    let bi=-1,bv=-99;for(const i of [4,0,2,6,8,1,3,5,7].sort(()=>Math.random()-.4))if(!s.b[i]){s.b[i]=2;const v=mm(s.b,1);s.b[i]=0;if(v>bv){bv=v;bi=i}}return {i:bi}}};
// --- reversi
const RD=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
function rvFlips(b,i,w){if(b[i])return [];const r=i>>3,c=i&7,out=[];for(const[dr,dc]of RD){let rr=r+dr,cc=c+dc,L=[];
  while(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===3-w){L.push(rr*8+cc);rr+=dr;cc+=dc}if(L.length&&rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===w)out.push(...L)}return out}
const rvMoves=(b,w)=>[...Array(64).keys()].filter(i=>rvFlips(b,i,w).length);
MG.rev={name:'⚫ Reversi',help:'Pon ficha de forma que encierres fichas del otro entre dos tuyas: se vuelven tuyas. Si no puedes poner, pasas. Gana quien tenga más al final.',
  init(){const b=Array(64).fill(0);b[27]=b[36]=2;b[28]=b[35]=1;return {b,turn:1}},
  play(s,mv,w){const f=rvFlips(s.b,mv.i,w);if(!f.length)return null;const b=s.b.slice();b[mv.i]=w;f.forEach(i=>b[i]=w);
    let turn=3-w;if(!rvMoves(b,turn).length)turn=w;return {b,turn}},
  info(s){const end=!rvMoves(s.b,1).length&&!rvMoves(s.b,2).length,a=s.b.filter(v=>v===1).length,c=s.b.filter(v=>v===2).length;return {turn:s.turn,over:end?(a>c?1:c>a?2:3):0,score:`${a} – ${c}`}},
  view(s,x){const M=x.can?rvMoves(s.b,s.turn):[];return `<div class="mg-grid green" style="--n:8">${s.b.map((v,i)=>`<button class="mgc${M.includes(i)?' hint':''}" data-mv='{"i":${i}}' ${!M.includes(i)?'disabled':''}>${v?`<span class="disc p${v}">${sp(x.mon(v))}</span>`:''}</button>`).join('')}</div>`},
  cpu(s){const W=[100,-20,10,5,5,10,-20,100];const val=i=>{const r=i>>3,c=i&7;return Math.min(W[r],W[c])+(W[r]===100&&W[c]===100?100:0)};
    const M=rvMoves(s.b,2);M.sort((a,b)=>(val(b)+rvFlips(s.b,b,2).length)-(val(a)+rvFlips(s.b,a,2).length));return {i:M[0]}}};
// --- puntos y cajas (4x4 cajas). Líneas: h r*4+c (r 0-4), v 20+r*5+c (r 0-3, c 0-4)
const DB=4;
function dbBoxes(L){const o=[];for(let r=0;r<DB;r++)for(let c=0;c<DB;c++){const e=[r*DB+c,(r+1)*DB+c,20+r*5+c,20+r*5+c+1];o.push(e.filter(k=>L[k]).length)}return o}
MG.dots={name:'▫️ Puntos y cajas',help:'Por turnos, dibuja una raya entre dos puntos. Si cierras una caja es tuya y vuelves a tirar. Gana quien tenga más cajas.',
  init:()=>({L:Array(40).fill(0),own:Array(16).fill(0),turn:1}),
  play(s,mv,w){if(s.L[mv.l])return null;const L=s.L.slice();L[mv.l]=w;const own=s.own.slice(),bx=dbBoxes(L);let got=false;
    bx.forEach((n,i)=>{if(n===4&&!own[i]){own[i]=w;got=true}});return {L,own,turn:got?w:3-w}},
  info(s){const a=s.own.filter(v=>v===1).length,b=s.own.filter(v=>v===2).length;return {turn:s.turn,over:a+b===16?(a>b?1:b>a?2:3):0,score:`${a} – ${b}`}},
  view(s,x){let h='<div class="dots">';for(let r=0;r<=DB;r++){h+='<div class="drow">';for(let c=0;c<=DB;c++){h+='<span class="dot"></span>';
      if(c<DB){const k=r*DB+c;h+=`<button class="ln h${s.L[k]?' on p'+s.L[k]:''}" data-mv='{"l":${k}}' ${s.L[k]||!x.can?'disabled':''} aria-label="raya"></button>`}}h+='</div>';
    if(r<DB){h+='<div class="drow">';for(let c=0;c<=DB;c++){const k=20+r*5+c;h+=`<button class="ln v${s.L[k]?' on p'+s.L[k]:''}" data-mv='{"l":${k}}' ${s.L[k]||!x.can?'disabled':''} aria-label="raya"></button>`;
      if(c<DB){const o=s.own[r*DB+c];h+=`<span class="box">${o?sp(x.mon(o),'p'+o):''}</span>`}}h+='</div>'}}return h+'</div>'},
  cpu(s){const free=[...Array(40).keys()].filter(k=>!s.L[k]),bx=dbBoxes(s.L);
    const sides=k=>{const r=[];for(let i=0;i<16;i++){const rr=Math.floor(i/DB),c=i%DB,e=[rr*DB+c,(rr+1)*DB+c,20+rr*5+c,20+rr*5+c+1];if(e.includes(k))r.push(bx[i])}return r};
    let k=free.find(k=>sides(k).includes(3));if(k==null){const safe=free.filter(k=>!sides(k).includes(2));const L=safe.length?safe:free;k=L[Math.floor(Math.random()*L.length)]}return {l:k}}};
// --- hundir la flota (8x8, barcos 4,3,3,2,2). Fase 1: cada uno coloca (jugada {p:[casillas]}). Fase 2: disparos {s:i}
const FLEET=[4,3,3,2,2];
function bsRandom(){for(;;){const occ=new Set(),out=[];let ok=true;for(const n of FLEET){let placed=false;for(let t=0;t<200&&!placed;t++){const h=Math.random()<.5,r=Math.floor(Math.random()*(h?8:9-n)),c=Math.floor(Math.random()*(h?9-n:8)),cells=[];
      for(let k=0;k<n;k++)cells.push(h?r*8+c+k:(r+k)*8+c);if(cells.every(x=>!occ.has(x))){cells.forEach(x=>occ.add(x));out.push(...cells);placed=true}}if(!placed){ok=false;break}}if(ok)return out}}
MG.bs={name:'🚢 Hundir la flota',help:'Primero coloca tu flota (al azar, puedes repetir). Luego disparad por turnos al tablero del otro: 💥 tocado, 🌊 agua. Gana quien hunda toda la flota rival (14 casillas).',
  init:()=>({ships:{},shots:{1:[],2:[]},turn:1}),
  play(s,mv,w){const n=JSON.parse(JSON.stringify(s));
    if(mv.p){if(n.ships[w]||mv.p.length!==14)return null;n.ships[w]=mv.p;n.turn=n.ships[3-w]?1:3-w;return n}
    if(!s.ships[1]||!s.ships[2]||n.shots[w].includes(mv.s))return null;n.shots[w].push(mv.s);n.turn=3-w;return n},
  hits(s,w){return (s.shots[w]||[]).filter(i=>(s.ships[3-w]||[]).includes(i)).length},
  info(s){const over=this.hits(s,1)>=14?1:this.hits(s,2)>=14?2:0;return {turn:s.turn,over,score:`${this.hits(s,1)} – ${this.hits(s,2)} tocados`}},
  view(s,x){const me=x.side||s.turn,op=3-me;
    if(!s.ships[me]){if(!x.can)return '<p class="note">Esperando a que el otro coloque su flota…</p>';x.ui.draft=x.ui.draft||bsRandom();
      return `<p class="note">Tu flota (${x.name(me)}):</p>${this.grid(x.ui.draft,[],true,x,false)}<div class="row" style="margin-top:8px"><button class="small" data-act2="reroll">🔀 Otra colocación</button><button class="primary" data-mv='{"p":${JSON.stringify(x.ui.draft)}}'>Confirmar flota</button></div>`}
    if(!s.ships[op])return `<p class="note">Esperando a que ${x.name(op)} coloque su flota…</p>`;
    return `<div class="bsw"><div><p class="note">Dispara aquí (flota de ${x.name(op)}):</p>${this.grid(s.ships[op],s.shots[me],false,x,x.can)}</div><div><p class="note">Tu flota:</p>${this.grid(s.ships[me],s.shots[op],true,x,false)}</div></div>`},
  grid(ships,shots,show,x,can){return `<div class="mg-grid sea" style="--n:8">${[...Array(64).keys()].map(i=>{const sh=shots.includes(i),hit=sh&&ships.includes(i);
      return `<button class="mgc${show&&ships.includes(i)?' ship':''}" ${can&&!sh?`data-mv='{"s":${i}}'`:'disabled'}>${hit?'💥':sh?'🌊':''}</button>`}).join('')}</div>`},
  cpu(s){if(!s.ships[2])return {p:bsRandom()};const mine=s.shots[2],hits=mine.filter(i=>s.ships[1].includes(i)),cand=[];
    for(const h of hits)for(const d of[-8,8,-1,1]){const t=h+d;if(t<0||t>63||(d===1&&t%8===0)||(d===-1&&h%8===0))continue;if(!mine.includes(t))cand.push(t)}
    const free=[...Array(64).keys()].filter(i=>!mine.includes(i)&&((i>>3)+(i&7))%2===0);const L=cand.length?cand:free.length?free:[...Array(64).keys()].filter(i=>!mine.includes(i));
    return {s:L[Math.floor(Math.random()*L.length)]}}};
// --- fuego, agua o planta (al mejor de 5: gana quien llegue a 3)
const FAP=[{k:'f',n:'Fuego',m:4},{k:'a',n:'Agua',m:7},{k:'p',n:'Planta',m:1}],BEATS={f:'p',a:'f',p:'a'};
MG.fap={name:'🔥 Fuego, agua o planta',help:'Cada uno elige en secreto: fuego gana a planta, planta a agua y agua a fuego. Gana quien llegue antes a 3 rondas.',
  init:()=>({r:[],pend:'',turn:1}),
  play(s,mv,w){if(!BEATS[mv.c])return null;if(w===1){if(s.pend)return null;return {...s,pend:mv.c,turn:2}}
    if(!s.pend)return null;return {r:[...s.r,s.pend+mv.c],pend:'',turn:1}},
  pts(s){let a=0,b=0;for(const x of s.r){if(BEATS[x[0]]===x[1])a++;else if(BEATS[x[1]]===x[0])b++}return [a,b]},
  info(s){const [a,b]=this.pts(s);return {turn:s.turn,over:a>=3?1:b>=3?2:0,score:`${a} – ${b}`}},
  view(s,x){const last=s.r[s.r.length-1],F=k=>FAP.find(q=>q.k===k);
    const hist=s.r.length?`<p class="note">Última ronda: ${x.name(1)} ${F(last[0]).n} · ${x.name(2)} ${F(last[1]).n} → ${BEATS[last[0]]===last[1]?'gana '+x.name(1):BEATS[last[1]]===last[0]?'gana '+x.name(2):'empate'}</p>`:'';
    return hist+(x.can?`<p class="note">${x.name(s.turn)}, elige en secreto:</p><div class="row fap">${FAP.map(q=>`<button class="mgbig" data-mv='{"c":"${q.k}"}'>${sp(q.m)}<b>${q.n}</b></button>`).join('')}</div>`:`<p class="note">Esperando a que ${x.name(s.turn)} elija…</p>`)},
  cpu:()=>({c:FAP[Math.floor(Math.random()*3)].k})};

// --- 5 en raya (gomoku 13x13)
const GN=13;
function gkLine(b,i){const w=b[i],r=Math.floor(i/GN),c=i%GN;for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){let n=1;
  for(const s of[1,-1]){let rr=r+dr*s,cc=c+dc*s;while(rr>=0&&rr<GN&&cc>=0&&cc<GN&&b[rr*GN+cc]===w){n++;rr+=dr*s;cc+=dc*s}}if(n>=5)return true}return false}
MG.gomoku={name:'⭕ 5 en raya',help:'Tablero grande de 13×13: gana quien junte 5 fichas seguidas en cualquier dirección.',
  init:()=>({b:Array(GN*GN).fill(0),turn:1,win:0,n:0}),
  play(s,mv,w){if(s.b[mv.i]||s.win)return null;const b=s.b.slice();b[mv.i]=w;return {b,turn:3-w,win:gkLine(b,mv.i)?w:0,n:s.n+1,last:mv.i}},
  info(s){return {turn:s.turn,over:s.win||(s.n>=GN*GN?3:0)}},
  view(s,x){return `<div class="mg-grid wood" style="--n:${GN}">${s.b.map((v,i)=>`<button class="mgc${s.last===i?' lastp':''}" data-mv='{"i":${i}}' ${v||!x.can?'disabled':''}>${v?`<span class="disc p${v}">${sp(x.mon(v))}</span>`:''}</button>`).join('')}</div>`},
  cpu(s){let best=-1,bv=-1;const sc=(i,w)=>{const r=Math.floor(i/GN),c=i%GN;let t=0;for(const[dr,dc]of[[0,1],[1,0],[1,1],[1,-1]]){let n=0,open=0;
      for(const d of[1,-1]){let rr=r+dr*d,cc=c+dc*d;while(rr>=0&&rr<GN&&cc>=0&&cc<GN&&s.b[rr*GN+cc]===w){n++;rr+=dr*d;cc+=dc*d}if(rr>=0&&rr<GN&&cc>=0&&cc<GN&&!s.b[rr*GN+cc])open++}
      t+=n>=4?1e5:Math.pow(10,n)*(open||.1)}return t};
    for(let i=0;i<GN*GN;i++){if(s.b[i])continue;const v=sc(i,2)*1.1+sc(i,1)+Math.random();if(v>bv){bv=v;best=i}}return {i:best<0?84:best}}};
// --- mancala (6 hoyos, 4 semillas)
MG.mancala={name:'🥚 Mancala',help:'Coge todas las semillas de un hoyo tuyo y repártelas una a una hacia la derecha. Si la última cae en tu granero, repites; si cae en un hoyo tuyo vacío, te llevas también las del hoyo de enfrente. Gana quien tenga más en su granero.',
  init:()=>({p:[4,4,4,4,4,4,0,4,4,4,4,4,4,0],turn:1}),
  play(s,mv,w){const own=w===1?[0,5]:[7,12],store=w===1?6:13,skip=w===1?13:6,i=mv.i;if(i<own[0]||i>own[1]||!s.p[i])return null;
    const p=s.p.slice();let n=p[i],k=i;p[i]=0;while(n){k=(k+1)%14;if(k===skip)continue;p[k]++;n--}
    if(k>=own[0]&&k<=own[1]&&p[k]===1&&p[12-k]){p[store]+=p[12-k]+1;p[12-k]=0;p[k]=0}
    let turn=k===store?w:3-w;const e1=p.slice(0,6).every(v=>!v),e2=p.slice(7,13).every(v=>!v);
    if(e1||e2){for(let j=0;j<6;j++){p[6]+=p[j];p[j]=0;p[13]+=p[7+j];p[7+j]=0}}return {p,turn}},
  info(s){const end=s.p.slice(0,6).every(v=>!v)&&s.p.slice(7,13).every(v=>!v);return {turn:s.turn,over:end?(s.p[6]>s.p[13]?1:s.p[13]>s.p[6]?2:3):0,score:`${s.p[6]} – ${s.p[13]}`}},
  view(s,x){const me=x.side||1,top=me===1?[12,11,10,9,8,7]:[5,4,3,2,1,0],bot=me===1?[0,1,2,3,4,5]:[7,8,9,10,11,12],myS=me===1?6:13,opS=me===1?13:6;
    const pit=i=>`<button class="pit" data-mv='{"i":${i}}' ${!x.can||!bot.includes(i)||!s.p[i]?'disabled':''}><b>${s.p[i]}</b>${'<i class="seed"></i>'.repeat(Math.min(s.p[i],12))}</button>`;
    return `<div class="manc"><div class="store">${sp(x.mon(3-me))}<b>${s.p[opS]}</b></div><div class="rows"><div class="mrow">${top.map(pit).join('')}</div><div class="mrow">${bot.map(pit).join('')}</div></div><div class="store">${sp(x.mon(me))}<b>${s.p[myS]}</b></div></div><p class="note">Abajo están tus hoyos; tu granero es el de la derecha.</p>`},
  cpu(s){let best=null,bv=-1e9;for(let i=7;i<=12;i++){if(!s.p[i])continue;const n=this.play(s,{i},2);const v=n.p[13]-n.p[6]+(n.turn===2?3:0);if(v>bv){bv=v;best=i}}return {i:best}}};
// --- Poké Balls (Nim): quien coge la última gana
MG.nim={name:'🔴 Poké Balls (Nim)',help:'Hay 4 montones de Poké Balls. En tu turno coges las que quieras de UN montón (toca una y se cogen esa y las de su derecha). Gana quien coja la última.',
  init:()=>({h:[3,4,5,6],turn:1}),
  play(s,mv,w){if(!(mv.n>=1)||!(s.h[mv.p]>=mv.n))return null;const h=s.h.slice();h[mv.p]-=mv.n;return {h,turn:3-w,last:w}},
  info(s){return {turn:s.turn,over:s.h.every(v=>!v)?s.last:0}},
  view(s,x){return `<div class="nim">${s.h.map((n,p)=>`<div class="nrow"><span class="note">Montón ${p+1}</span>${[...Array(n).keys()].map(k=>`<button class="nb" data-mv='{"p":${p},"n":${n-k}}' ${x.can?'':'disabled'} aria-label="Coger ${n-k}"></button>`).join('')||'<span class="note">vacío</span>'}</div>`).join('')}</div>`},
  cpu(s){const x=s.h.reduce((a,b)=>a^b,0);if(x){for(let p=0;p<4;p++){const t=s.h[p]^x;if(t<s.h[p])return {p,n:s.h[p]-t}}}const p=s.h.findIndex(v=>v>0);return {p,n:1}}};
// --- memory de parejas (8 parejas). La baraja sale de la "semilla" de la partida
const MEMMON=[1,4,7,25,39,52,54,133,143,151,175,196,197,393,447,501,495,498,570,610];
function rng(seed){let a=seed>>>0||1;return ()=>{a^=a<<13;a^=a>>>17;a^=a<<5;return (a>>>0)/4294967296}}
MG.memory={name:'🃏 Memory Pokémon',help:'Por turnos, da la vuelta a dos cartas. Si son el mismo Pokémon te las quedas y repites; si no, pasa el turno. Gana quien tenga más parejas.',
  init(seed){const R=rng(seed||7),pool=MEMMON.slice().sort(()=>R()-.5).slice(0,8),d=[...pool,...pool];for(let i=d.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[d[i],d[j]]=[d[j],d[i]]}
    return {d,own:Array(16).fill(0),open:[],shown:[],turn:1}},
  play(s,mv,w){if(s.own[mv.i]||s.open.includes(mv.i))return null;const n={...s,own:s.own.slice(),open:[...s.open,mv.i],shown:[]};
    if(n.open.length===2){const [a,b]=n.open;if(s.d[a]===s.d[b]){n.own[a]=n.own[b]=w}else{n.turn=3-w;n.shown=[a,b]}n.open=[]}return n},
  info(s){const a=s.own.filter(v=>v===1).length/2,b=s.own.filter(v=>v===2).length/2;return {turn:s.turn,over:a+b===8?(a>b?1:b>a?2:3):0,score:`${a} – ${b}`}},
  view(s,x){return `<div class="mg-grid" style="--n:4;width:min(92vw,360px)">${s.d.map((m,i)=>{const up=s.own[i]||s.open.includes(i)||s.shown.includes(i);
      return `<button class="mgc card${up?' up':''}${s.own[i]?' got p'+s.own[i]:''}" data-mv='{"i":${i}}' ${!x.can||s.own[i]||s.open.includes(i)?'disabled':''}>${up?sp(m):'❄️'}</button>`}).join('')}</div>`},
  cpu(s){const seen=this.mem=this.mem||{};s.shown.concat(s.open).forEach(i=>seen[i]=s.d[i]);const free=[...Array(16).keys()].filter(i=>!s.own[i]&&!s.open.includes(i));
    if(s.open.length===1){const k=s.d[s.open[0]],m=free.find(i=>seen[i]===k&&i!==s.open[0]);if(m!=null&&Math.random()<.8)return {i:m}}
    else{for(const i of free)for(const j of free)if(i<j&&seen[i]!=null&&seen[i]===seen[j]&&Math.random()<.8)return {i}}
    const unk=free.filter(i=>seen[i]==null);const L=unk.length?unk:free;return {i:L[Math.floor(Math.random()*L.length)]}}};
// --- dados del cerdo: tira lo que quieras; si sale 1 pierdes lo del turno. Primero a 50
const FACE=['','⚀','⚁','⚂','⚃','⚄','⚅'];
MG.pig={name:'🎲 Dados del cerdo',help:'Tira el dado las veces que quieras para sumar puntos en tu turno, y «Plantarse» para guardarlos. ¡Si sale un 1 pierdes lo de ese turno! Gana quien llegue antes a 50.',
  init:()=>({sc:[0,0],t:0,turn:1,last:0,lost:false}),
  play(s,mv,w){if(mv.a==='roll'){const d=mv.d|0;if(d<1||d>6)return null;if(d===1)return {...s,t:0,turn:3-w,last:1,lost:true};return {...s,t:s.t+d,last:d,lost:false}}
    if(mv.a==='hold'){if(!s.t)return null;const sc=s.sc.slice();sc[w-1]+=s.t;return {...s,sc,t:0,turn:3-w,last:0,lost:false}}return null},
  info(s){return {turn:s.turn,over:s.sc[0]>=50?1:s.sc[1]>=50?2:0,score:`${s.sc[0]} – ${s.sc[1]}`}},
  view(s,x){return `<div class="pig"><div class="die">${s.last?FACE[s.last]:'🎲'}</div><p>${s.lost?'¡Un 1! Se pierde lo del turno.':`En este turno: <b>${s.t}</b>`}</p>${x.can?`<div class="row"><button class="primary" data-mv='{"a":"roll"}' data-roll="1">Tirar</button><button class="small" data-mv='{"a":"hold"}' ${s.t?'':'disabled'}>Plantarse</button></div>`:''}</div>`},
  cpu(s){const me=s.sc[1];if(s.t&&(s.t>=15||me+s.t>=50))return {a:'hold'};return {a:'roll',d:1+Math.floor(Math.random()*6)}}};

function mgState(){const G=MG[mg.g];let s=G.init(mg.seed);mg.bad=false;for(const{w,m}of mg.moves){const n=G.play(s,m,w);if(!n){mg.bad=true;break}s=n}return s}
function mgNew(g,mode){onlStop();if(MG[g].mem)MG[g].mem={};mg={g,mode,moves:[],ui:{},seed:Math.floor(Math.random()*1e9)};mgDraw()}
function mgName(w){if(mg.ids)return API.name(mg.ids[w-1]);if(w===1){const me=API.me();return me?API.name(me.id):'Jugador 1'}return mg.mode==='cpu'?'Belmonte el del Monte':'Jugador 2'}
function mgMon(w){if(mg.ids)return API.team(mg.ids[w-1])[0]||(w===1?25:133);const me=API.me(),L=me?API.team(me.id):[];return w===1?(L[0]||25):(mg.mode==='cpu'?94:(L[1]||133))}
function mgDraw(){const box=$('mgBox');if(!box||!mg)return;const G=MG[mg.g],s=mgState(),inf=G.info(s);
  const can=!inf.over&&(mg.mode==='2p'||(mg.mode==='cpu'&&inf.turn===1)||(mg.mode==='online'&&inf.turn===mg.color));
  const side=mg.mode==='online'?mg.color:mg.mode==='cpu'?1:inf.turn;
  $('mgSel').value=mg.g;$('mgHelp').textContent=G.help;
  const head=inf.over?(inf.over===3?'Empate.':`Gana ${mgName(inf.over)}${mg.mode==='online'&&inf.over===mg.color?' 🎉':''}.`):
    mg.mode==='online'?`Online contra ${mgName(3-mg.color)} · ${inf.turn===mg.color?'¡Te toca!':'Le toca a '+mgName(inf.turn)}`:`Turno de ${mgName(inf.turn)}${mg.mode==='cpu'&&inf.turn===2?' · pensando…':''}`;
  $('mgMsg').textContent=head+(inf.score?` · ${mgName(1)} ${inf.score} ${mgName(2)}`:'');
  box.innerHTML=G.view(s,{can,side,ui:mg.ui,name:mgName,mon:mgMon})}
async function mgMove(m){const G=MG[mg.g],s=mgState(),inf=G.info(s),w=inf.turn;if(inf.over)return;if(!G.play(s,m,w))return;
  if(mg.mode==='online'){if(w!==mg.color)return;const gid=mg.gid,x=LOBBY[gid];if(!x)return;
    const d=(await db().doc('config/onl-'+gid).get()).data()||{},moves=[...(d.moves||[]),{w,m}];mg.moves=moves;const n=mgState(),ni=G.info(n);mg.ui={};
    const res=ni.over?(ni.over===3?'Empate':`Gana ${API.name(mg.ids[ni.over-1])}`)+(ni.score?` (${ni.score})`:''):'';
    try{await db().doc('config/onl-'+gid).set({moves,at:Date.now()});await lobbySet(gid,{...x,turn:ni.turn===1?'w':'b',st:ni.over?'done':'live',res,at:Date.now()})}catch(e){$('mgMsg').textContent='No se pudo enviar la jugada.'}
    mgDraw();return}
  mg.moves.push({w,m});mg.ui={};mgDraw();mgAfter()}
function mgAfter(){const G=MG[mg.g],s=mgState(),inf=G.info(s);
  if(inf.over){if(mg.mode==='cpu'&&API.me()){const id=API.me().id,R=REC.mas?.[id]||{},k=inf.over===1?'w':inf.over===2?'l':'d';API.save('mas',id,{...R,[k]:(R[k]|0)+1,at:Date.now()})}return}
  if(mg.mode==='cpu'&&inf.turn===2)setTimeout(()=>{if(!mg||mg.mode!=='cpu')return;const s2=mgState();if(G.info(s2).turn!==2)return;mg.moves.push({w:2,m:G.cpu(s2)});mgDraw();mgAfter()},450)}
function mgOpen(gid,x){const me=API.me();goTab('mas');mg={g:x.g,mode:'online',moves:[],ui:{},color:x.a===me.id?1:2,ids:[x.a,x.b],gid,seed:[...gid].reduce((h,ch)=>(h*31+ch.charCodeAt(0))>>>0,7)};mgDraw();
  onlUnsub.push(db().doc('config/onl-'+gid).onSnapshot(s=>{if(onlCur!==gid||!mg||mg.gid!==gid)return;const n=(s.data()||{}).moves||[];if(n.length!==mg.moves.length){mg.moves=n;mgDraw()}}))}

/* ===================== ONLINE (entre vosotros) ===================== */
// Índice de partidas: config/online {games:{gid:{g,a,b,st,at,res}}}. Ajedrez: config/onl-<gid> {moves}. Fútbol: config/onlfb-<gid> (estado, lo escribe el anfitrión) y config/onlin-<gid> (botones del invitado).
let LOBBY={},onlUnsub=[],onlCur=null;
const db=()=>API.db();
async function lobbySet(gid,v){const n={...LOBBY};if(v)n[gid]=v;else delete n[gid];
  for(const[k,x]of Object.entries(n))if(x.st!=='live'&&x.st!=='invite'&&Date.now()-x.at>7*864e5)delete n[k];// limpia partidas viejas
  await db().doc('config/online').set({games:n});LOBBY=n;renderLobby()}
function onlStop(){onlUnsub.forEach(f=>f());onlUnsub=[];onlCur=null}
async function challenge(game){const me=API.me();fillWho();if(!me){$('olMsg').textContent='Entra con tu nombre para retar.';return}if(!API.online()){$('olMsg').textContent='Sin conexión con la base de datos.';return}const to=$('olWho').value;if(!to){$('olMsg').textContent='Elige a quién retar.';return}
  if(Object.values(LOBBY).some(x=>x.g===game&&x.st==='invite'&&x.a===me.id&&x.b===to)){$('olMsg').textContent='Ya le has retado a eso.';return}
  const gid=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  try{await lobbySet(gid,{g:game,a:me.id,b:to,st:'invite',at:Date.now()});$('olMsg').textContent=`Reto enviado a ${API.name(to)}. Cuando acepte, empieza la partida.`}catch(x){$('olMsg').textContent='No se pudo enviar el reto.'}}
function fillWho(){const o=$('olWho');if(!o)return;const me=API.me(),v=o.value,L=API.players().filter(p=>!me||p.id!==me.id);
  const html=L.map(p=>`<option value="${p.id}">${API.esc(p.name)}</option>`).join('');if(o.dataset.h!==html){o.innerHTML=html;o.dataset.h=html;if(L.some(p=>p.id===v))o.value=v}}
function renderLobby(){fillWho();const me=API.me(),L=$('olList');if(!L)return;if(!me){L.innerHTML='<li class="note">Entra con tu nombre para jugar online.</li>';return}
  const esc=API.esc,nm=API.name,G={chess:'♞ Ajedrez',futbol:'⚽ Fútbol',nevada:'🎁 Nevada (duelo)',c4:'🔴 4 en raya',damas:'⛀ Damas',...Object.fromEntries(Object.entries(MG).map(([k,v])=>[k,v.name]))};
  const mine=Object.entries(LOBBY).filter(([k,x])=>x.a===me.id||x.b===me.id).sort((x,y)=>y[1].at-x[1].at);
  let todo=0;
  L.innerHTML=mine.length?mine.slice(0,15).map(([k,x])=>{const o=x.a===me.id?x.b:x.a;let act='',st='';
    if(x.st==='invite'){if(x.b===me.id){todo++;st=`<b>${esc(nm(x.a))}</b> te reta`;act=`<button class="small primary" data-ol="acc" data-g="${k}">Aceptar</button><button class="small" data-ol="no" data-g="${k}">No</button>`}
      else{st=`Esperando a ${esc(nm(o))}`;act=`<button class="small" data-ol="no" data-g="${k}">Cancelar</button>`}}
    else if(x.st==='live'){const turnBased=!RT(x.g),myTurn=turnBased&&x.turn===(x.a===me.id?'w':'b');if(myTurn||RT(x.g))todo++;st=`En juego contra ${esc(nm(o))}${turnBased?(myTurn?' · <b>te toca</b>':' · le toca'):''}`;act=`<button class="small primary" data-ol="open" data-g="${k}">${turnBased?'Abrir':'Entrar'}</button>`}
    else{st=x.res?esc(x.res):'Terminada';if(!RT(x.g))act=`<button class="small" data-ol="open" data-g="${k}">Ver</button>`}
    return `<li><span class="txt">${G[x.g]} · ${st}</span>${act}</li>`}).join(''):'<li class="note">Sin partidas. Reta a alguien arriba.</li>';
  const tb=document.querySelector('#gmTabs [data-g=online]');if(tb)tb.textContent='🌐 Online'+(todo?` (${todo})`:'')}
async function lobbyClick(e){const b=e.target.closest('[data-ol]');if(!b)return;const gid=b.dataset.g,x=LOBBY[gid];if(!x)return;
  try{if(b.dataset.ol==='no')await lobbySet(gid,null);
  else if(b.dataset.ol==='acc'){if(!RT(x.g))await db().doc('config/onl-'+gid).set({moves:[],at:Date.now()});await lobbySet(gid,{...x,st:'live',turn:'w',at:Date.now()});openGame(gid)}
  else if(b.dataset.ol==='open')openGame(gid)}catch(err){$('olMsg').textContent='Error de conexión.'}}
const RT=g=>g==='futbol'||g==='nevada';// en directo, sin turnos
function goTab(g){document.querySelector(`#gmTabs [data-g=${g}]`)?.click()}
function openGame(gid){const x=LOBBY[gid],me=API.me();if(!x||!me)return;onlStop();onlCur=gid;
  if(x.g==='chess'){goTab('chess');chNew('online');Object.assign(ch,{color:x.a===me.id?'w':'b',oname:API.name(x.a===me.id?x.b:x.a),gid});
    onlUnsub.push(db().doc('config/onl-'+gid).onSnapshot(s=>{if(onlCur!==gid||!ch||ch.mode!=='online')return;const d=s.data()||{};chReplay(d.moves||[],d);}))}
  else if(x.g==='c4'){goTab('c4');c4New('online');Object.assign(c4,{color:x.a===me.id?1:2,ids:[x.a,x.b],gid});
    onlUnsub.push(db().doc('config/onl-'+gid).onSnapshot(s=>{if(onlCur!==gid||!c4||c4.mode!=='online')return;c4Replay((s.data()||{}).moves||[])}))}
  else if(MG[x.g])mgOpen(gid,x);
  else if(x.g==='damas'){goTab('damas');dmNew('online');Object.assign(dm,{color:x.a===me.id?'w':'b',ids:[x.a,x.b],gid});
    onlUnsub.push(db().doc('config/onl-'+gid).onSnapshot(s=>{if(onlCur!==gid||!dm||dm.mode!=='online')return;dmReplay((s.data()||{}).moves||[],s.data()||{})}))}
  else if(x.g==='nevada'){goTab('nevada');window.NevadaOnline?.(gid,x)}
  else{goTab('futbol');fbOnline(gid,x)}}
function chReplay(moves,d){const keep={color:ch.color,oname:ch.oname,gid:ch.gid};chNew('online');Object.assign(ch,keep);ch.replaying=true;
  for(const m of moves){const L=legal(ch),mm=L.find(q=>q.f===m.f&&q.t===m.t);if(!mm)break;doMove(mm)}ch.replaying=false;
  if(!ch.over&&d.resign){ch.over=d.resign==='w'?'b':'w';ch.why=`(${d.resign===ch.color?'te has rendido':'se ha rendido'})`}chDraw()}
async function onlChessMove(m){const gid=ch.gid,x=LOBBY[gid];if(!x)return;
  const s=await db().doc('config/onl-'+gid).get(),moves=[...((s.data()||{}).moves||[]),{f:m.f,t:m.t}];
  const test={b:ch.b,turn:ch.turn,cast:ch.cast,ep:ch.ep},n=apply(test,m),L=legal(n);let res='',st='live';
  if(!L.length){st='done';const mate=attacked(n.b,n.b.indexOf(n.turn+'k'),n.turn==='w'?'b':'w');const wId=n.turn==='w'?x.b:x.a;res=mate?`Gana ${API.name(wId)} por jaque mate`:'Tablas'}
  try{await db().doc('config/onl-'+gid).set({moves,at:Date.now()});await lobbySet(gid,{...x,turn:n.turn,st,res,at:Date.now()})}catch(err){$('chMsg').textContent='No se pudo enviar la jugada.'}}
async function chResign(){if(!ch||ch.mode!=='online'||ch.over)return;const b=$('chResign');if(b.dataset.c!=='1'){b.dataset.c='1';b.textContent='¿Seguro?';setTimeout(()=>{b.dataset.c='';b.textContent='Rendirse'},4000);return}
  b.dataset.c='';b.textContent='Rendirse';const gid=ch.gid,x=LOBBY[gid],me=API.me();const s=await db().doc('config/onl-'+gid).get();
  await db().doc('config/onl-'+gid).set({...(s.data()||{}),resign:ch.color});await lobbySet(gid,{...x,st:'done',res:`Gana ${API.name(x.a===me.id?x.b:x.a)} (${API.name(me.id)} se rinde)`,at:Date.now()})}

// fútbol online: el que reta es el anfitrión y calcula el partido; el otro manda sus botones y ve el estado
function fbOnline(gid,x){const me=API.me(),host=x.a===me.id;fbStart(host?'host':'guest');Object.assign(fb,{ids:[x.a,x.b],gid,lastNet:Date.now(),sending:false,lastSend:0,jc:0,kc:0,sent:''});
  $('fbMsgOl').textContent=host?`Online contra ${API.name(x.b)}: tú eres el rojo (izquierda).`:`Online contra ${API.name(x.a)}: tú eres el azul (derecha). Usa A/D/W/S o las flechas.`;
  if(host)onlUnsub.push(db().doc('config/onlin-'+gid).onSnapshot(s=>{if(fb&&fb.gid===gid){fb.remote=s.data()||{};fb.lastNet=Date.now()}}));
  else onlUnsub.push(db().doc('config/onlfb-'+gid).onSnapshot(s=>{if(!fb||fb.gid!==gid||!s.exists)return;fb.net=s.data();fb.lastNet=Date.now();if(fb.net.end)fbGuestEnd()}));
  const chk=setInterval(()=>{if(!fb||fb.gid!==gid||!fb.run){clearInterval(chk);return}if(Date.now()-fb.lastNet>20000)$('fbMsgOl').textContent='⚠️ No llegan datos del otro jugador. ¿Sigue conectado?'},3000)}
function fbSend(now,final){if(!fb.gid||(fb.sending&&!final)||(!final&&now-fb.lastSend<110))return;fb.lastSend=now;fb.sending=true;
  const R=v=>Math.round(v),st={p:fb.p.map(p=>({x:R(p.x),y:R(p.y),k:p.kick})),b:{x:R(fb.ball.x),y:R(fb.ball.y)},sc:fb.sc,time:Math.round(fb.time*10)/10,msg:fb.msg,end:!!final};
  db().doc('config/onlfb-'+fb.gid).set(st).catch(()=>{}).finally(()=>{if(fb)fb.sending=false})}
function fbGuestTick(){const n=fb.net;if(!n)return;const k=.35;
  n.p.forEach((q,i)=>{const p=fb.p[i];p.x+=(q.x-p.x)*k;p.y+=(q.y-p.y)*k;p.kick=q.k});fb.ball.x+=(n.b.x-fb.ball.x)*k;fb.ball.y+=(n.b.y-fb.ball.y)*k;fb.sc=n.sc;fb.time=n.time;fb.msg=n.msg;
  const c=localCtl(true),key=[c.l,c.r,c.j,c.k].map(Number).join('');if(key!==fb.sent){if(c.j&&fb.sent[2]!=='1')fb.jc++;if(c.k&&fb.sent[3]!=='1')fb.kc++;fb.sent=key;
    db().doc('config/onlin-'+fb.gid).set({l:!!c.l,r:!!c.r,j:false,k:false,jc:fb.jc,kc:fb.kc,at:Date.now()}).catch(()=>{})}}
function fbGuestEnd(){if(!fb.run)return;fb.run=false;const [a,b]=fb.net.sc;fb.sc=[a,b];fbDraw();
  $('fbOver').innerHTML=`<h3 style="margin:0">Final: ${a} - ${b}</h3><p style="margin:0">${a>b?`Gana ${API.esc(API.name(fb.ids[0]))}`:a<b?'¡Ganas tú! 🎉':'Empate'}</p>`;$('fbOver').classList.remove('hidden');onlStop()}
async function onlFbEnd(a,b){const gid=fb.gid,x=LOBBY[gid];const res=a>b?`Gana ${API.name(fb.ids[0])} ${a}-${b}`:a<b?`Gana ${API.name(fb.ids[1])} ${b}-${a}`:`Empate ${a}-${b}`;
  $('fbOver').innerHTML=`<h3 style="margin:0">Final: ${a} - ${b}</h3><p style="margin:0">${a>b?'¡Ganas tú! 🎉':a<b?`Gana ${API.esc(API.name(fb.ids[1]))}`:'Empate'}</p>`;$('fbOver').classList.remove('hidden');
  if(x)try{await lobbySet(gid,{...x,st:'done',res,at:Date.now()})}catch(e){}onlStop()}

/* ===================== común ===================== */
function rank(){const P=API.players(),esc=API.esc,when=API.when;
  const L=(g,val,fmt)=>{const R=REC[g]||{},list=P.filter(p=>R[p.id]).sort((x,y)=>val(R[y.id])-val(R[x.id]));
    return list.length?list.map(p=>`<li><b>${esc(p.name)}</b> · ${fmt(R[p.id])} <span class="note">${when(R[p.id].at)}</span></li>`).join(''):'<li class="note" style="list-style:none;margin-left:-22px">Nadie ha jugado aún.</li>'};
  if($('snRank'))$('snRank').innerHTML=L('snake',r=>r.s,r=>`${r.s} pts`);
  if($('chRank'))$('chRank').innerHTML=L('chess',r=>(r.w|0)*3+(r.d|0),r=>`${r.w|0}V · ${r.d|0}E · ${r.l|0}D`);
  if($('c4Rank'))$('c4Rank').innerHTML=L('c4',r=>(r.w|0)*3+(r.d|0),r=>`${r.w|0}V · ${r.d|0}E · ${r.l|0}D`);
  if($('dmRank'))$('dmRank').innerHTML=L('damas',r=>r.w|0,r=>`${r.w|0}V · ${r.l|0}D`);
  if($('mgRank'))$('mgRank').innerHTML=L('mas',r=>(r.w|0)*3+(r.d|0),r=>`${r.w|0}V · ${r.d|0}E · ${r.l|0}D`);
  if($('t48Rank'))$('t48Rank').innerHTML=L('t48',r=>r.s,r=>`${r.s} pts (máx. ${r.max|0})`);
  if($('fbRank'))$('fbRank').innerHTML=L('futbol',r=>(r.w|0)*3+(r.d|0),r=>`${r.w|0}V · ${r.d|0}E · ${r.l|0}D · ${r.gf|0} goles`)}
function pauseAll(){if(sn&&sn.run){sn.run=false;sn.paused=true}if(fb&&fb.run&&!fb.gid){fb.run=false;fb.paused=true}}
function resume(g){if(g==='snake'&&sn&&sn.paused){sn.paused=false;sn.run=true;sn.t=performance.now();requestAnimationFrame(snLoop)}
  if(g==='futbol'&&fb&&fb.paused){fb.paused=false;fb.run=true;fb.t=performance.now();requestAnimationFrame(fbLoop)}}
function init(api){API=api;
  $('chBoard').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)chClick(+b.dataset.i)});
  $('chCpu').addEventListener('click',()=>chNew('cpu'));$('ch2p').addEventListener('click',()=>chNew('2p'));
  $('snStart').addEventListener('click',snStart);$('fbCpu').addEventListener('click',()=>fbStart('cpu'));$('fb2p').addEventListener('click',()=>fbStart('2p'));
  document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;if(a.dataset.act==='sn')snStart();if(a.dataset.act==='fb')fbStart(fb?.mode||'cpu')});
  const SD={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0],W:[0,-1],S:[0,1],A:[-1,0],D:[1,0]};
  addEventListener('keydown',e=>{if(!shown()||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;const g=cur();
    if(g==='snake'&&SD[e.key]&&sn&&sn.run){snTurn(SD[e.key]);e.preventDefault()}
    if(g==='futbol'&&fb&&(fb.run)&&(['a','d','w','s','A','D','W','S',' '].includes(e.key)||e.key.startsWith('Arrow'))){keys[e.key]=true;e.preventDefault()}});
  addEventListener('keyup',e=>{keys[e.key]=false});
  $('snPad').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(b)snTurn(b.dataset.d.split(',').map(Number))});
  let tx=0,ty=0;$('snCv').addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
  $('snCv').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;if(Math.max(Math.abs(dx),Math.abs(dy))<20)return;snTurn(Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)])});
  document.querySelectorAll('#fbPad [data-t]').forEach(b=>{const k=b.dataset.t,on=e=>{keys[k]=true;e.preventDefault()},off=()=>keys[k]=false;
    b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off);b.addEventListener('pointercancel',off)});
  $('chResign').addEventListener('click',chResign);
  $('c4Board').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b)c4Click(+b.dataset.c)});
  $('c4Cpu').addEventListener('click',()=>{onlStop();c4New('cpu')});$('c42p').addEventListener('click',()=>{onlStop();c4New('2p')});
  $('dmBoard').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)dmClick(+b.dataset.i)});
  $('dmCpu').addEventListener('click',()=>{onlStop();dmNew('cpu')});$('dm2p').addEventListener('click',()=>{onlStop();dmNew('2p')});
  $('mgSel').innerHTML=Object.entries(MG).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('');
  $('olGame').innerHTML=[['chess','♞ Ajedrez'],['c4','🔴 4 en raya'],['damas','⛀ Damas'],['futbol','⚽ Fútbol de cabezas'],['nevada','🎁 Nevada de regalos (duelo en directo)'],...Object.entries(MG).map(([k,v])=>[k,v.name])].map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
  $('mgSel').addEventListener('change',()=>mgNew($('mgSel').value,'cpu'));
  $('mgCpu').addEventListener('click',()=>mgNew($('mgSel').value,'cpu'));$('mg2p').addEventListener('click',()=>mgNew($('mgSel').value,'2p'));
  $('mgBox').addEventListener('click',e=>{const a=e.target.closest('[data-act2]');if(a&&a.dataset.act2==='reroll'){mg.ui.draft=null;mgDraw();return}
    const b=e.target.closest('[data-mv]');if(b&&!b.disabled){const m=JSON.parse(b.dataset.mv);if(b.dataset.roll){const u=new Uint32Array(1);crypto.getRandomValues(u);m.d=1+u[0]%6}mgMove(m)}});
  $('t48New').addEventListener('click',t48New);
  addEventListener('keydown',e=>{if(!shown()||cur()!=='t48'||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
    const d={ArrowLeft:'L',ArrowRight:'R',ArrowUp:'U',ArrowDown:'D',a:'L',d:'R',w:'U',s:'D'}[e.key];if(d){t48Move(d);e.preventDefault()}});
  {let sx=0,sy=0;const B=$('t48Board');B.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
    B.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.max(Math.abs(dx),Math.abs(dy))<25)return;t48Move(Math.abs(dx)>Math.abs(dy)?(dx>0?'R':'L'):(dy>0?'D':'U'))})}
  $('olGo').addEventListener('click',()=>challenge($('olGame').value));$('olList').addEventListener('click',lobbyClick);
  $('chCpu').addEventListener('click',onlStop);$('ch2p').addEventListener('click',onlStop);$('fbCpu').addEventListener('click',()=>{onlStop();$('fbMsgOl').textContent=''});$('fb2p').addEventListener('click',()=>{onlStop();$('fbMsgOl').textContent=''});
  chNew('cpu');c4New('cpu');dmNew('cpu');mg={g:'ttt',mode:'cpu',moves:[],ui:{}};mgDraw();t48New();snDraw();fbDraw();rank();renderLobby()}
window.BB2Games={setLobby(v){LOBBY=v||{};renderLobby();if(ch&&ch.mode==='online'&&!LOBBY[ch.gid])onlStop()},meChanged(){renderLobby();if(c4)c4Draw();if(dm)dmDraw();if(mg)mgDraw()},init,setRecords(r){REC=r||{};rank()},pauseAll,resume,rank,onl:{get:gid=>LOBBY[gid],set:lobbySet}};
if(window.BB2GamesAPI)init(window.BB2GamesAPI);
setInterval(()=>{if(shown())fillWho()},1500);
})();
