// Porta fiel de motor/roteiro.py. Imagem e trilha usam o mesmo tempo.
import {cliquesDe} from '../clicker.js';
import {NOVAS} from '../cenas.js';
export const FECHO=3,FPS=30;
const par=x=>{const f=Math.floor(x),d=x-f;return d>.5||(d===.5&&f%2)?f+1:f;}; // round() do Python: meio vai para o par
export function roteiro(c){
  let cs=c.cenas?.length?c.cenas:['impressao','cores'];const total=+(c.segundos||11);
  if(typeof cs[0]==='string'){const livre=par((total-FECHO)*2),n=cs.length,base=Math.floor(livre/n),sobra=livre-base*n;cs=cs.map((x,i)=>({cena:x,segundos:(base+(i<sobra?1:0))/2}));}
  const r=[];let t=0;for(const x of cs){const d=Math.max(1,+x.segundos);r.push({cena:x.cena,t,d});t+=d;}
  r.push({cena:'fecho',t,d:FECHO});const fim=t+FECHO,batidas=[],cliques=[],trocas=[],cortes=[],np=c.pecas?.length||1;
  r.forEach((s,i)=>{const{t,d,cena:k}=s;
    if(k==='impressao')batidas.push(t+d);else if(k==='impacto'){s.bate=t+(i?.75:.5);batidas.push(s.bate);}
    else if(k==='montagem'){const ini=t+Math.min(.9,d*.25),ult=t+d-.45,n=Math.max(1,np-1);s.pousos=Array.from({length:n},(_,j)=>ini+(ult-ini)*((j+1)/n)**.85);cliques.push(...s.pousos);batidas.push(t+d);}
    else if(k==='cores'){const q=c.variacoes?.length?c.variacoes.length+1:3,n=q===3?3*Math.max(1,par((d-.5)/4)):Math.max(2,Math.min(q*Math.max(1,par((d-.5)/(q*4/3))),Math.floor((d-.85)/.5))),a=Math.min(.5,d*.12);s.trocas=Array.from({length:n},(_,j)=>t+par((a+(d-a-.35)*j/n)*4)/4);trocas.push(...s.trocas);}
    else if(k==='detalhes'){const n=Math.max(2,par(d/1.25));s.cortes=Array.from({length:n},(_,j)=>t+par(d*j/n*4)/4);cortes.push(...s.cortes);}});
  // cliques do botão: só enquanto ele está mesmo se mexendo na tela
  const teclas=c.movimento?.tipo==='clicker'&&c.arranjo!=='colecao'?r.flatMap(s=>['impressao','montagem','explode'].includes(s.cena)?[]:cliquesDe(s.t+(s.cena==='impacto'?s.bate-s.t+.35:0)+.3,s.cena==='fecho'?fim-.4:s.t+s.d-.2)):[];
  const dedup=[];for(const b of batidas.sort((a,b)=>a-b))if(!dedup.length||b-dedup.at(-1)>.3)dedup.push(b);
  const nomes=[];r.forEach((s,i)=>{if(['impressao','montagem','detalhes'].includes(s.cena)||NOVAS[s.cena]?.titulo===false)return;const a=s.bate??s.t+(i?0:.35),b=s.t+s.d,u=nomes.at(-1);if(u&&Math.abs(u[1]-s.t)<.01&&s.cena!=='impacto')u[1]=b;else nomes.push([a,b]);});nomes.at(-1)[1]=1e9;
  return{cenas:r,total:fim,quadros:par(fim*FPS),batidas:dedup,cliques,teclas,trocas,cortes,nomes,fecho:t};}
