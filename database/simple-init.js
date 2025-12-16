// database/simple-init.js
const { Pool } = require('pg');
require('dotenv').config();

async function simpleInit() {
    console.log('🔍 Inicialización simple de base de datos...');
    
    const pool = new Pool({
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
    });
    
    try {
        const client = await pool.connect();
        
        await client.query(`
            SELECT 'CREATE DATABASE ${process.env.DB_NAME || 'reservas_db'}'
            WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${process.env.DB_NAME || 'reservas_db'}')
        `).catch(() => {}); 
        
        
        await client.release();
        
        const appPool = new Pool({
            host: process.env.DB_HOST,
            port: process.env.DB_PORT,
            database: process.env.DB_NAME,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD
        });
        
        const appClient = await appPool.connect();
        
                await appClient.query(`
            CREATE TABLE IF NOT EXISTS usuarios (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                nombre VARCHAR(100) NOT NULL,
                es_admin BOOLEAN DEFAULT false,
                creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        console.log('✅ Tabla usuarios lista');
        
        await appClient.release();
        await appPool.end();
        await pool.end();
        
        console.log('✅ Inicialización simple completada');
        return true;
    } catch (error) {
        console.error('❌ Error en inicialización simple:', error.message);
        await pool.end();
        return false;
    }
}

module.exports = { simpleInit };