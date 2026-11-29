import { Router } from 'express'
import { healthStatusSchema, type ApiSuccess, type HealthStatus } from '@store/shared'

export const healthRouter: Router = Router()

healthRouter.get('/health', (_req, res) => {
  // Parsed through the shared schema so the response is guaranteed to match
  // the contract in @store/shared (and so the build proves that runtime
  // values, not just types, resolve across the workspace).
  const data: HealthStatus = healthStatusSchema.parse({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  })

  const body: ApiSuccess<HealthStatus> = { data }

  res.status(200).json(body)
})
