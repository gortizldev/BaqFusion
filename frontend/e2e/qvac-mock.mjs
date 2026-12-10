import http from 'node:http';

let completion = 0;
const server = http.createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/health') {
    response.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}');
    return;
  }
  if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
    response.writeHead(404).end();
    return;
  }
  let body = '';
  request.setEncoding('utf8');
  request.on('data', (chunk) => { body += chunk; });
  request.on('end', () => {
    const payload = JSON.parse(body);
    const declared = payload.tools?.find((item) => item.function?.name === 'consultar_indicadores');
    if (!declared) {
      response.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: { message: 'missing expected tool' } }));
      return;
    }
    completion += 1;
    const result = completion % 2 === 1
      ? { message: { role: 'assistant', tool_calls: [{ id: `e2e_call_${completion}`, type: 'function', function: { name: 'consultar_indicadores', arguments: '{"id_zona":"ZI-01"}' } }] }, finish_reason: 'tool_calls' }
      : { message: { role: 'assistant', content: 'La consulta autorizada de BAQ Fusion se completó con evidencia territorial.' }, finish_reason: 'stop' };
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ choices: [result] }));
  });
});
server.listen(8010, '127.0.0.1');
