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

test('responde en texto libre y conserva los turnos al cambiar de tema', async () => {
  const ai = {run:async (_, entrada) => ({response:entrada.messages.at(-1).content})};
  const a = await conversar(ai,estadoNuevo(),'Hola');
  const b = await conversar(ai,a.estado,'Hablemos de cine');
  assert.equal(b.texto,'Hablemos de cine');
  assert.equal(b.estado.mensajes[0].content,'Hola');
});

test('aguinaldo rápido coincide con Sueldo para un afiliado a UPSRA', () => {
  const d = {...sueldo, sindicato:true, embargo:0};
  const r = motor.sueldo(d);
  assert.equal(r.neto,2088573.45);
  for (const descuento of [0,25]) {
    const sac = motor.aguinaldo({mes:'noviembre',neto:r.neto,sindicato:true,descuento});
    const detalle = motor.sueldo({...d,embargo:descuento}).sac;
    assert.deepEqual([sac.cuotaSindical,sac.embargo,sac.neto],
      [detalle.sSind,detalle.sEmb,detalle.sNeto]);
  }
});
