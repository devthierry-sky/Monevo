import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const isWindows = process.platform === 'win32'
const npmCommand = isWindows ? 'npm.cmd' : 'npm'
const backendDir = join(root, 'backend')
const frontendDir = join(root, 'frontend')
const children = []
let shuttingDown = false

function prefixStream(stream, prefix, target) {
  let buffer = ''
  stream.on('data', chunk => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.trim()) target.write(`${prefix} ${line}\n`)
    }
  })
}

function killTree(child) {
  if (!child || child.killed) return

  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true

  for (const child of children) killTree(child)

  setTimeout(() => process.exit(code), 300)
}

function start(name, cwd, args) {
  // No Windows, cmd.exe evita o aviso DEP0190 de shell:true com argumentos.
  const command = isWindows ? 'cmd.exe' : npmCommand
  const commandArgs = isWindows
    ? ['/d', '/s', '/c', `npm ${args.join(' ')}`]
    : args

  const child = spawn(command, commandArgs, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env
  })

  const prefix = `[${name}]`
  prefixStream(child.stdout, prefix, process.stdout)
  prefixStream(child.stderr, prefix, process.stderr)
  children.push(child)

  child.on('exit', code => {
    if (!shuttingDown) {
      console.error(`\n${prefix} encerrou inesperadamente (código ${code ?? 'desconhecido'}).`)
      shutdown(code || 1)
    }
  })

  return child
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

async function waitForBackend() {
  const deadline = Date.now() + 30000

  while (Date.now() < deadline) {
    try {
      const response = await fetch('http://127.0.0.1:3001/api/health')
      const body = await response.json()

      if (response.ok) {
        console.log('\nOK: API conectada ao PostgreSQL em http://127.0.0.1:3001/api')
      } else {
        console.warn(`\nAVISO: API respondeu, mas o PostgreSQL não está conectado: ${body.message || 'sem detalhes'}`)
        console.warn('  Verifique DATABASE_URL em backend/.env e se o PostgreSQL está em execução.')
      }
      return
    } catch {
      await delay(500)
    }
  }

  console.warn('\nAVISO: a API não respondeu em 30s. Verifique o terminal [backend].')
}

console.log('Iniciando Monevo...\n')

if (!existsSync(join(backendDir, '.env'))) {
  console.warn('AVISO: backend/.env não encontrado: configure DATABASE_URL antes de iniciar.')
}
if (!existsSync(join(frontendDir, '.env'))) {
  console.warn('AVISO: frontend/.env não encontrado: usando VITE_API_URL padrão (http://localhost:3001/api).')
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

start('backend', backendDir, ['run', 'dev'])
start('frontend', frontendDir, ['run', 'dev'])

await waitForBackend()

console.log('Frontend: http://localhost:5173')
console.log('Backend:  http://127.0.0.1:3001/api')
console.log('Pressione Ctrl+C para encerrar ambos.\n')
