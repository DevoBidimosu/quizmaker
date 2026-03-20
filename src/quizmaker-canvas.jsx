// ============================================================
// quizmaker-canvas.jsx
// MatrixRain and Confetti canvas components
// ============================================================
import { useRef, useEffect } from "react";
import { MX_PALETTES } from "./quizmaker-data.js";

export function MatrixRain({speed=1,density=1,opacity=0.28,fontSize=13,color="green"}) {
  const ref = useRef(null);
  const propsRef = useRef({speed,density,opacity,fontSize,color});
  useEffect(()=>{propsRef.current={speed,density,opacity,fontSize,color};},[speed,density,opacity,fontSize,color]);
  useEffect(()=>{
    const canvas=ref.current; if(!canvas)return;
    const ctx=canvas.getContext("2d");
    const resize=()=>{canvas.width=canvas.offsetWidth;canvas.height=canvas.offsetHeight;};
    resize(); window.addEventListener("resize",resize);
    const chars="アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEF<>{}[]|/\\!?@#$%^&*";
    let drops=[];
    const initDrops=(colW)=>{drops=Array.from({length:Math.ceil(canvas.width/colW)+2},()=>Math.random()*-80);};
    initDrops(14);
    let lastT=0, raf;
    const frame=(ts)=>{
      const {speed:sp,density:dn,fontSize:fs,color:col}=propsRef.current;
      const interval=50/sp;
      if(ts-lastT>interval){
        lastT=ts;
        const colW=Math.max(6,Math.round(fs*1.1/dn));
        const expectedCols=Math.ceil(canvas.width/colW)+2;
        if(drops.length!==expectedCols)initDrops(colW);
        ctx.fillStyle="rgba(0,0,0,0.05)"; ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.font=Math.round(fs)+"px monospace";
        const pal=MX_PALETTES[col]||MX_PALETTES.green;
        for(let i=0;i<drops.length;i++){
          const r=Math.random();
          ctx.fillStyle=r>0.96?pal[0]:r>0.5?pal[1]:pal[2];
          ctx.fillText(chars[Math.floor(Math.random()*chars.length)],i*colW,drops[i]*colW);
          if(drops[i]*colW>canvas.height&&Math.random()>0.975)drops[i]=0;
          drops[i]+=0.5;
        }
      }
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
    return()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);};
  },[]);
  return <canvas ref={ref} aria-hidden="true" style={{position:"fixed",inset:0,width:"100%",height:"100%",opacity:opacity,pointerEvents:"none",zIndex:0,transition:"opacity .4s"}}/>;
}

export function Confetti({active}) {
  const canvasRef=useRef(null);
  useEffect(()=>{
    if(!active)return;
    const canvas=canvasRef.current; if(!canvas)return;
    canvas.width=window.innerWidth; canvas.height=window.innerHeight;
    const ctx=canvas.getContext("2d");
    const pieces=Array.from({length:130},()=>({x:Math.random()*canvas.width,y:Math.random()*canvas.height-canvas.height,r:Math.random()*6+3,c:`hsl(${Math.random()*360},80%,60%)`,vx:(Math.random()-.5)*3,vy:Math.random()*4+2,rot:Math.random()*360,vr:(Math.random()-.5)*8}));
    let alive=true;
    const draw=()=>{if(!alive)return;ctx.clearRect(0,0,canvas.width,canvas.height);pieces.forEach(p=>{ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot*Math.PI/180);ctx.fillStyle=p.c;ctx.fillRect(-p.r,-p.r/2,p.r*2,p.r);ctx.restore();p.x+=p.vx;p.y+=p.vy;p.rot+=p.vr;p.vy+=0.08;});if(pieces.some(p=>p.y<canvas.height))requestAnimationFrame(draw);};
    draw();
    const t=setTimeout(()=>{alive=false;ctx.clearRect(0,0,canvas.width,canvas.height);},4500);
    return()=>{alive=false;clearTimeout(t);};
  },[active]);
  if(!active)return null;
  return <canvas ref={canvasRef} aria-hidden="true" style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:500}}/>;
}
