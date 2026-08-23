const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { transports: ["websocket", "polling"] });
const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const WORLD = { w: 5000, h: 4000 };
const MAX_FOOD = 700;
const players = new Map();
const food = new Map();
const colors = ["#56e0ff","#ff5c7a","#ffd166","#a78bfa","#6eeB83","#ff9f1c","#00e5a8","#f472b6"];

const rand = (a,b) => Math.random()*(b-a)+a;
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const d2 = (a,b) => { const x=a.x-b.x,y=a.y-b.y; return x*x+y*y; };

function makeFood(x=rand(50,WORLD.w-50), y=rand(50,WORLD.h-50), value=1){
  const id = Math.random().toString(36).slice(2);
  food.set(id,{id,x,y,r:rand(5,9),value});
}
for(let i=0;i<MAX_FOOD;i++) makeFood();

function makePlayer(id, name="Player"){
  const x=rand(500,WORLD.w-500), y=rand(500,WORLD.h-500);
  const angle=rand(0,Math.PI*2);
  const color=colors[Math.floor(Math.random()*colors.length)];
  const segments=[];
  for(let i=0;i<35;i++) segments.push({x:x-i*12*Math.cos(angle),y:y-i*12*Math.sin(angle)});
  return {id,x,y,angle,targetAngle:angle,speed:175,boost:false,radius:15,color,score:0,length:35,segments,name:String(name||"Player").slice(0,16)};
}

function dropBodyAsFood(p){
  for(let i=0;i<Math.min(80,p.segments.length);i+=2){
    const s=p.segments[i];
    makeFood(s.x,s.y,2);
  }
}

function killPlayer(id, reason){
  const p=players.get(id);
  if(!p) return;
  dropBodyAsFood(p);
  players.delete(id);
  const socket=io.sockets.sockets.get(id);
  if(socket) socket.emit("died",{reason,food:[...food.values()]});
}

io.on("connection", socket=>{
  socket.emit("welcome",{id:socket.id,world:WORLD});

  socket.on("joinArena", data=>{
    if(players.has(socket.id)) return;
    const name=typeof data?.name === "string" ? data.name.slice(0,16) : "Player";
    players.set(socket.id,makePlayer(socket.id,name));
  });

  socket.on("input", data=>{
    const me=players.get(socket.id);
    if(!me || !data) return;
    if(Number.isFinite(data.angle)) me.targetAngle=data.angle;
    me.boost=!!data.boost;
    if(typeof data.name==="string") me.name=data.name.slice(0,16) || "Player";
  });

  socket.on("disconnect",()=>players.delete(socket.id));
});

function step(dt){
  const deaths=new Map();

  for(const p of players.values()){
    let diff=Math.atan2(Math.sin(p.targetAngle-p.angle),Math.cos(p.targetAngle-p.angle));
    const turn=4.8*dt;
    p.angle += clamp(diff,-turn,turn);
    p.speed=p.boost && p.length>40 ? 285 : 175;

    const nx=p.x+Math.cos(p.angle)*p.speed*dt;
    const ny=p.y+Math.sin(p.angle)*p.speed*dt;

    if(nx<=p.radius || ny<=p.radius || nx>=WORLD.w-p.radius || ny>=WORLD.h-p.radius){
      deaths.set(p.id,"💥 You hit the map border!");
      continue;
    }

    p.x=nx; p.y=ny;
    p.segments.unshift({x:p.x,y:p.y});
    const wanted=Math.min(900,Math.floor(35+p.length*0.55));
    while(p.segments.length>wanted) p.segments.pop();

    // Food collision. Iterating 700 items at 30Hz is okay, but stop early only when needed.
    for(const [fid,f] of food){
      if(d2(p,f) < (p.radius+f.r+2)**2){
        food.delete(fid);
        p.length += 1;
        p.score += f.value*10;
        makeFood(); makeFood();
      }
    }
  }

  // Head-to-body collisions.
  for(const a of players.values()){
    if(deaths.has(a.id)) continue;
    for(const b of players.values()){
      if(a.id===b.id || deaths.has(b.id)) continue;
      for(let i=8;i<b.segments.length;i+=3){
        if(d2(a,b.segments[i]) < (a.radius+b.radius-3)**2){
          deaths.set(a.id,"💥 You crashed into another snake!");
          break;
        }
      }
      if(deaths.has(a.id)) break;
    }
  }

  for(const [id,reason] of deaths) killPlayer(id,reason);
  while(food.size<MAX_FOOD) makeFood();
}

// 30Hz authoritative simulation.
setInterval(()=>step(1/30),1000/30);

// 15Hz network snapshots; browser interpolates between them for smooth 60+ FPS rendering.
setInterval(()=>{
  const outPlayers=[...players.values()].map(p=>({
    id:p.id,x:p.x,y:p.y,angle:p.angle,color:p.color,radius:p.radius,
    score:p.score,length:p.length,name:p.name,segments:p.segments
  }));
  io.emit("state",{players:outPlayers,food:[...food.values()]});
},1000/15);

server.listen(PORT,()=>console.log(`V10 Snake server running on port ${PORT}`));
