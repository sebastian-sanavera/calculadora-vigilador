// Copia únicamente los recursos públicos de la calculadora y los módulos del Worker.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const salida = process.argv[2];
if (!salida) throw Error('Indicá un directorio temporal de salida.');
const raiz = fileURLToPath(new URL('../', import.meta.url));
if (resolve(salida) === resolve(raiz) || resolve(salida).startsWith(resolve(raiz) + '/')) throw Error('Elegí un directorio fuera del repo.');
await mkdir(join(salida,'worker'),{recursive:true});
const archivos = {};
for (const [nombre,mime] of Object.entries({'index.html':'text/html','style.css':'text/css',
  'calculadora.js':'text/javascript','asistente.js':'text/javascript','liquidacion.js':'text/javascript'})) {
  archivos['/' + nombre] = [mime, await readFile(join(raiz,nombre),'utf8')];
}
await writeFile(join(salida,'worker/archivos.mjs'), 'export default ' + JSON.stringify(archivos) + ';\n');
for (const nombre of ['liquidacion.js','worker/api.mjs','worker/conversacion.mjs','worker/preview.mjs']) {
  await copyFile(join(raiz,nombre),join(salida,nombre));
}
await copyFile(join(raiz,'worker/wrangler.preview.json'),join(salida,'wrangler.json'));
