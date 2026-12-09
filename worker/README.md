# Asistente del vigilador

Gemma 4 responde directamente en el chat y recibe los últimos mensajes. Sueldo y Aguinaldo usan el motor de liquidación desde sus formularios. El hilo viaja firmado y vence a las ocho horas.

## Prueba aislada

Desde la raíz se ejecutan las pruebas con `node --test pruebas/*.test.mjs`. Para preparar la copia temporal de la interfaz y el Worker de prueba, ejecutá `node worker/preparar-preview.mjs /tmp/calculadora-preview`. Ese directorio contiene una configuración de Wrangler y solo los recursos necesarios.

El Worker requiere Workers AI, el binding de límite de consultas, la fecha ISO de vencimiento `ACCESO_HASTA` y el secreto `ACCESS_HASH` (SHA-256 hexadecimal de una invitación aleatoria de 24 bytes expresada en 48 caracteres hexadecimales). Configurá el secreto en Cloudflare y pasá la fecha de corte como variable de despliegue. La invitación se entrega por privado en el fragmento `#acceso=…`. La página la quita de la barra y la usa para autorizar cada consulta. Sin invitación, sin límites o después del vencimiento, el asistente queda cerrado.

El punto de entrada para alojar solo la API es `worker/api.mjs`. La interfaz en Pages puede apuntar al endpoint definitivo mediante un meta `asistente-api`. El Worker admite un origen adicional configurado como `ORIGEN_CALCULADORA`. La versión privada sirve la copia de la rama y la API desde el mismo origen.
