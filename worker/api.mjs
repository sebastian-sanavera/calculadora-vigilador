import { conversar, estadoNuevo } from './conversacion.mjs';

const enc = new TextEncoder();
const bytes64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const de64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
const hex = a => Array.from(new Uint8Array(a), n => n.toString(16).padStart(2,'0')).join('');
const responde = (obj, status, headers) => Response.json(obj, {status, headers});

async function clave(firma) {
  return crypto.subtle.importKey('raw', enc.encode(firma), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
}
async function sellar(s, k) {
  const contenido = bytes64(enc.encode(JSON.stringify({s, exp: Date.now() + 8 * 3600000})));
  return contenido + '.' + bytes64(await crypto.subtle.sign('HMAC', k, enc.encode(contenido)));
}
async function recuperar(token, k) {
  if (token == null) return estadoNuevo();
  if (typeof token !== 'string' || token.length > 14000) throw Error();
  const partes = token.split('.');
  if (partes.length !== 2 || !await crypto.subtle.verify('HMAC',k,de64(partes[1]),enc.encode(partes[0]))) throw Error();
  const {s, exp} = JSON.parse(new TextDecoder().decode(de64(partes[0])));
  if (Date.now() > exp) throw Error();
  return s;
}
async function leerCuerpo(req) {
  let total = 0;
  const bloques = [];
  const lector = req.body?.getReader();
  if (!lector) throw Error();
  while (true) {
    const {done, value} = await lector.read();
    if (done) break;
    total += value.length;
    if (total > 17500) { await lector.cancel(); throw Error(); }
    bloques.push(value);
  }
  return JSON.parse(await new Blob(bloques).text());
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== '/api/chat') return new Response(null,{status:404});
    const origen = req.headers.get('Origin');
    const h = {'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
    if (origen && origen !== url.origin && origen !== env.ORIGEN_CALCULADORA) return responde({error:'Origen no habilitado.'},403,h);
    if (origen) Object.assign(h,{'Access-Control-Allow-Origin':origen,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type'});
    if (req.method === 'OPTIONS') return new Response(null,{status:204,headers:h});
    if (req.method !== 'POST') return responde({error:'Usá POST.'},405,{...h,Allow:'POST, OPTIONS'});
    if (!env.PUBLICO && (!env.ACCESS_HASH || !(Date.now() < Date.parse(env.ACCESO_HASTA)) || !env.LIMITE || !env.AI) || !env.LIMITE || !env.AI || !(env.FIRMA || env.ACCESS_HASH)) return responde({error:'La prueba está cerrada.'},503,h);
    const bearer = /^Bearer ([a-f0-9]{48,64})$/i.exec(req.headers.get('Authorization') || '');
    const hash = bearer ? hex(await crypto.subtle.digest('SHA-256',enc.encode(bearer[1]))) : '';
    if (!env.PUBLICO && hash !== env.ACCESS_HASH) return responde({error:'Necesitás la invitación para usar el asistente.'},401,h);
    if (!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return responde({error:'Formato inválido.'},415,h);
    let body;
    try { body = await leerCuerpo(req); } catch { return responde({error:'El mensaje es demasiado largo o no es válido.'},400,h); }
    if (typeof body?.mensaje !== 'string' || !body.mensaje.trim() || body.mensaje.length > 420) return responde({error:'Escribí entre 1 y 420 caracteres.'},400,h);
    if (/\b(?:dni|cuil|cuit|cbu|cvu|legajo)\s*[:#-]?\s*\d|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(body.mensaje)) return responde({error:'Podés contarme sin incluir identificadores personales.'},400,h);
    const k = await clave(env.FIRMA || env.ACCESS_HASH);
    let estado;
    try { estado = await recuperar(body.hilo,k); } catch { return responde({error:'El hilo venció. Podés empezar una cuenta nueva.'},409,h); }
    try {
      const ip = req.headers.get('CF-Connecting-IP') || 'misma-invitacion';
      for (const key of ['ip:' + ip,'invitacion']) {
        if (!(await env.LIMITE.limit({key})).success) return responde({error:'Llegamos al límite de consultas. Probá en un minuto.'},429,{...h,'Retry-After':'60'});
      }
      const {estado:nuevo, ...respuesta} = await conversar(env.AI, estado, body.mensaje.trim());
      return responde({...respuesta, hilo:await sellar(nuevo,k)},200,h);
    } catch {
      return responde({error:'No pude leer ese mensaje ahora. Reintentá en un momento.'},503,h);
    }
  }
};
