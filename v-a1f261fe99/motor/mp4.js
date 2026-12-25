// Empacotador MP4 mínimo: um vídeo H.264 e, se houver, um áudio AAC. moov na frente, para tocar antes de baixar tudo.
const cat=(...a)=>{const p=a.flat(9).map(x=>typeof x==='number'?Uint8Array.of(x):x),r=new Uint8Array(p.reduce((s,x)=>s+x.length,0));let o=0;for(const x of p){r.set(x,o);o+=x.length;}return r;};
const u16=(...v)=>{const r=new Uint8Array(v.length*2),d=new DataView(r.buffer);v.forEach((x,i)=>d.setUint16(i*2,x));return r;},u32=(...v)=>{const r=new Uint8Array(v.length*4),d=new DataView(r.buffer);v.forEach((x,i)=>d.setUint32(i*4,x));return r;};
const tx=s=>Uint8Array.from(s,c=>c.charCodeAt(0)),z=n=>new Uint8Array(n),caixa=(t,...c)=>{const b=cat(...c);return cat(u32(b.length+8),tx(t),b);},cheia=(t,v,f,...c)=>caixa(t,u32(v<<24|f),...c);
const MAT=u32(65536,0,0,0,65536,0,0,0,0x40000000),bytes=x=>x instanceof ArrayBuffer?new Uint8Array(x):new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const corre=v=>{const r=[];for(const x of v){const u=r.at(-1);if(u&&u[1]===x)u[0]++;else r.push([1,x]);}return r;};
export function mp4({video,audio}){ // video:{w,h,escala,dur,desc,cor,am:[{d,chave}]}  audio:{R,canais,desc,atraso,total,am:[{d}]}
  const trilhas=[video];if(audio)trilhas.push(audio);
  // intercala em pedaços de cerca de meio segundo
  const ped=[];let iv=0,ia=0;const porV=15;while(iv<video.am.length||(audio&&ia<audio.am.length)){if(iv<video.am.length){const n=Math.min(porV,video.am.length-iv);ped.push([0,iv,n]);iv+=n;}
    if(audio){const lim=iv>=video.am.length?audio.am.length:Math.min(audio.am.length,Math.ceil(iv*video.dur/video.escala*audio.R/1024));if(lim>ia){ped.push([1,ia,lim-ia]);ia=lim;}}}
  const MS=1000,durV=Math.round(video.am.length*video.dur/video.escala*MS),monta=base=>{const offs=[[],[]],stsc=[[],[]];let o=base;for(const[t,i,n]of ped){offs[t].push(o);stsc[t].push(n);for(let k=i;k<i+n;k++)o+=trilhas[t].am[k].d.length;}
    const stco=t=>cheia('stco',0,0,u32(offs[t].length,...offs[t])),sc=t=>{const r=[];stsc[t].forEach((n,i)=>{if(!i||n!==stsc[t][i-1])r.push(i+1,n,1);});return cheia('stsc',0,0,u32(r.length/3,...r));},sz=t=>cheia('stsz',0,0,u32(0,trilhas[t].am.length,...trilhas[t].am.map(x=>x.d.length)));
    const tkhd=(id,som,w,h)=>cheia('tkhd',0,3,u32(0,0,id,0,durV,0,0),u16(0,0,som?256:0,0),MAT,u32(w<<16>>>0,h<<16>>>0)),mdhd=(e,d)=>cheia('mdhd',0,0,u32(0,0,e,d),u16(0x55c4,0)),hdlr=(t,n)=>cheia('hdlr',0,0,u32(0),tx(t),z(12),tx(n),0),dinf=caixa('dinf',cheia('dref',0,0,u32(1),cheia('url ',0,1)));
    const elst=ini=>caixa('edts',cheia('elst',0,0,u32(1,durV,ini),u16(1,0)));
    const c=video.cor,avc1=caixa('avc1',z(6),u16(1),z(16),u16(video.w,video.h),u32(0x480000,0x480000,0),u16(1),z(32),u16(24,0xffff),caixa('avcC',bytes(video.desc)),c?caixa('colr',tx('nclx'),u16(c[0],c[1],c[2]),c[3]?128:0):[]);
    const chaves=[];video.am.forEach((a,i)=>a.chave&&chaves.push(i+1));
    const tv=caixa('trak',tkhd(1,0,video.w,video.h),elst(0),caixa('mdia',mdhd(video.escala,video.am.length*video.dur),hdlr('vide','Video'),caixa('minf',cheia('vmhd',0,1,z(8)),dinf,caixa('stbl',cheia('stsd',0,0,u32(1),avc1),cheia('stts',0,0,u32(1,video.am.length,video.dur)),cheia('stss',0,0,u32(chaves.length,...chaves)),sc(0),sz(0),stco(0)))));
    let ta=[];if(audio){const ds=bytes(audio.desc),de=(t,b)=>cat(t,0x80,0x80,0x80,b.length,b),esds=cheia('esds',0,0,de(3,cat(u16(2),0,de(4,cat(0x40,0x15,0,0,0,u32(256000,192000),de(5,ds))),de(6,Uint8Array.of(2)))));
      const mp4a=caixa('mp4a',z(6),u16(1),z(8),u16(audio.canais,16,0,0),u32(audio.R*65536),esds);
      ta=caixa('trak',tkhd(2,1,0,0),elst(audio.atraso||0),caixa('mdia',mdhd(audio.R,audio.am.length*1024),hdlr('soun','Som'),caixa('minf',cheia('smhd',0,0,z(4)),dinf,caixa('stbl',cheia('stsd',0,0,u32(1),mp4a),cheia('stts',0,0,u32(1,audio.am.length,1024)),sc(1),sz(1),stco(1)))));}
    return caixa('moov',cheia('mvhd',0,0,u32(0,0,MS,durV,65536),u16(256,0),z(8),MAT,z(24),u32(3)),tv,ta);};
  const ftyp=caixa('ftyp',tx('isom'),u32(512),tx('isomiso2avc1mp41')),tam=monta(0).length,base=ftyp.length+tam+8,moov=monta(base);let n=0;for(const[t,i,k]of ped)for(let j=i;j<i+k;j++)n+=trilhas[t].am[j].d.length;
  const pt=[ftyp,moov,u32(n+8),tx('mdat')];for(const[t,i,k]of ped)for(let j=i;j<i+k;j++)pt.push(trilhas[t].am[j].d);return new Blob(pt,{type:'video/mp4'});}
