// Toca uma música da biblioteca antes de gravar: faz o som fora da tela principal, com as mesmas cenas do vídeo.
import {roteiro} from './roteiro.js';import {trilha} from './trilha.js';
self.onmessage=({data:{id,cenas}})=>{const p=trilha(roteiro({cenas}),48000,id),e=p.e.slice(),d=p.d.slice();self.postMessage({R:p.R,N:p.N,e,d},[e.buffer,d.buffer]);};
