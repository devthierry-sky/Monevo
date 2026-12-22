import { Router } from 'express'
import * as maintenanceController from '../controllers/maintenanceController.js'

const router = Router()

router.get('/export', maintenanceController.exportData)
router.post('/import', maintenanceController.importData)
router.post('/reset', maintenanceController.resetData)

export default router
