const express = require('express');
const router = express.Router();
const AuthController = require('./controller');

// Routes d'authentification
router.post('/login', AuthController.login);
router.post('/register', AuthController.register);
router.post('/deposit', AuthController.submitDeposit);
router.get('/verify', AuthController.verifyToken);

module.exports = router;