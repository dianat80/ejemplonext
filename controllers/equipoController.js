const { query } = require('../database/config');

const equipoController = {
    mostrarEquipos: async (req, res) => {
        try {
            const usuario_id = req.session.user.id;
            let fecha = req.query.fecha || new Date().toISOString().split('T')[0];
            
            
            const fechaObj = new Date(fecha);
            if (isNaN(fechaObj.getTime())) {
                req.flash('error', 'Fecha inválida');
                fecha = new Date().toISOString().split('T')[0];
            }
            
            
            const equiposQuery = `
                SELECT 
                    e.*,
                    CASE 
                        WHEN r.id IS NOT NULL THEN 'no disponible'
                        ELSE 'disponible'
                    END as disponibilidad
                FROM equipos e
                LEFT JOIN reservas r ON e.id = r.equipo_id 
                    AND r.fecha_reserva = $1 
                    AND r.estado = 'activa'
                WHERE e.estado = 'disponible'
                ORDER BY e.nombre
            `;
            
            const equiposResult = await query(equiposQuery, [fecha]);
            const equipos = equiposResult.rows;
            
            
            const reservaUsuarioQuery = `
                SELECT id FROM reservas 
                WHERE usuario_id = $1 
                    AND fecha_reserva = $2 
                    AND estado = 'activa'
            `;
            
            const reservaUsuarioResult = await query(reservaUsuarioQuery, [usuario_id, fecha]);
            const tieneReserva = reservaUsuarioResult.rows.length > 0;
            
            
            const disponiblesCount = equipos.filter(e => e.disponibilidad === 'disponible').length;
            
            res.render('equipos', {
                title: 'Equipos Disponibles',
                equipos: equipos,
                fecha: fecha,
                tieneReserva: tieneReserva,
                disponiblesCount: disponiblesCount,
                user: req.session.user
            });
            
        } catch (error) {
            console.error('Error mostrando equipos:', error);
            req.flash('error', 'Error al cargar los equipos');
            res.redirect('/');
        }
    },
    
    
    verificarDisponibilidad: async (req, res) => {
        try {
            const { fecha } = req.params;
            
            const queryText = `
                SELECT COUNT(*) as disponibles
                FROM equipos e
                LEFT JOIN reservas r ON e.id = r.equipo_id 
                    AND r.fecha_reserva = $1 
                    AND r.estado = 'activa'
                WHERE e.estado = 'disponible' AND r.id IS NULL
            `;
            
            const result = await query(queryText, [fecha]);
            
            res.json({
                fecha: fecha,
                disponibles: parseInt(result.rows[0].disponibles)
            });
            
        } catch (error) {
            console.error('Error verificando disponibilidad:', error);
            res.status(500).json({ error: 'Error al verificar disponibilidad' });
        }
    }
};

module.exports = equipoController;