// Local smoke test: serves the BUILT bundle (lib/index.js) with plain node:http on a free port.
import http from 'node:http'
import { api } from './lib/index.js'
const port = Number(process.env.PORT || 8787)
http.createServer((req, res) => api(req, res)).listen(port, () => console.log(`smoke server on http://localhost:${port}`))
