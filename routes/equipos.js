const express = require('express');
const router = express.Router();
const equipoController = require('../controllers/equipoController');
const { requireAuth } = require('../middlewares/auth');

// Todas las rutas requieren autenticación
router.use(requireAuth);

// Rutas de equipos
router.get('/', equipoController.mostrarEquipos);
router.get('/disponibilidad/:fecha', equipoController.verificarDisponibilidad);

module.exports = router;