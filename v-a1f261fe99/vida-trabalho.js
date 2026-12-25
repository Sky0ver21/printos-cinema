// Reconhece bichos articulados fora da tela principal: abrir a peça nunca espera por isto. Recebe {tri, nome}; responde {extra: raio-x e kit}, {r} e depois um {plano} por bicho.
import{articular,planejar,BICHOS}from'./vida.js';import{raioX,soltas,separarKit}from'./raiox.js';
self.onmessage=({data:{tri,nome}})=>{let r=null;try{r=articular(tri,nome);}catch(e){console.warn(e);}
  const um=r?.palpite.tipo||'cobra',p=r&&planejar(tri,r,um),vivo=!!p?.teto;
  try{const kit=vivo?null:separarKit(tri),s=vivo?{n:r.partes.length,de:r.de}:kit||soltas(tri),move=new Set();if(vivo)for(const e of p.elos)if(e.lim>0||move.has(e.m))move.add(e.f);if(s)self.postMessage({extra:{raiox:raioX(tri,s.de,s.n,[...move]),kit,partes:s.n,movem:move.size}});}catch(e){console.warn(e);} // o raio-x é um extra: se falhar, o resto segue
  if(!vivo)return self.postMessage({r:null}); // sem espaço para se mexer: não oferece
  self.postMessage({r});self.postMessage({plano:p});for(const b of BICHOS.filter(b=>b!==um))self.postMessage({plano:planejar(tri,r,b)});self.postMessage({fim:true});};
