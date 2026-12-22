import { Router } from 'express'

import {
  listInvestments,
  showInvestment,
  storeInvestment,
  editInvestment,
  removeInvestment
} from '../controllers/investmentController.js'

const router = Router()

router.get('/', listInvestments)
router.get('/:id', showInvestment)
router.post('/', storeInvestment)
router.put('/:id', editInvestment)
router.delete('/:id', removeInvestment)

export default router
