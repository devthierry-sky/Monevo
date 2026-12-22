import 'dotenv/config'
import app from './app.js'

const PORT = process.env.PORT || 3001
// Por padrão a API fica acessível apenas no próprio computador.
// Use HOST=0.0.0.0 somente se precisar expor na rede (e leia os riscos no README).
const HOST = process.env.HOST || '127.0.0.1'

app.listen(PORT, HOST, () => {
  console.log(`Monevo API running at http://${HOST}:${PORT}`)
})
