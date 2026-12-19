import { Router } from 'express'
import * as budgetController from '../controllers/budgetController.js'

const router = Router()

router.get('/', budgetController.getAll)
router.get('/month/:monthYear', budgetController.getByMonth)
router.get('/:id', budgetController.getById)
router.post('/', budgetController.create)
router.put('/:id', budgetController.update)
router.delete('/:id', budgetController.remove)

export default router
