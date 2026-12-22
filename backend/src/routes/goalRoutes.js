import { Router } from 'express'
import * as goalController from '../controllers/goalController.js'

const router = Router()

router.get('/', goalController.getAll)
router.get('/:id', goalController.getById)
router.post('/', goalController.create)
router.put('/:id', goalController.update)
router.delete('/:id', goalController.remove)

export default router
