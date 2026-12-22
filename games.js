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
  $('chMsg').textContent=ch.over?(ch.over==='='?'Tablas (ahogado).':`¡Jaque mate! Ganan las ${ch.over==='w'?'blancas':'negras'}${ch.mode==='cpu'?(ch.over==='w'?' (tú) 🎉':' (Rudolf)'):''}.`):`Juegan ${who}${inCheck?' · ¡jaque!':''}${ch.mode==='cpu'&&ch.turn==='b'?' · Rudolf está pensando…':''}`}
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
function fbName(i){const me=API.me();if(fb.ids)return API.name(fb.ids[i]);if(i===0)return me?API.name(me.id):'Jugador 1';return fb.mode==='cpu'?'Rudolf':'Jugador 2'}
function fbEnd(){fb.run=false;const [a,b]=fb.sc,me=API.me();if(fb.ids){onlFbEnd(a,b);return}let txt=a>b?`¡Gana ${fbName(0)}!`:a<b?`¡Gana ${fbName(1)}!`:'Empate';
  if(fb.mode==='cpu'&&me){const r=REC.futbol?.[me.id]||{w:0,l:0,d:0,gf:0};const k=a>b?'w':a<b?'l':'d';API.save('futbol',me.id,{...r,[k]:(r[k]|0)+1,gf:(r.gf|0)+a,at:Date.now()})}
  $('fbOver').innerHTML=`<h3 style="margin:0">Final: ${a} - ${b}</h3><p style="margin:0">${txt}</p><button class="primary" data-act="fb">Otra vez</button>`;$('fbOver').classList.remove('hidden')}

/* ===================== ONLINE (entre vosotros) ===================== */
// Índice de partidas: config/online {games:{gid:{g,a,b,st,at,res}}}. Ajedrez: config/onl-<gid> {moves}. Fútbol: config/onlfb-<gid> (estado, lo escribe el anfitrión) y config/onlin-<gid> (botones del invitado).
let LOBBY={},onlUnsub=[],onlCur=null;
const db=()=>API.db();
async function lobbySet(gid,v){const n={...LOBBY};if(v)n[gid]=v;else delete n[gid];
  for(const[k,x]of Object.entries(n))if(x.st!=='live'&&x.st!=='invite'&&Date.now()-x.at>7*864e5)delete n[k];// limpia partidas viejas
  await db().doc('config/online').set({games:n});LOBBY=n;renderLobby()}
function onlStop(){onlUnsub.forEach(f=>f());onlUnsub=[];onlCur=null}
async function challenge(game){const me=API.me();if(!me||!API.online())return;const to=$('olWho').value;if(!to)return;
  if(Object.values(LOBBY).some(x=>x.g===game&&x.st==='invite'&&x.a===me.id&&x.b===to)){$('olMsg').textContent='Ya le has retado a eso.';return}
  const gid=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  try{await lobbySet(gid,{g:game,a:me.id,b:to,st:'invite',at:Date.now()});$('olMsg').textContent=`Reto enviado a ${API.name(to)}. Cuando acepte, empieza la partida.`}catch(x){$('olMsg').textContent='No se pudo enviar el reto.'}}
function renderLobby(){const me=API.me(),L=$('olList');if(!L)return;if(!me){L.innerHTML='<li class="note">Entra con tu nombre para jugar online.</li>';return}
  const esc=API.esc,nm=API.name,G={chess:'♞ Ajedrez',futbol:'⚽ Fútbol'};
  const mine=Object.entries(LOBBY).filter(([k,x])=>x.a===me.id||x.b===me.id).sort((x,y)=>y[1].at-x[1].at);
  let todo=0;
  L.innerHTML=mine.length?mine.slice(0,15).map(([k,x])=>{const o=x.a===me.id?x.b:x.a;let act='',st='';
    if(x.st==='invite'){if(x.b===me.id){todo++;st=`<b>${esc(nm(x.a))}</b> te reta`;act=`<button class="small primary" data-ol="acc" data-g="${k}">Aceptar</button><button class="small" data-ol="no" data-g="${k}">No</button>`}
      else{st=`Esperando a ${esc(nm(o))}`;act=`<button class="small" data-ol="no" data-g="${k}">Cancelar</button>`}}
    else if(x.st==='live'){const myTurn=x.g==='chess'&&x.turn===(x.a===me.id?'w':'b');if(myTurn||x.g==='futbol')todo++;st=`En juego contra ${esc(nm(o))}${x.g==='chess'?(myTurn?' · <b>te toca</b>':' · le toca'):''}`;act=`<button class="small primary" data-ol="open" data-g="${k}">${x.g==='chess'?'Abrir':'Entrar'}</button>`}
    else{st=x.res?esc(x.res):'Terminada';if(x.g==='chess')act=`<button class="small" data-ol="open" data-g="${k}">Ver</button>`}
    return `<li><span class="txt">${G[x.g]} · ${st}</span>${act}</li>`}).join(''):'<li class="note">Sin partidas. Reta a alguien arriba.</li>';
  const tb=document.querySelector('#gmTabs [data-g=online]');if(tb)tb.textContent='🌐 Online'+(todo?` (${todo})`:'')}
async function lobbyClick(e){const b=e.target.closest('[data-ol]');if(!b)return;const gid=b.dataset.g,x=LOBBY[gid];if(!x)return;
  try{if(b.dataset.ol==='no')await lobbySet(gid,null);
  else if(b.dataset.ol==='acc'){if(x.g==='chess')await db().doc('config/onl-'+gid).set({moves:[],at:Date.now()});await lobbySet(gid,{...x,st:'live',turn:'w',at:Date.now()});openGame(gid)}
  else if(b.dataset.ol==='open')openGame(gid)}catch(err){$('olMsg').textContent='Error de conexión.'}}
function goTab(g){document.querySelector(`#gmTabs [data-g=${g}]`)?.click()}
function openGame(gid){const x=LOBBY[gid],me=API.me();if(!x||!me)return;onlStop();onlCur=gid;
  if(x.g==='chess'){goTab('chess');chNew('online');Object.assign(ch,{color:x.a===me.id?'w':'b',oname:API.name(x.a===me.id?x.b:x.a),gid});
    onlUnsub.push(db().doc('config/onl-'+gid).onSnapshot(s=>{if(onlCur!==gid||!ch||ch.mode!=='online')return;const d=s.data()||{};chReplay(d.moves||[],d);}))}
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
  $('olChess').addEventListener('click',()=>challenge('chess'));$('olFb').addEventListener('click',()=>challenge('futbol'));$('olList').addEventListener('click',lobbyClick);
  $('chCpu').addEventListener('click',onlStop);$('ch2p').addEventListener('click',onlStop);$('fbCpu').addEventListener('click',()=>{onlStop();$('fbMsgOl').textContent=''});$('fb2p').addEventListener('click',()=>{onlStop();$('fbMsgOl').textContent=''});
  chNew('cpu');snDraw();fbDraw();rank();renderLobby()}
window.BB2Games={setLobby(v){LOBBY=v||{};renderLobby();if(ch&&ch.mode==='online'&&!LOBBY[ch.gid])onlStop()},meChanged(){renderLobby();const me=API.me();const o=$('olWho');if(o)o.innerHTML=API.players().filter(p=>!me||p.id!==me.id).map(p=>`<option value="${p.id}">${API.esc(p.name)}</option>`).join('')},init,setRecords(r){REC=r||{};rank()},pauseAll,resume,rank};
if(window.BB2GamesAPI)init(window.BB2GamesAPI);
})();
