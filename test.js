// Crea un archivo test-init.js
require('dotenv').config();

async function testDatabase() {
    console.log('🔍 Probando conexión a la base de datos...');
    console.log('Configuración actual:');
    console.log(`- Host: ${process.env.DB_HOST}`);
    console.log(`- Puerto: ${process.env.DB_PORT}`);
    console.log(`- BD: ${process.env.DB_NAME}`);
    console.log(`- Usuario: ${process.env.DB_USER}`);
    console.log(`- Password: ${process.env.DB_PASSWORD ? '***' + process.env.DB_PASSWORD.slice(-3) : '(no definida)'}`);
    
    try {
        const { Pool } = require('pg');
        const pool = new Pool({
            host: process.env.DB_HOST,
            port: process.env.DB_PORT,
            database: process.env.DB_NAME,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD
        });
        
        const client = await pool.connect();
        console.log('✅ Conexión exitosa!');
        
        const result = await client.query('SELECT current_user, current_database(), version()');
        console.log('📊 Información:');
        console.log(`  Usuario: ${result.rows[0].current_user}`);
        console.log(`  Base de datos: ${result.rows[0].current_database}`);
        
        client.release();
        await pool.end();
        return true;
    } catch (error) {
        console.error('❌ Error de conexión:', error.message);
        console.error('Stack:', error.stack);
        return false;
    }
}

testDatabase().then(success => {
    if (success) {
        console.log('✅ Prueba completada con éxito');
        process.exit(0);
    } else {
        console.log('❌ Prueba fallida');
        process.exit(1);
    }
});