const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const path = require('path');

// Cargar variables de entorno AL PRINCIPIO
require('dotenv').config();

console.log('🔍 Configuración cargada:');
console.log(`   - Puerto: ${process.env.PORT || 3000}`);
console.log(`   - Entorno: ${process.env.NODE_ENV || 'development'}`);
console.log(`   - BD: ${process.env.DB_NAME || 'reservas_db'}`);

const app = express();

// Configuración EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Configuración de sesión
app.use(session({
    name: 'reservas.sid',
    secret: process.env.SESSION_SECRET || 'secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 1000 * 60 * 60 * 24 * 7, // 1 semana
        httpOnly: true,
        sameSite: 'lax'
    }
}));

// Flash messages
app.use(flash());

// Middleware para pasar datos a vistas
app.use((req, res, next) => {
    res.locals.messages = {
        success: req.flash('success'),
        error: req.flash('error'),
        warning: req.flash('warning'),
        info: req.flash('info')
    };
    
    res.locals.user = req.session.user || null;
    res.locals.currentYear = new Date().getFullYear();
    
    next();
});

// Cargar rutas con manejo de errores
console.log('🔍 Cargando rutas...');
try {
    // Verificar que existan los archivos de rutas primero
    const fs = require('fs');
    const routes = {
        auth: './routes/auth.js',
        equipos: './routes/equipos.js',
        reservas: './routes/reservas.js'
    };
    
    for (const [name, route] of Object.entries(routes)) {
        if (fs.existsSync(path.join(__dirname, route))) {
            app.use(name === 'auth' ? '/' : `/${name}`, require(route));
            console.log(`   ✅ Ruta ${name} cargada`);
        } else {
            console.log(`   ⚠️  Archivo ${route} no encontrado, creando ruta temporal`);
            
            // Crear ruta temporal
            const tempRouter = express.Router();
            if (name === 'auth') {
                tempRouter.get('/login', (req, res) => res.send('Página de login'));
                tempRouter.get('/register', (req, res) => res.send('Página de registro'));
            } else {
                tempRouter.get('/', (req, res) => res.send(`Página de ${name}`));
            }
            app.use(name === 'auth' ? '/' : `/${name}`, tempRouter);
        }
    }
} catch (error) {
    console.error(`❌ Error cargando rutas: ${error.message}`);
    // No salir del proceso, continuar sin algunas rutas
}

// Ruta principal
app.get('/', (req, res) => {
    if (req.session.user) {
        res.redirect('/equipos');
    } else {
        res.render('index', {
            title: 'Sistema de Reservas de Equipos',
            message: 'Gestiona tus reservas de forma eficiente'
        });
    }
});

// Ruta de prueba simple
app.get('/test', (req, res) => {
    res.json({
        status: 'ok',
        server: 'running',
        timestamp: new Date().toISOString(),
        sessionId: req.sessionID
    });
});

// Ruta de estado del sistema
app.get('/api/status', async (req, res) => {
    try {
        const { query } = require('./database/config');
        const dbCheck = await query('SELECT NOW() as time, version() as version');
        
        res.json({
            status: 'online',
            timestamp: new Date().toISOString(),
            database: {
                connected: true,
                time: dbCheck.rows[0].time,
                version: dbCheck.rows[0].version.split(' ')[1]
            },
            session: req.sessionID ? 'active' : 'inactive',
            user: req.session.user ? req.session.user.email : 'guest'
        });
    } catch (error) {
        res.json({
            status: 'online',
            timestamp: new Date().toISOString(),
            database: { connected: false, error: error.message },
            session: req.sessionID ? 'active' : 'inactive',
            server: 'running'
        });
    }
});

// Ruta de información del sistema
app.get('/system-info', (req, res) => {
    if (req.session.user && req.session.user.email === 'admin@reservas.com') {
        res.json({
            system: {
                node: process.version,
                platform: process.platform,
                memory: process.memoryUsage(),
                uptime: process.uptime()
            },
            app: {
                directory: __dirname,
                views: path.join(__dirname, 'views'),
                environment: process.env.NODE_ENV || 'development'
            }
        });
    } else {
        res.status(403).send('Acceso denegado');
    }
});

// Manejo de errores 404
app.use((req, res) => {
    res.status(404).render('error', {
        title: '404 - Página no encontrada',
        message: 'La página que buscas no existe en el sistema.'
    });
});

// Manejo de errores del servidor
app.use((err, req, res, next) => {
    console.error('Error del servidor:', err);
    
    // En desarrollo, mostrar detalles del error
    const errorDetails = process.env.NODE_ENV === 'development' 
        ? { message: err.message, stack: err.stack } 
        : undefined;
    
    res.status(500).render('error', {
        title: '500 - Error del servidor',
        message: 'Ha ocurrido un error inesperado en el servidor.',
        error: errorDetails
    });
});

// Inicializar base de datos al arrancar
async function startServer() {
    try {
        console.log('\n' + '='.repeat(60));
        console.log('🚀 INICIANDO SERVIDOR DE RESERVAS');
        console.log('='.repeat(60));
        
        // Inicializar base de datos (solo en desarrollo)
        if (process.env.NODE_ENV !== 'production') {
            console.log('🔍 Inicializando base de datos...');
            try {
                const { initDatabase } = require('./database/init');
                await initDatabase();
                console.log('✅ Base de datos inicializada exitosamente');
            } catch (dbError) {
                console.error(`⚠️  Error en initDatabase: ${dbError.message}`);
                console.log('Continuando sin inicialización completa de BD...');
            }
        } else {
            console.log('🔍 Modo producción, saltando initDatabase');
        }
        
        const PORT = process.env.PORT || 3000;
        
        // Iniciar servidor con manejo robusto de errores
        const server = app.listen(PORT, '0.0.0.0', () => {
            console.log('\n' + '='.repeat(60));
            console.log('✅ SERVICIO INICIADO CORRECTAMENTE');
            console.log('='.repeat(60));
            console.log(`📡 URL: http://localhost:${PORT}`);
            console.log(`📡 También: http://127.0.0.1:${PORT}`);
            console.log(`📂 Directorio: ${__dirname}`);
            console.log(`⚙️  Entorno: ${process.env.NODE_ENV || 'development'}`);
            console.log(`🗄️  Base de datos: ${process.env.DB_NAME || 'reservas_db'}`);
            console.log('='.repeat(60));
            console.log('👤 Credenciales por defecto:');
            console.log('   Email: admin@reservas.com');
            console.log('   Password: admin123');
            console.log('='.repeat(60));
            console.log('📋 Rutas principales:');
            console.log(`   • http://localhost:${PORT}/ (Inicio)`);
            console.log(`   • http://localhost:${PORT}/test (Prueba)`);
            console.log(`   • http://localhost:${PORT}/api/status (Estado)`);
            console.log(`   • http://localhost:${PORT}/login (Login)`);
            console.log(`   • http://localhost:${PORT}/register (Registro)`);
            console.log(`   • http://localhost:${PORT}/equipos (Equipos)`);
            console.log('='.repeat(60) + '\n');
        });
        setInterval(() => {}, 1000 * 60);
        
        // Manejar errores del servidor
        server.on('error', (error) => {
            console.error('\n❌ ERROR AL INICIAR SERVIDOR:');
            console.error(`   Código: ${error.code}`);
            console.error(`   Mensaje: ${error.message}`);
            
            if (error.code === 'EADDRINUSE') {
                console.log('\n💡 SOLUCIÓN:');
                console.log(`   1. Cambia el puerto en el archivo .env a ${parseInt(PORT) + 1}`);
                console.log(`   2. O termina el proceso que usa el puerto ${PORT}:`);
                console.log(`      netstat -ano | findstr :${PORT}`);
                console.log(`      taskkill /PID [PID] /F`);
            } else if (error.code === 'EACCES') {
                console.log('\n💡 SOLUCIÓN:');
                console.log(`   Necesitas permisos de administrador para el puerto ${PORT}`);
                console.log(`   Cambia a un puerto superior a 1024 (ej: 3000, 3001, 8080)`);
            }
            
            process.exit(1);
        });
        
        // Manejar cierre limpio
        process.on('SIGINT', () => {
            console.log('\n🛑 Recibida señal de interrupción (Ctrl+C)');
            console.log('Cerrando servidor...');
            server.close(() => {
                console.log('✅ Servidor cerrado correctamente');
                process.exit(0);
            });
        });
        
        process.on('SIGTERM', () => {
            console.log('\n🛑 Recibida señal de terminación');
            server.close(() => {
                process.exit(0);
            });
        });
        
        // Mantener el proceso activo
        process.on('uncaughtException', (err) => {
            console.error('❌ Excepción no capturada:', err);
            server.close(() => process.exit(1));
        });
        
        process.on('unhandledRejection', (reason, promise) => {
            console.error('❌ Promesa rechazada no manejada:', reason);
        });
        
    } catch (error) {
        console.error('\n❌ ERROR CRÍTICO EN startServer():');
        console.error(error);
        console.error('\n🔧 POSIBLES SOLUCIONES:');
        console.error('   1. Verifica que PostgreSQL esté corriendo');
        console.error('   2. Revisa las credenciales en .env');
        console.error('   3. Verifica que los archivos de rutas existan');
        console.error('   4. Reinstala dependencias: npm ci');
        
        process.exit(1);
    }
}

// Solo iniciar si es el archivo principal
if (require.main === module) {
    startServer();
} else {
    console.log('🔍 Módulo cargado como dependencia');
}
