const { query } = require('../database/config');

const reservaController = {
    
    crearReserva: async (req, res) => {
        try {
            const usuario_id = req.session.user.id;
            const { equipo_id, fecha } = req.body;
            
            if (!equipo_id || !fecha) {
                req.flash('error', 'Datos incompletos');
                return res.redirect('/equipos');
            }
            
            const fechaReserva = new Date(fecha);
            const hoy = new Date();
            hoy.setHours(0, 0, 0, 0);
            
            if (fechaReserva < hoy) {
                req.flash('error', 'No se pueden hacer reservas en fechas pasadas');
                return res.redirect(`/equipos?fecha=${fecha}`);
            }
            
            
            await query('BEGIN');
            
            try {
                
                const equipoResult = await query(
                    'SELECT * FROM equipos WHERE id = $1 AND estado = $2 FOR UPDATE',
                    [equipo_id, 'disponible']
                );
                
                if (equipoResult.rows.length === 0) {
                    throw new Error('Equipo no disponible');
                }
                
                
                const reservaEquipoResult = await query(
                    `SELECT id FROM reservas 
                     WHERE equipo_id = $1 
                        AND fecha_reserva = $2 
                        AND estado = 'activa'`,
                    [equipo_id, fecha]
                );
                
                if (reservaEquipoResult.rows.length > 0) {
                    throw new Error('Este equipo ya está reservado para esa fecha');
                }
                
                
                const reservaUsuarioResult = await query(
                    `SELECT id FROM reservas 
                     WHERE usuario_id = $1 
                        AND fecha_reserva = $2 
                        AND estado = 'activa'`,
                    [usuario_id, fecha]
                );
                
                if (reservaUsuarioResult.rows.length > 0) {
                    throw new Error('Ya tienes una reserva para esa fecha');
                }
                
                
                const reservaResult = await query(
                    `INSERT INTO reservas (usuario_id, equipo_id, fecha_reserva, estado) 
                     VALUES ($1, $2, $3, 'activa') 
                     RETURNING id`,
                    [usuario_id, equipo_id, fecha]
                );
                
                await query('COMMIT');
                
                req.flash('success', '✅ Reserva realizada exitosamente');
                res.redirect(`/equipos?fecha=${fecha}`);
                
            } catch (error) {
                await query('ROLLBACK');
                throw error;
            }
            
        } catch (error) {
            console.error('Error creando reserva:', error.message);
            req.flash('error', error.message || 'Error al crear la reserva');
            res.redirect('/equipos');
        }
    },
    
    
    mostrarReservas: async (req, res) => {
        try {
            const usuario_id = req.session.user.id;
            
            const queryText = `
                SELECT 
                    r.id,
                    r.fecha_reserva,
                    r.estado,
                    r.created_at,
                    e.nombre as equipo_nombre,
                    e.descripcion as equipo_descripcion
                FROM reservas r
                JOIN equipos e ON r.equipo_id = e.id
                WHERE r.usuario_id = $1 
                    AND r.estado = 'activa'
                    AND r.fecha_reserva >= CURRENT_DATE
                ORDER BY r.fecha_reserva ASC, r.created_at DESC
            `;
            
            const result = await query(queryText, [usuario_id]);
            const reservas = result.rows;
            
            
            const reservasHoy = reservas.filter(r => 
                new Date(r.fecha_reserva).toDateString() === new Date().toDateString()
            ).length;
            
            const proximaReserva = reservas.length > 0 ? reservas[0] : null;
            
            res.render('mis-reservas', {
                title: 'Mis Reservas',
                reservas: reservas,
                estadisticas: {
                    total: reservas.length,
                    hoy: reservasHoy,
                    proxima: proximaReserva
                },
                user: req.session.user
            });
            
        } catch (error) {
            console.error('Error mostrando reservas:', error);
            req.flash('error', 'Error al cargar tus reservas');
            res.redirect('/equipos');
        }
    },
    
    
    cancelarReserva: async (req, res) => {
        try {
            const usuario_id = req.session.user.id;
            const reserva_id = req.params.id;
            
            
            const reservaCheck = await query(
                `SELECT r.*, e.nombre 
                 FROM reservas r
                 JOIN equipos e ON r.equipo_id = e.id
                 WHERE r.id = $1 AND r.usuario_id = $2 AND r.estado = 'activa'`,
                [reserva_id, usuario_id]
            );
            
            if (reservaCheck.rows.length === 0) {
                req.flash('error', 'Reserva no encontrada o ya cancelada');
                return res.redirect('/mis-reservas');
            }
            
            const reserva = reservaCheck.rows[0];
            
            
            const fechaReserva = new Date(reserva.fecha_reserva);
            const ahora = new Date();
            const diferenciaHoras = (fechaReserva - ahora) / (1000 * 60 * 60);
            
            if (diferenciaHoras < 24) {
                req.flash('error', 'Solo se pueden cancelar reservas con más de 24 horas de anticipación');
                return res.redirect('/mis-reservas');
            }
            
            
            await query(
                "UPDATE reservas SET estado = 'cancelada' WHERE id = $1",
                [reserva_id]
            );
            
            req.flash('success', `✅ Reserva #${reserva_id} (${reserva.nombre}) cancelada exitosamente`);
            res.redirect('/mis-reservas');
            
        } catch (error) {
            console.error('Error cancelando reserva:', error);
            req.flash('error', 'Error al cancelar la reserva');
            res.redirect('/mis-reservas');
        }
    },
    
    
    cancelarReservaAPI: async (req, res) => {
        try {
            const usuario_id = req.session.user.id;
            const reserva_id = req.params.id;
            
            
            const reservaCheck = await query(
                `SELECT r.*, e.nombre 
                 FROM reservas r
                 JOIN equipos e ON r.equipo_id = e.id
                 WHERE r.id = $1 AND r.usuario_id = $2 AND r.estado = 'activa'`,
                [reserva_id, usuario_id]
            );
            
            if (reservaCheck.rows.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: 'Reserva no encontrada' 
                });
            }
            
            
            await query(
                "UPDATE reservas SET estado = 'cancelada' WHERE id = $1",
                [reserva_id]
            );
            
            res.json({ 
                success: true, 
                message: 'Reserva cancelada exitosamente' 
            });
            
        } catch (error) {
            console.error('Error cancelando reserva API:', error);
            res.status(500).json({ 
                success: false, 
                message: 'Error al cancelar la reserva' 
            });
        }
    }
};

module.exports = reservaController;