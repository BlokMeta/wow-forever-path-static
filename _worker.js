/**
 * Opens one page out of a pack (see pack-pages.mjs). The build copies this file into the site as _worker.js with the
 * list of packs filled in; _routes.json sends it only the addresses that are packed, everything else stays a plain file.
 * The answers are those of the static host: same address, same bytes, 308 to the trailing slash, 404.html for an unknown page.
 */
const PACKS={"de/quests":45,"de/talent":30,"de/lore":11,"es/quests":45,"es/talent":30,"es/lore":11,"es-MX/quests":45,"es-MX/talent":30,"es-MX/lore":11,"fr/quests":45,"fr/talent":30,"fr/lore":11,"it/quests":45,"it/talent":30,"it/lore":11,"ko/quests":45,"ko/talent":30,"ko/lore":11,"pt-BR/quests":45,"pt-BR/talent":30,"pt-BR/lore":11,"ru/quests":45,"ru/talent":30,"ru/lore":11,"tr/quests":45,"tr/talent":30,"tr/lore":11,"zh-CN/quests":45,"zh-CN/talent":30,"zh-CN/lore":11,"zh-TW/quests":45,"zh-TW/talent":30,"zh-TW/lore":11};
const HEADERS={
 'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=0, must-revalidate',
 'referrer-policy':'strict-origin-when-cross-origin','x-frame-options':'DENY','x-content-type-options':'nosniff',
 'content-security-policy':"frame-ancestors 'none'; base-uri 'self'; object-src 'none'",'strict-transport-security':'max-age=31536000'
};
function packNumber(slug,count){
 let hash=2166136261;
 for(let i=0;i<slug.length;i++){hash^=slug.charCodeAt(i);hash=Math.imul(hash,16777619);}
 return (hash>>>0)%count;
}
/** The packed page an address asks for: its pack, its name and whether the address ends like the page's own link. */
function wanted(pathname,packs=PACKS){
 let parts;try{parts=decodeURIComponent(pathname).normalize('NFC').split('/');}catch{return null;}
 const [start,lang,section,slug,...rest]=parts,count=packs[`${lang}/${section}`];
 if(start!==''||!count||!slug||rest.length>1||(rest.length===1&&rest[0]!==''&&rest[0]!=='index.html'))return null;
 return {file:`/_pages/${lang}-${section}-${packNumber(slug,count)}.pack`,slug,exact:rest.length===1&&rest[0]===''};
}
function pageInPack(buffer,slug){
 const size=new DataView(buffer).getUint32(0),index=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
 if(!Object.hasOwn(index,slug))return null;
 const [at,length,etag]=index[slug];
 return {bytes:new Uint8Array(buffer,4+size+at,length),etag:`"${etag}"`};
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),page=['GET','HEAD'].includes(request.method)?wanted(url.pathname):null;
  if(!page)return env.ASSETS.fetch(request);
  const pack=await env.ASSETS.fetch(new URL(page.file,url).href);
  const found=pack.ok?pageInPack(await pack.arrayBuffer(),page.slug):null;
  if(!found)return env.ASSETS.fetch(request);
  if(!page.exact)return new Response(null,{status:308,headers:{location:url.pathname.replace(/\/(index\.html)?$/,'')+'/'+url.search}});
  const headers={...HEADERS,etag:found.etag};
  if((request.headers.get('if-none-match')||'').replace(/W\//g,'').split(/\s*,\s*/).includes(found.etag))return new Response(null,{status:304,headers});
  return new Response(request.method==='HEAD'?null:found.bytes,{headers});
 }
};
