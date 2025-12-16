const express = require('express');
const router = express.Router();
const reservaController = require('../controllers/reservaController');
const { requireAuth } = require('../middlewares/auth');

// Todas las rutas requieren autenticación
router.use(requireAuth);

// Rutas de reservas
router.post('/crear', reservaController.crearReserva);
router.get('/mis-reservas', reservaController.mostrarReservas);
router.post('/cancelar/:id', reservaController.cancelarReserva);
router.post('/api/cancelar/:id', reservaController.cancelarReservaAPI);

module.exports = router;