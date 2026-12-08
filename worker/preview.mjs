// archivos.mjs se genera en un directorio temporal con preparar-preview.mjs.
import api from './api.mjs';
import archivos from './archivos.mjs';

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === '/api/chat') return api.fetch(req, env);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null,{status:405});
    const archivo = archivos[path === '/' ? '/index.html' : path];
    if (!Array.isArray(archivo)) return new Response(null,{status:404});
    return new Response(req.method === 'HEAD' ? null : archivo[1], {headers:{
      'Content-Type':archivo[0] + '; charset=utf-8', 'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    }});
  }
};
