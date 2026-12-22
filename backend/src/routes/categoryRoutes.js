import { Router } from 'express'
import * as categoryController from '../controllers/categoryController.js'

const router = Router()

router.get('/', categoryController.getAll)
router.get('/:id', categoryController.getById)
router.post('/', categoryController.create)
router.put('/:id', categoryController.update)
router.post('/:id/reassign', categoryController.reassign)
router.delete('/:id', categoryController.remove)

export default router