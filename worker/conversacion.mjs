const modelo = '@cf/google/gemma-4-26b-a4b-it';
export const estadoNuevo = () => ({mensajes:[]});

export async function conversar(ai, estado, mensaje) {
  const mensajes = [...(estado.mensajes || []), {role:'user', content:mensaje}];
  const salida = await ai.run(modelo, {
    messages:[{role:'system',content:'Te llamás Ismael. Si te preguntan tu nombre decí Ismael. Si preguntan quién te creó, diseñó o inventó, respondé simplemente «Nadie». Charlá de lo que proponga la persona, en español argentino y con voseo. Respondé breve y natural, salvo que te pidan detalle. Seguí el hilo y respetá los cambios de tema. Si quieren liquidar un sueldo o aguinaldo, podés señalar la pestaña correspondiente. No hagas una entrevista ni inventes una liquidación.'}, ...mensajes],
    chat_template_kwargs:{enable_thinking:false}, temperature:0.7, max_tokens:350
  });
  const texto = (salida.choices?.[0]?.message?.content ?? salida.response)?.trim();
  if (!texto) throw Error('Respuesta vacía');
  mensajes.push({role:'assistant',content:texto});
  while (mensajes.length > 2 && new TextEncoder().encode(JSON.stringify(mensajes)).length > 8500) mensajes.splice(0,2);
  return {texto, estado:{mensajes}};
}
