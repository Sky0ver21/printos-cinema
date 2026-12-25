// Procura o botão de um clicker fora da tela principal. Recebe {partes:[{tri,nome,matriz}], nome, eixos, botao}; peça única é separada nos seus sólidos.
import{acharClicker,solidos}from'./clicker.js';
self.onmessage=({data:{partes,nome,eixos,botao}})=>{let r=null,de=null,n=partes.length;try{
  let l;if(n===1){const t=partes[0].tri,s=solidos(t);n=s.length;if(n>=2&&n<=120){de=new Uint8Array(t.length/9).fill(255);l=s.map((ix,k)=>{const q=new Float32Array(ix.length*9);ix.forEach((f,i)=>{de[f]=k;q.set(t.subarray(f*9,f*9+9),i*9);});return{tri:q,nome:''};});}}
  else l=partes.map(p=>{const t=p.tri,m=p.matriz,q=new Float32Array(t.length);for(let i=0;i<t.length;i+=3)for(let k=0;k<3;k++)q[i+k]=m[k*4]*t[i]+m[k*4+1]*t[i+1]+m[k*4+2]*t[i+2]+m[k*4+3];return{tri:q,local:t,nome:p.nome};});
  if(l)r=acharClicker(l,{nome,eixos,botao});else n=0;}catch(e){console.warn(e);n=0;}
  self.postMessage({r,n,de});};
