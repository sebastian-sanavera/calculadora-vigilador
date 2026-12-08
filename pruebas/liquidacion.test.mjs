import test from 'node:test';
import assert from 'node:assert/strict';
import motor from '../liquidacion.js';
import { conversar, estadoNuevo } from '../worker/conversacion.mjs';
import api from '../worker/api.mjs';

const sueldo = {mes:'noviembre',modo:'dias',dias:21,noches:0,feriados:2,enfermo:0,antiguedad:4,falto:false,sindicato:false,embargo:25};
test('noviembre coincide al centavo con el formulario anterior', () => {
  const r = motor.sueldo(sueldo);
  assert.deepEqual([r.bruto,r.totalDescuentos,r.neto],[2462216.80,874029.34,1588187.46]);
  assert.equal(motor.sueldo({...sueldo,embargo:0}).neto,2124709.95);
  for (const [descuento,neto] of [[0,766594.51],[25,574945.88]]) {
    const r = motor.aguinaldo({mes:'noviembre',neto:motor.leerPesos('2.124.709'),descuento});
    assert.equal(r.bruto,923607.83);
    assert.equal(r.neto,neto);
  }
});
test('el feriado puede ser noche, la licencia ya está en el total y faltar solo quita el presentismo', () => {
  const r = motor.sueldo({...sueldo,noches:21});
  assert.equal(r.horasTotales,252);
  assert.equal(r.horasNocturnas,183.75);
  assert.equal(motor.sueldo({...sueldo,noches:3}).horasNocturnas,26.25);
  const horas = {...sueldo,modo:'horas',horas:216,feriados:1,horasFeriados:[12],enfermo:1};
  const h = motor.sueldo(horas);
  assert.deepEqual([h.horasTotales,h.horasComputables,h.horasAl100,h.horasExtra50,h.horasEnfermo],[216,212,4,4,8]);
  const f = motor.sueldo({...horas,falto:true});
  assert.equal(f.baseHora,h.baseHora);
  assert.equal(f.presentismo,0);
  assert.equal(f.viatico,h.viatico);
  assert.doesNotThrow(() => motor.sueldo({...horas,horas:20,noches:1}));
});
test('rechaza meses, descuentos y subconjuntos incompatibles', () => {
  for (const patch of [{mes:'mayo'},{mes:'constructor'},{embargo:-1},{embargo:101},{dias:-1},{noches:21,enfermo:1},
    {feriados:21,enfermo:1},{antiguedad:0.5},{sindicato:0},{modo:'horas',horas:18,feriados:1,horasFeriados:[12],enfermo:1},
    {modo:'horas',horas:216,horasFeriados:[12]},{modo:'horas',horas:216,horasFeriados:[24,0]}]) {
    assert.throws(() => motor.sueldo({...sueldo,...patch}),RangeError);
  }
  assert.throws(() => motor.aguinaldo({mes:'noviembre',neto:2,descuento:0}),RangeError);
});
test('el modelo aporta citas; el estado conserva los datos y el motor firma los importes', async () => {
  let estado = estadoNuevo();
  async function turno(mensaje, campos) {
    const ia = {run:async () => ({response:{accion:'datos',tipo:'sueldo',campos,neto:9999999}})};
    const r = await conversar(ia,estado,mensaje); estado = r.estado; return r;
  }
  const a = await turno('Trabajé 21 días, 2 feriados y tengo 4 años de antigüedad',{dias:'21 días',feriados:'2 feriados',antiguedad:'4 años',noches:'9 noches'});
  assert.match(a.texto,/mes/);
  assert.deepEqual(estado.datos,{modo:'dias',dias:21,feriados:2,antiguedad:4});
  const b = await turno('noviembre de 2026',{mes:'noviembre'});
  assert.match(b.texto,/noche/);
  const c = await turno('0 noches, sin licencia, no falté, no estoy afiliado y 25% de embargo',{noches:'0 noches',enfermo:'sin licencia',falto:'no falté',sindicato:'no estoy afiliado',embargo:'25%'});
  assert.equal(c.resultado.neto,1588187.46);
  assert.equal(c.resultado.bruto,2462216.8);
});
test('el API exige invitación, vigencia, límite disponible e integridad del hilo antes de invocar la IA',async () => {
  const token='a'.repeat(48);
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
  const env={ACCESS_HASH:hash,ACCESO_HASTA:new Date(Date.now()+60000).toISOString(),AI:{run:()=>{throw Error('No debe llegar a IA');}},LIMITE:{limit:()=>({success:false})}};
  const req=(t,body,origin) => new Request('https://ejemplo.invalid/api/chat',{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json',...(origin?{Origin:origin}:{})},body:JSON.stringify(body)});
  assert.equal((await api.fetch(req('',{mensaje:'hola'}),env)).status,401);
  assert.equal((await api.fetch(req(token,{mensaje:'hola'},'https://otro.invalid'),env)).status,403);
  assert.equal((await api.fetch(req(token,{mensaje:'hola',hilo:'inventado'}),env)).status,409);
  assert.equal((await api.fetch(req(token,{mensaje:'hola'}),env)).status,429);
  assert.equal((await api.fetch(req(token,{mensaje:'hola'}),{...env,ACCESO_HASTA:''})).status,503);
});
test('una respuesta sobre el depósito ya embargado no reemplaza el neto previo ni fija el porcentaje del SAC', async () => {
  const estado = {...estadoNuevo(),tipo:'aguinaldo',datos:{mes:'noviembre'},pendiente:'neto'};
  const ia = {run:async () => ({response:{accion:'datos',tipo:'aguinaldo',campos:{neto:'2.124.709',descuento:'25%'}}})};
  const r = await conversar(ia,estado,'Me depositaron 2.124.709 con el 25% ya descontado');
  assert.deepEqual(r.estado.datos,{mes:'noviembre'});
  assert.equal(r.estado.pendiente,'neto');
});
test('una cita parcial no puede convertir un valor negativo en positivo', async () => {
  const estado = {...estadoNuevo(),tipo:'sueldo',datos:{mes:'noviembre',modo:'dias',dias:21},pendiente:'noches'};
  const ia = {run:async () => ({response:{accion:'datos',tipo:'sueldo',campos:{noches:'1 noche'}}})};
  const r = await conversar(ia,estado,'-1 noche');
  assert.equal(r.estado.pendiente,'noches');
  assert.equal(r.estado.datos.noches,undefined);
});
