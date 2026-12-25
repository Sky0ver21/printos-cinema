// O mesmo núcleo, fora da tela principal: a página continua leve enquanto grava.
import {executar} from './nucleo.js';
const parada=new AbortController();
self.onmessage=async({data:{tipo,cfg,modelos,parar}})=>{if(parar)return parada.abort();const m=t=>(...a)=>self.postMessage({t,a});
  try{self.postMessage({t:'fim',blob:await executar(tipo,cfg,modelos,{progresso:m('progresso'),quadro:m('quadro'),avisar:m('avisar')},parada.signal)});}
  catch(e){if(!parada.signal.aborted)console.warn(e);self.postMessage({t:'erro',codigo:e.codigo,texto:e.codigo?e.message:'Não consegui gravar neste aparelho. Feche outras abas e tente de novo.'});}};
