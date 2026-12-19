import { Router } from 'express'
import * as recurringBillController from '../controllers/recurringBillController.js'

const router = Router()

router.get('/', recurringBillController.getAll)
router.get('/:id', recurringBillController.getById)
router.post('/', recurringBillController.create)
router.put('/:id', recurringBillController.update)
router.delete('/:id', recurringBillController.remove)

router.patch(
  '/:id/occurrences/:date/payment',
  recurringBillController.markPaid
)

router.delete(
  '/:id/occurrences/:date/payment',
  recurringBillController.markUnpaid
)

router.put(
  '/:id/occurrences/:date/amount',
  recurringBillController.updateOccurrenceAmount
)

export default router