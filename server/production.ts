process.env.NODE_ENV = 'production'

export {}

const { startServer } = await import('./index.ts')
await startServer()
