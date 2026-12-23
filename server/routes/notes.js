const express = require('express');
const router = express.Router();

function notImplemented(req, res) {
  res.status(501).json({ error: 'Not implemented' });
}

router.get('/', notImplemented);
router.get('/:id', notImplemented);
router.post('/', notImplemented);
router.delete('/:id', notImplemented);

module.exports = router;
