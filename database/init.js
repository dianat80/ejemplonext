const { query } = require('./config');

async function initDatabase() {
    try {
        console.log('🔄 Inicializando base de datos...');
        
        // 1. Tabla de usuarios
        await query(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id SERIAL PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Tabla "usuarios" creada/verificada');
        
        // 2. Tabla de equipos
        await query(`
            CREATE TABLE IF NOT EXISTS equipos (
                id SERIAL PRIMARY KEY,
                nombre VARCHAR(100) NOT NULL,
                descripcion TEXT,
                estado VARCHAR(20) DEFAULT 'disponible',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Tabla "equipos" creada/verificada');
        
        // 3. Tabla de reservas
        await query(`
            CREATE TABLE IF NOT EXISTS reservas (
                id SERIAL PRIMARY KEY,
                usuario_id INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
                equipo_id INTEGER REFERENCES equipos(id) ON DELETE CASCADE,
                fecha_reserva DATE NOT NULL,
                estado VARCHAR(20) DEFAULT 'activa',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(equipo_id, fecha_reserva) -- Un equipo por día
            )
        `);
        console.log('✅ Tabla "reservas" creada/verificada');
        
        // 4. Índices para mejor performance
        await query(`
            CREATE INDEX IF NOT EXISTS idx_reservas_usuario_fecha 
            ON reservas(usuario_id, fecha_reserva)
        `);
        await query(`
            CREATE INDEX IF NOT EXISTS idx_reservas_fecha_estado 
            ON reservas(fecha_reserva, estado)
        `);
        console.log('✅ Índices creados/verificados');
        
        // 5. Insertar equipos de ejemplo si no existen
        const equiposCount = await query('SELECT COUNT(*) FROM equipos');
        if (parseInt(equiposCount.rows[0].count) === 0) {
            const equipos = [
                ['Laptop Dell XPS 15', 'Laptop empresarial con i7, 16GB RAM, 512GB SSD'],
                ['PC Gamer Alienware', 'Computadora gaming con RTX 3070, 32GB RAM, 1TB SSD'],
                ['MacBook Pro M2', 'Apple MacBook Pro 14" con chip M2, 16GB RAM'],
                ['Monitor 4K Samsung', 'Monitor 27" 4K UHD para diseño gráfico'],
                ['Tablet Wacom Intuos', 'Tableta gráfica profesional para diseño digital'],
                ['Laptop Lenovo ThinkPad', 'Laptop durable para desarrollo, 32GB RAM'],
                ['PC Workstation HP', 'Estación de trabajo para renderizado 3D'],
                ['iMac 24" M1', 'Apple iMac con pantalla Retina 4.5K'],
                ['Chromebook Acer', 'Portátil para educación y navegación web'],
                ['Surface Pro 9', 'Tablet PC Microsoft Surface con teclado']
            ];
            
            for (const [nombre, descripcion] of equipos) {
                await query(
                    'INSERT INTO equipos (nombre, descripcion) VALUES ($1, $2)',
                    [nombre, descripcion]
                );
            }
            console.log('✅ 10 equipos de ejemplo insertados');
        }
        
        // 6. Crear usuario admin por defecto si no existe
        const bcrypt = require('bcryptjs');
        const adminEmail = 'admin@reservas.com';
        
        const userExists = await query(
            'SELECT id FROM usuarios WHERE email = $1',
            [adminEmail]
        );
        
        if (userExists.rows.length === 0) {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            await query(
                'INSERT INTO usuarios (nombre, email, password) VALUES ($1, $2, $3)',
                ['Administrador', adminEmail, hashedPassword]
            );
            console.log('✅ Usuario administrador creado (admin@reservas.com / admin123)');
        }
        
        console.log('🎉 Base de datos inicializada exitosamente!');
        return true;

        
    } catch (error) {
    console.error(' Error inicializando base de datos:', error);
    throw error; // 
}

}

if (require.main === module) {
    initDatabase();
}

module.exports = { initDatabase };